# Doubao Video Generation API Guide (VolcEngine Ark)

## Overview
Doubao Video Generation (Seedance) uses a unique API structure compared to standard OpenAI-compatible endpoints. This guide documents the correct usage for future reference.

## Endpoint
- **URL**: `https://ark.cn-beijing.volces.com/api/v3/contents/generations/tasks`
- **Method**: `POST`
- **Authentication**: Bearer Token (`DOUBAO_API_KEY`)

## Request Payload
Unlike standard chat completions, video generation tasks use a `content` array with embedded parameters in the prompt text.

### Structure
```json
{
  "model": "your-endpoint-id",
  "content": [
    {
      "type": "text",
      "text": "Your prompt here --ratio 16:9 --dur 5"
    }
    // For Image-to-Video:
    // {
    //   "type": "image_url",
    //   "image_url": { "url": "data:image/png;base64,..." }
    // }
  ]
}
```

### Supported Parameters (Embedded in Text)
- `--ratio`: Aspect ratio (e.g., `16:9`, `9:16`, `1:1`)
- `--dur`: Duration in seconds (e.g., `5`, `10`)
- `--fps`: Frames per second (e.g., `24`)

## Polling Task Status
- **URL**: `https://ark.cn-beijing.volces.com/api/v3/contents/generations/tasks/{taskId}`
- **Method**: `GET`
- **Response**:
  - `status`: "queued" | "running" | "succeeded" | "failed"
  - `result.video_url`: Direct link to generated video (if succeeded)

## Integration Example (Node.js)
See `src/video-generation.js` for the full implementation.

```javascript
const url = `${baseURL}/contents/generations/tasks`;
const body = {
    model: process.env.DOUBAO_VIDEO_MODEL,
    content: [{ type: "text", text: `${prompt} --ratio 16:9` }]
};
const response = await fetch(url, { ... });
const taskId = (await response.json()).id;
```
