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
export declare class SkillRegistry {
    private readonly skills;
    add(skill: Skill): void;
    remove(id: string): void;
    get(id: string): Skill | undefined;
    list(): Skill[];
    search(query: SearchQuery): Skill[];
}
export declare class SecurityManager {
    authorize(skill: Skill): boolean;
    private validate;
}
export interface OrchestratorOptions {
    timeoutMs?: number;
}
export declare class Orchestrator {
    private readonly registry;
    private readonly security;
    private readonly options;
    constructor(registry: SkillRegistry, security: SecurityManager, options?: OrchestratorOptions);
    invoke(id: string, params: SkillInvokeParams): Promise<SkillResult>;
    private runWithRetry;
    private classifyError;
}
export { loadConfig } from "./config";
export { scanSkillsDir, watchSkillsDir } from "./discovery";
export { Metrics, Logger } from "./telemetry";
