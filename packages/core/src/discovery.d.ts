export interface LocalSkillDescriptor {
    id: string;
    name: string;
    version?: string;
    tags?: string[];
    capabilities?: string[];
    command?: string;
}
export declare function scanSkillsDir(root: string): LocalSkillDescriptor[];
export declare function watchSkillsDir(root: string, onChange: () => void): void;
