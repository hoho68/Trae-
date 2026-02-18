import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectsDir = path.join(__dirname, '../projects');
const kbDir = path.join(__dirname, '../knowledge-base');

const args = process.argv.slice(2);
const projectNameArg = args[0];
const filenameArg = args[1];
const ratingArg = parseInt(args[2]);

export async function reviewPrompt(projectName, filename, rating) {
    if (!projectName || !filename || isNaN(rating)) {
        throw new Error("Missing arguments: projectName, filename, rating");
    }

    const projectPath = path.join(projectsDir, projectName);
    // Handle both draft path and absolute path if provided
    let draftPath = path.join(projectPath, 'drafts', filename);
    // Check if filename is actually just the name or a full path
    if (path.isAbsolute(filename)) {
        draftPath = filename;
    }
    
    // Validated path should always be in the project folder
    const baseName = path.basename(filename);
    const validatedPath = path.join(projectPath, 'validated', baseName);

    try {
        if (!fs.existsSync(draftPath)) {
             // Try checking directly in drafts if it was just a filename
             const altPath = path.join(projectPath, 'drafts', filename);
             if (fs.existsSync(altPath)) {
                 draftPath = altPath;
             } else {
                 throw new Error(`Draft file not found: ${draftPath}`);
             }
        }

        // 1. Move to Validated
        const content = await fs.readFile(draftPath, 'utf8');
        await fs.move(draftPath, validatedPath, { overwrite: true });
        
        // 2. Log History
        const logEntry = `[${new Date().toISOString()}] Reviewed: ${baseName} | Rating: ${rating}/5\n`;
        await fs.appendFile(path.join(projectPath, 'history.log'), logEntry);

        // 3. Knowledge Distillation (if high rating)
        let addedToKB = false;
        if (rating >= 4) {
            const bestPracticesPath = path.join(kbDir, 'best_practices.json');
            // Ensure file exists
            if (!fs.existsSync(bestPracticesPath)) {
                await fs.writeJson(bestPracticesPath, []);
            }
            
            const bestPractices = await fs.readJson(bestPracticesPath);
            
            bestPractices.push({
                source_project: projectName,
                rating: rating,
                content: content,
                date: new Date().toISOString()
            });
            
            await fs.writeJson(bestPracticesPath, bestPractices, { spaces: 2 });
            addedToKB = true;
        }

        return {
            success: true,
            validatedPath,
            addedToKB
        };

    } catch (err) {
        console.error("Review failed:", err);
        throw err;
    }
}

// CLI Execution Check
const currentFilePath = fileURLToPath(import.meta.url);
if (process.argv[1] === currentFilePath) {
    if (!projectNameArg || !filenameArg || isNaN(ratingArg)) {
        console.log("Usage: node review.js <project_name> <filename> <rating 1-5>");
        process.exit(1);
    }

    reviewPrompt(projectNameArg, filenameArg, ratingArg).then(res => {
        console.log(`✅ Moved to validated: ${res.validatedPath}`);
        if (res.addedToKB) {
            console.log(`🌟 High rating! Added to Knowledge Base (Best Practices).`);
        }
    });
}
