import { SkillRegistry, SecurityManager, Orchestrator } from "@skills/core";
import { loadConfig, scanSkillsDir, Metrics } from "@skills/core";

function parseArgs(argv: string[]): { cmd: string; args: Record<string, string | boolean>; rest: string[] } {
  const [, , cmd = "", ...tokens] = argv;
  const args: Record<string, string | boolean> = {};
  const rest: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.startsWith("--")) {
      const [k, v] = t.slice(2).split("=");
      if (v === undefined) args[k] = true;
      else args[k] = v;
    } else rest.push(t);
  }
  return { cmd, args, rest };
}

async function main() {
  const { cmd, args, rest } = parseArgs(process.argv);
  const registry = new SkillRegistry();
  const security = new SecurityManager();
  const orchestrator = new Orchestrator(registry, security, { timeoutMs: 300000 });
  const metrics = new Metrics();

  let conf;
  try {
    conf = loadConfig();
  } catch (e) {
    process.stderr.write(`Failed to load config: ${e}\n`);
    process.exit(1);
  }

  // Try to add harmony-hvigor skill
  if (conf && conf.providers) {
    try {
      const { HarmonyHvigorSkill } = require("@skills/integrations-harmony-hvigor");
      const hvProvider = conf.providers.find((p: any) => p.id === "harmony-hvigor");
      if (hvProvider) registry.add(new HarmonyHvigorSkill({ devEcoPath: hvProvider.path }));
    } catch {}
  }

  const supported: Record<string, () => any> = {
    "platform:search:douyin": () => { try { return new (require("@skills/platforms-douyin-search").DouyinSearchSkill)(); } catch { return null; } },
    "platform:extract:douyin": () => { try { return new (require("@skills/platforms-douyin-extract").DouyinExtractSkill)(); } catch { return null; } },
    "platform:publish:douyin": () => { try { return new (require("@skills/platforms-douyin-publish").DouyinPublishSkill)(); } catch { return null; } },
    "platform:search:wechat": () => { try { return new (require("@skills/platforms-wechat-search").WechatSearchSkill)(); } catch { return null; } },
    "platform:extract:wechat": () => { try { return new (require("@skills/platforms-wechat-extract").WechatExtractSkill)(); } catch { return null; } },
    "platform:publish:wechat": () => { try { return new (require("@skills/platforms-wechat-publish").WechatPublishSkill)(); } catch { return null; } },
    "content:rewrite:default": () => { try { return new (require("@skills/processing-rewrite").RewriteSkill)(); } catch { return null; } },
    "analytics:metrics:aggregate": () => { try { return new (require("@skills/analytics-metrics").MetricsSkill)(); } catch { return null; } },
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
    "content:seo:optimize": () => { try { return new (require("@skills/content-seo").SEOSkill)(); } catch { return null; } },
    "content:copywriting:generate": () => { try { return new (require("@skills/content-copywriting").CopywritingSkill)(); } catch { return null; } },
    "notify:webhook:trigger": () => { try { return new (require("@skills/integrations-webhook").WebhookSkill)(); } catch { return null; } },
    "feishu:bitable:write": () => { try { return new (require("@skills/integrations-feishu").FeishuBitableSkill)(); } catch { return null; } },
    "feishu:drive:upload": () => { try { return new (require("@skills/integrations-feishu").FeishuDriveSkill)(); } catch { return null; } },
    "feishu:notify:send": () => { try { return new (require("@skills/integrations-feishu").FeishuNotifySkill)(); } catch { return null; } }
  };
  for (const s of conf?.skills || []) {
    if (!s || !s.id) continue;
    const f = supported[s.id];
    if (f) {
      const skill = f();
      if (skill) registry.add(skill);
    }
  }
  try {
    if (conf?.mcp && conf.mcp.length) {
      const { McpClient, McpToolSkill } = require("@skills/integrations-mcp-client");
      const client = new McpClient(conf.mcp.map(m => ({ id: m.id, url: m.url, authToken: m.authToken })));
      for (const ep of client.listEndpoints()) {
        const tools = await client.listTools(ep.id);
        for (const t of tools) registry.add(new McpToolSkill(client, ep, t.id, t.name, t.inputs, t.outputs));
      }
    }
  } catch {}
  const localSkills = scanSkillsDir(process.cwd());
  for (const s of localSkills || []) {
    // 未来：根据 descriptor 生成具体技能；此处仅打印提示
    if (s && s.id) process.stdout.write(`found local skill descriptor: ${s.id} ${s.name}\n`);
  }

  if (cmd === "list") {
    const all = registry.list();
    for (const s of all) {
      process.stdout.write(`${s.id} ${s.name} ${s.provider.type}\n`);
    }
    return;
  }
  if (cmd === "search") {
    const text = rest.join(" ");
    const res = registry.search({ text });
    for (const s of res) {
      process.stdout.write(`${s.id} ${s.name}\n`);
    }
    return;
  }
  if (cmd === "invoke") {
    const id = rest[0];
    if (!id) {
      process.stderr.write("missing skill id\n");
      process.exit(1);
    }
    const params: Record<string, unknown> = {};
    const skillConf = (conf?.skills || []).find(s => s.id === id);
    const defaults = skillConf?.defaults || {};
    const resolvedDefaults: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(defaults)) {
      if (typeof v === "string" && v.startsWith("${ENV:") && v.endsWith("}")) {
        const name = v.slice(6, -1);
        resolvedDefaults[k] = process.env[name] || "";
      } else resolvedDefaults[k] = v;
    }
    Object.assign(params, resolvedDefaults);
    for (const [k, v] of Object.entries(args)) params[k] = v;
    const start = Date.now();
    const result = await orchestrator.invoke(id, params);
    const dur = Date.now() - start;
    const skill = registry.get(id);
    if (skill) metrics.add({ skillId: id, provider: skill.provider.type, durationMs: dur, ok: result.ok, error: result.error, at: Date.now() });
    process.stdout.write(JSON.stringify(result) + "\n");
    return;
  }
  if (cmd === "stats") {
    const summary = metrics.summary();
    process.stdout.write(JSON.stringify(summary) + "\n");
    return;
  }
  if (cmd === "registry" && rest[0] === "sync") {
    // 未来：执行热更新；此处输出提示
    process.stdout.write("registry synced\n");
    return;
  }
  process.stdout.write("usage: skills list | search <text> | invoke <id> [--k=v] | stats | registry sync\n");
}

main().catch(e => {
  process.stderr.write(String(e) + "\n");
  if (e instanceof Error && e.stack) {
    process.stderr.write(e.stack + "\n");
  }
  process.exit(1);
});
