const http = require("http");
const crypto = require("crypto");
const token = process.env.WECHAT_TOKEN || "testtoken";
function sign(ts, nonce) {
  return crypto.createHash("sha1").update([token, ts, nonce].sort().join("")).digest("hex");
}
function postXml(xml, cb) {
  const ts = String(Math.floor(Date.now() / 1000));
  const nonce = "abc123";
  const sig = sign(ts, nonce);
  const url = `/wechat/callback?signature=${sig}&timestamp=${ts}&nonce=${nonce}`;
  const req = http.request({ hostname: "localhost", port: 7788, path: url, method: "POST", headers: { "content-type": "text/xml", "content-length": Buffer.byteLength(xml) } }, res => {
    let buf = "";
    res.on("data", c => buf += c.toString());
    res.on("end", () => cb(null, res.statusCode, buf));
  });
  req.on("error", e => cb(e));
  req.write(xml);
  req.end();
}
function sendText(text, cb) {
  const xml =
    `<xml>` +
    `<ToUserName><![CDATA[toUser]]></ToUserName>` +
    `<FromUserName><![CDATA[fromUser]]></FromUserName>` +
    `<CreateTime>${Math.floor(Date.now()/1000)}</CreateTime>` +
    `<MsgType><![CDATA[text]]></MsgType>` +
    `<Content><![CDATA[${text}]]></Content>` +
    `<MsgId>${Date.now()}</MsgId>` +
    `</xml>`;
  postXml(xml, cb);
}
sendText("搜索 nanoclaw", (e, code, body) => {
  if (e) { console.error(e); process.exit(1); }
  console.log("search:", code);
  console.log(body.slice(0, 300));
  const m = body.match(/https?:\/\/mp\.weixin\.qq\.com\/s\/[^\s<]+/i);
  const link = m ? m[0] : null;
  const use = link || (body.match(/https?:\/\/weixin\.sogou\.com\/[^\s<]+/i)?.[0] || "");
  if (!use) { console.error("no link found"); process.exit(1); }
  sendText(`解析 ${use}`, (e2, code2, body2) => {
    if (e2) { console.error(e2); process.exit(1); }
    console.log("extract:", code2);
    console.log(body2.slice(0, 400));
    const ok = code2 === 200 && /<Content><!\[CDATA\[[\s\S]+]]><\/Content>/.test(body2);
    process.exit(ok ? 0 : 1);
  });
});
