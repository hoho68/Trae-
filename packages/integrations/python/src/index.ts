import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
import * as cp from "child_process";
import * as path from "path";

export interface PythonScriptOptions {
  whitelist?: string[];
  cwd?: string;
  timeoutMs?: number;
  pythonPath?: string;
}

export class PythonScriptSkill implements Skill {
  id: string;
  name: string;
  version: string;
  provider: Provider;
  capabilities: string[];
  tags: string[];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = ["process.execute"];

  constructor(private readonly opts: PythonScriptOptions = {}) {
    this.id = "python.run";
    this.name = "Python Script Run";
    this.version = "0.0.1";
    this.provider = { id: "python", type: "local" };
    this.capabilities = ["python", "script"];
    this.tags = ["python"];
  }

  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    const script = String(params["script"] || "");
    if (!script) return { ok: false, error: "missing_script" };
    const abs = path.isAbsolute(script) ? script : path.join(this.opts.cwd || process.cwd(), script);
    if (this.opts.whitelist && !this.opts.whitelist.some(w => abs.includes(w))) {
      return { ok: false, error: "denied_by_whitelist" };
    }
    return await this.execute(abs);
  }

  private execute(file: string): Promise<SkillResult> {
    const python = this.opts.pythonPath || "python";
    return new Promise((resolve) => {
      const child = cp.spawn(python, [file], { stdio: "pipe" });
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
