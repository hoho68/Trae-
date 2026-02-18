import * as fs from "fs";
import * as path from "path";
import { SkillRegistry, Skill } from "./index";

export interface LocalSkillDescriptor {
  id: string;
  name: string;
  version?: string;
  tags?: string[];
  capabilities?: string[];
  command?: string;
}

export function scanSkillsDir(root: string): LocalSkillDescriptor[] {
  const dir = path.join(root, "skills");
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir).filter(f => f.endsWith(".json"));
  const result: LocalSkillDescriptor[] = [];
  for (const f of files) {
    try {
      const raw = fs.readFileSync(path.join(dir, f), "utf-8");
      const json = JSON.parse(raw);
      if (json && json.id && json.name) result.push(json);
    } catch {}
  }
  return result;
}

export function watchSkillsDir(root: string, onChange: () => void): void {
  const dir = path.join(root, "skills");
  if (!fs.existsSync(dir)) return;
  fs.watch(dir, { persistent: false }, () => onChange());
}
