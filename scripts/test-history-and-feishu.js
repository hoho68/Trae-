const http = require("http");
function get(path) {
  return new Promise((resolve, reject) => {
    http.get({ hostname: "localhost", port: 7788, path }, res => {
      let d = "";
      res.on("data", c => d += c.toString());
      res.on("end", () => resolve({ code: res.statusCode, body: d }));
    }).on("error", reject);
  });
}
async function main() {
  const h = await get("/wechat/history");
  console.log("history:", h.code);
  console.log(h.body.slice(0, 200));
  const j = JSON.parse(h.body || "{}");
  const id = j.items?.[0]?.id;
  if (!id) return process.exit(0);
  process.env.ENABLE_FEISHU_NOTIFY = "true";
  process.env.FEISHU_BOT_WEBHOOK = "https://open.feishu.cn/mock/webhook";
  const body = JSON.stringify({ id });
  await new Promise((resolve, reject) => {
    const req = http.request({ hostname: "localhost", port: 7788, path: "/wechat/notify/feishu", method: "POST", headers: { "content-type": "application/json", "content-length": Buffer.byteLength(body) } }, res => {
      let d = "";
      res.on("data", c => d += c.toString());
      res.on("end", () => { console.log("notify:", res.statusCode); console.log(d); resolve(); });
    });
    req.on("error", reject);
    req.write(body);
    req.end();
  });
  process.exit(0);
}
main().catch(e => { console.error(e.message); process.exit(1); });
