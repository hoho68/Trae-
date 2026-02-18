"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Logger = exports.Metrics = exports.watchSkillsDir = exports.scanSkillsDir = exports.loadConfig = exports.Orchestrator = exports.SecurityManager = exports.SkillRegistry = void 0;
class SkillRegistry {
    constructor() {
        this.skills = new Map();
    }
    add(skill) {
        this.skills.set(skill.id, skill);
    }
    remove(id) {
        this.skills.delete(id);
    }
    get(id) {
        return this.skills.get(id);
    }
    list() {
        return Array.from(this.skills.values());
    }
    search(query) {
        const qtext = (query.text || "").toLowerCase();
        return this.list().filter(s => {
            const textMatch = qtext.length === 0 ||
                s.name.toLowerCase().includes(qtext) ||
                s.capabilities.join(" ").toLowerCase().includes(qtext) ||
                s.tags.join(" ").toLowerCase().includes(qtext);
            const tagsMatch = !query.tags || query.tags.every(t => s.tags.includes(t));
            const providerMatch = !query.providerTypes || query.providerTypes.includes(s.provider.type);
            const capsMatch = !query.capabilities ||
                query.capabilities.every(c => s.capabilities.includes(c));
            return textMatch && tagsMatch && providerMatch && capsMatch;
        });
    }
}
exports.SkillRegistry = SkillRegistry;
class SecurityManager {
    authorize(skill) {
        return skill.permissions.length === 0 || this.validate(skill.permissions);
    }
    validate(perms) {
        return perms.every(p => typeof p === "string" && p.length > 0);
    }
}
exports.SecurityManager = SecurityManager;
class Orchestrator {
    constructor(registry, security, options = {}) {
        this.registry = registry;
        this.security = security;
        this.options = options;
    }
    async invoke(id, params) {
        const skill = this.registry.get(id);
        if (!skill)
            return { ok: false, error: "skill_not_found" };
        if (!this.security.authorize(skill))
            return { ok: false, error: "unauthorized" };
        if (!this.options.timeoutMs)
            return this.runWithRetry(skill, params);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), this.options.timeoutMs);
        try {
            const res = await this.runWithRetry(skill, params);
            clearTimeout(timeout);
            return res;
        }
        catch (e) {
            clearTimeout(timeout);
            return { ok: false, error: String(e) };
        }
    }
    async runWithRetry(skill, params) {
        var _a;
        const max = Number((_a = params["retry"]) !== null && _a !== void 0 ? _a : 0);
        let last = { ok: false, error: "unknown" };
        for (let i = 0; i <= max; i++) {
            try {
                const res = await skill.invoke(params);
                if (res.ok)
                    return res;
                last = res;
            }
            catch (e) {
                last = { ok: false, error: this.classifyError(String(e)) };
            }
        }
        return last;
    }
    classifyError(err) {
        if (/ECONN/.test(err) || /timeout/i.test(err))
            return "network_error";
        if (/unauthorized|permission/i.test(err))
            return "permission_denied";
        if (/skill_not_found|missing_/i.test(err))
            return "invalid_params";
        return "execution_error";
    }
}
exports.Orchestrator = Orchestrator;
var config_1 = require("./config");
Object.defineProperty(exports, "loadConfig", { enumerable: true, get: function () { return config_1.loadConfig; } });
var discovery_1 = require("./discovery");
Object.defineProperty(exports, "scanSkillsDir", { enumerable: true, get: function () { return discovery_1.scanSkillsDir; } });
Object.defineProperty(exports, "watchSkillsDir", { enumerable: true, get: function () { return discovery_1.watchSkillsDir; } });
var telemetry_1 = require("./telemetry");
Object.defineProperty(exports, "Metrics", { enumerable: true, get: function () { return telemetry_1.Metrics; } });
Object.defineProperty(exports, "Logger", { enumerable: true, get: function () { return telemetry_1.Logger; } });
