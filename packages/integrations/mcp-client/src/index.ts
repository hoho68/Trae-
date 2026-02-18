import { Provider, Skill, SkillInvokeParams, SkillResult } from "@skills/core";
import * as http from "http";

export interface McpEndpoint {
  id: string;
  url: string;
  authToken?: string;
}

export class McpClient {
  constructor(private readonly endpoints: McpEndpoint[] = []) {}
  listEndpoints(): McpEndpoint[] {
    return this.endpoints.slice();
  }
  async listTools(endpointId: string): Promise<{ id: string; name: string; inputs?: unknown; outputs?: unknown; }[]> {
    const ep = this.endpoints.find(e => e.id === endpointId);
    if (!ep) return [];
    const url = new URL(ep.url);
    return new Promise(resolve => {
      const req = http.request({ hostname: url.hostname, port: Number(url.port) || 80, path: "/tools", method: "GET" }, res => {
        let buf = "";
        res.on("data", d => buf += d.toString());
        res.on("end", () => {
          try {
            const data = JSON.parse(buf);
            resolve(Array.isArray(data) ? data : []);
          } catch {
            resolve([]);
          }
        });
      });
      req.on("error", () => resolve([]));
      req.end();
    });
  }
}

export class McpToolSkill implements Skill {
  id: string;
  name: string;
  version: string;
  provider: Provider;
  capabilities: string[];
  tags: string[];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = ["network.request"];

  constructor(
    private readonly client: McpClient,
    private readonly endpoint: McpEndpoint,
    toolId: string,
    toolName: string,
    toolInputs?: unknown,
    toolOutputs?: unknown
  ) {
    this.id = `mcp.${endpoint.id}.${toolId}`;
    this.name = toolName;
    this.version = "0.0.1";
    this.provider = {
      id: endpoint.id,
      type: "mcp",
      endpoint: endpoint.url
    };
    this.capabilities = ["mcp-tool"];
    this.tags = ["mcp"];
    if (toolInputs) this.inputs = { schema: toolInputs as Record<string, unknown> };
    if (toolOutputs) this.outputs = { schema: toolOutputs as Record<string, unknown> };
  }

  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    return { ok: true, data: { endpoint: this.endpoint.id, params } };
  }
}
