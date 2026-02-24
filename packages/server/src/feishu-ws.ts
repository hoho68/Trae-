import * as lark from "@larksuiteoapi/node-sdk";

type TokenCache = { token: string; expMs: number };

const cache: TokenCache = { token: "", expMs: 0 };
const seen: Map<string, number> = new Map();

function getEnv(name: string): string {
  return String(process.env[name] || "");
}

function normalizeText(s: string): string {
  return String(s || "").replace(/\s+/g, " ").trim();
}

function getSkillsBaseUrl(chatId: string): string {
  const legacy = getEnv("SKILLS_BASE_URL");
  const stable = getEnv("SKILLS_BASE_URL_STABLE") || legacy || "http://127.0.0.1:7788";
  const canary = getEnv("SKILLS_BASE_URL_CANARY") || stable;
  const raw = getEnv("FEISHU_CANARY_CHAT_IDS");
  const list = raw.split(",").map(s => s.trim()).filter(Boolean);
  if (chatId && list.includes(chatId)) return canary;
  return stable;
}

function shouldLogRoute(): boolean {
  return String(process.env["FEISHU_ROUTE_LOG"] || "false").trim().toLowerCase() === "true";
}

function extractText(messageType: string, contentRaw: string): string {
  try {
    const obj: any = JSON.parse(contentRaw || "{}");
    if (messageType === "text") return normalizeText(String(obj?.text || "").replace(/@_user_\d+/g, ""));
    if (messageType === "post") {
      const blocks = obj?.zh_cn?.content || obj?.content || [];
      const parts: string[] = [];
      for (const row of blocks) {
        if (!Array.isArray(row)) continue;
        for (const node of row) {
          if (!node) continue;
          if (node.tag === "text" && typeof node.text === "string") parts.push(node.text);
          else if (node.tag === "at" && typeof node.user_name === "string") parts.push("@" + node.user_name);
        }
      }
      return normalizeText(parts.join("").replace(/@_user_\d+/g, ""));
    }
    return "";
  } catch {
    return "";
  }
}

async function getTenantAccessToken(): Promise<string> {
  const appId = getEnv("FEISHU_APP_ID");
  const appSecret = getEnv("FEISHU_APP_SECRET");
  if (!appId || !appSecret) throw new Error("missing_feishu_app_credentials");
  const now = Date.now();
  if (cache.token && now < cache.expMs - 60000) return cache.token;
  const r = await fetch("https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ app_id: appId, app_secret: appSecret })
  });
  const j: any = await r.json().catch(() => ({}));
  const token = String(j?.tenant_access_token || "");
  const expire = Number(j?.expire || 0);
  if (!token || !expire) throw new Error(`feishu_token_error:${String(j?.msg || "")}`);
  cache.token = token;
  cache.expMs = now + expire * 1000;
  return token;
}

async function sendChatText(chatId: string, text: string): Promise<void> {
  const token = await getTenantAccessToken();
  const r = await fetch("https://open.feishu.cn/open-apis/im/v1/messages?receive_id_type=chat_id", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ receive_id: chatId, msg_type: "text", content: JSON.stringify({ text }) })
  });
  const t = await r.text().catch(() => "");
  if (!r.ok) throw new Error(`feishu_send_http_${r.status}:${t}`);
  const j: any = (() => { try { return JSON.parse(t || "{}"); } catch { return {}; } })();
  if (typeof j?.code === "number" && j.code !== 0) throw new Error(`feishu_send_code_${j.code}:${String(j.msg || "")}`);
}

async function invokeSkill(text: string, chatId: string): Promise<string> {
  const base = getSkillsBaseUrl(chatId);
  const token = getEnv("SERVER_AUTH_TOKEN") || getEnv("API_AUTH_TOKEN");
  const id = getEnv("FEISHU_DEFAULT_SKILL") || "content:rewrite:default";
  const style = getEnv("FEISHU_STYLE") || "neutral";
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  const r = await fetch(`${base.replace(/\/+$/, "")}/invoke`, {
    method: "POST",
    headers,
    body: JSON.stringify({ id, params: { text, style } })
  });
  const j: any = await r.json().catch(() => ({}));
  if (!j?.ok) return `执行失败：${String(j?.error || "unknown")}`;
  const data: any = j.data;
  if (data && typeof data === "object" && typeof data.text === "string") return String(data.text);
  return JSON.stringify(j.data);
}

function gcSeen(now: number) {
  if (seen.size <= 2000) return;
  for (const [k, v] of seen.entries()) {
    if (v < now) seen.delete(k);
  }
}

function getMessageEnvelope(data: any): any {
  if (data && typeof data === "object") {
    if (data.message || data.sender) return data;
    if (data.event && (data.event.message || data.event.sender)) return data.event;
  }
  return {};
}

async function main() {
  const appId = getEnv("FEISHU_APP_ID");
  const appSecret = getEnv("FEISHU_APP_SECRET");
  if (!appId || !appSecret) throw new Error("missing_feishu_app_credentials");

  const wsClient = new lark.WSClient({
    appId,
    appSecret,
    loggerLevel: lark.LoggerLevel.info,
    domain: lark.Domain.Feishu
  });

  const eventDispatcher = new lark.EventDispatcher({}).register({
    "im.message.receive_v1": async (data: any) => {
      const d = getMessageEnvelope(data);
      const messageId = String(d?.message?.message_id || "");
      const chatId = String(d?.message?.chat_id || "");
      const messageType = String(d?.message?.message_type || "");
      const contentRaw = String(d?.message?.content || "");
      const senderType = String(d?.sender?.sender_type || "");
      if (!messageId || !chatId || senderType === "app") return;

      const now = Date.now();
      const exp = seen.get(messageId) || 0;
      if (exp && now < exp) return;
      seen.set(messageId, now + 5 * 60 * 1000);
      gcSeen(now);

      const text = extractText(messageType, contentRaw);
      console.log("[FeishuWS] recv:", messageType, messageId.slice(0, 8), chatId.slice(0, 4), text ? "text" : "empty");
      if (!text) return;

      setImmediate(async () => {
        try {
          const style = getEnv("FEISHU_STYLE") || "neutral";
          const base = getSkillsBaseUrl(chatId);
          if (shouldLogRoute()) console.log("[FeishuWS] route:", base, chatId.slice(0, 4), messageId.slice(0, 8));
          const rawOut = await invokeSkill(text, chatId);
          const out = rawOut.replace(/@_user_\d+/g, "").trim().slice(0, 5000);
          const nOut = normalizeText(out);
          const nText = normalizeText(text);
          if (nOut === normalizeText(`${style}:${nText}`) || nOut === normalizeText(`${style}: ${nText}`)) return;
          await sendChatText(chatId, out);
          console.log("[FeishuWS] sent:", messageId.slice(0, 8));
        } catch (e) {
          console.error("[FeishuWS] reply_failed:", String((e as any)?.message || e));
        }
      });
    }
  });

  console.log("[FeishuWS] starting...");
  await wsClient.start({ eventDispatcher });
}

main().catch(e => {
  console.error("[FeishuWS] fatal:", String((e as any)?.message || e));
  process.exitCode = 1;
});
