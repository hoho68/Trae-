import { SkillResult } from "@skills/core";
export interface Job {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  attempts?: number;
}
export interface Queue {
  enqueue(job: Job): Promise<void>;
  dequeue(types?: string[]): Promise<Job | undefined>;
}
export interface WorkflowStep {
  run(payload: Record<string, unknown>): Promise<SkillResult>;
}
export class Workflow {
  constructor(private readonly steps: WorkflowStep[]) {}
  async execute(initial: Record<string, unknown>): Promise<SkillResult> {
    let current: Record<string, unknown> = initial;
    for (const s of this.steps) {
      const res = await s.run(current);
      if (!res.ok) return res;
      if (res.data && typeof res.data === "object") current = { ...current, ...(res.data as Record<string, unknown>) };
    }
    return { ok: true, data: current };
  }
}
