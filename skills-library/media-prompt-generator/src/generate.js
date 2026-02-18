import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';
import OpenAI from 'openai';
import dotenv from 'dotenv';
import axios from 'axios';
import * as cheerio from 'cheerio';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load env relative to this file, so it works regardless of CWD
dotenv.config({ path: path.join(__dirname, '../../../configs/.env') });

const projectsDir = path.join(__dirname, '../projects');
const kbDir = path.join(__dirname, '../knowledge-base');

const args = process.argv.slice(2);
const projectName = args[0];
const sceneDescription = args[1] || "A cinematic shot of the character.";

const projectPath = (name) => path.join(projectsDir, name);

// Initialize OpenAI client if key exists
const getAIClient = (modelId) => {
    // Default config (OpenAI)
    let apiKey = process.env.OPENAI_API_KEY;
    let baseURL = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
    let model = process.env.OPENAI_MODEL || "gpt-3.5-turbo";

    // Dynamic config based on model selection
    switch(modelId) {
        case 'doubao-pro':
            apiKey = process.env.DOUBAO_API_KEY || process.env.OPENAI_API_KEY;
            baseURL = process.env.DOUBAO_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3';
            model = process.env.DOUBAO_MODEL || 'doubao-pro-32k'; // User needs to set this specific endpoint ID
            break;
        case 'claude-3-5-sonnet':
            apiKey = process.env.ANTHROPIC_API_KEY || process.env.OPENAI_API_KEY;
            // Assuming using a proxy that is OpenAI compatible for simplicity in this demo
            // or user sets OPENAI_BASE_URL to a OneAPI instance
            model = 'claude-3-5-sonnet-20240620';
            break;
        case 'deepseek-chat':
            apiKey = process.env.DEEPSEEK_API_KEY || process.env.OPENAI_API_KEY;
            baseURL = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1';
            model = 'deepseek-chat';
            break;
        case 'gpt-4o':
            model = 'gpt-4o';
            break;
    }

    if (!apiKey) return null;

    return {
        client: new OpenAI({ apiKey, baseURL }),
        model
    };
};

async function aiOptimize(basePrompt, context, modelId) {
    const aiConfig = getAIClient(modelId);
    if (!aiConfig) return { en: basePrompt.en, cn: basePrompt.cn, ai: false };

    const { client, model } = aiConfig;

    try {
        const systemPrompt = `You are an expert AI Video Prompt Engineer acting as a "6-Prism Video Director".
        
        [Project Context]
        Style: ${JSON.stringify(context.style)}
        Character: ${JSON.stringify(context.character)}
        
        [6-Prism Configuration (MUST FOLLOW)]
        1. Camera (S): ${context.prism.camera}
        2. Lighting (T): ${context.prism.lighting}
        3. Physics (P): ${context.prism.physics ? "Enable fluid/hair/cloth simulation" : "Standard physics"}
        4. Speed (E): ${context.prism.speed}
        5. Atmosphere (A): ${context.prism.atmosphere.join(", ")}
        
        [Knowledge Base References - Use these styles]
        ${context.rag}
        
        [Task]
        Refine the user's base prompt into a high-quality video prompt.
        
        [Chain of Thought - Step-by-Step]
        1. Analyze the Action (S) in the context of the Character (C).
        2. Apply the Camera Movement (S) to enhance the storytelling.
        3. Set the Lighting (T) and Atmosphere (A) to match the references.
        4. Adjust the visual pacing based on Speed (E).
        
        [Output Rules]
        - Return a JSON object with two fields: "promptEN" and "promptCN".
        - "promptEN": The final, detailed English prompt for video generation.
        - "promptCN": A "Director's Note" explaining how the 6-Prism elements were applied (in Chinese).
        - Do NOT add markdown code blocks.`;

        const completion = await client.chat.completions.create({
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: `Base Prompt: ${basePrompt.en}\n\nOriginal Action: ${context.action}` }
            ],
            model: model,
            // Remove JSON mode to allow for more flexible reasoning output, or handle potential non-JSON returns
            // response_format: { type: "json_object" } 
        });

        const rawContent = completion.choices[0].message.content;
        console.log(`[AI Debug] Raw AI Response:`, rawContent);

        // Try to parse JSON, if it fails, wrap the raw text
        let result;
        try {
            // Find JSON in the response if it's wrapped in markdown code blocks
            const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
            const jsonStr = jsonMatch ? jsonMatch[0] : rawContent;
            result = JSON.parse(jsonStr);
        } catch (e) {
            console.warn("[AI Debug] Failed to parse JSON, using raw text fallback");
            result = {
                promptEN: rawContent,
                promptCN: "AI Output (Raw Format)"
            };
        }
        
        return { en: result.promptEN, cn: result.promptCN, ai: true };

    } catch (error) {
        console.warn(`AI Optimization failed (${model}):`, error.message);
        return { en: basePrompt.en, cn: basePrompt.cn, ai: false };
    }
}

