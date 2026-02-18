const http = require("http");
const crypto = require("crypto");

// 1. 获取命令行参数作为关键词
const args = process.argv.slice(2);
const keyword = args.join(" ");

if (!keyword) {
  console.error("Usage: node scripts/test-search.js <keyword>");
  console.error("Example: node scripts/test-search.js Trae");
  process.exit(1);
}

const token = process.env.WECHAT_TOKEN || "testtoken";
const ts = String(Math.floor(Date.now() / 1000));
const nonce = "abc123";
const sig = crypto.createHash("sha1").update([token, ts, nonce].sort().join("")).digest("hex");
const url = `/wechat/callback?signature=${sig}&timestamp=${ts}&nonce=${nonce}`;

// 2. 构造搜索 XML
const xml = `
  <xml>
    <ToUserName><![CDATA[toUser]]></ToUserName>
    <FromUserName><![CDATA[fromUser]]></FromUserName>
    <CreateTime>${ts}</CreateTime>
    <MsgType><![CDATA[text]]></MsgType>
    <Content><![CDATA[搜索 ${keyword}]]></Content>
    <MsgId>1234567890123456</MsgId>
  </xml>
`;

console.log(`[Test] Sending search request for: "${keyword}"...`);

// 3. 发送请求
const req = http.request({
  hostname: "localhost",
  port: 7788,
  path: url,
  method: "POST",
  headers: { "content-type": "text/xml", "content-length": Buffer.byteLength(xml) }
}, res => {
  let buf = "";
  res.on("data", c => buf += c.toString());
  res.on("end", () => {
    console.log(`[Test] Status: ${res.statusCode}`);
    
    // 简单的解析 XML Content
    const match = buf.match(/<Content><!\[CDATA\[([\s\S]*?)\]\]><\/Content>/);
    if (match && match[1]) {
      console.log("\n--- Search Results ---\n");
      console.log(match[1]);
      console.log("\n----------------------\n");
    } else {
      console.log("[Test] Response body:", buf);
    }
  });
});

req.on("error", (e) => {
  console.error(`[Test] Error: ${e.message}`);
  console.error("Make sure the server is running on port 7788.");
  process.exit(1);
});

req.write(xml);
req.end();
