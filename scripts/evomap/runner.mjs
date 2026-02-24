import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { computeAssetId, getOrCreateSenderId } from "./a2a.mjs";

function rootPath(...parts) {
  return path.resolve(process.cwd(), ...parts);
}

function readJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

function appendLine(filePath, line) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.appendFileSync(filePath, line + "\n");
}

function sh(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, {
    stdio: "pipe",
    encoding: "utf8",
    ...opts
  });
  return { code: r.status ?? 1, out: String(r.stdout || ""), err: String(r.stderr || "") };
}

function fail(msg) {
  throw new Error(msg);
}

function getEnv(name, fallback = "") {
  return String(process.env[name] ?? fallback);
}

function allowedCmd(s) {
  const t = String(s || "").trim();
  return t.startsWith("node ") || t.startsWith("npm ") || t.startsWith("npx ");
}

function parseDiffFromText(text) {
  const s = String(text || "");
  const m = s.match(/```diff\s*([\s\S]*?)```/i);
  if (m && m[1]) return m[1].trim() + "\n";
  const m2 = s.match(/BEGIN_DIFF\s*([\s\S]*?)\s*END_DIFF/i);
  if (m2 && m2[1]) return m2[1].trim() + "\n";
  return "";
}

function parseValidationFromText(text) {
  const s = String(text || "");
  const lines = s.split("\n");
  const out = [];
  let on = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (!on) {
      if (/^VALIDATION\s*:/i.test(line)) on = true;
      continue;
    }
    if (!line) break;
    const cmd = line.replace(/^-+\s*/, "").trim();
    if (!cmd) break;
    out.push(cmd);
  }
  return out;
}

function selectCapsule(capsules) {
  const arr = Array.isArray(capsules) ? capsules : [];
  const usable = arr
    .filter(c => c && c.type === "Capsule")
    .map(c => ({
      capsule: c,
      diff: parseDiffFromText(c.content || ""),
      validation: Array.isArray(c.validation) ? c.validation : parseValidationFromText(c.content || "")
    }))
    .filter(x => x.diff);
  if (!usable.length) return null;
  usable.sort((a, b) => String(b.capsule.asset_id || "").localeCompare(String(a.capsule.asset_id || "")));
  return usable[0];
}

function gitCleanReset() {
  sh("git", ["reset", "--hard", "HEAD"]);
  sh("git", ["clean", "-fd"]);
}

function gitApply(diff) {
  const r = spawnSync("git", ["apply", "--whitespace=nowarn", "-"], { input: diff, encoding: "utf8" });
  return { code: r.status ?? 1, out: String(r.stdout || ""), err: String(r.stderr || "") };
}

function runCmdLine(cmdLine) {
  const parts = cmdLine.split(" ").filter(Boolean);
  const cmd = parts.shift();
  if (!cmd) return { code: 1, out: "", err: "empty_command" };
  return sh(cmd, parts);
}

function getCanaryChatId() {
  return getEnv("EVOMAP_CANARY_CHAT_ID", "").trim();
}

function writePublishQueue(assets) {
  const file = rootPath("assets", "gep", "publish-queue.jsonl");
  const entry = { at: new Date().toISOString(), assets };
  appendLine(file, JSON.stringify(entry));
}

function recordEvent(event) {
  const file = rootPath("assets", "gep", "events.jsonl");
  appendLine(file, JSON.stringify(event));
}

function makeGeneAndEventFromCapsule(capsule, outcome, blastRadius, validationCmds) {
  const gene = {
    type: "Gene",
    schema_version: "1.5.0",
    category: "repair",
    signals_match: Array.isArray(capsule?.trigger) ? capsule.trigger.slice(0, 8) : ["evolution"],
    summary: String(capsule?.summary || "Apply promoted capsule").slice(0, 200),
    validation: (validationCmds || []).filter(allowedCmd).slice(0, 5)
  };
  gene.asset_id = computeAssetId(gene);

  const cap = JSON.parse(JSON.stringify(capsule));
  cap.gene = gene.asset_id;
  if (!cap.blast_radius) cap.blast_radius = blastRadius;
  if (!cap.outcome) cap.outcome = outcome;
  if (!cap.env_fingerprint) cap.env_fingerprint = { platform: process.platform, arch: process.arch };
  if (!cap.asset_id) cap.asset_id = computeAssetId(cap);

  const evt = {
    type: "EvolutionEvent",
    intent: "repair",
    capsule_id: cap.asset_id,
    genes_used: [gene.asset_id],
    outcome,
    mutations_tried: 1,
    total_cycles: 1
  };
  evt.asset_id = computeAssetId(evt);
  return { gene, capsule: cap, event: evt };
}

