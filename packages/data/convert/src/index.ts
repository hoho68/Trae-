import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";

export class ConvertSkill implements Skill {
  id = "data:convert:csv-json";
  name = "CSV JSON Convert";
  version = "0.0.1";
  provider: Provider = { id: "convert", type: "local" };
  capabilities = ["convert"];
  tags = ["convert", "data-processing"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = [];

  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    try {
      const format = String(params["format"] ?? "json").toLowerCase();

      if (format === "json") {
        const csv = String(params["csv"] ?? "");
        if (!csv) {
          return { ok: false, error: "csv parameter is required" };
        }
        const json = this.csvToJson(csv);
        return { ok: true, data: { json } };
      } else if (format === "csv") {
        const json = params["json"];
        if (!json) {
          return { ok: false, error: "json parameter is required" };
        }
        const csv = this.jsonToCsv(json);
        return { ok: true, data: { csv } };
      } else {
        return { ok: false, error: "format must be 'json' or 'csv'" };
      }
    } catch (error) {
      return { ok: false, error: String(error) };
    }
  }

  private csvToJson(csv: string): unknown {
    const lines = csv.trim().split("\n");
    if (lines.length === 0) return [];

    const headers = lines[0].split(",").map(h => h.trim());
    const result: Record<string, string>[] = [];

    for (let i = 1; i < lines.length; i++) {
      const obj: Record<string, string> = {};
      const values = lines[i].split(",").map(v => v.trim());
      for (let j = 0; j < headers.length; j++) {
        obj[headers[j]] = values[j] || "";
      }
      result.push(obj);
    }

    return result;
  }

  private jsonToCsv(data: unknown): string {
    if (!Array.isArray(data) || data.length === 0) {
      return "";
    }

    const first = data[0];
    if (typeof first !== "object" || first === null) {
      return "";
    }

    const headers = Object.keys(first);
    const csv: string[] = [headers.join(",")];

    for (const row of data) {
      if (typeof row !== "object" || row === null) continue;
      const values = headers.map(h => String((row as Record<string, unknown>)[h] || ""));
      csv.push(values.join(","));
    }

    return csv.join("\n");
  }
}
