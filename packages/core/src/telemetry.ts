import * as fs from "fs";
import * as path from "path";

export interface MetricEntry {
  skillId: string;
  provider: string;
  durationMs: number;
  ok: boolean;
  error?: string;
  at: number;
}

export class Metrics {
  private entries: MetricEntry[] = [];
  add(e: MetricEntry) {
    this.entries.push(e);
  }
  summary() {
    const groups: Record<string, { count: number; ok: number; avg: number; }> = {};
    for (const e of this.entries) {
      const k = e.skillId;
      const g = groups[k] || { count: 0, ok: 0, avg: 0 };
      g.count += 1;
      if (e.ok) g.ok += 1;
      g.avg = ((g.avg * (g.count - 1)) + e.durationMs) / g.count;
      groups[k] = g;
    }
    return groups;
  }
}

export class Logger {
  constructor(private readonly logDir = path.join(process.cwd(), "logs")) {
    if (!fs.existsSync(this.logDir)) fs.mkdirSync(this.logDir, { recursive: true });
  }
  write(entry: Record<string, unknown>) {
    const line = JSON.stringify(entry) + "\n";
    fs.appendFileSync(path.join(this.logDir, "skills.log"), line);
  }
}
