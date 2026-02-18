import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
import * as cp from "child_process";

export interface HvigorOptions {
  devEcoPath?: string;
  product?: string;
  analyze?: "normal" | "lite";
  parallel?: boolean;
  incremental?: boolean;
  mode?: "module" | "project";
  task?: "assembleHap";
}

export class HarmonyHvigorSkill implements Skill {
  id: string;
  name: string;
  version: string;
  provider: Provider;
  capabilities: string[];
  tags: string[];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = ["process.execute"];

  constructor(private readonly opts: HvigorOptions = {}) {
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

  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    const dryRun = Boolean(params["dryRun"] ?? true);
    const cmd = this.buildCommand(params);
    if (dryRun) return { ok: true, data: { command: cmd } };
    const { program, args } = this.buildSpawnArgs(params);
    return await this.execute(program, args);
  }

  private resolveDevEcoPath(): string {
    const p = this.opts.devEcoPath || 'D:\\KAIFA\\DevEco Studio\\tools\\hvigor\\bin\\hvigorw.js';
    return p;
  }

  private buildCommand(params: SkillInvokeParams): string {
    const devEco = this.resolveDevEcoPath();
    const mode = String(params.mode || this.opts.mode || "module");
    const product = String(params.product || this.opts.product || "default");
    const analyze = String(params.analyze || this.opts.analyze || "normal");
    const parallel = Boolean(params.parallel ?? this.opts.parallel ?? true);
    const incremental = Boolean(params.incremental ?? this.opts.incremental ?? true);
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

  private buildSpawnArgs(params: SkillInvokeParams): { program: string; args: string[] } {
    const devEco = this.resolveDevEcoPath();
    const mode = String(params.mode || this.opts.mode || "module");
    const product = String(params.product || this.opts.product || "default");
    const analyze = String(params.analyze || this.opts.analyze || "normal");
    const parallel = Boolean(params.parallel ?? this.opts.parallel ?? true);
    const incremental = Boolean(params.incremental ?? this.opts.incremental ?? true);
    const task = String(params.task || this.opts.task || "assembleHap");
    const args = [
      devEco,
      "--mode", mode,
      "-p", `product=${product}`,
      task,
      `--analyze=${analyze}`
    ];
    if (parallel) args.push("--parallel");
    if (incremental) args.push("--incremental");
    return { program: "node", args };
  }

  private execute(program: string, args: string[]): Promise<SkillResult> {
    return new Promise((resolve) => {
      const child = cp.spawn(program, args, { stdio: "pipe" });
      let stdout = "";
      let stderr = "";
      child.stdout.on("data", (d) => { stdout += d.toString(); });
      child.stderr.on("data", (d) => { stderr += d.toString(); });
      child.on("close", (code) => {
        if (code === 0) resolve({ ok: true, data: { stdout } });
        else resolve({ ok: false, error: stderr || `exit_code_${code}` });
      });
    });
  }
}
