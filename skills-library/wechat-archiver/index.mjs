import fs from "fs";
import path from "path";

// Configuration
const VAULT_ROOT = "E:\\Trae建设\\MyObsidianVault";
const WECHAT_FOLDER = "WeChat";

async function archiveArticle(article) {
    const { title, author, date, content, sourceUrl } = article;

    if (!title || !content) {
        throw new Error("Missing required article fields: title or content");
    }

    // Ensure directory exists
    const targetDir = path.join(VAULT_ROOT, WECHAT_FOLDER);
    if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
    }

    // Sanitize filename
    const safeTitle = title.replace(/[\\/:*?"<>|]/g, "_").trim();
    const filename = `${safeTitle}.md`;
    const filePath = path.join(targetDir, filename);

    // Create Frontmatter
    const frontmatter = [
        "---",
        `title: "${title}"`,
        `author: "${author || 'Unknown'}"`,
        `date: ${date || new Date().toISOString()}`,
        `source: "${sourceUrl || ''}"`,
        "tags:",
        "  - wechat",
        "  - article",
        "---",
        ""
    ].join("\n");

    // Create content body
    const markdownContent = `${frontmatter}\n# ${title}\n\n> Source: [${sourceUrl}](${sourceUrl})\n\n${content}`;

    // Write file
    fs.writeFileSync(filePath, markdownContent, "utf-8");
    
    return {
        ok: true,
        path: filePath,
        filename: filename
    };
}

// CLI entry point
// Directly execute logic based on arguments
const inputArg = process.argv[2];

if (inputArg) {
    let article;
    try {
        // Check if inputArg is a file path
        if (fs.existsSync(inputArg)) {
            const fileContent = fs.readFileSync(inputArg, 'utf-8');
            article = JSON.parse(fileContent);
        } else {
            // Try parsing as JSON string
            article = JSON.parse(inputArg);
        }

        archiveArticle(article)
            .then(res => {
                console.log("\n--- JSON OUTPUT START ---");
                console.log(JSON.stringify(res));
                console.log("--- JSON OUTPUT END ---\n");
            })
            .catch(err => {
                console.error(JSON.stringify({ error: err.message }));
                process.exit(1);
            });
    } catch (e) {
        console.error(JSON.stringify({ error: "Invalid input: " + e.message }));
        process.exit(1);
    }
} else {
    console.error(JSON.stringify({ error: "No input provided" }));
    process.exit(1);
}

export { archiveArticle };
