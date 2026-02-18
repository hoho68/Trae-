"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FeishuNotifySkill = exports.FeishuDriveSkill = exports.FeishuBitableSkill = void 0;
const https = require("https");
const url_1 = require("url");
const fs = require("fs");
const path = require("path");
class Http {
    static post(urlStr, headers, body) {
        return new Promise((resolve, reject) => {
            const u = new url_1.URL(urlStr);
            const data = JSON.stringify(body !== null && body !== void 0 ? body : {});
            const req = https.request({
                method: "POST",
                protocol: u.protocol,
                hostname: u.hostname,
                port: u.port || (u.protocol === "https:" ? 443 : 80),
                path: u.pathname + (u.search || ""),
                headers: { "content-type": "application/json", "content-length": Buffer.byteLength(data).toString(), ...headers }
            }, res => {
                const chunks = [];
                res.on("data", c => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
                res.on("end", () => {
                    const txt = Buffer.concat(chunks).toString("utf-8");
                    try {
                        const json = JSON.parse(txt);
                        resolve(json);
                    }
                    catch {
                        resolve({ text: txt, status: res.statusCode });
                    }
                });
            });
            req.on("error", reject);
            req.write(data);
            req.end();
        });
    }
}
class FeishuClient {
    constructor(appId, appSecret) {
        this.appId = appId;
        this.appSecret = appSecret;
    }
    async tenantAccessToken() {
        if (this.token && this.token.expireAt > Date.now() + 30000)
            return this.token.value;
        const res = await Http.post("https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal", {}, { app_id: this.appId, app_secret: this.appSecret });
        const tok = String(res.tenant_access_token || "");
        const exp = Number(res.expire || 7200);
        this.token = { value: tok, expireAt: Date.now() + exp * 1000 };
        return tok;
    }
    async bitableCreateRecord(appToken, tableId, fields) {
        const token = await this.tenantAccessToken();
        const url = `https://open.feishu.cn/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/records`;
        const res = await Http.post(url, { Authorization: `Bearer ${token}` }, { fields });
        return res;
    }
    static async webhookSend(url, text) {
        const body = { msg_type: "text", content: { text } };
        return Http.post(url, {}, body);
    }
}
class FeishuBitableSkill {
    constructor() {
        this.id = "feishu:bitable:write";
        this.name = "Feishu Bitable Write";
        this.version = "0.0.1";
        this.provider = { id: "feishu", type: "remote" };
        this.capabilities = ["bitable"];
        this.tags = ["feishu"];
        this.inputs = { schema: {} };
        this.outputs = { schema: {} };
        this.permissions = [];
    }
    async invoke(params) {
        var _a, _b, _c, _d, _e;
        const appId = String((_a = params["appId"]) !== null && _a !== void 0 ? _a : "");
        const appSecret = String((_b = params["appSecret"]) !== null && _b !== void 0 ? _b : "");
        const appToken = String((_c = params["appToken"]) !== null && _c !== void 0 ? _c : "");
        const tableId = String((_d = params["tableId"]) !== null && _d !== void 0 ? _d : "");
        const record = (_e = params["record"]) !== null && _e !== void 0 ? _e : {};
        if (!appId || !appSecret || !appToken || !tableId)
            return { ok: false, error: "invalid_params" };
        try {
            const client = new FeishuClient(appId, appSecret);
            const res = await client.bitableCreateRecord(appToken, tableId, record);
            return { ok: true, data: res };
        }
        catch (e) {
            return { ok: false, error: String(e) };
        }
    }
}
exports.FeishuBitableSkill = FeishuBitableSkill;
class FeishuDriveSkill {
    constructor() {
        this.id = "feishu:drive:upload";
        this.name = "Feishu Drive Upload";
        this.version = "0.0.1";
        this.provider = { id: "feishu", type: "remote" };
        this.capabilities = ["drive"];
        this.tags = ["feishu"];
        this.inputs = { schema: {} };
        this.outputs = { schema: {} };
        this.permissions = [];
    }
    async invoke(params) {
        var _a, _b;
        const folder = String((_a = params["folder"]) !== null && _a !== void 0 ? _a : "");
        const fileUrl = String((_b = params["fileUrl"]) !== null && _b !== void 0 ? _b : "");
        return { ok: true, data: { folder, fileUrl, status: "queued" } };
    }
}
exports.FeishuDriveSkill = FeishuDriveSkill;
class FeishuNotifySkill {
    constructor() {
        this.id = "feishu:notify:send";
        this.name = "Feishu Notify Send";
        this.version = "0.0.1";
        this.provider = { id: "feishu", type: "remote" };
        this.capabilities = ["notify"];
        this.tags = ["feishu"];
        this.inputs = { schema: {} };
        this.outputs = { schema: {} };
        this.permissions = [];
    }
    async invoke(params) {
        var _a, _b, _c;
        const webhookUrl = String((_a = params["webhookUrl"]) !== null && _a !== void 0 ? _a : "");
        const textParam = params["text"];
        const templateId = String((_b = params["templateId"]) !== null && _b !== void 0 ? _b : "");
        const vars = (_c = params["vars"]) !== null && _c !== void 0 ? _c : {};
        if (!webhookUrl)
            return { ok: false, error: "invalid_params" };
        let text = typeof textParam === "string" ? textParam : "";
        if (!text && templateId) {
            const p = path.join(process.cwd(), "configs", "feishu.templates.json");
            try {
                const raw = fs.readFileSync(p, "utf-8");
                const json = JSON.parse(raw);
                const tpl = (json.templates || []).find(t => t.id === templateId);
                if (!tpl)
                    return { ok: false, error: "template_not_found" };
                text = tpl.text.replace(/\$\{(\w+)\}/g, (_, k) => { var _a; return String((_a = vars[k]) !== null && _a !== void 0 ? _a : ""); });
            }
            catch (e) {
                return { ok: false, error: "template_load_error" };
            }
        }
        if (!text)
            return { ok: false, error: "invalid_params" };
        try {
            const res = await FeishuClient.webhookSend(webhookUrl, text);
            return { ok: true, data: res };
        }
        catch (e) {
            return { ok: false, error: String(e) };
        }
    }
}
exports.FeishuNotifySkill = FeishuNotifySkill;
