# Media Prompt Generator - Quick Start Guide (中英双语版)

This guide will walk you through the complete workflow of the Six-Prism Media Prompt Generator.
本指南将带您了解“六棱镜媒体提示词生成器”的完整工作流程。

## 🌟 Step 0: Launch Web UI (推荐：启动可视化界面)
The easiest way to use this tool is via the new Web Dashboard.
使用本工具最简单的方法是通过新的 Web 可视化控制台。

```powershell
# In the project root (在项目根目录)
npm run ui
```
- Open your browser at `http://localhost:5173`
- 在浏览器打开 `http://localhost:5173`
- You can create projects, edit characters, generate prompts, and review results visually.
- 您可以可视化的创建项目、编辑角色、生成提示词以及审核结果。

---

## CLI Guide (命令行使用指南)
If you prefer the command line, follow the steps below.
如果您更喜欢命令行，请遵循以下步骤。

## Prerequisites (准备工作)
Ensure dependencies are installed:
确保已安装必要的依赖包：
```powershell
cd skills-library/media-prompt-generator
npm install
```

## Step 1: Create a New Project (第一步：创建新项目)
Create a workspace for your specific video project.
为您的视频项目创建一个独立的工作空间。
```powershell
npm run manage create wuxia_demo
```
*This creates `projects/wuxia_demo` with default configuration files.*
*这将在 `projects/wuxia_demo` 目录下生成默认的配置文件。*

## Step 2: Configure Your Character & Style (第二步：配置角色与风格)
### 2.1 Edit Character (C-Dimension) (编辑角色信息)
Open `projects/wuxia_demo/character.json` and customize it:
打开 `projects/wuxia_demo/character.json` 并进行自定义：
```json
{
  "name": "Li Xiao",
  "description": "A young swordsman with a cold expression, wearing white robes (一位神情冷峻的白衣少年剑客)",
  "anchors": {
    "clothing": "white hanfu with silver embroidery (银纹刺绣白汉服)",
    "hair": "long black hair tied with a blue ribbon (蓝带束起的黑色长发)",
    "accessories": "jade pendant on waist (腰间玉佩)"
  }
}
```

### 2.2 Edit Style (A & E Dimensions) (编辑风格设定)
Open `projects/wuxia_demo/style_guide.json` and set the mood:
打开 `projects/wuxia_demo/style_guide.json` 并设定基调：
```json
{
  "template": "wuxia", 
  "lighting_preference": "natural",
  "speed_preference": "steady"
}
```

## Step 3: Generate a Scene Prompt (第三步：生成分镜提示词)
Run the generator with a specific action description.
运行生成器，输入具体的动作描述。
```powershell
npm run gen wuxia_demo "drawing his sword under the moonlight, staring at the enemy (月下拔剑，怒视敌人)"
```
*The system will combine your character, style, and action into a 6D prompt.*
*系统会将您的角色、风格和动作组合成一个符合“六棱镜”标准的提示词。*
*Check the output file in `projects/wuxia_demo/drafts/`.*
*请查看 `projects/wuxia_demo/drafts/` 目录下的输出文件。*

## Step 4: Review and Rate (第四步：审核与评分)
After testing the prompt in your AI video tool (e.g., Seedance, Runway), give it a rating (1-5).
在 AI 视频工具（如 Seedance, Runway）中测试提示词后，给它打个分（1-5分）。
```powershell
# Replace <filename> with the actual generated file name (将 <filename> 替换为实际的文件名)
npm run review wuxia_demo <filename> 5
```
*   **Moved to Validated**: The file is moved to the `validated` folder. (文件会被移动到 `validated` 文件夹)
*   **Knowledge Base**: If rated 4 or 5, it's added to `knowledge-base/best_practices.json` for future learning. (如果评分达到 4 或 5 分，它会被加入知识库以便未来学习)

## Step 5: Learn from External Prompts (Optional) (第五步：学习外部提示词 - 可选)
Found a great prompt online? Feed it to the system!
在网上发现了很棒的提示词？把它喂给系统！
```powershell
npm run ingest "A cyberpunk street with neon lights reflecting on wet pavement, cinematic lighting, 8k (赛博朋克街道，霓虹灯反射在湿润的路面上，电影级光效，8k)"
```

---

## 🛠️ Developer Notes (开发者备注)

### Testing Video Generation API (测试视频生成 API)
To verify the Doubao Video Generation (Seedance) integration without using the full UI:
为了在不使用完整 UI 的情况下验证豆包视频生成（Seedance）集成：

```powershell
# Run the standalone integration test
node web-ui/server/test-ark-video.js
```

### API Documentation
For details on the specific API endpoints and parameter formats used for VolcEngine Ark (Doubao), see `docs/ARK_VIDEO_API.md`.
关于 VolcEngine Ark (Doubao) 使用的具体 API 端点和参数格式的详细信息，请参阅 `docs/ARK_VIDEO_API.md`。
