import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const kbDir = path.join(__dirname, '../knowledge-base');
const rawPromptsPath = path.join(kbDir, 'learned_prompts/raw.json');

const args = process.argv.slice(2);
const rawPrompt = args.join(" ");

if (!rawPrompt) {
    console.log("Usage: node ingest.js \"<prompt text>\"");
    process.exit(1);
}

async function ingestPrompt() {
    try {
        await fs.ensureFile(rawPromptsPath);
        let currentData = [];
        try {
            currentData = await fs.readJson(rawPromptsPath);
        } catch (e) {
            // File might be empty or new
        }

        const entry = {
            content: rawPrompt,
            date: new Date().toISOString(),
            tags: [] // Placeholder for future auto-tagging logic
        };

        currentData.push(entry);
        await fs.writeJson(rawPromptsPath, currentData, { spaces: 2 });

        console.log("✅ Prompt ingested into Knowledge Base (Raw collection).");
        console.log("Future versions will auto-analyze this prompt for new 6-Prism modifiers.");

    } catch (err) {
        console.error("Ingest failed:", err);
    }
}

ingestPrompt();
