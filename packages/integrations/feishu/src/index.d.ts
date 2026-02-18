import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
export declare class FeishuBitableSkill implements Skill {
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
export declare class FeishuDriveSkill implements Skill {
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
export declare class FeishuNotifySkill implements Skill {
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