export async function analyzeVideoContent(videoUrl) {
    // 1. Check Config
    const apiKey = process.env.DOUBAO_API_KEY;
    const baseUrl = process.env.DOUBAO_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3';
    // Use the main model for text analysis if no specific video model is set
    const analysisModel = process.env.DOUBAO_MODEL; 

    if (!apiKey) {
        throw new Error("Doubao API Key not configured.");
    }

    console.log(`[Video Analysis] Starting analysis for: ${videoUrl}`);
    let scrapedData = null;

    // 2. Try Metadata Scraping (The "Reading" Strategy)
    try {
        console.log("[Video Analysis] Attempting to scrape metadata...");
        const response = await axios.get(videoUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            },
            timeout: 5000 // 5s timeout
        });
        
        const $ = cheerio.load(response.data);
        const title = $('title').text().trim();
        const description = $('meta[name="description"]').attr('content') || $('meta[property="og:description"]').attr('content') || "";
        const keywords = $('meta[name="keywords"]').attr('content') || "";
        
        // Bilibili Specific Scraping (Fallback if meta tags are empty)
        // Note: Bilibili descriptions are often in .video-desc or #v_desc
        let biliDesc = "";
        if (videoUrl.includes("bilibili.com")) {
             // Cheerio might not get dynamic content, but often basic meta works.
             // If not, we just rely on title.
        }

        if (title) {
            scrapedData = {
                title,
                description: description.substring(0, 500), // Limit length
                keywords
            };
            console.log(`[Video Analysis] Scraped: ${title}`);
        }
    } catch (scrapeError) {
        console.warn(`[Video Analysis] Scraping failed: ${scrapeError.message}. Proceeding with URL only.`);
    }

    // 3. AI Inference (Reasoning based on Metadata)
    const client = new OpenAI({ apiKey, baseURL: baseUrl });

    try {
        // Build the context for AI
        let contentPrompt = `I need you to analyze the style of a video based on its available metadata.
        
        Video URL: ${videoUrl}`;

        if (scrapedData) {
            contentPrompt += `\n\n[Scraped Metadata]
            Title: ${scrapedData.title}
            Description: ${scrapedData.description}
            Keywords: ${scrapedData.keywords}
            `;
        } else {
            contentPrompt += `\n\n(Note: I could not scrape the page content. Please try to infer from the URL structure if possible, or state that info is missing.)`;
        }

        contentPrompt += `\n\nTask:
        1. Infer the likely visual style based on the title and description.
        2. Output a valid JSON object with the following keys (DO NOT use code blocks):
           - camera: "static shot" | "dolly zoom" | "pan left" | "tracking shot" | "low angle" | "drone shot" | "handheld" (Choose the closest match)
           - lighting: "natural" | "golden hour" | "blue hour" | "cinematic" | "studio" | "neon" | "rembrandt" (Choose the closest match)
           - atmosphere: ["Tag1", "Tag2"] (e.g., Cyberpunk, Wuxia, Noir, Ghibli, Cinematic, 8k, Volumetric Fog, Neon, Mystery, Tension)
           - physics: boolean (true if scene implies fluid/hair/cloth movement)
           - speed: "slow motion" | "normal" | "hyperlapse"
           - description: "A brief summary of the visual style."
        `;

        const completion = await client.chat.completions.create({
            model: analysisModel,
            messages: [
                { role: "user", content: contentPrompt }
            ]
            // Removed response_format: { type: "json_object" } because some models don't support it
        });

        const analysisText = completion.choices[0].message.content;
        let analysisJson;
        try {
            // Try to extract JSON from code blocks if present
            const jsonMatch = analysisText.match(/```json\n([\s\S]*?)\n```/) || analysisText.match(/\{[\s\S]*\}/);
            const jsonStr = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : analysisText;
            analysisJson = JSON.parse(jsonStr);
        } catch (e) {
            console.warn("Failed to parse AI JSON, falling back to text.");
            analysisJson = { description: analysisText, camera: "static shot", lighting: "natural", atmosphere: [], physics: false, speed: "normal" };
        }

        return {
            summary: analysisJson.description, // Keep summary for simple display if needed
            data: analysisJson, // The structured data
            raw: analysisText,
            source: scrapedData ? "metadata_analysis" : "url_inference"
        };

    } catch (error) {
        console.error("[Video Analysis] AI Inference failed:", error);
        
        // Final Fallback if AI also fails
        if (scrapedData) {
            return {
                summary: `Detected Video: "${scrapedData.title}". Description: ${scrapedData.description.substring(0, 100)}...`,
                raw: JSON.stringify(scrapedData),
                source: "raw_scrape"
            };
        }
        throw error;
    }
}

