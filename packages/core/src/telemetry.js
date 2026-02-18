"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Logger = exports.Metrics = void 0;
const fs = require("fs");
const path = require("path");
class Metrics {
    constructor() {
        this.entries = [];
    }
    add(e) {
        this.entries.push(e);
    }
    summary() {
        const groups = {};
        for (const e of this.entries) {
            const k = e.skillId;
            const g = groups[k] || { count: 0, ok: 0, avg: 0 };
            g.count += 1;
            if (e.ok)
                g.ok += 1;
            g.avg = ((g.avg * (g.count - 1)) + e.durationMs) / g.count;
            groups[k] = g;
        }
        return groups;
    }
}
exports.Metrics = Metrics;
class Logger {
    constructor(logDir = path.join(process.cwd(), "logs")) {
        this.logDir = logDir;
        if (!fs.existsSync(this.logDir))
            fs.mkdirSync(this.logDir, { recursive: true });
    }
    write(entry) {
        const line = JSON.stringify(entry) + "\n";
        fs.appendFileSync(path.join(this.logDir, "skills.log"), line);
    }
}
exports.Logger = Logger;
