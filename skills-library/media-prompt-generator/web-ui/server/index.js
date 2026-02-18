import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import multer from 'multer';

// Calculate dirname for dotenv loading (renamed to avoid conflict with later declaration)
const currentDir = path.dirname(fileURLToPath(import.meta.url));

// Explicitly load .env files from potential locations, overriding existing vars
// 1. Current directory
dotenv.config({ path: path.join(currentDir, '.env'), override: true });
// 2. Project root (media-prompt-generator)
dotenv.config({ path: path.join(currentDir, '../../.env'), override: true });
// 3. Trae root (Trae建设) - Assuming this is where user might have put it
dotenv.config({ path: path.join(currentDir, '../../../../.env'), override: true });

console.log("Loaded ENV VOLC_ACCESSKEY:", process.env.VOLC_ACCESSKEY ? process.env.VOLC_ACCESSKEY.substring(0, 5) + "..." : "Not Found");

// Import core logic from src
import { generatePrompt, analyzeVideoContent, analyzeImageContent, analyzeVideoSequence } from '../../src/generate.js';
import { generateJimengVideo, submitVideoTask, pollVideoTask } from '../../src/video-generation.js';
import { submitImageTask, pollImageTask } from '../../src/image-generation.js';
import { createProject } from '../../src/manage.js';
import { reviewPrompt } from '../../src/review.js';

const app = express();
const PORT = 3001; // React usually runs on 3000

// --- Middleware Setup (Order is Critical) ---

// 1. CORS - Must be first
// (Configured below to avoid duplicate declaration error)

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectsDir = path.join(__dirname, '../../projects');
const uploadDir = path.join(__dirname, '../../uploads');
fs.ensureDirSync(uploadDir);

// --- Multer Setup (Simple Upload) ---
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir)
  },
  filename: function (req, file, cb) {
    // Keep original extension, add timestamp to prevent collisions
    const ext = path.extname(file.originalname);
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + ext)
  }
})

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 200 * 1024 * 1024 } // 200MB limit
});

// --- Middleware Setup (Order is Critical) ---

// 1. CORS - Must be first
const corsOptions = {
  origin: '*', 
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'HEAD', 'OPTIONS', 'DELETE'],
};
app.use(cors(corsOptions));

// 2. Body Parser
app.use(bodyParser.json({limit: '200mb'}));
app.use(bodyParser.urlencoded({limit: '200mb', extended: true}));

// 3. Static Files
app.use('/uploads', express.static(uploadDir));

// --- Routes ---

// 0. Upload Endpoint (Multer)
app.post('/api/upload', upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
    }
    
    // Return the path relative to server root or full URL if needed
    // For local dev, returning filename is enough as we serve /uploads static
    res.json({
        success: true,
        filename: req.file.filename,
        path: req.file.path,
        url: `/uploads/${req.file.filename}`, // Construct relative URL
        originalName: req.file.originalname
    });
});

// 1. Get List of Projects
app.get('/api/projects', async (req, res) => {
    try {
        await fs.ensureDir(projectsDir);
        const files = await fs.readdir(projectsDir);
        // Filter only directories
        const projects = [];
        for (const file of files) {
            const stat = await fs.stat(path.join(projectsDir, file));
            if (stat.isDirectory()) {
                projects.push(file);
            }
        }
        res.json({ projects });
    } catch (err) {
        console.error("Error listing projects:", err);
        res.status(500).json({ error: "Failed to list projects" });
    }
});

