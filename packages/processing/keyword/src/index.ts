import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
import * as https from "https";

export class KeywordSkill implements Skill {
  id = "content:keyword:extract";
  name = "Keyword Extract";
  version = "0.0.1";
  provider: Provider = { id: "keyword", type: "remote" };
  capabilities = ["extract"];
  tags = ["keyword", "text-processing"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = ["network.request"];

  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    try {
      const text = String(params["text"] ?? "");
      if (!text) {
        return { ok: false, error: "text parameter is required" };
      }

      const apiKey = process.env.DOUBAO_API_KEY;
      const model = process.env.DOUBAO_MODEL || "doubao-pro-4k";

      if (!apiKey) {
        return { ok: false, error: "DOUBAO_API_KEY not configured" };
      }

      const response = await this.callDoubaoAPI(apiKey, model, text);
      const keywords = response.split("，").map(k => k.trim()).filter(k => k);
      return { ok: true, data: { keywords } };
    } catch (error) {
      return { ok: false, error: String(error) };
    }
  }

  private callDoubaoAPI(apiKey: string, model: string, text: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const body = JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content: "提取文本中的关键词，用逗号分隔输出"
          },
          {
            role: "user",
            content: text
          }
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
          "Authorization": `Bearer ${apiKey}`
        }
      };

      const req = https.request(options, (res) => {
        let data = "";
        res.on("data", chunk => {
          data += chunk;
        });
        res.on("end", () => {
          try {
            const json = JSON.parse(data);
            if (json.choices && json.choices[0] && json.choices[0].message) {
              resolve(json.choices[0].message.content);
            } else {
              reject(new Error(`Unexpected API response: ${data}`));
            }
          } catch (e) {
            reject(e);
          }
        });
      });

      req.on("error", reject);
      req.write(body);
      req.end();
    });
  }
}
