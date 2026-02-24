import * as http from "http";
import { SkillRegistry, SecurityManager, Orchestrator } from "@skills/core";
import { loadConfig, Metrics } from "@skills/core";
import { URL as NodeURL } from "url";
import * as fs from "fs";
import * as path from "path";
import * as https from "https";

async function bootstrapRegistry(): Promise<{ registry: SkillRegistry; orchestrator: Orchestrator; }> {
  const registry = new SkillRegistry();
  const security = new SecurityManager();
  const orchestrator = new Orchestrator(registry, security, { timeoutMs: 300000 });
  const conf = loadConfig();

  // Try to add harmony-hvigor skill
  if (conf && conf.providers) {
    try {
      const { HarmonyHvigorSkill } = require("@skills/integrations-harmony-hvigor");
      const hvProvider = conf.providers.find((p: any) => p.id === "harmony-hvigor");
      if (hvProvider) registry.add(new HarmonyHvigorSkill({ devEcoPath: hvProvider.path }));
    } catch {}
  }

  const supported: Record<string, () => any> = {
    "content:rewrite:default": () => { try { return new (require("@skills/processing-rewrite").RewriteSkill)(); } catch { return null; } },
    "content:summarize:default": () => { try { return new (require("@skills/processing-summarize").SummarizeSkill)(); } catch { return null; } },
    "content:keyword:extract": () => { try { return new (require("@skills/processing-keyword").KeywordSkill)(); } catch { return null; } },
    "content:sentiment:analyze": () => { try { return new (require("@skills/processing-sentiment").SentimentSkill)(); } catch { return null; } },
    "content:classify:default": () => { try { return new (require("@skills/processing-classify").ClassifySkill)(); } catch { return null; } },
    "data:convert:csv-json": () => { try { return new (require("@skills/data-convert").ConvertSkill)(); } catch { return null; } },
    "data:validate:default": () => { try { return new (require("@skills/data-validate").ValidateSkill)(); } catch { return null; } },
    "data:aggregate:default": () => { try { return new (require("@skills/data-aggregate").AggregateSkill)(); } catch { return null; } },
    "data:report:generate": () => { try { return new (require("@skills/data-report").ReportSkill)(); } catch { return null; } },
    "content:title:generate": () => { try { return new (require("@skills/content-title").TitleSkill)(); } catch { return null; } },
    "content:description:generate": () => { try { return new (require("@skills/content-description").DescriptionSkill)(); } catch { return null; } },
    "content:chat:default": () => {
      try {
        const mod = require("@skills/content-chat");
        return new mod.ChatSkill();
      } catch (e) {
        try {
          const mod = require(path.resolve(__dirname, "../../content/chat/dist"));
          return new mod.ChatSkill();
        } catch (e2) {
          console.log("[SKILL] chat_load_error:", String((e as any)?.message || e), "fallback:", String((e2 as any)?.message || e2));
          return null;
        }
      }
    },
    "content:seo:optimize": () => { try { return new (require("@skills/content-seo").SEOSkill)(); } catch { return null; } },
    "content:copywriting:generate": () => { try { return new (require("@skills/content-copywriting").CopywritingSkill)(); } catch { return null; } },
    "notify:webhook:trigger": () => { try { return new (require("@skills/integrations-webhook").WebhookSkill)(); } catch { return null; } },
    "platform:search:wechat": () => { try { return new (require("@skills/platforms-wechat-search").WechatSearchSkill)(); } catch { return null; } },
    "platform:extract:wechat": () => { try { return new (require("@skills/platforms-wechat-extract").WechatExtractSkill)(); } catch { return null; } },
    "platform:publish:wechat": () => { try { return new (require("@skills/platforms-wechat-publish").WechatPublishSkill)(); } catch { return null; } }
  };

  for (const s of conf?.skills || []) {
    if (!s || !s.id) continue;
    const f = supported[s.id];
    if (f) {
      try {
        const skill = f();
        if (skill) {
          registry.add(skill);
          console.log("[SKILL] Loaded:", s.id);
        } else {
          console.log("[SKILL] Returned null:", s.id);
        }
      } catch (e) {
        console.log("[SKILL] Error loading", s.id, ":", (e as any).message);
      }
    }
  }

  // Try to add MCP client skills
  try {
    if (conf?.mcp && conf.mcp.length) {
      const { McpClient, McpToolSkill } = require("@skills/integrations-mcp-client");
      const client = new McpClient(conf.mcp.map(m => ({ id: m.id, url: m.url, authToken: m.authToken })));
      for (const ep of client.listEndpoints()) {
        const tools = await client.listTools(ep.id);
        for (const t of tools) registry.add(new McpToolSkill(client, ep, t.id, t.name));
      }
    }
  } catch {}

  return { registry, orchestrator };
}

