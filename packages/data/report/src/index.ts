import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";

export class ReportSkill implements Skill {
  id = "data:report:generate";
  name = "Report Generate";
  version = "0.0.1";
  provider: Provider = { id: "report", type: "local" };
  capabilities = ["generate"];
  tags = ["report", "data-processing"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = [];

  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    try {
      const data = params["data"];
      const title = String(params["title"] ?? "Report");

      if (!data || !Array.isArray(data) || data.length === 0) {
        return { ok: false, error: "data must be a non-empty array" };
      }

      const first = data[0];
      if (typeof first !== "object" || first === null) {
        return { ok: false, error: "each item in data must be an object" };
      }

      const headers = Object.keys(first);
      const markdown = this.generateMarkdownTable(title, headers, data);

      return {
        ok: true,
        data: {
          markdown,
          rowCount: data.length,
          columnCount: headers.length
        }
      };
    } catch (error) {
      return { ok: false, error: String(error) };
    }
  }

  private generateMarkdownTable(title: string, headers: string[], data: unknown[]): string {
    const lines: string[] = [];

    if (title) {
      lines.push(`# ${title}`);
      lines.push("");
    }

    lines.push(`| ${headers.join(" | ")} |`);
    lines.push(`| ${headers.map(() => "---").join(" | ")} |`);

    for (const row of data) {
      if (typeof row === "object" && row !== null) {
        const rowObj = row as Record<string, unknown>;
        const values = headers.map(h => String(rowObj[h] ?? ""));
        lines.push(`| ${values.join(" | ")} |`);
      }
    }

    return lines.join("\n");
  }
}
