"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DouyinPublishSkill = void 0;
class DouyinPublishSkill {
    constructor() {
        this.id = "platform:publish:douyin";
        this.name = "Douyin Publish";
        this.version = "0.0.1";
        this.provider = { id: "douyin", type: "remote" };
        this.capabilities = ["publish"];
        this.tags = ["douyin"];
        this.inputs = { schema: {} };
        this.outputs = { schema: {} };
        this.permissions = [];
    }
    async invoke(params) {
        var _a, _b;
        const account = String((_a = params["account"]) !== null && _a !== void 0 ? _a : "");
        const contentId = String((_b = params["contentId"]) !== null && _b !== void 0 ? _b : "");
        const url = `https://www.douyin.com/publish/${contentId}`;
        return { ok: true, data: { account, contentId, url, status: "scheduled" } };
    }
}
exports.DouyinPublishSkill = DouyinPublishSkill;
