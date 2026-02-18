import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
import * as cp from "child_process";

export interface ShellOptions {
  whitelist?: string[];
  cwd?: string;
  timeoutMs?: number;
}

export class ShellSkill implements Skill {
  id: string;
  name: string;
  version: string;
  provider: Provider;
  capabilities: string[];
  tags: string[];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = ["process.execute"];

  constructor(private readonly opts: ShellOptions = {}) {
    this.id = "shell.exec";
    this.name = "Shell Execute";
    this.version = "0.0.1";
    this.provider = { id: "shell", type: "local" };
    this.capabilities = ["shell", "exec"];
    this.tags = ["shell"];
  }

  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    const cmd = String(params["cmd"] || "");
    if (!cmd) return { ok: false, error: "missing_cmd" };
    if (this.opts.whitelist && !this.opts.whitelist.some(w => cmd.startsWith(w))) {
      return { ok: false, error: "denied_by_whitelist" };
    }
    return await this.execute(cmd);
  }

  private execute(command: string): Promise<SkillResult> {
    return new Promise((resolve) => {
      const child = cp.spawn(command, { shell: true, cwd: this.opts.cwd, stdio: "pipe" });
      let stdout = "";
      let stderr = "";
      const timer = this.opts.timeoutMs ? setTimeout(() => child.kill(), this.opts.timeoutMs) : undefined;
      child.stdout.on("data", (d) => { stdout += d.toString(); });
      child.stderr.on("data", (d) => { stderr += d.toString(); });
      child.on("close", (code) => {
        if (timer) clearTimeout(timer);
        if (code === 0) resolve({ ok: true, data: { stdout } });
        else resolve({ ok: false, error: stderr || `exit_code_${code}` });
      });
    });
  }
}
