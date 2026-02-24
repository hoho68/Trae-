import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
import * as https from "https";
import * as http from "http";

export class WebhookSkill implements Skill {
  id = "notify:webhook:trigger";
  name = "Webhook Trigger";
  version = "0.0.1";
  provider: Provider = { id: "webhook", type: "local" };
  capabilities = ["trigger"];
  tags = ["webhook", "integration"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = ["network.request"];

  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    try {
      const url = String(params["url"] ?? "");
      if (!url) {
        return { ok: false, error: "url parameter is required" };
      }

      const method = String(params["method"] ?? "POST").toUpperCase();
      if (!["GET", "POST", "PUT", "DELETE", "PATCH"].includes(method)) {
        return { ok: false, error: "method must be GET, POST, PUT, DELETE, or PATCH" };
      }

      const payload = params["payload"];
      const headers = typeof params["headers"] === "object" ? params["headers"] : {};

      const response = await this.sendRequest(url, method, payload, headers as Record<string, string>);
      return { ok: true, data: response };
    } catch (error) {
      return { ok: false, error: String(error) };
    }
  }

  private sendRequest(
    url: string,
    method: string,
    payload: unknown,
    headers: Record<string, string>
  ): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const urlObj = new URL(url);
      const isHttps = urlObj.protocol === "https:";
      const client = isHttps ? https : http;

      let body: string | undefined;
      const defaultHeaders: Record<string, string> = { ...headers };

      if (payload) {
        body = typeof payload === "string" ? payload : JSON.stringify(payload);
        if (!defaultHeaders["Content-Type"]) {
          defaultHeaders["Content-Type"] = "application/json";
        }
        defaultHeaders["Content-Length"] = String(Buffer.byteLength(body));
      }

      const options = {
        hostname: urlObj.hostname,
        port: urlObj.port,
        path: urlObj.pathname + urlObj.search,
        method,
        headers: defaultHeaders
      };

      const req = client.request(options, (res) => {
        let data = "";
        res.on("data", chunk => {
          data += chunk;
        });
        res.on("end", () => {
          try {
            const parsed = data ? JSON.parse(data) : null;
            resolve({
              statusCode: res.statusCode,
              headers: res.headers,
              body: parsed || data
            });
          } catch {
            resolve({
              statusCode: res.statusCode,
              headers: res.headers,
              body: data
            });
          }
        });
      });

      req.on("error", reject);

      if (body) {
        req.write(body);
      }
      req.end();
    });
  }
}
