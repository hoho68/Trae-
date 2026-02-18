import { Stagehand } from "@browserbasehq/stagehand";
import { z } from "zod";
import dotenv from "dotenv";
dotenv.config();

async function main() {
  const url = process.argv[2];
  if (!url) {
    console.error("Usage: node scripts/test-stagehand-extract.mjs <url>");
    process.exit(1);
  }

  console.log(`[Stagehand] Starting extraction for: ${url}`);
  
  const stagehand = new Stagehand({
    env: "LOCAL", // Run locally
    headless: true, // Headless mode
  });

  await stagehand.init();
  const page = stagehand.page;

  try {
    await page.goto(url);
    
    const extraction = await stagehand.extract({
      instruction: "Extract the article title, author name, publish date, and the full content text of the article.",
      schema: z.object({
        title: z.string().describe("The title of the article"),
        author: z.string().optional().describe("The author or official account name"),
        date: z.string().optional().describe("The publish date if available"),
        content: z.string().describe("The full text content of the article"),
      }),
    });

    console.log("\n--- Extraction Result ---\n");
    console.log(JSON.stringify(extraction, null, 2));
    console.log("\n-------------------------\n");

  } catch (error) {
    console.error("[Stagehand] Error:", error);
  } finally {
    await stagehand.close();
  }
}

main();
