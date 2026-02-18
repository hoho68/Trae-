import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
export class MetricsSkill implements Skill {
  id = "analytics:metrics:aggregate";
  name = "Metrics Aggregate";
  version = "0.0.1";
  provider: Provider = { id: "metrics", type: "local" };
  capabilities = ["metrics"];
  tags = ["metrics"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = [];
  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    const events = (params["events"] as Array<Record<string, unknown>>) ?? [];
    const total = events.length;
    return { ok: true, data: { total } };
  }
}
