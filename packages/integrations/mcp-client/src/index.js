"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.McpToolSkill = exports.McpClient = void 0;
const http = require("http");
class McpClient {
    constructor(endpoints = []) {
        this.endpoints = endpoints;
    }
    listEndpoints() {
        return this.endpoints.slice();
    }
    async listTools(endpointId) {
        const ep = this.endpoints.find(e => e.id === endpointId);
        if (!ep)
            return [];
        const url = new URL(ep.url);
        return new Promise(resolve => {
            const req = http.request({ hostname: url.hostname, port: Number(url.port) || 80, path: "/tools", method: "GET" }, res => {
                let buf = "";
                res.on("data", d => buf += d.toString());
                res.on("end", () => {
                    try {
                        const data = JSON.parse(buf);
                        resolve(Array.isArray(data) ? data : []);
                    }
                    catch {
                        resolve([]);
                    }
                });
            });
            req.on("error", () => resolve([]));
            req.end();
        });
    }
}
exports.McpClient = McpClient;
class McpToolSkill {
    constructor(client, endpoint, toolId, toolName, toolInputs, toolOutputs) {
        this.client = client;
        this.endpoint = endpoint;
        this.inputs = { schema: {} };
        this.outputs = { schema: {} };
        this.permissions = ["network.request"];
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
        if (toolInputs)
            this.inputs = { schema: toolInputs };
        if (toolOutputs)
            this.outputs = { schema: toolOutputs };
    }
    async invoke(params) {
        return { ok: true, data: { endpoint: this.endpoint.id, params } };
    }
}
exports.McpToolSkill = McpToolSkill;
