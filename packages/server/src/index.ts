import * as http from "http";
import { SkillRegistry, SecurityManager, Orchestrator } from "@skills/core";
import { loadConfig, Metrics } from "@skills/core";
import { HarmonyHvigorSkill } from "@skills/integrations-harmony-hvigor";
import { McpClient, McpToolSkill } from "@skills/integrations-mcp-client";
import { WechatClient } from "@skills/integrations-wechat";
import { URL as NodeURL } from "url";
import { RewriteSkill } from "@skills/processing-rewrite";
import { WechatSearchSkill } from "@skills/platforms-wechat-search";
import { WechatExtractSkill } from "@skills/platforms-wechat-extract";
import { WechatPublishSkill } from "@skills/platforms-wechat-publish";
import * as fs from "fs";
import * as path from "path";
import * as https from "https";

async function bootstrapRegistry(): Promise<{ registry: SkillRegistry; orchestrator: Orchestrator; }> {
  const registry = new SkillRegistry();
  const security = new SecurityManager();
  const orchestrator = new Orchestrator(registry, security, { timeoutMs: 300000 });
  const conf = loadConfig();
  const hvProvider = conf.providers.find(p => p.id === "harmony-hvigor");
  if (hvProvider) registry.add(new HarmonyHvigorSkill({ devEcoPath: hvProvider.path }));
  const wxSearch = conf.skills.find(s => s.id === "platform:search:wechat");
  const wxExtract = conf.skills.find(s => s.id === "platform:extract:wechat");
  const wxPublish = conf.skills.find(s => s.id === "platform:publish:wechat");
  if (wxSearch || wxExtract || wxPublish) {
    const rewriteSkillConf = conf.skills.find(s => s.id === "content:rewrite:default");
    if (rewriteSkillConf) registry.add(new RewriteSkill());
    if (wxSearch) registry.add(new WechatSearchSkill());
    if (wxExtract) registry.add(new WechatExtractSkill());
    if (wxPublish) registry.add(new WechatPublishSkill());
  }
  if (conf.mcp && conf.mcp.length) {
    const client = new McpClient(conf.mcp.map(m => ({ id: m.id, url: m.url, authToken: m.authToken })));
    for (const ep of client.listEndpoints()) {
      const tools = await client.listTools(ep.id);
      for (const t of tools) registry.add(new McpToolSkill(client, ep, t.id, t.name));
    }
  }
  return { registry, orchestrator };
}

function json(res: http.ServerResponse, code: number, body: unknown) {
  res.statusCode = code;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(body));
}

function readBody(req: http.IncomingMessage): Promise<any> {
  return new Promise(resolve => {
    let buf = "";
    req.on("data", d => buf += d.toString());
    req.on("end", () => {
      try { resolve(JSON.parse(buf || "{}")); }
      catch { resolve({}); }
    });
  });
}

function readText(req: http.IncomingMessage): Promise<string> {
  return new Promise(resolve => {
    let buf = "";
    req.on("data", d => buf += d.toString());
    req.on("end", () => resolve(buf || ""));
  });
}

function getWechatToken(): string {
  const conf = loadConfig();
  const skill = conf.skills.find(s => s.id === "platform:publish:wechat");
  const raw = skill?.defaults?.["token"];
  if (typeof raw === "string" && raw.startsWith("${ENV:") && raw.endsWith("}")) {
    const name = raw.slice(6, -1);
    return String(process.env[name] ?? "");
  }
  return String(raw ?? process.env["WECHAT_TOKEN"] ?? "");
}