export async function analyzeImageContent(imageBase64) {
    // 1. Check Config
    // Use DOUBAO_VISION_MODEL if set, otherwise fallback to standard model (hoping it supports vision) or fail gracefully
    const visionModelId = process.env.DOUBAO_VISION_MODEL || process.env.DOUBAO_MODEL;
    const apiKey = process.env.DOUBAO_API_KEY;
    const baseUrl = process.env.DOUBAO_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3';

    if (!apiKey) {
        throw new Error("Doubao API Key not configured.");
    }

    console.log(`[Image Analysis] Starting analysis...`);

    const client = new OpenAI({ apiKey, baseURL: baseUrl });

    try {
        const completion = await client.chat.completions.create({
            model: visionModelId,
            messages: [
                {
                    role: "user",
                    content: [
                        { type: "text", text: `Please analyze this image and output a valid JSON object with the following keys (DO NOT use code blocks):
                           - camera: "static shot" | "dolly zoom" | "pan left" | "tracking shot" | "low angle" | "drone shot" | "handheld"
                           - lighting: "natural" | "golden hour" | "blue hour" | "cinematic" | "studio" | "neon" | "rembrandt"
                           - atmosphere: ["Tag1", "Tag2"]
                           - physics: boolean
                           - speed: "normal"
                           - description: "A detailed visual description of the subject, explicitly mentioning:
                             1. Ethnicity and Nationality (e.g., Asian, Chinese, Western, Caucasian).
                             2. Facial features (eye shape, bone structure).
                             3. Hair style and color.
                             4. Clothing and accessories.
                             5. Overall style."` 
                        },
                        {
                            type: "image_url",
                            image_url: {
                                url: imageBase64 // Base64 data URI is supported by standard OpenAI Vision API
                            }
                        }
                    ]
                }
            ]
            // Removed response_format: { type: "json_object" }
        });

        const analysisText = completion.choices[0].message.content;
        let analysisJson;
        try {
            // Try to extract JSON from code blocks if present
            const jsonMatch = analysisText.match(/```json\n([\s\S]*?)\n```/) || analysisText.match(/\{[\s\S]*\}/);
            const jsonStr = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : analysisText;
            analysisJson = JSON.parse(jsonStr);
        } catch (e) {
            console.warn("Failed to parse AI JSON, falling back to text.");
            analysisJson = { description: analysisText, camera: "static shot", lighting: "natural", atmosphere: [], physics: false, speed: "normal" };
        }

        return {
            summary: analysisJson.description,
            data: analysisJson,
            raw: analysisText
        };

    } catch (error) {
        console.error("[Image Analysis] Failed:", error);
        // Provide a clear error message to frontend
        if (error.status === 400 && error.message.includes("model does not support")) {
             throw new Error("Current model does not support image input. Please configure DOUBAO_VISION_MODEL in .env.");
        }
        throw error;
    }
}

