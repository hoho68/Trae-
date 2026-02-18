const { Readability } = require("@mozilla/readability");
const { JSDOM } = require("jsdom");
const http = require("http");
const https = require("https");

const url = process.argv[2];
if (!url) {
  console.error("Usage: node scripts/test-readability.js <url>");
  process.exit(1);
}

console.log(`[Readability] Fetching: ${url}`);

const client = url.startsWith("https") ? https : http;
client.get(url, (res) => {
  let html = "";
  res.on("data", (chunk) => html += chunk);
  res.on("end", () => {
    try {
      const doc = new JSDOM(html, { url });
      const reader = new Readability(doc.window.document);
      const article = reader.parse();
      
      console.log("\n--- Extraction Result ---\n");
      if (article) {
        console.log("Title:", article.title);
        console.log("Byline:", article.byline);
        console.log("Length:", article.length);
        console.log("Excerpt:", article.excerpt);
        console.log("\n--- Content (First 500 chars) ---\n");
        console.log(article.textContent.slice(0, 500).trim() + "...");
      } else {
        console.error("Failed to parse article content.");
      }
      console.log("\n-------------------------\n");
    } catch (e) {
      console.error("[Readability] Error parsing HTML:", e);
    }
  });
}).on("error", (e) => {
  console.error("[Readability] Request error:", e);
});
