"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadConfig = loadConfig;
const fs = require("fs");
const path = require("path");
function loadConfig(configPath) {
    const base = process.cwd();
    const p = configPath || process.env.SKILLS_CONFIG || path.join(base, "configs", "skills.config.json");
    const raw = fs.readFileSync(p, "utf-8");
    const json = JSON.parse(raw);
    return json;
}
