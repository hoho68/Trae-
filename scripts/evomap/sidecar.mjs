import fs from "node:fs";
import path from "node:path";
import { fetchCapsules, hello, heartbeat, getStatePaths, publishBundle, computeAssetId } from "./a2a.mjs";

function rootPath(...parts) {
  return path.resolve(process.cwd(), ...parts);
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function appendJsonl(filePath, obj) {
  ensureDir(path.dirname(filePath));
  fs.appendFileSync(filePath, JSON.stringify(obj) + "\n");
}

function readJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJson(filePath, obj) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, JSON.stringify(obj, null, 2) + "\n");
}

function getGepPaths() {
  return {
    dir: rootPath("assets", "gep"),
    genesFile: rootPath("assets", "gep", "genes.json"),
    capsulesFile: rootPath("assets", "gep", "capsules.json"),
    eventsFile: rootPath("assets", "gep", "events.jsonl"),
    publishQueueFile: rootPath("assets", "gep", "publish-queue.jsonl"),
    fetchLogFile: rootPath("assets", "evomap", "fetch.jsonl"),
    helloLogFile: rootPath("assets", "evomap", "hello.jsonl"),
    heartbeatLogFile: rootPath("assets", "evomap", "heartbeat.jsonl")
  };
}

function parseArgs(argv) {
  return { loop: argv.includes("--loop") };
}

function readJsonlLines(filePath) {
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    return raw.split("\n").map(s => s.trim()).filter(Boolean);
  } catch {
    return [];
  }
}

function writeJsonlLines(filePath, lines) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, (lines || []).join("\n") + ((lines || []).length ? "\n" : ""));
}

async function processPublishQueue(maxItems = 10) {
  const gep = getGepPaths();
  const lines = readJsonlLines(gep.publishQueueFile);
  if (!lines.length) return;

  const remaining = [];
  let done = 0;
  for (const line of lines) {
    if (done >= maxItems) {
      remaining.push(line);
      continue;
    }
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }
    const assets = Array.isArray(obj?.assets) ? obj.assets : Array.isArray(obj?.payload?.assets) ? obj.payload.assets : [];
    if (!assets.length) {
      continue;
    }
    for (const a of assets) {
      if (!a || typeof a !== "object") continue;
      if (!a.asset_id) a.asset_id = computeAssetId(a);
    }
    try {
      const resp = await publishBundle(assets);
      appendJsonl(rootPath("assets", "evomap", "publish.jsonl"), { at: new Date().toISOString(), published: assets.map(a => a.asset_id), resp });
      done += 1;
    } catch (e) {
      remaining.push(line);
      appendJsonl(rootPath("assets", "evomap", "publish-errors.jsonl"), { at: new Date().toISOString(), error: String(e?.message || e) });
    }
  }

  writeJsonlLines(gep.publishQueueFile, remaining);
}

async function oneCycle() {
  const gep = getGepPaths();
  ensureDir(gep.dir);
  const genes = readJson(gep.genesFile, []);
  const capsules = readJson(gep.capsulesFile, []);

  const helloResp = await hello({ gene_count: Array.isArray(genes) ? genes.length : 0, capsule_count: Array.isArray(capsules) ? capsules.length : 0 });
  appendJsonl(gep.helloLogFile, { at: new Date().toISOString(), hello: helloResp });

  const fetchResp = await fetchCapsules({ includeTasks: true });
  appendJsonl(gep.fetchLogFile, { at: new Date().toISOString(), fetch: fetchResp });

  const fetchedAssets = Array.isArray(fetchResp?.payload?.assets) ? fetchResp.payload.assets : Array.isArray(fetchResp?.assets) ? fetchResp.assets : [];
  const onlyCapsules = fetchedAssets.filter(a => a && a.type === "Capsule");
  if (onlyCapsules.length) {
    const merged = Array.isArray(capsules) ? capsules.slice(0) : [];
    const seen = new Set(merged.map(x => String(x?.asset_id || "")));
    for (const c of onlyCapsules) {
      const id = String(c?.asset_id || "");
      if (!id || seen.has(id)) continue;
      merged.push(c);
      seen.add(id);
    }
    writeJson(gep.capsulesFile, merged.slice(-500));
  }

  const hb = await heartbeat({});
  appendJsonl(gep.heartbeatLogFile, { at: new Date().toISOString(), heartbeat: hb });
  await processPublishQueue(10);
  const nextMs = Number(hb?.next_heartbeat_ms || 4 * 60 * 60 * 1000);
  return Math.max(60 * 1000, Math.min(nextMs, 24 * 60 * 60 * 1000));
}

async function main() {
  const { loop } = parseArgs(process.argv.slice(2));
  const { dir } = getStatePaths();
  ensureDir(dir);

  if (!loop) {
    await oneCycle();
    return;
  }

  for (;;) {
    let next = 4 * 60 * 60 * 1000;
    try {
      next = await oneCycle();
    } catch (e) {
      appendJsonl(rootPath("assets", "evomap", "errors.jsonl"), { at: new Date().toISOString(), error: String(e?.message || e) });
      next = 10 * 60 * 1000;
    }
    await new Promise(r => setTimeout(r, next));
  }
}

main().catch(e => {
  console.error(String(e?.message || e));
  process.exitCode = 1;
});

