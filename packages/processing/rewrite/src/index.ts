import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
export class RewriteSkill implements Skill {
  id = "content:rewrite:default";
  name = "Content Rewrite";
  version = "0.0.1";
  provider: Provider = { id: "rewrite", type: "local" };
  capabilities = ["rewrite"];
  tags = ["rewrite"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = [];
  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    const text = String(params["text"] ?? "");
    const style = String(params["style"] ?? "neutral");
    const out = `${style}:${text}`;
    return { ok: true, data: { text: out } };
  }
}