export async function analyzeVideoSequence(frames) {
    // 1. Check Config
    const visionModelId = process.env.DOUBAO_VISION_MODEL || process.env.DOUBAO_MODEL;
    const apiKey = process.env.DOUBAO_API_KEY;
    const baseUrl = process.env.DOUBAO_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3';

    if (!apiKey) throw new Error("Doubao API Key not configured.");

    console.log(`[Video Sequence Analysis] Analyzing ${frames.length} frames...`);

    const client = new OpenAI({ apiKey, baseURL: baseUrl });

    try {
        // Construct multi-image content
        const content = [
            { type: "text", text: `These are sequential keyframes from a video (time-ordered). Please analyze the MOTION and CONTINUITY.
            
            Task:
            1. Analyze the camera movement (e.g., is it panning, zooming, tracking?).
            2. Analyze the pacing and editing style.
            3. Output a valid JSON object with:
               - camera: "static shot" | "dolly zoom" | "pan left" | "tracking shot" | "low angle" | "drone shot" | "handheld"
               - lighting: (standard types)
               - atmosphere: [tags]
               - physics: boolean
               - speed: "slow motion" | "normal" | "hyperlapse"
               - description: "A summary of the video's dynamic style and camera movement."`
            }
        ];

        // Add frames
        frames.forEach(frame => {
            content.push({
                type: "image_url",
                image_url: { url: frame }
            });
        });

        const completion = await client.chat.completions.create({
            model: visionModelId,
            messages: [{ role: "user", content: content }]
        });

        const analysisText = completion.choices[0].message.content;
        let analysisJson;
        try {
            const jsonMatch = analysisText.match(/```json\n([\s\S]*?)\n```/) || analysisText.match(/\{[\s\S]*\}/);
            const jsonStr = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : analysisText;
            analysisJson = JSON.parse(jsonStr);
        } catch (e) {
            console.warn("Failed to parse Video Sequence JSON");
            analysisJson = { description: analysisText, camera: "static shot", lighting: "natural", atmosphere: [], physics: false, speed: "normal" };
        }

        return {
            summary: analysisJson.description,
            data: analysisJson,
            raw: analysisText
        };

    } catch (error) {
        console.error("[Video Sequence Analysis] Failed:", error);
        throw error;
    }
}

