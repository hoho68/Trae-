"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HarmonyHvigorSkill = void 0;
const cp = require("child_process");
class HarmonyHvigorSkill {
    constructor(opts = {}) {
        this.opts = opts;
        this.inputs = { schema: {} };
        this.outputs = { schema: {} };
        this.permissions = ["process.execute"];
        this.id = "harmony.hvigor.build";
        this.name = "Harmony Hvigor Build";
        this.version = "0.0.1";
        this.provider = {
            id: "harmony-hvigor",
            type: "local",
            path: this.resolveDevEcoPath()
        };
        this.capabilities = ["build", "hap", "harmony"];
        this.tags = ["build", "harmony", "hvigor"];
    }
    async invoke(params) {
        var _a;
        const dryRun = Boolean((_a = params["dryRun"]) !== null && _a !== void 0 ? _a : true);
        const cmd = this.buildCommand(params);
        if (dryRun)
            return { ok: true, data: { command: cmd } };
        const { program, args } = this.buildSpawnArgs(params);
        return await this.execute(program, args);
    }
    resolveDevEcoPath() {
        const p = this.opts.devEcoPath || 'D:\\KAIFA\\DevEco Studio\\tools\\hvigor\\bin\\hvigorw.js';
        return p;
    }
    buildCommand(params) {
        var _a, _b, _c, _d;
        const devEco = this.resolveDevEcoPath();
        const mode = String(params.mode || this.opts.mode || "module");
        const product = String(params.product || this.opts.product || "default");
        const analyze = String(params.analyze || this.opts.analyze || "normal");
        const parallel = Boolean((_b = (_a = params.parallel) !== null && _a !== void 0 ? _a : this.opts.parallel) !== null && _b !== void 0 ? _b : true);
        const incremental = Boolean((_d = (_c = params.incremental) !== null && _c !== void 0 ? _c : this.opts.incremental) !== null && _d !== void 0 ? _d : true);
        const task = String(params.task || this.opts.task || "assembleHap");
        const flags = [
            `--mode ${mode}`,
            `-p product=${product}`,
            task,
            `--analyze=${analyze}`,
            parallel ? `--parallel` : "",
            incremental ? `--incremental` : ""
        ].filter(Boolean).join(" ");
        const cmd = `node "${devEco}" ${flags}`;
        return cmd;
    }
    buildSpawnArgs(params) {
        var _a, _b, _c, _d;
        const devEco = this.resolveDevEcoPath();
        const mode = String(params.mode || this.opts.mode || "module");
        const product = String(params.product || this.opts.product || "default");
        const analyze = String(params.analyze || this.opts.analyze || "normal");
        const parallel = Boolean((_b = (_a = params.parallel) !== null && _a !== void 0 ? _a : this.opts.parallel) !== null && _b !== void 0 ? _b : true);
        const incremental = Boolean((_d = (_c = params.incremental) !== null && _c !== void 0 ? _c : this.opts.incremental) !== null && _d !== void 0 ? _d : true);
        const task = String(params.task || this.opts.task || "assembleHap");
        const args = [
            devEco,
            "--mode", mode,
            "-p", `product=${product}`,
            task,
            `--analyze=${analyze}`
        ];
        if (parallel)
            args.push("--parallel");
        if (incremental)
            args.push("--incremental");
        return { program: "node", args };
    }
    execute(program, args) {
        return new Promise((resolve) => {
            const child = cp.spawn(program, args, { stdio: "pipe" });
            let stdout = "";
            let stderr = "";
            child.stdout.on("data", (d) => { stdout += d.toString(); });
            child.stderr.on("data", (d) => { stderr += d.toString(); });
            child.on("close", (code) => {
                if (code === 0)
                    resolve({ ok: true, data: { stdout } });
                else
                    resolve({ ok: false, error: stderr || `exit_code_${code}` });
            });
        });
    }
}
exports.HarmonyHvigorSkill = HarmonyHvigorSkill;
