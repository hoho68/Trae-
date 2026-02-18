"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DouyinSearchSkill = void 0;
class DouyinSearchSkill {
    constructor() {
        this.id = "platform:search:douyin";
        this.name = "Douyin Search";
        this.version = "0.0.1";
        this.provider = { id: "douyin", type: "remote" };
        this.capabilities = ["search", "discover"];
        this.tags = ["douyin"];
        this.inputs = { schema: {} };
        this.outputs = { schema: {} };
        this.permissions = [];
    }
    async invoke(params) {
        var _a, _b;
        const q = String((_a = params["q"]) !== null && _a !== void 0 ? _a : "");
        const limit = Number((_b = params["limit"]) !== null && _b !== void 0 ? _b : 10);
        const items = Array.from({ length: limit }).map((_, i) => ({
            id: `dy_${Date.now()}_${i}`,
            platform: "douyin",
            url: `https://www.douyin.com/video/${Date.now()}${i}`,
            topic: q
        }));
        return { ok: true, data: { items } };
    }
}
exports.DouyinSearchSkill = DouyinSearchSkill;
