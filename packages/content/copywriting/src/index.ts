import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
import * as https from "https";

export class CopywritingSkill implements Skill {
  id = "content:copywriting:generate";
  name = "Copywriting Generate";
  version = "0.0.1";
  provider: Provider = { id: "copywriting", type: "remote" };
  capabilities = ["generate"];
  tags = ["copywriting", "content-generation"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = ["network.request"];

  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    try {
      const product = String(params["product"] ?? "");
      if (!product) {
        return { ok: false, error: "product parameter is required" };
      }

      const apiKey = process.env.DOUBAO_API_KEY;
      const model = process.env.DOUBAO_MODEL || "doubao-pro-4k";

      if (!apiKey) {
        return { ok: false, error: "DOUBAO_API_KEY not configured" };
      }

      const response = await this.callDoubaoAPI(apiKey, model, product);
      return { ok: true, data: { copy: response } };
    } catch (error) {
      return { ok: false, error: String(error) };
    }
  }

  private callDoubaoAPI(apiKey: string, model: string, product: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const body = JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content: "根据产品信息生成吸引人的广告文案，用中文输出，注重产品的独特卖点和吸引力"
          },
          {
            role: "user",
            content: product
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