async function startServer(port = 7788) {
  const { registry, orchestrator } = await bootstrapRegistry();
  const metrics = new Metrics();
  const rulesPath = path.join(process.cwd(), "configs", "wechat.rules.json");
  const eventsPath = path.join(process.cwd(), "configs", "wechat.events.json");
  const store: any[] = [];
  const writeFilePath = process.env["WECHAT_STORE_FILE"] || "";
  const pushRecord = (r: any) => {
    store.push(r);
    if (store.length > 1000) store.shift();
    if (writeFilePath) {
      try { fs.appendFileSync(writeFilePath, JSON.stringify(r) + "\n"); } catch {}
    }
  };
  const notifyFeishu = (r: any) => {
    const hook = process.env["FEISHU_BOT_WEBHOOK"] || "";
    const enable = String(process.env["ENABLE_FEISHU_NOTIFY"] || "false") === "true";
    if (!hook || !enable) return;
    try {
      console.log("[Notify] Sending to:", hook);
      const u = new NodeURL(hook);
      const body = JSON.stringify({ msg_type: "text", content: { text: `[${r.type}] ${r.title || r.query || r.url || ""}\n${(r.links && r.links[0]) || r.sourceUrl || ""}` } });
      const opts = { hostname: u.hostname, port: u.port || (u.protocol === "https:" ? 443 : 80), path: u.pathname + (u.search || ""), method: "POST", headers: { "content-type": "application/json", "content-length": Buffer.byteLength(body) } };
      const req = (u.protocol === "https:" ? https : http).request(opts as any, res => { res.on("data", () => {}); });
      req.on("error", (e) => { console.error("[Notify] Error:", e); });
      req.write(body);
      req.end();
    } catch (e) { console.error("[Notify] Exception:", e); }
  };
  const loadRules = () => {
    try {
      const raw = fs.readFileSync(rulesPath, "utf-8");
      return JSON.parse(raw);
    } catch {
      return { default: { style: "wechat", template: "{{text}}" }, rules: [] };
    }
  };
  const loadEvents = () => {
    try {
      const raw = fs.readFileSync(eventsPath, "utf-8");
      return JSON.parse(raw);
    } catch {
      return { welcome: { template: "欢迎关注" }, menu: {} };
    }
  };
  const server = http.createServer(async (req, res) => {
    if (!req.url) return json(res, 404, { error: "not_found" });
    if (req.method === "GET" && req.url.startsWith("/wechat/admin")) {
      const u = new NodeURL(req.url, "http://localhost");
      const q = String(u.searchParams.get("q") ?? "");
      const type = String(u.searchParams.get("type") ?? "");
      const user = String(u.searchParams.get("user") ?? "");
      const filtered = store.filter(r =>
        (!q || JSON.stringify(r).includes(q)) &&
        (!type || r.type === type) &&
        (!user || r.user === user)
      ).slice(-100).reverse();
      const rows = filtered.map(r =>
        `<tr><td>${r.type}</td><td>${r.title || r.query || r.url || ""}</td><td>${(r.links && r.links[0]) || r.sourceUrl || ""}</td><td>${r.user || ""}</td><td>${new Date(r.ts).toLocaleString()}</td></tr>`
      ).join("");
      res.statusCode = 200;
      res.setHeader("content-type", "text/html; charset=utf-8");
      res.end(`<!doctype html><html><head><title>Wechat Admin</title></head><body><h1>结果管理</h1><form><input name="q" value="${q}" placeholder="搜索"/><input name="type" value="${type}" placeholder="类型"/><input name="user" value="${user}" placeholder="用户"/><button>筛选</button></form><table border="1" cellpadding="6"><tr><th>类型</th><th>标题/查询</th><th>链接</th><th>用户</th><th>时间</th></tr>${rows}</table></body></html>`);
      return;
    }
    if (req.url.startsWith("/wechat/callback")) {
      const token = getWechatToken();
      const u = new NodeURL(req.url, "http://localhost");
      const signature = String(u.searchParams.get("signature") ?? "");
      const timestamp = String(u.searchParams.get("timestamp") ?? "");
      const nonce = String(u.searchParams.get("nonce") ?? "");
      const ok = !!token && WechatClient.verifySignature(token, timestamp, nonce, signature);
      if (req.method === "GET") {
        const echostr = String(u.searchParams.get("echostr") ?? "");
        if (ok) return res.end(echostr || "");
        return json(res, 403, { error: "invalid_signature" });
      }
      if (req.method === "POST") {
        const xml = await readText(req);
        const start = Date.now();
        metrics.add({ skillId: "wechat:callback", provider: "remote", durationMs: Date.now() - start, ok, error: ok ? undefined : "invalid_signature", at: Date.now() });
        if (!ok) return json(res, 403, { error: "invalid_signature" });
        const take = (n: string) => {
          const re = new RegExp(`<${n}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?<\\/${n}>`, "i");
          const m = xml.match(re);
          if (m && m[1] !== undefined) return m[1];
          return "";
        };
        const from = take("FromUserName");
        const to = take("ToUserName");
        const msgType = take("MsgType").toLowerCase();
        const content = take("Content");
        if (msgType === "event") {
          const ev = take("Event").toLowerCase();
          const evKey = take("EventKey");
          const evCfg = loadEvents();
          let reply = "";
          if (ev === "subscribe") {
            reply = String(evCfg.welcome?.template ?? "欢迎关注");
          } else if (ev === "click" && evKey) {
            const m = evCfg.menu?.[evKey];
            if (m && m.type === "reply") reply = String(m.template ?? "");
          }
          if (reply) {
            const now = Math.floor(Date.now() / 1000);
            const out =
              `<xml>` +
              `<ToUserName><![CDATA[${from}]]></ToUserName>` +
              `<FromUserName><![CDATA[${to}]]></FromUserName>` +
              `<CreateTime>${now}</CreateTime>` +
              `<MsgType><![CDATA[text]]></MsgType>` +
              `<Content><![CDATA[${reply}]]></Content>` +
              `</xml>`;
            res.statusCode = 200;
            res.setHeader("content-type", "text/xml");
            res.end(out);
            return;
          }
          res.end("success");
          return;
        }
        if (msgType === "text" && content) {
          const cfg = loadRules();
          const rs: Array<any> = Array.isArray(cfg.rules) ? cfg.rules : [];
          let replyText = content;
          let done = false;
          let record: any = null;
          for (const rule of rs) {
            const re = new RegExp(rule.pattern, "i");
            const m = content.match(re);
            if (!m) continue;
            if (rule.action === "search") {
              try {
                const q = String(m[1] || "").trim();
              const r = await orchestrator.invoke("platform:search:wechat", { q, limit: 3, source: "real" });
                if (r.ok && r.data && Array.isArray(r.data["items"])) {
                  const items = r.data["items"].slice(0, 3);
                  const list = items.map((it: any, i: number) => `${i + 1}. ${it.title || it.url}\n${it.url}`).join("\n");
                  const auto = String(process.env["WECHAT_SEARCH_AUTO_EXTRACT"] || "true") === "true";
                  if (auto && items.length) {
                    try {
                      const top = String(items[0].url);
                      const er = await orchestrator.invoke("platform:extract:wechat", { url: top });
                      if (er.ok && er.data) {
                        const title = String(er.data["title"] ?? "");
                        const text = String(er.data["text"] ?? "");
                        if (title === "无法提取" || title === "Untitled" || (!title && !text)) {
                          replyText = String(rule.template || "{{items}}").replace("{{items}}", list);
                          done = true;
                          record = { id: `rec_${Date.now()}`, type: "search", query: q, links: items.map((it: any) => it.url), output: list, user: from, ts: Date.now() };
                        } else {
                          const summary = (title ? `${title}\n` : "") + (text ? `${text.slice(0, 400)}\n` : "") + top + (items.length > 1 ? `\n\n更多结果：\n${list}` : "");
                          replyText = summary;
                          done = true;
                          record = { id: `rec_${Date.now()}`, type: "search+extract", query: q, title, text, links: items.map((it: any) => it.url), sourceUrl: String(er.data["sourceUrl"] ?? top), user: from, ts: Date.now() };
                        }
                      } else {
                        replyText = String(rule.template || "{{items}}").replace("{{items}}", list);
                        done = true;
                        record = { id: `rec_${Date.now()}`, type: "search", query: q, links: items.map((it: any) => it.url), output: list, user: from, ts: Date.now() };
                      }
                    } catch {
                      replyText = String(rule.template || "{{items}}").replace("{{items}}", list);
                      done = true;
                      record = { id: `rec_${Date.now()}`, type: "search", query: q, links: items.map((it: any) => it.url), output: list, user: from, ts: Date.now() };
                    }
                  } else {
                    replyText = String(rule.template || "{{items}}").replace("{{items}}", list);
                    done = true;
                    record = { id: `rec_${Date.now()}`, type: "search", query: q, links: items.map((it: any) => it.url), output: list, user: from, ts: Date.now() };
                  }
                }
              } catch {}
            } else if (rule.action === "extract") {
              try {
                const urlX = String(m[1] || "").trim();
                const r = await orchestrator.invoke("platform:extract:wechat", { url: urlX });
                if (r.ok && r.data) {
                  const title = String(r.data["title"] ?? "");
                  const text = String(r.data["text"] ?? "");
                  replyText = String(rule.template || "{{title}}\\n{{text}}").replace("{{title}}", title).replace("{{text}}", text);
                  done = true;
                  record = { id: `rec_${Date.now()}`, type: "extract", url: urlX, title, text, sourceUrl: String(r.data["sourceUrl"] ?? urlX), user: from, ts: Date.now(), links: [String(r.data["sourceUrl"] ?? urlX)] };
                }
              } catch {}
            } else if (rule.action === "publish") {
              try {
                const title = String(m[1] || "").trim();
                const text = String(m[2] || "").trim();
                const r = await orchestrator.invoke("platform:publish:wechat", { article: { title, text } });
                if (r.ok) {
                  replyText = String(rule.template || "已排队：{{title}}").replace("{{title}}", title);
                  done = true;
                  record = { id: `rec_${Date.now()}`, type: "publish", title, text, status: "queued", user: from, ts: Date.now() };
                }
              } catch {}
            }
            if (done) break;
          }
          if (!done) {
            const hasRewrite = !!registry.get("content:rewrite:default");
            if (hasRewrite) {
              try {
                const style = String(cfg.default?.style ?? "wechat");
                const r = await orchestrator.invoke("content:rewrite:default", { text: content, style });
                if (r.ok && r.data && typeof r.data["text"] === "string") {
                  const tpl = String(cfg.default?.template ?? "{{text}}");
                  replyText = tpl.replace("{{text}}", String(r.data["text"]));
                }
              } catch {}
            }
          }
          if (record) { pushRecord(record); notifyFeishu(record); }
          const now = Math.floor(Date.now() / 1000);
          const out =
            `<xml>` +
            `<ToUserName><![CDATA[${from}]]></ToUserName>` +
            `<FromUserName><![CDATA[${to}]]></FromUserName>` +
            `<CreateTime>${now}</CreateTime>` +
            `<MsgType><![CDATA[text]]></MsgType>` +
            `<Content><![CDATA[${replyText}]]></Content>` +
            `</xml>`;
          res.statusCode = 200;
          res.setHeader("content-type", "text/xml");
          res.end(out);
          return;
        }
        res.end("success");
        return;
      }
    }
    if (req.method === "GET" && req.url.startsWith("/skills")) {
      const list = registry.list().map(s => ({ id: s.id, name: s.name, provider: s.provider.type, tags: s.tags }));
      return json(res, 200, list);
    }
    if (req.method === "GET" && req.url.startsWith("/wechat/history")) {
      const u = new NodeURL(req.url, "http://localhost");
      const q = String(u.searchParams.get("q") ?? "");
      const type = String(u.searchParams.get("type") ?? "");
      const user = String(u.searchParams.get("user") ?? "");
      const offset = Number(u.searchParams.get("offset") ?? "0");
      const limit = Number(u.searchParams.get("limit") ?? "100");
      const filtered = store.filter(r =>
        (!q || JSON.stringify(r).includes(q)) &&
        (!type || r.type === type) &&
        (!user || r.user === user)
      );
      const page = filtered.slice(offset, offset + limit);
      return json(res, 200, { total: filtered.length, items: page });
    }
    if (req.method === "GET" && req.url.startsWith("/wechat/item/")) {
      const id = req.url.split("/").pop() || "";
      const found = store.find(r => r.id === id);
      if (!found) return json(res, 404, { error: "not_found" });
      return json(res, 200, found);
    }
    if (req.method === "POST" && req.url.startsWith("/wechat/notify/feishu")) {
      const body = await readBody(req);
      const id = String(body.id || "");
      const found = store.find(r => r.id === id);
      if (!found) return json(res, 404, { error: "not_found" });
      notifyFeishu(found);
      return json(res, 200, { ok: true });
    }
    if (req.method === "POST" && req.url.startsWith("/invoke")) {
      const body = await readBody(req);
      const id = body.id;
      const params = body.params || {};
      if (!id) return json(res, 400, { error: "missing_id" });
      const start = Date.now();
      const result = await orchestrator.invoke(id, params);
      const dur = Date.now() - start;
      const skill = registry.get(id);
      if (skill) metrics.add({ skillId: id, provider: skill.provider.type, durationMs: dur, ok: result.ok, error: result.error, at: Date.now() });
      return json(res, result.ok ? 200 : 500, result);
    }
    if (req.method === "GET" && req.url.startsWith("/metrics")) {
      return json(res, 200, metrics.summary());
    }
    return json(res, 404, { error: "not_found" });
  });
  server.listen(port);
}

startServer();
