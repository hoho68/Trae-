"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RewriteSkill = void 0;
class RewriteSkill {
    constructor() {
        this.id = "content:rewrite:default";
        this.name = "Content Rewrite";
        this.version = "0.0.1";
        this.provider = { id: "rewrite", type: "local" };
        this.capabilities = ["rewrite"];
        this.tags = ["rewrite"];
        this.inputs = { schema: {} };
        this.outputs = { schema: {} };
        this.permissions = [];
    }
    async invoke(params) {
        var _a, _b;
        const text = String((_a = params["text"]) !== null && _a !== void 0 ? _a : "");
        const style = String((_b = params["style"]) !== null && _b !== void 0 ? _b : "neutral");
        const out = `${style}:${text}`;
        return { ok: true, data: { text: out } };
    }
}
exports.RewriteSkill = RewriteSkill;
