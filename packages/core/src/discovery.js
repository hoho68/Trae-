"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.scanSkillsDir = scanSkillsDir;
exports.watchSkillsDir = watchSkillsDir;
const fs = require("fs");
const path = require("path");
function scanSkillsDir(root) {
    const dir = path.join(root, "skills");
    if (!fs.existsSync(dir))
        return [];
    const files = fs.readdirSync(dir).filter(f => f.endsWith(".json"));
    const result = [];
    for (const f of files) {
        try {
            const raw = fs.readFileSync(path.join(dir, f), "utf-8");
            const json = JSON.parse(raw);
            if (json && json.id && json.name)
                result.push(json);
        }
        catch { }
    }
    return result;
}
function watchSkillsDir(root, onChange) {
    const dir = path.join(root, "skills");
    if (!fs.existsSync(dir))
        return;
    fs.watch(dir, { persistent: false }, () => onChange());
}
