import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
import { WechatClient } from "@skills/integrations-wechat";
export class WechatPublishSkill implements Skill {
  id = "platform:publish:wechat";
  name = "Wechat Publish";
  version = "0.0.1";
  provider: Provider = { id: "wechat", type: "remote" };
  capabilities = ["publish"];
  tags = ["wechat"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = [];
  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    const appId = String(params["appId"] ?? "");
    const appSecret = String(params["appSecret"] ?? "");
    const article = (params["article"] as Record<string, unknown>) ?? {};
    if (!appId || !appSecret) return { ok: false, error: "invalid_params" };
    const client = new WechatClient(appId, appSecret);
    const token = await client.accessToken();
    const status = "queued";
    return { ok: true, data: { token, article, status } };
  }
}
