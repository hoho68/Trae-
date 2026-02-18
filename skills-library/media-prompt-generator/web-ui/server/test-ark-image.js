import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { submitImageTask, pollImageTask } from '../../src/image-generation.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));

// Explicitly load .env files
console.log("Loading ENV...");
try {
    dotenv.config({ path: path.join(currentDir, '.env'), override: true });
    dotenv.config({ path: path.join(currentDir, '../../.env'), override: true });
    dotenv.config({ path: path.join(currentDir, '../../../../.env'), override: true });
    dotenv.config({ path: path.join(currentDir, '../../../../configs/.env'), override: true });
} catch(e) {}

async function runTest() {
    console.log("--- Starting Ark Image Generation Test ---");
    const prompt = "A futuristic cyberpunk city with neon lights and rain, highly detailed, 8k resolution.";

    try {
        console.log("Submitting task...");
        const taskId = await submitImageTask({ prompt });
        console.log(`✅ SUCCESS! Task Submitted! Result: ${taskId}`);
        
        console.log("Polling for result...");
        const status = await pollImageTask(taskId);
        
        if (status.status === 'success') {
            console.log("Task Completed Successfully!");
            console.log("Result URL:", status.imageUrl);
        } else {
            console.error("Task Failed:", status);
        }

    } catch (error) {
        console.log(`❌ Failed: ${error.message}`);
        if (error.response) {
            console.log("Response Data:", JSON.stringify(error.response.data));
        }
    }
}

runTest();