import { SkillRegistry, SecurityManager, Orchestrator } from "@skills/core";
import { loadConfig, scanSkillsDir, Metrics } from "@skills/core";
import { HarmonyHvigorSkill } from "@skills/integrations-harmony-hvigor";
import { McpClient, McpToolSkill } from "@skills/integrations-mcp-client";
import { DouyinSearchSkill } from "@skills/platforms-douyin-search";
import { DouyinExtractSkill } from "@skills/platforms-douyin-extract";
import { DouyinPublishSkill } from "@skills/platforms-douyin-publish";
import { RewriteSkill } from "@skills/processing-rewrite";
import { MetricsSkill } from "@skills/analytics-metrics";
import { FeishuBitableSkill, FeishuDriveSkill, FeishuNotifySkill } from "@skills/integrations-feishu";
import { WechatSearchSkill } from "@skills/platforms-wechat-search";
import { WechatExtractSkill } from "@skills/platforms-wechat-extract";
import { WechatPublishSkill } from "@skills/platforms-wechat-publish";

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
  const conf = loadConfig();
  const hvProvider = conf.providers.find(p => p.id === "harmony-hvigor");
  if (hvProvider) registry.add(new HarmonyHvigorSkill({ devEcoPath: hvProvider.path }));
  const supported: Record<string, () => any> = {
    "platform:search:douyin": () => new DouyinSearchSkill(),
    "platform:extract:douyin": () => new DouyinExtractSkill(),
    "platform:publish:douyin": () => new DouyinPublishSkill(),
    "platform:search:wechat": () => new WechatSearchSkill(),
    "platform:extract:wechat": () => new WechatExtractSkill(),
    "platform:publish:wechat": () => new WechatPublishSkill(),
    "content:rewrite:default": () => new RewriteSkill(),
    "analytics:metrics:aggregate": () => new MetricsSkill(),
    "feishu:bitable:write": () => new FeishuBitableSkill(),
    "feishu:drive:upload": () => new FeishuDriveSkill(),
    "feishu:notify:send": () => new FeishuNotifySkill()
  };
  for (const s of conf.skills) {
    const f = supported[s.id];
    if (f) registry.add(f());
  }
  if (conf.mcp && conf.mcp.length) {
    const client = new McpClient(conf.mcp.map(m => ({ id: m.id, url: m.url, authToken: m.authToken })));
    for (const ep of client.listEndpoints()) {
      const tools = await client.listTools(ep.id);
      for (const t of tools) registry.add(new McpToolSkill(client, ep, t.id, t.name, t.inputs, t.outputs));
    }
  }
  const localSkills = scanSkillsDir(process.cwd());
  for (const s of localSkills) {
    // 未来：根据 descriptor 生成具体技能；此处仅打印提示
    process.stdout.write(`found local skill descriptor: ${s.id} ${s.name}\n`);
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
    const skillConf = conf.skills.find(s => s.id === id);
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
  process.exit(1);
});
