const http = require("http");
const crypto = require("crypto");
const token = process.env.WECHAT_TOKEN || "testtoken";
function sign(ts, nonce) {
  return crypto.createHash("sha1").update([token, ts, nonce].sort().join("")).digest("hex");
}
function send(content, cb) {
  const ts = String(Math.floor(Date.now() / 1000));
  const nonce = "abc123";
  const sig = sign(ts, nonce);
  const url = `/wechat/callback?signature=${sig}&timestamp=${ts}&nonce=${nonce}`;
  const xml =
    `<xml>` +
    `<ToUserName><![CDATA[toUser]]></ToUserName>` +
    `<FromUserName><![CDATA[fromUser]]></FromUserName>` +
    `<CreateTime>${Math.floor(Date.now()/1000)}</CreateTime>` +
    `<MsgType><![CDATA[text]]></MsgType>` +
    `<Content><![CDATA[${content}]]></Content>` +
    `<MsgId>1234567890123456</MsgId>` +
    `</xml>`;
  const req = http.request({ hostname: "localhost", port: 7788, path: url, method: "POST", headers: { "content-type": "text/xml", "content-length": Buffer.byteLength(xml) } }, res => {
    let buf = "";
    res.on("data", c => buf += c.toString());
    res.on("end", () => cb(null, res.statusCode, buf));
  });
  req.on("error", e => cb(e));
  req.write(xml);
  req.end();
}
send("搜索 AI", (e, code, body) => {
  if (e) { console.error(e); process.exit(1); }
  console.log("search:", code);
  console.log(body.slice(0, 200));
  if (code !== 200 || !body.includes("http")) process.exit(1);
  send("解析 https://example.com", (e2, code2, body2) => {
    if (e2) { console.error(e2); process.exit(1); }
    console.log("extract:", code2);
    console.log(body2.slice(0, 200));
    if (code2 !== 200 || !body2.includes("<Content")) process.exit(1);
    send("发布 标题|正文", (e3, code3, body3) => {
      if (e3) { console.error(e3); process.exit(1); }
      console.log("publish:", code3);
      console.log(body3.slice(0, 200));
      if (code3 !== 200 || !body3.includes("<Content")) process.exit(1);
      process.exit(0);
    });
  });
}
);
