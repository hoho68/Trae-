import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
export declare class MetricsSkill implements Skill {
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
    permissions: never[];
    invoke(params: SkillInvokeParams): Promise<SkillResult>;
}
