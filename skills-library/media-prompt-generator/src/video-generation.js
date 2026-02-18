import { createRequire } from 'module';
const require = createRequire(import.meta.url);
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Define __dirname manually for ESM
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.resolve(__dirname, '../uploads');

// Helper to get Base64 from Path or URL (Shared logic with image-generation)
async function getBase64FromPath(filePathOrId) {
    try {
        let targetPath = filePathOrId;
        
        // Check if it's just a filename/ID (no path separators)
        if (!filePathOrId.includes('/') && !filePathOrId.includes('\\')) {
            targetPath = path.join(UPLOADS_DIR, filePathOrId);
        } else {
            if (!fs.existsSync(targetPath)) {
                const basename = path.basename(filePathOrId);
                const potentialPath = path.join(UPLOADS_DIR, basename);
                if (fs.existsSync(potentialPath)) {
                    targetPath = potentialPath;
                }
            }
        }

        if (!fs.existsSync(targetPath)) {
            // It might be a real base64 string, or just invalid path
            if (filePathOrId.startsWith('data:') || filePathOrId.length > 200) {
                 return filePathOrId; // Assume it's base64 data
            }
            console.warn(`[Ark Video] File not found: ${targetPath}`);
            return null;
        }
        
        const buffer = await fs.promises.readFile(targetPath);
        return buffer.toString('base64');
    } catch (err) {
        // If error, maybe it was a base64 string?
        if (filePathOrId && (filePathOrId.startsWith('data:') || filePathOrId.length > 200)) {
            return filePathOrId;
        }
        console.warn(`Failed to read file ${filePathOrId}:`, err);
        return null;
    }
}

// Helper to clean Base64
function cleanBase64(str) {
    if (!str) return null;
    if (str.includes('base64,')) {
        return str.split('base64,')[1];
    }
    return str;
}

// Ark (Doubao) based Video Generation
export async function submitVideoTask(params) {
    const { prompt, prismConfig, startImageBase64, endImageBase64 } = params;
    
    // Resolve start/end images (could be paths or base64)
    let finalStartBase64 = null;
    let finalEndBase64 = null;

    if (startImageBase64) {
        finalStartBase64 = await getBase64FromPath(startImageBase64);
    }
    if (endImageBase64) {
        finalEndBase64 = await getBase64FromPath(endImageBase64);
    }

    // Use DOUBAO_API_KEY from env
    const apiKey = process.env.DOUBAO_API_KEY;
    const baseURL = process.env.DOUBAO_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3';
    // Use VIDEO MODEL (Endpoint ID)
    const model = process.env.DOUBAO_VIDEO_MODEL;

    if (!apiKey) {
        throw new Error("Doubao API Key (DOUBAO_API_KEY) not configured.");
    }
    if (!model) {
        throw new Error("Doubao Video Model (DOUBAO_VIDEO_MODEL) not configured.");
    }

    console.log(`[Ark Video] Using API Key: ${apiKey.substring(0, 5)}...`);
    console.log(`[Ark Video] Using Model: ${model}`);

    // Construct URL - Correct Endpoint for Video Tasks
    const url = `${baseURL}/contents/generations/tasks`;

    // Prepare Prompt with parameters embedded (MCP style)
    let textWithParams = prompt;
    // Append ratio if not present
    if (!textWithParams.includes("--ratio")) {
        // Default to 16:9 if not specified
        const ratio = params.ratio || "16:9";
        textWithParams += ` --ratio ${ratio}`;
    }
    // Append duration if needed (optional)
    if (params.duration && !textWithParams.includes("--dur")) {
         textWithParams += ` --dur ${params.duration}`;
    }

    const content = [
        {
            type: "text",
            text: textWithParams
        }
    ];

    // Handle Start Image (Image-to-Video)
    if (finalStartBase64) {
        const base64Str = cleanBase64(finalStartBase64);
        content.push({
            type: "image_url",
            image_url: {
                url: `data:image/png;base64,${base64Str}`
            }
        });
    }

    // Handle End Image (if supported by model, or as reference)
    if (finalEndBase64) {
        const base64Str = cleanBase64(finalEndBase64);
        content.push({
            type: "image_url",
            image_url: {
                url: `data:image/png;base64,${base64Str}`
            },
            role: "reference_image" // Assuming this role for end frame or generic reference
        });
    }

    const body = {
        model: model,
        content: content
    };

    try {
        console.log(`[Ark Video] Submitting Task to ${url}... Prompt: ${prompt.length} chars`);
        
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
            throw new Error(`Ark Video Submission Failed: ${response.status} ${errText}`);
        }

        const data = await response.json();
        
        // If inference returns a task_id (async)
        const taskId = data.id || (data.data && data.data.id);
        
        if (!taskId) {
             throw new Error(`No Task ID returned: ${JSON.stringify(data)}`);
        }

        console.log(`[Ark Video] Task Submitted. ID: ${taskId}`);
        return taskId;

    } catch (error) {
        console.error("[Ark Video] Submission Error:", error);
        throw error;
    }
}

export async function pollVideoTask(taskId) {
    const apiKey = process.env.DOUBAO_API_KEY;
    const baseURL = process.env.DOUBAO_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3';
    
    // Construct Poll URL
    const url = `${baseURL}/contents/generations/tasks/${taskId}`;

    try {
        const response = await fetch(url, {
            headers: {
                'Authorization': `Bearer ${apiKey}`
            }
        });

        if (!response.ok) {
             // If 404, maybe task endpoint is different
             return { status: "error", error: `Poll failed: ${response.status}` };
        }

        const data = await response.json();
        
        // Check status
        // Response format usually: { id, status: "succeeded"|"failed"|"queued"|"running", content: {...} }
        // Or data.result.video_url
        
        const status = data.status; // "queued", "running", "succeeded", "failed"
        
        if (status === 'succeeded' || status === 'success') {
            // Video URL location might be in data.content.video_url or similar
            // Based on MCP code, it just returns result.
            // Let's guess standard location or inspect debug logs if it fails.
            // Usually data.result.video_url or data.content[0].video_url
            
            // Let's look for any URL in the object
            const videoUrl = data.result?.video_url || 
                           data.content?.[0]?.video_url || 
                           data.content?.video_url ||
                           data.data?.video?.url ||
                           (data.content && Array.isArray(data.content) ? data.content.find(c => c.type === 'video_url')?.video_url?.url : null);
                           
            return { status: "success", videoUrl };
        } else if (status === 'failed') {
            return { status: "failed", error: JSON.stringify(data.error || data.msg) };
        } else {
            return { status: "processing" };
        }
    } catch (error) {
        console.warn(`[Ark Video] Polling warning: ${error.message}`);
        return { status: "error", error: error.message };
    }
}

// Legacy stub
export async function generateJimengVideo(prompt, prismConfig) {
    const taskId = await submitVideoTask({ prompt, prismConfig });
    for (let i = 0; i < 40; i++) {
        await new Promise(r => setTimeout(r, 3000));
        const res = await pollVideoTask(taskId);
        if (res.status === "success") return res.videoUrl;
        if (res.status === "failed") throw new Error(res.error);
    }
    throw new Error("Timeout");
}
