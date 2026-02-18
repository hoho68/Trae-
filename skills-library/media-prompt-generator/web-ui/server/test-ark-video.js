import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));

// Explicitly load .env files
console.log("Loading ENV...");
try {
    dotenv.config({ path: path.join(currentDir, '.env'), override: true });
    dotenv.config({ path: path.join(currentDir, '../../.env'), override: true });
    dotenv.config({ path: path.join(currentDir, '../../../../.env'), override: true });
    dotenv.config({ path: path.join(currentDir, '../../../../configs/.env'), override: true });
} catch(e) {}

const apiKey = process.env.DOUBAO_API_KEY;
const baseURL = process.env.DOUBAO_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3';
const model = process.env.DOUBAO_VIDEO_MODEL;

const pathsToTry = [
    '/api/v3/contents/generations/tasks', // Correct endpoint
];

async function runTest() {
    console.log("--- Starting Ark Video Generation Test ---");
    console.log(`API Key: ${apiKey ? apiKey.substring(0, 5) + '...' : 'Missing'}`);
    console.log(`Model: ${model}`);
    
    if (!apiKey || !model) {
        console.error("Missing configuration.");
        return;
    }

    const prompt = "A futuristic cyberpunk city with neon lights and rain, highly detailed, 8k resolution, cinematic camera movement --ratio 16:9";

    // Use the correct endpoint
    const url = `${baseURL}/contents/generations/tasks`;
    console.log(`\nPOST ${url}`);

    const body = {
        model: model,
        content: [
            {
                type: "text",
                text: prompt
            }
        ]
    };

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify(body)
        });

        console.log(`Response Status: ${response.status} ${response.statusText}`);
        const rawText = await response.text();
        
        console.log("Response Body:", rawText);
        
        let data;
        try {
            data = JSON.parse(rawText);
        } catch (e) {
            console.log("-> Not JSON");
        }

        if (response.ok) {
            console.log("✅ SUCCESS! Video Task Submitted!");
            console.log("Task ID:", data.id || data.data?.id);
            return;
        } else {
            console.log("❌ Failed to submit task.");
            if (response.status === 400) {
                 console.log("Error Details:", JSON.stringify(data, null, 2));
            }
        }
    } catch (error) {
        console.error(`Error trying ${url}:`, error.message);
    }
}

runTest();