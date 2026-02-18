import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
import * as https from "https";
import { URL } from "url";
import * as crypto from "crypto";

class Http {
  static get(urlStr: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const u = new URL(urlStr);
      const req = https.request(
        {
          method: "GET",
          protocol: u.protocol,
          hostname: u.hostname,
          port: u.port || (u.protocol === "https:" ? 443 : 80),
          path: u.pathname + (u.search || ""),
          headers: { "content-type": "application/json" }
        },
        res => {
          const chunks: Buffer[] = [];
          res.on("data", c => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
          res.on("end", () => {
            const txt = Buffer.concat(chunks).toString("utf-8");
            try {
              const json = JSON.parse(txt);
              resolve(json);
            } catch {
              resolve({ text: txt, status: res.statusCode });
            }
          });
        }
      );
      req.on("error", reject);
      req.end();
    });
  }
}

export class WechatClient {
  constructor(private readonly appId: string, private readonly appSecret: string) {}
  private token?: { value: string; expireAt: number };
  async accessToken(): Promise<string> {
    if (this.token && this.token.expireAt > Date.now() + 30000) return this.token.value;
    const url = `https://api.weixin.qq.com/cgi-bin/token?grant_type=client_credential&appid=${this.appId}&secret=${this.appSecret}`;
    const res = await Http.get(url);
    const tok = String(res.access_token || "");
    const exp = Number(res.expires_in || 7200);
    this.token = { value: tok, expireAt: Date.now() + exp * 1000 };
    return tok;
  }
  static verifySignature(token: string, timestamp: string, nonce: string, signature: string): boolean {
    const sorted = [token, timestamp, nonce].sort().join("");
    const sha = crypto.createHash("sha1").update(sorted).digest("hex");
    return sha === signature;
  }
}

export class WechatMaterialSkill implements Skill {
  id = "wechat:material:upload";
  name = "Wechat Material Upload";
  version = "0.0.1";
  provider: Provider = { id: "wechat", type: "remote" };
  capabilities = ["material"];
  tags = ["wechat"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = [];
  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    const appId = String(params["appId"] ?? "");
    const appSecret = String(params["appSecret"] ?? "");
    if (!appId || !appSecret) return { ok: false, error: "invalid_params" };
    const client = new WechatClient(appId, appSecret);
    const token = await client.accessToken();
    return { ok: true, data: { token, status: "ready" } };
  }
}