function healthcheck(url) {
  const script = [
    `const u=${JSON.stringify(String(url || ""))};`,
    `const token=String(process.env.SERVER_AUTH_TOKEN||process.env.API_AUTH_TOKEN||"").trim();`,
    `const headers={};`,
    `if(token) headers.authorization="Bearer "+token;`,
    `fetch(u,{headers}).then(r=>r.ok?process.exit(0):process.exit(2)).catch(e=>{console.error(String(e&&e.message||e));process.exit(3)});`
  ].join("");
  const r = sh("node", ["-e", script]);
  return r.code === 0;
}

async function main() {
  const capsulesFile = rootPath("assets", "gep", "capsules.json");
  const capsules = readJson(capsulesFile, []);
  const pick = selectCapsule(capsules);
  if (!pick) fail("no_usable_capsule_with_diff_found");

  const { capsule, diff, validation } = pick;
  const canaryChatId = getCanaryChatId();
  if (!canaryChatId) fail("EVOMAP_CANARY_CHAT_ID_required");

  gitCleanReset();
  const applyRes = gitApply(diff);
  if (applyRes.code !== 0) {
    recordEvent({ at: new Date().toISOString(), type: "runner_error", step: "git_apply", err: applyRes.err });
    fail(`git_apply_failed:${applyRes.err}`);
  }

  let filesChanged = 0;
  let linesChanged = 0;
  const diffStat = sh("git", ["diff", "--numstat"]);
  if (diffStat.code === 0) {
    for (const line of diffStat.out.split("\n").map(s => s.trim()).filter(Boolean)) {
      const parts = line.split(/\s+/);
      if (parts.length >= 3) {
        const add = Number(parts[0]) || 0;
        const del = Number(parts[1]) || 0;
        filesChanged += 1;
        linesChanged += add + del;
      }
    }
  }

  const cmds = (validation || []).filter(allowedCmd);
  const buildCmd = getEnv("RUNNER_BUILD_CMD", "npm run build");
  if (buildCmd && allowedCmd(buildCmd)) cmds.push(buildCmd);

  for (const c of cmds) {
    const r = runCmdLine(c);
    recordEvent({ at: new Date().toISOString(), type: "runner_validation", cmd: c, ok: r.code === 0 });
    if (r.code !== 0) {
      gitCleanReset();
      fail(`validation_failed:${c}`);
    }
  }

  const deployCanary = getEnv("RUNNER_DEPLOY_CANARY_CMD", "").trim();
  if (!deployCanary) fail("RUNNER_DEPLOY_CANARY_CMD_required");
  const deployCanaryRes = sh("bash", ["-lc", deployCanary]);
  recordEvent({ at: new Date().toISOString(), type: "runner_deploy_canary", ok: deployCanaryRes.code === 0 });
  if (deployCanaryRes.code !== 0) fail(`deploy_canary_failed:${deployCanaryRes.err}`);

  const canaryUrl = getEnv("RUNNER_CANARY_HEALTH_URL", "http://127.0.0.1:7789/skills");
  if (!healthcheck(canaryUrl)) {
    const rollbackCanary = getEnv("RUNNER_ROLLBACK_CANARY_CMD", "").trim();
    if (rollbackCanary) sh("bash", ["-lc", rollbackCanary]);
    fail("canary_healthcheck_failed");
  }

  const promoteCmd = getEnv("RUNNER_PROMOTE_CMD", "").trim();
  if (!promoteCmd) fail("RUNNER_PROMOTE_CMD_required");
  const promoteRes = sh("bash", ["-lc", promoteCmd]);
  recordEvent({ at: new Date().toISOString(), type: "runner_promote", ok: promoteRes.code === 0 });
  if (promoteRes.code !== 0) fail(`promote_failed:${promoteRes.err}`);

  const stableUrl = getEnv("RUNNER_STABLE_HEALTH_URL", "http://127.0.0.1:7788/skills");
  if (!healthcheck(stableUrl)) {
    const rollback = getEnv("RUNNER_ROLLBACK_STABLE_CMD", "").trim();
    if (rollback) sh("bash", ["-lc", rollback]);
    fail("stable_healthcheck_failed");
  }

  const outcome = { status: "success", score: 0.8 };
  const blastRadius = { files: Math.max(1, filesChanged), lines: Math.max(1, linesChanged) };
  const bundle = makeGeneAndEventFromCapsule(capsule, outcome, blastRadius, cmds);
  writePublishQueue([bundle.gene, bundle.capsule, bundle.event]);

  recordEvent({
    at: new Date().toISOString(),
    type: "runner_done",
    sender_id: getOrCreateSenderId(),
    canary_chat_id: canaryChatId,
    capsule_id: bundle.capsule.asset_id
  });
}

main().catch(e => {
  recordEvent({ at: new Date().toISOString(), type: "runner_fatal", error: String(e?.message || e) });
  console.error(String(e?.message || e));
  process.exitCode = 1;
});

