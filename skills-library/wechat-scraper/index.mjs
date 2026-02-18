import puppeteer from "puppeteer-core";
import { Readability } from "@mozilla/readability";
import { JSDOM } from "jsdom";
import fs from "fs";
import path from "path";

console.log("[DEBUG] Script loaded successfully");

// Function to find Chrome/Edge executable
function findBrowserPath() {
    console.log("[DEBUG] Searching for browser...");
    const paths = [
        "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
        "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
    ];
    for (const p of paths) {
        if (fs.existsSync(p)) {
            console.log(`[DEBUG] Found browser at: ${p}`);
            return p;
        }
    }
    console.error("[DEBUG] No browser found!");
    return null;
}

async function extractWeChatArticle(url) {
    console.log(`[DEBUG] Starting extraction for: ${url}`);
    const executablePath = findBrowserPath();
    if (!executablePath) {
        throw new Error("Local Chrome or Edge browser not found. Please install Chrome or Edge.");
    }

    // Launch browser
    console.log("[DEBUG] Launching Puppeteer...");
    const browser = await puppeteer.launch({
        executablePath,
        headless: "new",
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-blink-features=AutomationControlled' // Hide puppeteer trace
        ]
    });
    console.log("[DEBUG] Browser launched");

    try {
        const page = await browser.newPage();
        
        // Set a realistic User-Agent
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

        // Navigate
        console.log("[DEBUG] Navigating to URL...");
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
        console.log("[DEBUG] Page loaded");

        // Check for verification
        const title = await page.title();
        console.log(`[DEBUG] Page title: ${title}`);
        if (title.includes("验证") || title.includes("Verify")) {
            throw new Error("WeChat anti-scraping verification triggered.");
        }

        // Get HTML content
        const html = await page.content();

        // Parse with Readability
        console.log("[DEBUG] Parsing content with Readability...");
        const doc = new JSDOM(html, { url });
        const reader = new Readability(doc.window.document);
        const article = reader.parse();

        if (!article) {
            throw new Error("Readability failed to parse article content.");
        }

        const result = {
            title: article.title,
            author: article.byline || "Unknown",
            date: new Date().toISOString(),
            content: article.textContent.trim(),
            html: article.content
        };

        // Attempt metadata extraction
        try {
            console.log("[DEBUG] Extracting WeChat metadata...");
            const metadata = await page.evaluate(() => {
                return {
                    wxTitle: document.querySelector("#activity-name")?.textContent?.trim() || 
                             document.querySelector(".rich_media_title")?.textContent?.trim(),
                    wxAuthor: document.querySelector("#js_name")?.textContent?.trim() || 
                              document.querySelector(".rich_media_meta_nickname")?.textContent?.trim(),
                    wxDate: document.querySelector("#publish_time")?.textContent?.trim()
                };
            });

            if (metadata.wxTitle) result.title = metadata.wxTitle;
            if (metadata.wxAuthor) result.author = metadata.wxAuthor;
            if (metadata.wxDate) result.date = metadata.wxDate;
        } catch (e) {
            console.warn("[DEBUG] Metadata extraction failed:", e);
        }

        return result;

    } catch (error) {
        console.error("[DEBUG] Error during extraction:", error);
        throw error;
    } finally {
        console.log("[DEBUG] Closing browser...");
        await browser.close();
    }
}

// CLI entry point - Simplified for debugging
console.log("[DEBUG] Checking CLI arguments:", process.argv);
const url = process.argv[2];

if (url) {
    console.log("[DEBUG] URL detected, invoking function...");
    extractWeChatArticle(url)
        .then(data => {
            const outputPath = path.resolve(process.cwd(), 'drafts/article_1_public.json');
            fs.writeFileSync(outputPath, JSON.stringify(data, null, 2));
            console.log(`[DEBUG] Output written to ${outputPath}`);
        })
        .catch(err => {
            console.error(JSON.stringify({ error: err.message }));
            process.exit(1);
        });
} else {
    console.log("[DEBUG] No URL provided via CLI args");
}

export { extractWeChatArticle };
