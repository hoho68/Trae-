import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const OpenAI = require('openai');

import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Helper to clean Base64
function cleanBase64(str) {
    if (!str) return null;
    if (str.includes('base64,')) {
        return str.split('base64,')[1];
    }
    return str;
}

// Define __dirname manually for ESM
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.resolve(__dirname, '../uploads');

// Ark (Doubao) based Image Generation - OpenAI Compatible API
export async function submitImageTask(params) {
    const { prompt, referenceImageBase64, referenceImageBase64s, referenceImagePaths } = params; 
    
    // Normalize references (unused for now in standard endpoint, but kept for future)
    let hasReferences = (referenceImagePaths && referenceImagePaths.length > 0) || 
                        (referenceImageBase64s && referenceImageBase64s.length > 0) || 
                        !!referenceImageBase64;

    if (hasReferences) {
        console.warn("[Ark Image] Warning: Reference images provided but current endpoint only supports Text-to-Image. Ignoring references.");
    }

    // Use DOUBAO_API_KEY from env
    const apiKey = process.env.DOUBAO_API_KEY;
    const baseURL = process.env.DOUBAO_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3';
    // Use IMAGE MODEL (Endpoint ID)
    const model = process.env.DOUBAO_IMAGE_MODEL;

    if (!apiKey) {
        throw new Error("Doubao API Key (DOUBAO_API_KEY) not configured.");
    }
    if (!model) {
        throw new Error("Doubao Image Model (DOUBAO_IMAGE_MODEL) not configured.");
    }

    console.log(`[Ark Image] Using API Key: ${apiKey.substring(0, 5)}...`);
    console.log(`[Ark Image] Using Model: ${model}`);

    // Construct OpenAI Compatible URL
    const url = `${baseURL}/images/generations`;

    const body = {
        model: model,
        prompt: prompt,
        size: "2048x2048", // Required minimum for Seedream
        n: 1
    };

    try {
        console.log(`[Ark Image] Submitting Task to ${url}... Prompt: ${prompt.length} chars`);
        
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify(body)
        });

        if (!response.ok) {
            const errText = await response.text();
            throw new Error(`Ark Image Submission Failed: ${response.status} ${errText}`);
        }

        const data = await response.json();
        
        // Check for synchronous result (OpenAI format)
        if (data.data && data.data.length > 0 && data.data[0].url) {
            const imageUrl = data.data[0].url;
            console.log(`[Ark Image] Success! Image URL: ${imageUrl.substring(0, 50)}...`);
            return `URL:${imageUrl}`;
        }
        
        // Fallback: Check for async task ID (if API behavior differs)
        const taskId = data.id || (data.data && data.data.id);
        if (taskId) {
            console.log(`[Ark Image] Task Submitted (Async). ID: ${taskId}`);
            return taskId;
        }

        throw new Error(`Unexpected response format: ${JSON.stringify(data)}`);

    } catch (error) {
        console.error("[Ark Image] Submission Error:", error);
        throw error;
    }
}

export async function pollImageTask(taskId) {
    // If we return URL:... this function won't be called by the backend for that task.
    // But for legacy compatibility or if async is returned:
    const apiKey = process.env.DOUBAO_API_KEY;
    const baseURL = process.env.DOUBAO_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3';
    
    // If taskId is actually a URL (shouldn't happen due to logic in server/index.js, but just in case)
    if (taskId.startsWith("http")) return { status: "success", imageUrl: taskId };

    // Construct Poll URL (Unified API style - might fail if we switched to OpenAI style)
    // But since we are using OpenAI style for submit, we likely won't get a taskId that needs polling via Unified API.
    // If we do get a taskId, it might be an OpenAI Batch ID or similar, which needs a different poll endpoint.
    // For now, we assume synchronous success.
    
    return { status: "failed", error: "Polling not supported for synchronous endpoint" };
}
