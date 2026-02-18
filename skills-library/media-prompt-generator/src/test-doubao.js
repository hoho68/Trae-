import OpenAI from "openai";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from 'url';

// Load .env from correct path (Absolute path to be safe)
dotenv.config({ path: 'E:/Trae建设/configs/.env' });

console.log("=== API Test Diagnostic ===");
console.log("1. Checking Environment Variables...");
console.log("- DOUBAO_API_KEY Present:", !!process.env.DOUBAO_API_KEY);
console.log("- DOUBAO_BASE_URL:", process.env.DOUBAO_BASE_URL);
console.log("- DOUBAO_MODEL:", process.env.DOUBAO_MODEL);

if (!process.env.DOUBAO_API_KEY || !process.env.DOUBAO_MODEL) {
    console.error("❌ ERROR: Missing API Key or Model ID in .env");
    process.exit(1);
}

const client = new OpenAI({
    apiKey: process.env.DOUBAO_API_KEY,
    baseURL: process.env.DOUBAO_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3',
});

async function testConnection() {
    console.log("\n2. Sending Test Request to Doubao API...");
    try {
        const completion = await client.chat.completions.create({
            messages: [
                { role: "system", content: "You are a helpful assistant." },
                { role: "user", content: "Say 'Hello World' in Chinese." }
            ],
            model: process.env.DOUBAO_MODEL,
        });

        console.log("✅ SUCCESS! API Response Received:");
        console.log("----------------------------------------");
        console.log(completion.choices[0].message.content);
        console.log("----------------------------------------");
    } catch (error) {
        console.error("❌ API CALL FAILED:");
        console.error("Error Name:", error.name);
        console.error("Error Message:", error.message);
        if (error.response) {
            console.error("Status:", error.status);
            console.error("Data:", JSON.stringify(error.response.data, null, 2));
        }
    }
}

testConnection();