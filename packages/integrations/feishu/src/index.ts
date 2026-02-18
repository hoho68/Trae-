import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
import * as https from "https";
import { URL } from "url";
import * as fs from "fs";
import * as path from "path";
class Http {
  static post(urlStr: string, headers: Record<string, string>, body: unknown): Promise<any> {
    return new Promise((resolve, reject) => {
      const u = new URL(urlStr);
      const data = JSON.stringify(body ?? {});
      const req = https.request(
        {
          method: "POST",
          protocol: u.protocol,
          hostname: u.hostname,
          port: u.port || (u.protocol === "https:" ? 443 : 80),
          path: u.pathname + (u.search || ""),
          headers: { "content-type": "application/json", "content-length": Buffer.byteLength(data).toString(), ...headers }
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
      req.write(data);
      req.end();
    });
  }

  static get(urlStr: string, headers: Record<string, string>): Promise<any> {
    return new Promise((resolve, reject) => {
      const u = new URL(urlStr);
      const req = https.request(
        {
          method: "GET",
          protocol: u.protocol,
          hostname: u.hostname,
          port: u.port || (u.protocol === "https:" ? 443 : 80),
          path: u.pathname + (u.search || ""),
          headers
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
class FeishuClient {
  constructor(private readonly appId: string, private readonly appSecret: string) {}
  private token?: { value: string; expireAt: number };
  async tenantAccessToken(): Promise<string> {
    if (this.token && this.token.expireAt > Date.now() + 30000) return this.token.value;
    const res = await Http.post("https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal", {}, { app_id: this.appId, app_secret: this.appSecret });
    const tok = String(res.tenant_access_token || "");
    const exp = Number(res.expire || 7200);
    this.token = { value: tok, expireAt: Date.now() + exp * 1000 };
    return tok;
  }
  async bitableGetFields(appToken: string, tableId: string): Promise<any> {
    const token = await this.tenantAccessToken();
    const url = `https://open.feishu.cn/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/fields`;
    const res = await Http.get(url, { Authorization: `Bearer ${token}` });
    return res;
  }

  async bitableCreateRecord(appToken: string, tableId: string, fieldsInput: Record<string, unknown>): Promise<any> {
    const token = await this.tenantAccessToken();

    // 获取所有字段信息
    const fieldsRes = await this.bitableGetFields(appToken, tableId);
    const allFields = fieldsRes.data?.items || [];

    // 将字段名映射到字段ID
    const fields: Record<string, unknown> = {};
    for (const [fieldName, fieldValue] of Object.entries(fieldsInput)) {
      const field = allFields.find((f: any) => f.field_name === fieldName);
      if (field) {
        fields[field.field_id] = fieldValue;
      } else {
        return { ok: false, error: "field_not_found", data: { requested_field: fieldName } };
      }
    }

    const url = `https://open.feishu.cn/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/records`;
    const res = await Http.post(url, { Authorization: `Bearer ${token}` }, { fields });
    return res;
  }
  static async webhookSend(url: string, text: string): Promise<any> {
    const body = { msg_type: "text", content: { text } };
    return Http.post(url, {}, body);
  }
}
export class FeishuBitableSkill implements Skill {
  id = "feishu:bitable:write";
  name = "Feishu Bitable Write";
  version = "0.0.1";
  provider: Provider = { id: "feishu", type: "remote" };
  capabilities = ["bitable"];
  tags = ["feishu"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = [];
  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    const appId = String(params["appId"] ?? "");
    const appSecret = String(params["appSecret"] ?? "");
    const appToken = String(params["appToken"] ?? "");
    const tableId = String(params["tableId"] ?? "");
    const record = (params["record"] as Record<string, unknown>) ?? {};
    if (!appId || !appSecret || !appToken || !tableId) return { ok: false, error: "invalid_params" };
    try {
      const client = new FeishuClient(appId, appSecret);
      const res = await client.bitableCreateRecord(appToken, tableId, record);
      return { ok: true, data: res };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }
}
export class FeishuDriveSkill implements Skill {
  id = "feishu:drive:upload";
  name = "Feishu Drive Upload";
  version = "0.0.1";
  provider: Provider = { id: "feishu", type: "remote" };
  capabilities = ["drive"];
  tags = ["feishu"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = [];
  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    const folder = String(params["folder"] ?? "");
    const fileUrl = String(params["fileUrl"] ?? "");
    return { ok: true, data: { folder, fileUrl, status: "queued" } };
  }
}
export class FeishuNotifySkill implements Skill {
  id = "feishu:notify:send";
  name = "Feishu Notify Send";
  version = "0.0.1";
  provider: Provider = { id: "feishu", type: "remote" };
  capabilities = ["notify"];
  tags = ["feishu"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = [];
  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    const webhookUrl = String(params["webhookUrl"] ?? "");
    const textParam = params["text"];
    const templateId = String(params["templateId"] ?? "");
    const vars = (params["vars"] as Record<string, unknown>) ?? {};
    if (!webhookUrl) return { ok: false, error: "invalid_params" };
    let text = typeof textParam === "string" ? textParam : "";
    if (!text && templateId) {
      const p = path.join(process.cwd(), "configs", "feishu.templates.json");
      try {
        const raw = fs.readFileSync(p, "utf-8");
        const json = JSON.parse(raw) as { templates: Array<{ id: string; text: string }> };
        const tpl = (json.templates || []).find(t => t.id === templateId);
        if (!tpl) return { ok: false, error: "template_not_found" };
        text = tpl.text.replace(/\$\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
      } catch (e) {
        return { ok: false, error: "template_load_error" };
      }
    }
    if (!text) return { ok: false, error: "invalid_params" };
    try {
      const res = await FeishuClient.webhookSend(webhookUrl, text);
      return { ok: true, data: res };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }
}
