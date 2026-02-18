"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MetricsSkill = void 0;
class MetricsSkill {
    constructor() {
        this.id = "analytics:metrics:aggregate";
        this.name = "Metrics Aggregate";
        this.version = "0.0.1";
        this.provider = { id: "metrics", type: "local" };
        this.capabilities = ["metrics"];
        this.tags = ["metrics"];
        this.inputs = { schema: {} };
        this.outputs = { schema: {} };
        this.permissions = [];
    }
    async invoke(params) {
        var _a;
        const events = (_a = params["events"]) !== null && _a !== void 0 ? _a : [];
        const total = events.length;
        return { ok: true, data: { total } };
    }
}
exports.MetricsSkill = MetricsSkill;
