import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
import * as https from "https";

export class SEOSkill implements Skill {
  id = "content:seo:optimize";
  name = "SEO Optimize";
  version = "0.0.1";
  provider: Provider = { id: "seo", type: "remote" };
  capabilities = ["optimize"];
  tags = ["seo", "content-generation"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = ["network.request"];

  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    try {
      const content = String(params["content"] ?? "");
      if (!content) {
        return { ok: false, error: "content parameter is required" };
      }

      const apiKey = process.env.DOUBAO_API_KEY;
      const model = process.env.DOUBAO_MODEL || "doubao-pro-4k";

      if (!apiKey) {
        return { ok: false, error: "DOUBAO_API_KEY not configured" };
      }

      const response = await this.callDoubaoAPI(apiKey, model, content);
      return { ok: true, data: { suggestions: response } };
    } catch (error) {
      return { ok: false, error: String(error) };
    }
  }

  private callDoubaoAPI(apiKey: string, model: string, content: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const body = JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content: "分析文本的SEO，给出改进建议，包括关键词、标题、描述等，用中文输出"
          },
          {
            role: "user",
            content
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
