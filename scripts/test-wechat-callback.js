const http = require("http");
const crypto = require("crypto");
const token = process.env.WECHAT_TOKEN || "testtoken";
const ts = String(Math.floor(Date.now() / 1000));
const nonce = "abc123";
const sig = crypto.createHash("sha1").update([token, ts, nonce].sort().join("")).digest("hex");
const url = `http://localhost:7788/wechat/callback?signature=${sig}&timestamp=${ts}&nonce=${nonce}&echostr=hello`;
http.get(url, res => {
  let buf = "";
  res.on("data", c => buf += c.toString());
  res.on("end", () => {
    console.log("status:", res.statusCode);
    console.log("body:", buf);
    if (res.statusCode === 200 && buf === "hello") process.exit(0);
    else process.exit(1);
  });
}).on("error", e => {
  console.error("error:", e.message);
  process.exit(1);
});