export async function generatePrompt(projectName, sceneDescription, useAI = false, model = 'doubao-pro', prismConfig = null, videoAnalysis = null, imageAnalysis = null) {
    if (!projectName) {
        throw new Error("Project name is required");
    }
    
    const pPath = projectPath(projectName);

    try {
        // 1. Load Project Data
        if (!fs.existsSync(pPath)) {
             throw new Error(`Project '${projectName}' not found.`);
        }
        
        const character = await fs.readJson(path.join(pPath, 'character.json'));
        const style = await fs.readJson(path.join(pPath, 'style_guide.json'));
        
        // 2. Load Knowledge Base (RAG Preparation)
        const lightingKB = await fs.readJson(path.join(kbDir, 'modifiers/lighting.json'));
        const editingKB = await fs.readJson(path.join(kbDir, 'modifiers/editing.json'));
        const physicsKB = await fs.readJson(path.join(kbDir, 'modifiers/physics.json'));
        const cameraKB = await fs.readJson(path.join(kbDir, 'modifiers/camera.json'));
        const templates = await fs.readJson(path.join(kbDir, 'templates/scenes.json'));
        
        // 3. Resolve Parameters (Use prismConfig if available, else fallback to project defaults)
        const templateData = templates[style.template] || templates['urban_drama'];
        
        // Resolve Camera
        const cameraType = prismConfig?.camera || templateData.camera;
        // RAG: Get camera description/examples if available (mocking simple RAG here as JSON structure is simple)
        // In a real RAG system, we would vector search descriptions. Here we do simple key lookup if possible.
        
        // Resolve Lighting
        let lightingType = prismConfig?.lighting;
        if (!lightingType || lightingType === 'natural') {
             // Fallback logic
             if (style.lighting_preference && lightingKB.lighting_types[style.lighting_preference]) {
                  const options = lightingKB.lighting_types[style.lighting_preference];
                  lightingType = options[Math.floor(Math.random() * options.length)];
             } else {
                  lightingType = templateData.lighting.type;
             }
        }
        
        // Resolve Physics
        const physicsEnabled = prismConfig ? prismConfig.physics : false; // Default off if not provided
        const physicsElements = physicsEnabled ? physicsKB.physics_elements.sort(() => 0.5 - Math.random()).slice(0, 2).join(", ") : "";

        // Resolve Speed
        const speedType = prismConfig?.speed || "normal";
        
        // Resolve Atmosphere
        const atmosphereTags = prismConfig?.atmosphere || [];

        // --- RAG Context Building ---
        // Construct reference examples based on selections
        let referenceContext = "";
        
        // 0. Video Analysis Integration (Highest Priority Reference)
        if (videoAnalysis && videoAnalysis.summary) {
            referenceContext += `[VIDEO REFERENCE STYLE - MUST MIMIC]:\n"${videoAnalysis.summary}"\n\nApply the camera movement, lighting, and pacing described above to the user's scene.\n\n`;
        }

        // 0.5 Image Analysis Integration (High Priority Reference)
        if (imageAnalysis && imageAnalysis.summary) {
            referenceContext += `[IMAGE REFERENCE STYLE - MUST MIMIC]:\n"${imageAnalysis.summary}"\n\nApply the composition, color palette, and lighting described above to the user's scene.\n\n`;
        }

        // 1. Lighting RAG
        // Try to find if the selected lighting has specific keywords in KB
        // (Simplification: Just dumping the category keywords as reference)
        if (lightingKB.lighting_types[lightingType]) {
             referenceContext += `[Lighting Reference - ${lightingType}]: Use keywords like ${lightingKB.lighting_types[lightingType].join(", ")}.\n`;
        }
        
        // 2. Camera RAG (Mocking examples as they aren't in simple JSON yet)
        const cameraExamples = {
            "dolly zoom": "The background seems to expand while the subject remains the same size, creating a vertigo effect.",
            "tracking shot": "The camera smoothly follows the subject from the side, maintaining a constant distance.",
            "low angle": "The camera looks up at the subject, making them appear dominant and powerful.",
            "drone shot": "A high-altitude aerial view capturing the vastness of the environment."
        };
        if (cameraExamples[cameraType]) {
             referenceContext += `[Camera Reference - ${cameraType}]: Style description: "${cameraExamples[cameraType]}".\n`;
        }

        // 4. Construct Final Prompt (Natural Language Flow) - Bilingual
        const anchors = Object.values(character.anchors).join(", ");
        
        const basePromptEN = `
[Subject]: ${character.description}, ${anchors}.
[Action]: ${sceneDescription}
[Environment]: ${templateData.desc}.
[Tech]: ${cameraType}, ${lightingType}, ${physicsElements}, ${speedType}.
[Atmosphere]: ${atmosphereTags.join(", ")}
        `.trim();

        const basePromptCN = `
[主体]: ${character.description} (包含: ${anchors})
[动作]: ${sceneDescription}
[环境]: ${templateData.desc_cn || templateData.desc}
[技术参数]: 
  - 运镜: ${cameraType}
  - 光影: ${lightingType}
  - 物理: ${physicsElements || "无"}
  - 速度: ${speedType}
  - 氛围: ${atmosphereTags.join(", ") || "无"}
        `.trim();

        // --- AI Optimization Step ---
        let finalEN = basePromptEN;
        let finalCN = basePromptCN;
        let finalCN_Condensed = ""; // New field for condensed Chinese prompt
        let isAI = false;

        if (useAI) {
            console.log(`[AI Debug] Starting optimization with model: ${model}`);
            
            const optimizationContext = { 
                style, 
                character, 
                action: sceneDescription,
                prism: {
                    camera: cameraType,
                    lighting: lightingType,
                    physics: physicsEnabled,
                    speed: speedType,
                    atmosphere: atmosphereTags
                },
                rag: referenceContext
            };

            console.log(`[AI Debug] Prism Config:`, JSON.stringify(optimizationContext.prism));
            
            const optimized = await aiOptimize(
                { en: basePromptEN, cn: basePromptCN }, 
                optimizationContext,
                model
            );
            
            console.log(`[AI Debug] AI Result:`, JSON.stringify(optimized));
            
            finalEN = optimized.en;
            finalCN = optimized.cn;
            // Extract or Generate Condensed CN
            // If the model didn't return it (it won't yet), we need to ask for it or mock it.
            // For now, let's assume we update aiOptimize to return it, OR we generate it here with a quick call if needed.
            // To save time/tokens, we will append a request for it in the main prompt.
            
            isAI = optimized.ai;
        }

        // --- Step 5.5: Generate Condensed Chinese Prompt (Director's Cut) ---
        // We do this if useAI is true. 
        if (useAI) {
             const aiConfig = getAIClient(model);
             if (aiConfig) {
                 try {
                     const summaryCompletion = await aiConfig.client.chat.completions.create({
                         model: aiConfig.model,
                         messages: [
                             { role: "system", content: "You are a film director. Rewrite the following technical prompt into a vivid, natural Chinese description (Narrative Prompt) suitable for video generation AI." },
                             { role: "user", content: `Prompt: ${finalEN}\n\nConstraints: < 400 chars, no markdown lists, focus on visual flow and movement. Use professional cinematic language.` }
                         ]
                     });
                     finalCN_Condensed = summaryCompletion.choices[0].message.content;
                 } catch (e) {
                     console.warn("Condensed prompt generation failed");
                     finalCN_Condensed = finalCN;
                 }
             }
        } else {
            finalCN_Condensed = `一个${lightingType}下的${templateData.desc_cn}场景，${character.description}正在${sceneDescription}。运镜为${cameraType}，氛围${atmosphereTags.join(" ")}。`;
        }

        const finalOutput = `=== English Prompt ${isAI ? '(AI Optimized)' : ''} ===\n${finalEN}\n\n=== 中文提示词 (精简版/Director's Cut) ===\n${finalCN_Condensed}\n\n=== 中文技术参数 (详细版) ===\n${finalCN}`;

        // 5. Save to Draft
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const filename = `${timestamp}${isAI ? '_AI' : ''}.txt`;
        const filePath = path.join(pPath, 'drafts', filename);
        
        await fs.ensureDir(path.join(pPath, 'drafts'));
        await fs.writeFile(filePath, finalOutput);
        
        return {
            success: true,
            projectName,
            promptEN: finalEN,
            promptCN: finalCN,
            promptCN_Condensed: finalCN_Condensed, // Return the new field
            filePath,
            filename,
            isAI
        };

    } catch (err) {
        console.error("Generation failed:", err);
        throw err;
    }
}

// CLI Execution Check
const currentFilePath = fileURLToPath(import.meta.url);
if (process.argv[1] === currentFilePath) {
    if (!projectName) {
        console.log("Usage: node generate.js <project_name> [scene_description]");
        process.exit(1);
    }
    generatePrompt(projectName, sceneDescription).then(res => {
        console.log(`\n✨ Generated Prompt for ${res.projectName} (为 ${res.projectName} 生成的提示词):`);
        console.log("------------------------------------------------");
        console.log(`=== English Prompt ===\n${res.promptEN}\n\n=== 中文提示词参考 ===\n${res.promptCN}`);
        console.log("------------------------------------------------");
        console.log(`Saved to (保存至): ${res.filePath}`);
    }).catch(err => {
        // Error already logged
        process.exit(1);
    });
}
