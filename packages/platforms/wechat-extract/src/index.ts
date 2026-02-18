import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
import { exec } from "child_process";
import * as path from "path";
import * as util from "util";

const execAsync = util.promisify(exec);

export class WechatExtractSkill implements Skill {
  id = "platform:extract:wechat";
  name = "Wechat Extract";
  version = "0.0.2";
  provider: Provider = { id: "wechat", type: "remote" };
  capabilities = ["extract"];
  tags = ["wechat"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = [];
  
  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    const url = String(params["url"] ?? "");
    // Use the standardized skill from skills-library via CLI
    // We assume the skill is located at E:\Trae建设\skills-library\wechat-scraper
    // and Node.js v24 is available at "C:\Program Files\nodejs\node.exe"
    
    // Using absolute path for safety in this specific environment
    const skillPath = "E:\\Trae建设\\skills-library\\wechat-scraper\\index.mjs";
    const nodePath = "C:\\Program Files\\nodejs\\node.exe";

    try {
      console.log(`[WechatExtract] Invoking skill at: ${skillPath} for url: ${url}`);
      const { stdout, stderr } = await execAsync(`& "${nodePath}" "${skillPath}" "${url}"`, { shell: "powershell.exe" });
      
      if (stderr) console.error("[WechatExtract] Stderr:", stderr);

      // Parse the JSON output from the skill
      // Look for the specific block: --- JSON OUTPUT START --- \n { ... } \n --- JSON OUTPUT END ---
      const jsonMatch = stdout.match(/--- JSON OUTPUT START ---\s*([\s\S]*?)\s*--- JSON OUTPUT END ---/);
      
      if (!jsonMatch || !jsonMatch[1]) {
        // Fallback: try to find the last valid JSON object if the markers are missing
        const fallbackMatch = stdout.match(/\{[\s\S]*\}/);
        if (!fallbackMatch) {
             throw new Error("No JSON output found from skill execution");
        }
        var data = JSON.parse(fallbackMatch[0]);
      } else {
        var data = JSON.parse(jsonMatch[1]);
      }

      // --- ARCHIVER INTEGRATION START ---
      try {
        console.log(`[WechatExtract] Archiving article: ${data.title}`);
        
        // Prepare archiver payload
        const archiverPayload = JSON.stringify({
            title: data.title || "Untitled",
            content: data.content || "", // Markdown/Text content
            sourceUrl: url,
            author: data.author || "Unknown",
            date: data.date
        });

        // Write payload to a temp file to avoid CLI escaping issues
        const tempInputPath = path.join(process.cwd(), `temp_archiver_input_${Date.now()}.json`);
        const fs = require('fs');
        fs.writeFileSync(tempInputPath, archiverPayload, 'utf-8');

        const archiverSkillPath = "E:\\Trae建设\\skills-library\\wechat-archiver\\index.mjs";
        
        // Invoke archiver skill
        const { stdout: archiverOut, stderr: archiverErr } = await execAsync(`& "${nodePath}" "${archiverSkillPath}" "${tempInputPath}"`, { shell: "powershell.exe" });
        
        if (archiverErr) console.error("[WechatExtract] Archiver Stderr:", archiverErr);
        console.log("[WechatExtract] Archiver Output:", archiverOut);

        // Clean up temp file
        try { fs.unlinkSync(tempInputPath); } catch(e) {}

      } catch (archiverError) {
        console.error("[WechatExtract] Failed to archive article:", archiverError);
        // We don't fail the whole request if archiving fails, just log it
      }
      // --- ARCHIVER INTEGRATION END ---
      
      return { 
        ok: true, 
        data: {
            id: `wx_item_${Date.now()}`,
            platform: "wechat",
            sourceUrl: url,
            title: data.title || "Untitled",
            text: data.content || "",
            author: data.author,
            publishDate: data.date,
            assets: []
        }
      };
    } catch (error) {
      console.error("[WechatExtract] Skill execution failed:", error);
      return { 
        ok: false, 
        error: String(error),
        data: {
            id: `wx_item_${Date.now()}`,
            platform: "wechat",
            sourceUrl: url,
            title: "无法提取",
            text: "",
            assets: []
        }
      };
    }
  }
}
