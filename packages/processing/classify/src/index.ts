import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
import * as https from "https";

export class ClassifySkill implements Skill {
  id = "content:classify:default";
  name = "Text Classify";
  version = "0.0.1";
  provider: Provider = { id: "classify", type: "remote" };
  capabilities = ["classify"];
  tags = ["classify", "text-processing"];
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
      try {
        const result = JSON.parse(response);
        return { ok: true, data: result };
      } catch {
        return { ok: true, data: { raw: response } };
      }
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
            content: "将文本分类到最合适的类别，输出 JSON {category, confidence}"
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
