const http = require("http");
const crypto = require("crypto");
const token = process.env.WECHAT_TOKEN || "testtoken";
const ts = String(Math.floor(Date.now() / 1000));
const nonce = "abc123";
const sig = crypto.createHash("sha1").update([token, ts, nonce].sort().join("")).digest("hex");
const url = `/wechat/callback?signature=${sig}&timestamp=${ts}&nonce=${nonce}`;
const xml =
  `<xml>` +
  `<ToUserName><![CDATA[toUser]]></ToUserName>` +
  `<FromUserName><![CDATA[fromUser]]></FromUserName>` +
  `<CreateTime>${Math.floor(Date.now()/1000)}</CreateTime>` +
  `<MsgType><![CDATA[text]]></MsgType>` +
  `<Content><![CDATA[this is a test]]></Content>` +
  `<MsgId>1234567890123456</MsgId>` +
  `</xml>`;
const req = http.request({ hostname: "localhost", port: 7788, path: url, method: "POST", headers: { "content-type": "text/xml", "content-length": Buffer.byteLength(xml) } }, res => {
  let buf = "";
  res.on("data", c => buf += c.toString());
  res.on("end", () => {
    console.log("status:", res.statusCode);
    console.log("body:", buf);
    if (res.statusCode === 200 && /<Content><!\[CDATA\[.+\]\]><\/Content>/.test(buf)) process.exit(0);
    else process.exit(1);
  });
});
req.on("error", e => {
  console.error("error:", e.message);
  process.exit(1);
});
req.write(xml);
req.end();