function json(res: http.ServerResponse, code: number, body: unknown) {
  res.statusCode = code;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(body));
}

function getServerAuthToken(): string {
  return String(process.env["SERVER_AUTH_TOKEN"] || process.env["API_AUTH_TOKEN"] || "");
}

function applyCors(req: http.IncomingMessage, res: http.ServerResponse): void {
  const origin = String(req.headers["origin"] || "");
  const allowed = String(process.env["CORS_ORIGINS"] || "*");
  if (allowed === "*" || !allowed) {
    res.setHeader("Access-Control-Allow-Origin", "*");
  } else if (origin) {
    const list = allowed.split(",").map(s => s.trim()).filter(Boolean);
    if (list.includes(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
    }
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

function isAuthorized(req: http.IncomingMessage): boolean {
  const token = getServerAuthToken();
  if (!token) return true;
  if (req.url && (req.url.startsWith("/wechat/callback") || req.url.startsWith("/feishu/callback"))) return true;
  const auth = String(req.headers["authorization"] || "");
  return auth === `Bearer ${token}` || auth === token;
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
  try {
    const conf = loadConfig();
    const skill = (conf?.skills || []).find(s => s.id === "platform:publish:wechat");
    const raw = skill?.defaults?.["token"];
    if (typeof raw === "string" && raw.startsWith("${ENV:") && raw.endsWith("}")) {
      const name = raw.slice(6, -1);
      return String(process.env[name] ?? "");
    }
    return String(raw ?? process.env["WECHAT_TOKEN"] ?? "");
  } catch {
    return process.env["WECHAT_TOKEN"] ?? "";
  }
}

function generateDashboardHTML(skills: any[]): string {
  const lines: string[] = [];
  lines.push('<!DOCTYPE html>');
  lines.push('<html lang="zh-CN">');
  lines.push('<head>');
  lines.push('<meta charset="UTF-8">');
  lines.push('<meta name="viewport" content="width=device-width, initial-scale=1.0">');
  lines.push('<title>技能测试中心 - Trae建设</title>');
  lines.push('<style>');
  lines.push('* { margin: 0; padding: 0; box-sizing: border-box; }');
  lines.push('body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); min-height: 100vh; padding: 20px; }');
  lines.push('.container { max-width: 1400px; margin: 0 auto; background: white; border-radius: 12px; box-shadow: 0 20px 60px rgba(0,0,0,0.3); overflow: hidden; }');
  lines.push('.header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 40px; text-align: center; }');
  lines.push('.header h1 { font-size: 32px; margin-bottom: 10px; }');
  lines.push('.header p { font-size: 16px; opacity: 0.9; }');
  lines.push('.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 20px; padding: 20px 40px; background: #f5f7fa; border-bottom: 1px solid #e0e6ed; }');
  lines.push('.stat { text-align: center; }');
  lines.push('.stat-number { font-size: 28px; font-weight: bold; color: #667eea; }');
  lines.push('.stat-label { font-size: 12px; color: #909399; margin-top: 5px; }');
  lines.push('.content { padding: 40px; }');
  lines.push('.category { margin-bottom: 40px; }');
  lines.push('.category-title { font-size: 20px; font-weight: bold; color: #333; margin-bottom: 20px; padding-bottom: 10px; border-bottom: 3px solid #667eea; }');
  lines.push('.skills-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 20px; }');
  lines.push('.skill-card { border: 1px solid #e0e6ed; border-radius: 8px; padding: 20px; background: #fafbfc; transition: all 0.3s ease; }');
  lines.push('.skill-card:hover { border-color: #667eea; box-shadow: 0 5px 15px rgba(102, 126, 234, 0.1); transform: translateY(-2px); }');
  lines.push('.skill-id { font-family: "Monaco", "Courier New", monospace; font-size: 13px; color: #667eea; font-weight: bold; margin-bottom: 8px; }');
  lines.push('.skill-name { font-size: 16px; font-weight: bold; color: #333; margin-bottom: 10px; }');
  lines.push('.skill-info { font-size: 12px; color: #909399; margin-bottom: 12px; }');
  lines.push('.skill-tags { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 15px; }');
  lines.push('.tag { display: inline-block; background: #e6f7ff; color: #1890ff; padding: 2px 10px; border-radius: 12px; font-size: 11px; }');
  lines.push('.skill-actions { display: flex; gap: 10px; }');
  lines.push('.btn { flex: 1; padding: 8px 16px; border: none; border-radius: 6px; font-size: 12px; cursor: pointer; transition: all 0.3s ease; font-weight: 500; }');
  lines.push('.btn-primary { background: #667eea; color: white; }');
  lines.push('.btn-primary:hover { background: #5568d3; }');
  lines.push('.btn-secondary { background: #f0f0f0; color: #333; }');
  lines.push('.btn-secondary:hover { background: #e0e0e0; }');
  lines.push('.modal { display: none; position: fixed; z-index: 1000; left: 0; top: 0; width: 100%; height: 100%; background-color: rgba(0,0,0,0.5); }');
  lines.push('.modal.show { display: flex; align-items: center; justify-content: center; }');
  lines.push('.modal-content { background: white; border-radius: 12px; max-width: 600px; width: 90%; max-height: 80vh; overflow-y: auto; box-shadow: 0 20px 60px rgba(0,0,0,0.3); }');
  lines.push('.modal-header { background: #667eea; color: white; padding: 20px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #f0f0f0; }');
  lines.push('.modal-close { background: none; border: none; color: white; font-size: 24px; cursor: pointer; }');
  lines.push('.modal-body { padding: 20px; }');
  lines.push('.form-group { margin-bottom: 20px; }');
  lines.push('.form-group label { display: block; font-weight: bold; margin-bottom: 8px; color: #333; }');
  lines.push('.form-group input, .form-group textarea { width: 100%; padding: 10px; border: 1px solid #e0e6ed; border-radius: 6px; font-family: inherit; font-size: 14px; }');
  lines.push('.form-group textarea { min-height: 80px; resize: vertical; }');
  lines.push('.result { background: #f5f7fa; border-left: 3px solid #667eea; padding: 15px; border-radius: 6px; margin-top: 20px; font-family: "Monaco", "Courier New", monospace; font-size: 12px; max-height: 300px; overflow-y: auto; }');
  lines.push('.result.success { border-left-color: #52c41a; background: #f6ffed; }');
  lines.push('.result.error { border-left-color: #f5222d; background: #fff1f0; }');
  lines.push('</style>');
  lines.push('</head>');
  lines.push('<body>');
  lines.push('<div class="container">');
  lines.push('<div class="header">');
  lines.push('<h1>🚀 技能测试中心</h1>');
  lines.push('<p>Trae建设 AI 技能调试平台</p>');
  lines.push('</div>');
  lines.push('<div class="stats">');
  lines.push('<div class="stat"><div class="stat-number">' + skills.length + '</div><div class="stat-label">可用技能</div></div>');
  lines.push('<div class="stat"><div class="stat-number">' + skills.filter((s: any) => s.provider === 'local').length + '</div><div class="stat-label">本地技能</div></div>');
  lines.push('<div class="stat"><div class="stat-number">' + skills.filter((s: any) => s.provider !== 'local').length + '</div><div class="stat-label">API技能</div></div>');
  lines.push('</div>');
  lines.push('<div class="content">');

  // 按类别分组
  const categories: Record<string, any[]> = {
    "文本处理": [],
    "数据处理": [],
    "内容生成": [],
    "集成": [],
    "其他": []
  };

  for (const skill of skills) {
    const tags = skill.tags || [];
    if (tags.includes("text-processing") || skill.id.startsWith("content:summarize") || skill.id.startsWith("content:keyword") || skill.id.startsWith("content:sentiment") || skill.id.startsWith("content:classify")) {
      categories["文本处理"].push(skill);
    } else if (tags.includes("data-processing") || skill.id.startsWith("data:")) {
      categories["数据处理"].push(skill);
    } else if (tags.includes("content-generation") || skill.id.startsWith("content:title") || skill.id.startsWith("content:description") || skill.id.startsWith("content:seo") || skill.id.startsWith("content:copywriting")) {
      categories["内容生成"].push(skill);
    } else if (tags.includes("integration") || skill.id.startsWith("notify:") || skill.id.startsWith("platform:")) {
      categories["集成"].push(skill);
    } else {
      categories["其他"].push(skill);
    }
  }

  for (const [categoryName, categorySkills] of Object.entries(categories)) {
    if (categorySkills.length === 0) continue;
    lines.push('<div class="category">');
    lines.push('<h2 class="category-title">' + categoryName + '</h2>');
    lines.push('<div class="skills-grid">');
    for (const skill of categorySkills) {
      lines.push('<div class="skill-card">');
      lines.push('<div class="skill-id">' + skill.id + '</div>');
      lines.push('<div class="skill-name">' + skill.name + '</div>');
      lines.push('<div class="skill-info">v' + skill.version + ' | ' + skill.provider + '</div>');
      if (skill.tags && skill.tags.length > 0) {
        lines.push('<div class="skill-tags">');
        for (const tag of skill.tags) {
          lines.push('<span class="tag">' + tag + '</span>');
        }
        lines.push('</div>');
      }
      lines.push('<div class="skill-actions">');
      lines.push('<button class="btn btn-primary" onclick="openTestModal(\'' + skill.id + '\', \'' + skill.name + '\')">测试</button>');
      lines.push('<button class="btn btn-secondary" onclick="copyToClipboard(\'' + skill.id + '\')">复制</button>');
      lines.push('</div>');
      lines.push('</div>');
    }
    lines.push('</div>');
    lines.push('</div>');
  }

  lines.push('</div>');
  lines.push('</div>');
  lines.push('<div id="testModal" class="modal">');
  lines.push('<div class="modal-content">');
  lines.push('<div class="modal-header">');
  lines.push('<h2 id="modalTitle"></h2>');
  lines.push('<button class="modal-close" onclick="closeTestModal()">&times;</button>');
  lines.push('</div>');
  lines.push('<div class="modal-body">');
  lines.push('<form id="testForm">');
  lines.push('<div class="form-group">');
  lines.push('<label for="paramsInput">参数 (JSON格式)</label>');
  lines.push('<textarea id="paramsInput">{}</textarea>');
  lines.push('</div>');
  lines.push('<div style="display: flex; gap: 10px;">');
  lines.push('<button type="button" class="btn btn-primary" onclick="testSkill()" style="flex: 1;">执行</button>');
  lines.push('<button type="button" class="btn btn-secondary" onclick="closeTestModal()" style="flex: 1;">关闭</button>');
  lines.push('</div>');
  lines.push('<div id="resultContainer"></div>');
  lines.push('</form>');
  lines.push('</div>');
  lines.push('</div>');
  lines.push('</div>');
  lines.push('<script>');
  lines.push('let currentSkillId = "";');
  lines.push('function openTestModal(skillId, skillName) { currentSkillId = skillId; document.getElementById("modalTitle").textContent = "测试: " + skillName; document.getElementById("paramsInput").value = "{}"; document.getElementById("resultContainer").innerHTML = ""; document.getElementById("testModal").classList.add("show"); }');
  lines.push('function closeTestModal() { document.getElementById("testModal").classList.remove("show"); }');
  lines.push('function copyToClipboard(text) { navigator.clipboard.writeText(text).then(() => alert("已复制: " + text)); }');
  lines.push('async function testSkill() { const paramsText = document.getElementById("paramsInput").value.trim(); let params = {}; try { params = paramsText ? JSON.parse(paramsText) : {}; } catch (e) { document.getElementById("resultContainer").innerHTML = "<div class=\"result error\" style=\"margin-top: 20px;\">参数格式错误: " + e.message + "</div>"; return; } const resultContainer = document.getElementById("resultContainer"); resultContainer.innerHTML = "<div style=\"margin-top: 20px;\">正在执行...</div>"; try { const response = await fetch("/invoke", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: currentSkillId, params }) }); const result = await response.json(); const isSuccess = result.ok === true; let html = "<div class=\"result " + (isSuccess ? "success" : "error") + "\" style=\"margin-top: 20px;\">"; html += "<strong>" + (isSuccess ? "✅ 成功" : "❌ 失败") + "</strong><br/>"; html += "<pre>" + JSON.stringify(result, null, 2) + "</pre>"; html += "</div>"; resultContainer.innerHTML = html; } catch (e) { document.getElementById("resultContainer").innerHTML = "<div class=\"result error\" style=\"margin-top: 20px;\">请求失败: " + e.message + "</div>"; } }');
  lines.push('window.onclick = function(event) { const modal = document.getElementById("testModal"); if (event.target == modal) { closeTestModal(); } }');
  lines.push('</script>');
  lines.push('</body>');
  lines.push('</html>');

  return lines.join('\n');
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
  const feishuTokenCache: { token: string; expMs: number } = { token: "", expMs: 0 };
  const getFeishuVerificationToken = () => String(process.env["FEISHU_VERIFICATION_TOKEN"] || "");
  const getFeishuTenantAccessToken = async (): Promise<string> => {
    const appId = String(process.env["FEISHU_APP_ID"] || "");
    const appSecret = String(process.env["FEISHU_APP_SECRET"] || "");
    if (!appId || !appSecret) throw new Error("missing_feishu_app_credentials");
    const now = Date.now();
    if (feishuTokenCache.token && now < feishuTokenCache.expMs - 60000) return feishuTokenCache.token;
    const r = await fetch("https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ app_id: appId, app_secret: appSecret })
    });
    const j: any = await r.json().catch(() => ({}));
    const token = String(j?.tenant_access_token || "");
    const expire = Number(j?.expire || 0);
    if (!token || !expire) throw new Error("feishu_token_error");
    feishuTokenCache.token = token;
    feishuTokenCache.expMs = now + expire * 1000;
    return token;
  };
  const feishuSeen: Map<string, number> = new Map();
  const feishuDisableHttpCallback = () => String(process.env["FEISHU_DISABLE_HTTP_CALLBACK"] || "false").trim().toLowerCase() === "true";
  const feishuExtractText = (messageType: string, contentRaw: string): string => {
    try {
      const obj: any = JSON.parse(contentRaw || "{}");
      if (messageType === "text") return String(obj?.text || "").replace(/@_user_\d+/g, "").replace(/\s+/g, " ").trim();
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
        return parts.join("").replace(/@_user_\d+/g, "").replace(/\s+/g, " ").trim();
      }
      return "";
    } catch {
      return "";
    }
  };
  const feishuSendTextToChat = async (chatId: string, text: string): Promise<void> => {
    const token = await getFeishuTenantAccessToken();
    const u = "https://open.feishu.cn/open-apis/im/v1/messages?receive_id_type=chat_id";
    const r = await fetch(u, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ receive_id: chatId, msg_type: "text", content: JSON.stringify({ text }) })
    });
    if (!r.ok) {
      const t = await r.text().catch(() => "");
      throw new Error(`feishu_send_http_${r.status}:${t}`);
    }
    const j: any = await r.json().catch(() => ({}));
    if (typeof j?.code === "number" && j.code !== 0) throw new Error(`feishu_send_code_${j.code}:${String(j.msg || "")}`);
  };
  const feishuReplyText = async (messageId: string, text: string): Promise<void> => {
    const token = await getFeishuTenantAccessToken();
    const r = await fetch(`https://open.feishu.cn/open-apis/im/v1/messages/${encodeURIComponent(messageId)}/reply`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ msg_type: "text", content: JSON.stringify({ text }) })
    });
    if (!r.ok) {
      const t = await r.text().catch(() => "");
      throw new Error(`feishu_reply_http_${r.status}:${t}`);
    }
    const j: any = await r.json().catch(() => ({}));
    if (typeof j?.code === "number" && j.code !== 0) throw new Error(`feishu_reply_code_${j.code}:${String(j.msg || "")}`);
  };
  const server = http.createServer(async (req, res) => {
    applyCors(req, res);
    if (req.method === "OPTIONS") {
      res.statusCode = 204;
      return res.end();
    }
    if (!req.url) return json(res, 404, { error: "not_found" });
    if (!isAuthorized(req)) return json(res, 401, { error: "unauthorized" });
    if (req.method === "POST" && req.url.startsWith("/feishu/callback")) {
      const body = await readBody(req);
      const expect = getFeishuVerificationToken();
      const got = String(body?.token || body?.header?.token || "");
      if (expect && got !== expect) return json(res, 403, { error: "invalid_feishu_token" });
      if (body?.encrypt) return json(res, 400, { error: "encrypted_not_supported" });
      if (body?.type === "url_verification" && body?.challenge) return json(res, 200, { challenge: body.challenge });
      if (feishuDisableHttpCallback()) return json(res, 200, { ok: true });
      const eventType = String(body?.header?.event_type || "");
      if (body?.type === "event_callback" && eventType === "im.message.receive_v1") {
        const messageId = String(body?.event?.message?.message_id || "");
        const chatId = String(body?.event?.message?.chat_id || "");
        const messageType = String(body?.event?.message?.message_type || "");
        const contentRaw = String(body?.event?.message?.content || "");
        const senderType = String(body?.event?.sender?.sender_type || "");
        if (!messageId || !chatId || senderType === "app") return json(res, 200, { ok: true });
        const now = Date.now();
        const exp = feishuSeen.get(messageId) || 0;
        if (exp && now < exp) return json(res, 200, { ok: true });
        feishuSeen.set(messageId, now + 5 * 60 * 1000);
        if (feishuSeen.size > 2000) {
          for (const [k, v] of feishuSeen.entries()) {
            if (v < now) feishuSeen.delete(k);
          }
        }
        const text = feishuExtractText(messageType, contentRaw);
        console.log("[Feishu] recv:", messageType, messageId, chatId ? chatId.slice(0, 4) : "none", text ? "text" : "empty");
        if (!text) return json(res, 200, { ok: true });
        json(res, 200, { ok: true });
        setImmediate(async () => {
          try {
            const skillId = String(process.env["FEISHU_DEFAULT_SKILL"] || "content:rewrite:default");
            const style = String(process.env["FEISHU_STYLE"] || "neutral");
            const result = await orchestrator.invoke(skillId, { text, style });
            let reply = "";
            if (result.ok) {
              const data: any = result.data;
              if (data && typeof data === "object" && typeof data.text === "string") reply = String(data.text);
              else reply = JSON.stringify(result.data);
            } else {
              reply = `执行失败：${result.error || "unknown"}`;
            }
            const out = reply.slice(0, 5000);
            if (chatId && chatId.startsWith("oc_")) {
              try {
                await feishuSendTextToChat(chatId, out);
                return;
              } catch (e) {
                const msg = String((e as any)?.message || e);
                console.error("[Feishu] send_failed:", msg);
              }
            }
            await feishuReplyText(messageId, out);
          } catch (e) {
            console.error("[Feishu] reply_failed:", String((e as any)?.message || e));
          }
        });
        return;
      }
      return json(res, 200, { ok: true });
    }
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
      let ok = false;
      try {
        const { WechatClient } = require("@skills/integrations-wechat");
        ok = !!token && WechatClient.verifySignature(token, timestamp, nonce, signature);
      } catch {}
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
      const list = registry.list().map(s => ({ id: s.id, name: s.name, version: s.version, provider: s.provider.type, tags: s.tags, capabilities: s.capabilities }));
      return json(res, 200, list);
    }
    if (req.url === "/debug") {
      return json(res, 200, { ok: true, message: "Debug works" });
    }
    if (req.method === "GET" && req.url.startsWith("/debug")) {
      return json(res, 200, { debug: "debug endpoint works", url: req.url, method: req.method });
    }
    if (req.method === "GET" && req.url.startsWith("/ui")) {
      return json(res, 200, { ok: true, message: "UI endpoint works" });
    }
    if (req.method === "GET" && req.url.startsWith("/dashboard")) {
      const skills = registry.list().map(s => ({
        id: s.id,
        name: s.name,
        version: s.version,
        provider: s.provider.type,
        tags: s.tags,
        capabilities: s.capabilities
      }));
      const html = generateDashboardHTML(skills);
      res.statusCode = 200;
      res.setHeader("content-type", "text/html; charset=utf-8");
      res.end(html);
      return;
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

startServer(Number(process.env["SKILLS_PORT"] || 7788));
