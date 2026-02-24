import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

function rootPath(...parts) {
  return path.resolve(process.cwd(), ...parts);
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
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

function stableSortObject(value) {
  if (Array.isArray(value)) return value.map(stableSortObject);
  if (!value || typeof value !== "object") return value;
  const out = {};
  for (const k of Object.keys(value).sort()) out[k] = stableSortObject(value[k]);
  return out;
}

function canonicalJson(value) {
  return JSON.stringify(stableSortObject(value));
}

function sha256Hex(s) {
  return crypto.createHash("sha256").update(s).digest("hex");
}

export function computeAssetId(asset) {
  const copy = JSON.parse(JSON.stringify(asset || {}));
  delete copy.asset_id;
  return `sha256:${sha256Hex(canonicalJson(copy))}`;
}

export function getHubUrl() {
  return String(process.env.A2A_HUB_URL || "https://evomap.ai").replace(/\/+$/, "");
}

export function getStatePaths() {
  const dir = rootPath("assets", "evomap");
  return {
    dir,
    stateFile: path.join(dir, "state.json"),
    lastHelloFile: path.join(dir, "last-hello.json"),
    lastFetchFile: path.join(dir, "last-fetch.json"),
    lastHeartbeatFile: path.join(dir, "last-heartbeat.json")
  };
}

export function getOrCreateSenderId() {
  const fixed = String(process.env.EVOMAP_SENDER_ID || "").trim();
  if (fixed) return fixed;
  const { stateFile } = getStatePaths();
  const state = readJson(stateFile, {});
  const existing = String(state.sender_id || "").trim();
  if (existing) return existing;
  const senderId = "node_" + crypto.randomBytes(8).toString("hex");
  writeJson(stateFile, { ...state, sender_id: senderId, created_at: new Date().toISOString() });
  return senderId;
}

export function makeEnvelope(messageType, payload, senderId) {
  return {
    protocol: "gep-a2a",
    protocol_version: "1.0.0",
    message_type: messageType,
    message_id: `msg_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
    sender_id: senderId,
    timestamp: new Date().toISOString(),
    payload: payload || {}
  };
}

export async function postA2A(endpointPath, body) {
  const url = `${getHubUrl()}${endpointPath}`;
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body)
  });
  const t = await r.text().catch(() => "");
  const json = (() => {
    try {
      return JSON.parse(t || "{}");
    } catch {
      return { raw: t };
    }
  })();
  if (!r.ok) throw new Error(`evomap_http_${r.status}:${typeof json === "object" ? JSON.stringify(json) : String(json)}`);
  return json;
}

export async function hello(extraPayload = {}) {
  const senderId = getOrCreateSenderId();
  const payload = {
    capabilities: {},
    gene_count: Number(extraPayload.gene_count || 0),
    capsule_count: Number(extraPayload.capsule_count || 0),
    env_fingerprint: {
      platform: process.platform,
      arch: process.arch,
      node_version: process.version
    },
    ...extraPayload
  };
  const env = makeEnvelope("hello", payload, senderId);
  const resp = await postA2A("/a2a/hello", env);
  const { lastHelloFile } = getStatePaths();
  writeJson(lastHelloFile, resp);
  return resp;
}

export async function fetchCapsules({ includeTasks = true } = {}) {
  const senderId = getOrCreateSenderId();
  const env = makeEnvelope("fetch", { asset_type: "Capsule", include_tasks: !!includeTasks }, senderId);
  const resp = await postA2A("/a2a/fetch", env);
  const { lastFetchFile } = getStatePaths();
  writeJson(lastFetchFile, resp);
  return resp;
}

export async function publishBundle(assets) {
  const senderId = getOrCreateSenderId();
  const arr = Array.isArray(assets) ? assets : [];
  const hasGene = arr.some(a => a && a.type === "Gene");
  const hasCapsule = arr.some(a => a && a.type === "Capsule");
  if (!hasGene || !hasCapsule) throw new Error("bundle_required_gene_and_capsule");
  const env = makeEnvelope("publish", { assets: arr }, senderId);
  return await postA2A("/a2a/publish", env);
}

export async function heartbeat(extra = {}) {
  const senderId = getOrCreateSenderId();
  const resp = await postA2A("/a2a/heartbeat", { node_id: senderId, ...extra });
  const { lastHeartbeatFile } = getStatePaths();
  writeJson(lastHeartbeatFile, resp);
  return resp;
}

