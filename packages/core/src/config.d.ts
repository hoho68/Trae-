import { Provider } from "./index";
export interface SkillsConfig {
    providers: Array<Provider>;
    skills: Array<{
        id: string;
        provider: string;
        tags?: string[];
        defaults?: Record<string, unknown>;
    }>;
    mcp?: Array<{
        id: string;
        url: string;
        authToken?: string;
    }>;
}
export declare function loadConfig(configPath?: string): SkillsConfig;
