import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
import * as https from "https";

export class ChatSkill implements Skill {
  id = "content:chat:default";
  name = "Content Chat";
  version = "0.0.1";
  provider: Provider = { id: "chat", type: "remote" };
  capabilities = ["chat"];
  tags = ["chat", "qa"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = ["network.request"];

  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    try {
      const text = String(params["text"] ?? "");
      const style = String(params["style"] ?? "neutral");
      if (!text) return { ok: false, error: "text parameter is required" };

      const apiKey = process.env.DOUBAO_API_KEY;
      const model = process.env.DOUBAO_MODEL || "doubao-pro-4k";
      if (!apiKey) return { ok: false, error: "DOUBAO_API_KEY not configured" };

      const response = await this.callDoubaoAPI(apiKey, model, text, style);
      return { ok: true, data: { text: response } };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }

  private callDoubaoAPI(apiKey: string, model: string, text: string, style: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const body = JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content: `你是一个中文助手，擅长对话与问答。请用自然口吻回答用户，并避免重复用户原话。风格：${style}`
          },
          { role: "user", content: text }
        ]
      });

      const options = {
        hostname: "ark.cn-beijing.volces.com",
        port: 443,
        path: "/api/v3/chat/completions",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": String(Buffer.byteLength(body)),
          Authorization: `Bearer ${apiKey}`
        }
      };

      const req = https.request(options, (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            const json = JSON.parse(data);
            const content = String(json?.choices?.[0]?.message?.content || "");
            if (content) return resolve(content);
            reject(new Error(`Unexpected API response: ${data}`));
          } catch (err) {
            reject(err);
          }
        });
      });

      req.on("error", reject);
      req.write(body);
      req.end();
    });
  }
}

