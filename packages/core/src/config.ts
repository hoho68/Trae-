import { ProviderType, Provider } from "./index";
import * as fs from "fs";
import * as path from "path";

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

export function loadConfig(configPath?: string): SkillsConfig {
  const base = process.cwd();
  const envFiles = [path.join(base, "configs", ".env"), path.join(base, "configs", ".env.local")];
  for (const ef of envFiles) {
    try {
      if (fs.existsSync(ef)) {
        const txt = fs.readFileSync(ef, "utf-8");
        for (const line of txt.split(/\r?\n/)) {
          const s = line.trim();
          if (!s || s.startsWith("#")) continue;
          const i = s.indexOf("=");
          if (i <= 0) continue;
          const k = s.slice(0, i).trim();
          let v = s.slice(i + 1).trim();
          if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
          if (process.env[k] === undefined) process.env[k] = v;
        }
      }
    } catch {}
  }
  const p = configPath || process.env.SKILLS_CONFIG || path.join(base, "configs", "skills.config.json");
  const raw = fs.readFileSync(p, "utf-8");
  const json = JSON.parse(raw);
  return json as SkillsConfig;
}
