import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
export interface HvigorOptions {
    devEcoPath?: string;
    product?: string;
    analyze?: "normal" | "lite";
    parallel?: boolean;
    incremental?: boolean;
    mode?: "module" | "project";
    task?: "assembleHap";
}
export declare class HarmonyHvigorSkill implements Skill {
    private readonly opts;
    id: string;
    name: string;
    version: string;
    provider: Provider;
    capabilities: string[];
    tags: string[];
    inputs: {
        schema: {};
    };
    outputs: {
        schema: {};
    };
    permissions: string[];
    constructor(opts?: HvigorOptions);
    invoke(params: SkillInvokeParams): Promise<SkillResult>;
    private resolveDevEcoPath;
    private buildCommand;
    private buildSpawnArgs;
    private execute;
}
