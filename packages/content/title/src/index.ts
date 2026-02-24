import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
import * as https from "https";

export class TitleSkill implements Skill {
  id = "content:title:generate";
  name = "Title Generate";
  version = "0.0.1";
  provider: Provider = { id: "title", type: "remote" };
  capabilities = ["generate"];
  tags = ["title", "content-generation"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = ["network.request"];

  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    try {
      const topic = String(params["topic"] ?? "");
      if (!topic) {
        return { ok: false, error: "topic parameter is required" };
      }

      const apiKey = process.env.DOUBAO_API_KEY;
      const model = process.env.DOUBAO_MODEL || "doubao-pro-4k";

      if (!apiKey) {
        return { ok: false, error: "DOUBAO_API_KEY not configured" };
      }

      const response = await this.callDoubaoAPI(apiKey, model, topic);
      const titles = response.split("\n").filter(t => t.trim());

      return { ok: true, data: { titles } };
    } catch (error) {
      return { ok: false, error: String(error) };
    }
  }

  private callDoubaoAPI(apiKey: string, model: string, topic: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const body = JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content: "根据主题生成5个吸引人的标题，每行一个"
          },
          {
            role: "user",
            content: topic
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
