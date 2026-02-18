import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
export class DouyinExtractSkill implements Skill {
  id = "platform:extract:douyin";
  name = "Douyin Extract";
  version = "0.0.1";
  provider: Provider = { id: "douyin", type: "remote" };
  capabilities = ["extract"];
  tags = ["douyin"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = [];
  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    const url = String(params["url"] ?? "");
    const data = {
      id: `dy_item_${Date.now()}`,
      platform: "douyin",
      sourceUrl: url,
      title: "sample",
      text: "sample",
      assets: ["https://example.com/video.mp4"]
    };
    return { ok: true, data };
  }
}
