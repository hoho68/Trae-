import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";

export class ValidateSkill implements Skill {
  id = "data:validate:default";
  name = "Data Validate";
  version = "0.0.1";
  provider: Provider = { id: "validate", type: "local" };
  capabilities = ["validate"];
  tags = ["validate", "data-processing"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = [];

  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    try {
      const data = params["data"];
      const schema = params["schema"];

      if (!data || !schema) {
        return { ok: false, error: "data and schema parameters are required" };
      }

      if (!Array.isArray(data)) {
        return { ok: false, error: "data must be an array" };
      }

      const schemaObj = typeof schema === "string" ? JSON.parse(schema) : schema;

      const errors: string[] = [];
      const valid: unknown[] = [];

      for (let i = 0; i < data.length; i++) {
        const row = data[i];
        const rowErrors: string[] = [];

        if (typeof row !== "object" || row === null) {
          rowErrors.push("Row must be an object");
        } else {
          const rowObj = row as Record<string, unknown>;
          if (schemaObj.required && Array.isArray(schemaObj.required)) {
            for (const field of schemaObj.required) {
              if (!(field in rowObj) || rowObj[field] === "" || rowObj[field] === null) {
                rowErrors.push(`Missing required field: ${field}`);
              }
            }
          }

          if (schemaObj.types && typeof schemaObj.types === "object") {
            for (const [field, expectedType] of Object.entries(schemaObj.types)) {
              if (field in rowObj) {
                const actualType = typeof rowObj[field];
                if (actualType !== expectedType) {
                  rowErrors.push(`Field ${field}: expected ${expectedType}, got ${actualType}`);
                }
              }
            }
          }
        }

        if (rowErrors.length > 0) {
          errors.push(`Row ${i}: ${rowErrors.join("; ")}`);
        } else {
          valid.push(row);
        }
      }

      return {
        ok: true,
        data: {
          valid,
          errors,
          validCount: valid.length,
          errorCount: errors.length
        }
      };
    } catch (error) {
      return { ok: false, error: String(error) };
    }
  }
}
