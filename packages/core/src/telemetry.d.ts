export interface MetricEntry {
    skillId: string;
    provider: string;
    durationMs: number;
    ok: boolean;
    error?: string;
    at: number;
}
export declare class Metrics {
    private entries;
    add(e: MetricEntry): void;
    summary(): Record<string, {
        count: number;
        ok: number;
        avg: number;
    }>;
}
export declare class Logger {
    private readonly logDir;
    constructor(logDir?: string);
    write(entry: Record<string, unknown>): void;
}
