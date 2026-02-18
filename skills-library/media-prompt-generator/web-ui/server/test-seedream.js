import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
// import fetch from 'node-fetch'; // Use global fetch in Node 18+

const currentDir = path.dirname(fileURLToPath(import.meta.url));

// Load env
dotenv.config({ path: path.join(currentDir, '../../../../configs/.env') });

const apiKey = process.env.DOUBAO_API_KEY;
const model = process.env.DOUBAO_IMAGE_MODEL;
const baseUrl = process.env.DOUBAO_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3';

console.log(`API Key: ${apiKey?.substring(0, 5)}...`);
console.log(`Model: ${model}`);
console.log(`Base URL: ${baseUrl}`);

async function testEndpoint(endpoint, payload, name) {
    console.log(`\n--- Testing ${name} ---`);
    const url = `${baseUrl}${endpoint}`;
    console.log(`URL: ${url}`);
    
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify(payload)
        });

        const text = await response.text();
        console.log(`Status: ${response.status}`);
        if (response.ok) {
            console.log("✅ SUCCESS!");
            console.log("Response:", text.substring(0, 200) + "...");
            return true;
        } else {
            console.log("❌ FAILED");
            console.log("Error:", text);
            return false;
        }
    } catch (e) {
        console.log("❌ EXCEPTION:", e.message);
        return false;
    }
}

async function run() {
    const prompt = "A cute cat";

    // 1. Try OpenAI Compatible Endpoint
    await testEndpoint('/images/generations', {
        model: model,
        prompt: prompt,
        size: "1024x1024"
    }, "OpenAI Compatible Endpoint");

    // 2. Try CV Endpoint (Common for Doubao)
    await testEndpoint('/cv/images/generations', {
        model: model,
        prompt: prompt,
        req_key: "high_aes_general_v21_L" // Often needed for CV models, or just generic
    }, "CV Endpoint (Variant 1)");
    
     // 3. Try CV Endpoint (Variant 2 - Simple)
    await testEndpoint('/cv/images/generations', {
        model: model,
        prompt: prompt
    }, "CV Endpoint (Variant 2)");
}

run();
