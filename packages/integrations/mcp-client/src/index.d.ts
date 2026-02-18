import { Provider, Skill, SkillInvokeParams, SkillResult } from "@skills/core";
export interface McpEndpoint {
    id: string;
    url: string;
    authToken?: string;
}
export declare class McpClient {
    private readonly endpoints;
    constructor(endpoints?: McpEndpoint[]);
    listEndpoints(): McpEndpoint[];
    listTools(endpointId: string): Promise<{
        id: string;
        name: string;
        inputs?: unknown;
        outputs?: unknown;
    }[]>;
}
export declare class McpToolSkill implements Skill {
    private readonly client;
    private readonly endpoint;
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
    constructor(client: McpClient, endpoint: McpEndpoint, toolId: string, toolName: string, toolInputs?: unknown, toolOutputs?: unknown);
    invoke(params: SkillInvokeParams): Promise<SkillResult>;
}