// 2. Get Project Details
app.get('/api/project/:id', async (req, res) => {
    const projectName = req.params.id;
    const projectPath = path.join(projectsDir, projectName);
    
    try {
        if (!fs.existsSync(projectPath)) {
            return res.status(404).json({ error: "Project not found" });
        }
        
        const character = await fs.readJson(path.join(projectPath, 'character.json'));
        const style = await fs.readJson(path.join(projectPath, 'style_guide.json'));
        
        // Get drafts history
        const draftsDir = path.join(projectPath, 'drafts');
        let drafts = [];
        if (fs.existsSync(draftsDir)) {
            const files = await fs.readdir(draftsDir);
            drafts = files.filter(f => f.endsWith('.txt')).reverse().slice(0, 10); // Last 10 drafts
        }

        res.json({ 
            name: projectName,
            character, 
            style,
            recentDrafts: drafts
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Failed to get project details" });
    }
});

// 3. Create Project
app.post('/api/project', async (req, res) => {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: "Project name is required" });
    
    try {
        const result = await createProject(name);
        if (result.success) {
            res.json(result);
        } else {
            res.status(400).json(result);
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Failed to create project" });
    }
});

// 4. Update Project Config (Character/Style)
app.post('/api/project/:id/config', async (req, res) => {
    const projectName = req.params.id;
    const { type, data } = req.body; // type: 'character' or 'style'
    
    if (!['character', 'style'].includes(type)) {
        return res.status(400).json({ error: "Invalid config type" });
    }

    const projectPath = path.join(projectsDir, projectName);
    const fileName = type === 'character' ? 'character.json' : 'style_guide.json';
    
    try {
        await fs.writeJson(path.join(projectPath, fileName), data, { spaces: 2 });
        res.json({ success: true });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Failed to update config" });
    }
});

// 5. Generate Prompt
app.post('/api/generate', async (req, res) => {
    const { projectName, sceneDescription, useAI, model, prism, videoAnalysis, imageAnalysis } = req.body;
    if (!projectName) return res.status(400).json({ error: "Project name is required" });
    
    try {
        const result = await generatePrompt(projectName, sceneDescription, useAI, model, prism, videoAnalysis, imageAnalysis);
        res.json(result);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

// 5.5 Video Analysis (New)
app.post('/api/analyze-video', async (req, res) => {
    const { videoUrl } = req.body;
    if (!videoUrl) return res.status(400).json({ error: "Video URL is required" });

    try {
        const analysis = await analyzeVideoContent(videoUrl);
        res.json({ success: true, analysis });
    } catch (err) {
        console.error("Video analysis error:", err);
        // Don't crash frontend, just return error
        res.json({ success: false, error: err.message });
    }
});

// 5.6 Image Analysis (New)
app.post('/api/analyze-image', async (req, res) => {
    const { imageBase64 } = req.body;
    if (!imageBase64) return res.status(400).json({ error: "Image data is required" });

    try {
        const analysis = await analyzeImageContent(imageBase64);
        res.json({ success: true, analysis });
    } catch (err) {
        console.error("Image analysis error:", err);
        res.json({ success: false, error: err.message });
    }
});

// 5.7 Video File Analysis (Sequence)
app.post('/api/analyze-video-file', async (req, res) => {
    const { frames } = req.body;
    if (!frames || !Array.isArray(frames)) return res.status(400).json({ error: "Frames array is required" });

    try {
        const analysis = await analyzeVideoSequence(frames);
        res.json({ success: true, analysis });
    } catch (err) {
        console.error("Video sequence analysis error:", err);
        res.json({ success: false, error: err.message });
    }
});

// 5.8 Generate Video Preview (Jimeng API)
app.post('/api/generate-video-preview', async (req, res) => {
    const { prompt, prismConfig } = req.body;
    if (!prompt) return res.status(400).json({ error: "Prompt is required" });

    try {
        // This process takes time (30s+), so this request might hang if frontend doesn't have long timeout.
        // In a real app, we should return a taskId immediately. 
        // For this "Preview" feature, we will wait (or let the frontend handle the long poll via a separate architecture, 
        // but here we just wait for simplicity as per the "Preview" scope).
        const videoUrl = await generateJimengVideo(prompt, prismConfig || {});
        res.json({ success: true, videoUrl });
    } catch (err) {
        console.error("Video generation error:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// 5.9 Video Task Submission (Async)
app.post('/api/generate-video-task', async (req, res) => {
    try {
        const taskId = await submitVideoTask(req.body);
        res.json({ success: true, taskId });
    } catch (err) {
        console.error("Video task submission error:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// 5.10 Video Task Polling
app.get('/api/video-task/:taskId', async (req, res) => {
    try {
        const result = await pollVideoTask(req.params.taskId);
        res.json({ success: true, ...result });
    } catch (err) {
        console.error("Video task polling error:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

import { v4 as uuidv4 } from 'uuid';

// In-memory cache for synchronous task results (e.g., Ark Image Generation)
// Maps short taskId -> { status, imageUrl, videoUrl, error, timestamp }
const taskCache = new Map();

// Clean up old tasks periodically (every 1 hour)
setInterval(() => {
    const now = Date.now();
    for (const [id, task] of taskCache.entries()) {
        if (now - task.timestamp > 3600000) { // 1 hour
            taskCache.delete(id);
        }
    }
}, 3600000);

// 5.11 Image Task Submission (Async)
app.post('/api/generate-image-task', async (req, res) => {
    try {
        const taskIdOrUrl = await submitImageTask(req.body);
        
        // Check if the result is a direct URL (Ark/Doubao style)
        // submitImageTask returns "URL:<url>" if immediate success
        if (taskIdOrUrl.startsWith("URL:")) {
            const imageUrl = taskIdOrUrl.substring(4);
            const shortId = `img_${uuidv4()}`; // Generate a safe short ID
            
            // Store in cache
            taskCache.set(shortId, {
                status: "success",
                imageUrl: imageUrl,
                timestamp: Date.now()
            });
            
            console.log(`[Cache] Stored image result for ${shortId}`);
            res.json({ success: true, taskId: shortId });
        } else {
            // Standard async task ID
            res.json({ success: true, taskId: taskIdOrUrl });
        }
    } catch (err) {
        console.error("Image task submission error:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// 5.12 Image Task Polling
app.get('/api/image-task/:taskId', async (req, res) => {
    try {
        const taskId = req.params.taskId;
        
        // Check cache first
        if (taskCache.has(taskId)) {
            const cached = taskCache.get(taskId);
            return res.json({ success: true, ...cached });
        }
        
        // Fallback to standard polling (for real async tasks)
        const result = await pollImageTask(taskId);
        res.json({ success: true, ...result });
    } catch (err) {
        console.error("Image task polling error:", err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// 6. Review Prompt
app.post('/api/review', async (req, res) => {
    const { projectName, filename, rating } = req.body;
    
    try {
        const result = await reviewPrompt(projectName, filename, parseInt(rating));
        res.json(result);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

// 7. Save Generated Asset (Image/Video)
app.post('/api/save-asset', async (req, res) => {
    const { projectName, type, url, base64 } = req.body; // type: 'image' or 'video'
    if (!projectName || !type || (!url && !base64)) {
        return res.status(400).json({ error: "Missing required fields" });
    }

    const projectPath = path.join(projectsDir, projectName);
    const assetsDir = path.join(projectPath, 'assets', 'generated');
    
    try {
        await fs.ensureDir(assetsDir);
        
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const ext = type === 'video' ? 'mp4' : 'png';
        const filename = `gen_${timestamp}.${ext}`;
        const filePath = path.join(assetsDir, filename);

        if (base64) {
            // Save from base64 (if provided directly)
            const data = base64.replace(/^data:image\/\w+;base64,/, "");
            await fs.writeFile(filePath, data, 'base64');
        } else if (url) {
            // Download from URL
            const response = await fetch(url);
            if (!response.ok) throw new Error(`Failed to fetch asset: ${response.statusText}`);
            const arrayBuffer = await response.arrayBuffer();
            const buffer = Buffer.from(arrayBuffer);
            await fs.writeFile(filePath, buffer);
        }

        console.log(`[Asset] Saved ${type} to ${filePath}`);
        
        // Return relative path or full path as needed by frontend
        // For simplicity, we return success and the filename
        res.json({ success: true, filename, filePath });

    } catch (err) {
        console.error("Save asset error:", err);
        res.status(500).json({ error: "Failed to save asset" });
    }
});

// 8. Add Asset to Character Pack
app.post('/api/project/:id/add-character-asset', async (req, res) => {
    const projectName = req.params.id;
    const { assetUrl } = req.body; // Expecting a URL or Base64 (usually we convert local file to base64 or serve it)
    
    // NOTE: In a real app, we should probably serve the saved local file via static server and use that URL,
    // or read the local file and convert to base64 to store in character.json (which is what frontend expects currently).
    // For this MVP, let's assume the frontend sends the Base64 of the image to be added.
    
    // Wait, the frontend might send a URL if it's from a generated result. 
    // If it's a URL (remote), we should download it, convert to base64, and append.
    
    if (!assetUrl) return res.status(400).json({ error: "Asset URL/Data is required" });

    const projectPath = path.join(projectsDir, projectName);
    
    try {
        const characterPath = path.join(projectPath, 'character.json');
        if (!fs.existsSync(characterPath)) {
            return res.status(404).json({ error: "Character config not found" });
        }

        let character = await fs.readJson(characterPath);
        if (!character.reference_images) character.reference_images = [];

        // Fetch and convert to base64 if it's a URL
        let base64Data = assetUrl;
        if (assetUrl.startsWith('http')) {
             const response = await fetch(assetUrl);
             const arrayBuffer = await response.arrayBuffer();
             const buffer = Buffer.from(arrayBuffer);
             const mime = assetUrl.endsWith('.png') ? 'image/png' : 'image/jpeg';
             base64Data = `data:${mime};base64,${buffer.toString('base64')}`;
        }

        // Avoid duplicates (simple check)
        if (!character.reference_images.includes(base64Data)) {
            character.reference_images.push(base64Data);
            await fs.writeJson(characterPath, character, { spaces: 2 });
        }
        
        res.json({ success: true });

    } catch (err) {
        console.error("Add character asset error:", err);
        res.status(500).json({ error: "Failed to add asset" });
    }
});

// Global Error Handler
app.use((err, req, res, next) => {
    console.error("Server Error:", err);
    if (err instanceof multer.MulterError) {
        return res.status(400).json({ error: `Upload Error: ${err.message}` });
    }
    res.status(500).json({ error: err.message || "Internal Server Error" });
});

// Start Server
const server = app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});

// Set server timeout to 30 minutes (1800000 ms) to handle long video/image generation tasks
// Especially multi-image I2I tasks which can take longer to process
server.setTimeout(1800000);
