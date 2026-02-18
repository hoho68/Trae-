import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectsDir = path.join(__dirname, '../projects');

const args = process.argv.slice(2);
const command = args[0];
const projectNameArg = args[1];

export async function createProject(projectName) {
    if (!projectName) {
        throw new Error("Please provide a project name.");
    }
    
    const projectPath = path.join(projectsDir, projectName);

    if (fs.existsSync(projectPath)) {
        console.log(`Project ${projectName} already exists.`);
        return { success: false, message: "Project already exists", path: projectPath };
    }
    
    try {
        await fs.ensureDir(projectPath);
        await fs.ensureDir(path.join(projectPath, 'drafts'));
        await fs.ensureDir(path.join(projectPath, 'validated'));
        
        // Default configs
        const defaultChar = {
            name: "Unknown",
            description: "A generic character",
            anchors: {
                clothing: "casual wear",
                hair: "short hair",
                accessories: "none"
            },
            reference_images: []
        };
        
        const defaultStyle = {
            template: "urban_drama",
            lighting_preference: "natural",
            speed_preference: "normal"
        };

        await fs.writeJson(path.join(projectPath, 'character.json'), defaultChar, { spaces: 2 });
        await fs.writeJson(path.join(projectPath, 'style_guide.json'), defaultStyle, { spaces: 2 });
        await fs.writeFile(path.join(projectPath, 'history.log'), `[${new Date().toISOString()}] Project created.\n`);
        
        return { success: true, message: "Project created successfully", path: projectPath };

    } catch (err) {
        console.error("Error creating project:", err);
        throw err;
    }
}

// Simple update helper (placeholder for interactive mode)
async function updateProject(projectName) {
    const projectPath = path.join(projectsDir, projectName);
    if (!fs.existsSync(projectPath)) {
        console.error(`Project ${projectName} does not exist.`);
        return;
    }
    console.log(`To update, please edit the JSON files in ${projectPath} directly.`);
}

const currentFilePath = fileURLToPath(import.meta.url);
if (process.argv[1] === currentFilePath) {
    if (!command) {
        console.log("Usage: node manage.js <create|update> <project_name>");
        console.log("Examples:");
        console.log("  node manage.js create my_short_film");
        process.exit(1);
    }

    switch (command) {
        case 'create':
            createProject(projectNameArg).then(res => {
                if (res.success) {
                    console.log(`✅ ${res.message}!`);
                    console.log(`📂 Location: ${res.path}`);
                    console.log(`👉 Next step: Edit character.json and style_guide.json to customize.`);
                } else {
                    console.log(`⚠️ ${res.message}`);
                }
            });
            break;
        case 'update':
            updateProject(projectNameArg);
            break;
        default:
            console.log("Unknown command. Use 'create' or 'update'.");
    }
}
