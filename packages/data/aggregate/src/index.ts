import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";

export class AggregateSkill implements Skill {
  id = "data:aggregate:default";
  name = "Data Aggregate";
  version = "0.0.1";
  provider: Provider = { id: "aggregate", type: "local" };
  capabilities = ["aggregate"];
  tags = ["aggregate", "data-processing"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = [];

  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    try {
      const data = params["data"];
      const operation = String(params["operation"] ?? "sum").toLowerCase();
      const field = String(params["field"] ?? "");

      if (!data || !Array.isArray(data)) {
        return { ok: false, error: "data must be an array" };
      }

      if (!field) {
        return { ok: false, error: "field parameter is required" };
      }

      const numbers: number[] = [];
      for (const row of data) {
        if (typeof row === "object" && row !== null) {
          const rowObj = row as Record<string, unknown>;
          const value = rowObj[field];
          if (value !== null && value !== undefined) {
            const num = Number(value);
            if (!isNaN(num)) {
              numbers.push(num);
            }
          }
        }
      }

      if (numbers.length === 0) {
        return { ok: false, error: `No numeric values found for field: ${field}` };
      }

      let result: number;

      switch (operation) {
        case "sum":
          result = numbers.reduce((a, b) => a + b, 0);
          break;
        case "avg":
        case "average":
          result = numbers.reduce((a, b) => a + b, 0) / numbers.length;
          break;
        case "min":
          result = Math.min(...numbers);
          break;
        case "max":
          result = Math.max(...numbers);
          break;
        case "count":
          result = numbers.length;
          break;
        default:
          return { ok: false, error: "operation must be sum, avg, min, max, or count" };
      }

      return {
        ok: true,
        data: {
          operation,
          field,
          result,
          count: numbers.length
        }
      };
    } catch (error) {
      return { ok: false, error: String(error) };
    }
  }
}
