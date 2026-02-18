export type ProviderType = "mcp" | "local" | "remote";

export interface Provider {
  id: string;
  type: ProviderType;
  endpoint?: string;
  path?: string;
}

export interface IOShape {
  schema: Record<string, unknown>;
}

export interface SkillInvokeParams {
  [key: string]: unknown;
}

export interface SkillResult {
  ok: boolean;
  data?: unknown;
  error?: string;
}

export interface Skill {
  id: string;
  name: string;
  version: string;
  provider: Provider;
  capabilities: string[];
  tags: string[];
  inputs: IOShape;
  outputs: IOShape;
  permissions: string[];
  invoke(params: SkillInvokeParams): Promise<SkillResult>;
}

export interface SearchQuery {
  text?: string;
  tags?: string[];
  providerTypes?: ProviderType[];
  capabilities?: string[];
}

export class SkillRegistry {
  private readonly skills: Map<string, Skill> = new Map();
  add(skill: Skill): void {
    this.skills.set(skill.id, skill);
  }
  remove(id: string): void {
    this.skills.delete(id);
  }
  get(id: string): Skill | undefined {
    return this.skills.get(id);
  }
  list(): Skill[] {
    return Array.from(this.skills.values());
  }
  search(query: SearchQuery): Skill[] {
    const qtext = (query.text || "").toLowerCase();
    return this.list().filter(s => {
      const textMatch =
        qtext.length === 0 ||
        s.name.toLowerCase().includes(qtext) ||
        s.capabilities.join(" ").toLowerCase().includes(qtext) ||
        s.tags.join(" ").toLowerCase().includes(qtext);
      const tagsMatch =
        !query.tags || query.tags.every(t => s.tags.includes(t));
      const providerMatch =
        !query.providerTypes || query.providerTypes.includes(s.provider.type);
      const capsMatch =
        !query.capabilities ||
        query.capabilities.every(c => s.capabilities.includes(c));
      return textMatch && tagsMatch && providerMatch && capsMatch;
    });
  }
}

export class SecurityManager {
  authorize(skill: Skill): boolean {
    return skill.permissions.length === 0 || this.validate(skill.permissions);
  }
  private validate(perms: string[]): boolean {
    return perms.every(p => typeof p === "string" && p.length > 0);
  }
}

export interface OrchestratorOptions {
  timeoutMs?: number;
}

export class Orchestrator {
  constructor(
    private readonly registry: SkillRegistry,
    private readonly security: SecurityManager,
    private readonly options: OrchestratorOptions = {}
  ) {}
  async invoke(id: string, params: SkillInvokeParams): Promise<SkillResult> {
    const skill = this.registry.get(id);
    if (!skill) return { ok: false, error: "skill_not_found" };
    if (!this.security.authorize(skill))
      return { ok: false, error: "unauthorized" };
    if (!this.options.timeoutMs) return this.runWithRetry(skill, params);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.options.timeoutMs);
    try {
      const res = await this.runWithRetry(skill, params);
      clearTimeout(timeout);
      return res;
    } catch (e) {
      clearTimeout(timeout);
      return { ok: false, error: String(e) };
    }
  }
  private async runWithRetry(skill: Skill, params: SkillInvokeParams): Promise<SkillResult> {
    const max = Number((params["retry"] as number) ?? 0);
    let last: SkillResult = { ok: false, error: "unknown" };
    for (let i = 0; i <= max; i++) {
      try {
        const res = await skill.invoke(params);
        if (res.ok) return res;
        last = res;
      } catch (e) {
        last = { ok: false, error: this.classifyError(String(e)) };
      }
    }
    return last;
  }
  private classifyError(err: string): string {
    if (/ECONN/.test(err) || /timeout/i.test(err)) return "network_error";
    if (/unauthorized|permission/i.test(err)) return "permission_denied";
    if (/skill_not_found|missing_/i.test(err)) return "invalid_params";
    return "execution_error";
  }
}
export { loadConfig } from "./config";
export { scanSkillsDir, watchSkillsDir } from "./discovery";
export { Metrics, Logger } from "./telemetry";
