import { Skill, SkillInvokeParams, SkillResult, Provider } from "@skills/core";
import * as https from "https";
import * as http from "http";
function fetchHtml(u: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const mod = u.startsWith("https") ? https : http;
    const req = mod.get(u, res => {
      let buf = "";
      res.on("data", c => buf += c.toString());
      res.on("end", () => resolve(buf));
    });
    req.on("error", e => reject(e));
  });
}
function extractMpLinksFromSogou(html: string, limit: number): string[] {
  const out: string[] = [];
  const re = /href="(?:https?:\/\/weixin\.sogou\.com)?\/link\?url=([^"&]+)"/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) && out.length < limit) {
    try {
      const dec = decodeURIComponent(m[1]);
      if (/^https?:\/\/mp\.weixin\.qq\.com\/s\//i.test(dec)) out.push(dec);
    } catch {}
  }
  if (out.length < limit) {
    const re2 = /https?:\/\/mp\.weixin\.qq\.com\/s\/[A-Za-z0-9_\-?&=%]+/gi;
    let mm: RegExpExecArray | null;
    while ((mm = re2.exec(html)) && out.length < limit) {
      const u = mm[0];
      if (!out.includes(u)) out.push(u);
    }
  }
  return out;
}
function extractMpLinksFromBing(html: string, limit: number): string[] {
  const out: string[] = [];
  const re = /href="(https?:\/\/mp\.weixin\.qq\.com\/s\/[^"]+)"/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) && out.length < limit) {
    const u = m[1];
    if (!out.includes(u)) out.push(u);
  }
  return out;
}
export class WechatSearchSkill implements Skill {
  id = "platform:search:wechat";
  name = "Wechat Search";
  version = "0.0.1";
  provider: Provider = { id: "wechat", type: "remote" };
  capabilities = ["search", "discover"];
  tags = ["wechat"];
  inputs = { schema: {} };
  outputs = { schema: {} };
  permissions = [];
  async invoke(params: SkillInvokeParams): Promise<SkillResult> {
    const q = String(params["q"] ?? "");
    const limit = Number(params["limit"] ?? 10);
    const source = String(params["source"] ?? process.env["WECHAT_SEARCH_SOURCE"] ?? "real");
    let urls: string[] = [];
    if (source === "real") {
      try {
        const bing = `https://www.bing.com/search?q=${encodeURIComponent(`site:mp.weixin.qq.com ${q}`)}`;
        const hb = await fetchHtml(bing);
        urls = extractMpLinksFromBing(hb, limit);
        if (urls.length < limit) {
          const page1 = `https://weixin.sogou.com/weixin?type=2&query=${encodeURIComponent(q)}&page=1`;
          const page2 = `https://weixin.sogou.com/weixin?type=2&query=${encodeURIComponent(q)}&page=2`;
          const h1 = await fetchHtml(page1);
          const h2 = urls.length < limit ? await fetchHtml(page2) : "";
          const s1 = extractMpLinksFromSogou(h1, limit);
          const s2 = extractMpLinksFromSogou(h2, limit - Math.min(limit, s1.length));
          urls = [...urls, ...s1, ...s2].slice(0, limit);
        }
      } catch {}
    }
    if (!urls.length) {
      // Fallback: generate direct search links that user can click
      const searchUrl = `https://weixin.sogou.com/weixin?type=2&query=${encodeURIComponent(q)}`;
      const bingUrl = `https://www.bing.com/search?q=${encodeURIComponent(`site:mp.weixin.qq.com ${q}`)}`;
      
      // Return these as if they were result items, but clearly marked
      urls = [searchUrl, bingUrl];
    }
    const items = urls.map((u, i) => ({ 
      id: `wx_${Date.now()}_${i}`, 
      platform: "wechat", 
      url: u, 
      topic: q,
      title: u.includes("sogou") ? `🔍 搜狗微信搜索: ${q}` : `🔍 Bing 搜索: ${q}`
    }));
    return { ok: true, data: { items } };
  }
}
