async function request(url, headers = {}) {
  const res = await fetch(url, { method: "GET", headers });
  const body = await res.text();
  return { status: res.status, body };
}

const base = process.env.VERIFY_BASE_URL || "http://localhost:7799";
const token = process.env.VERIFY_TOKEN || "testtoken";

const a = await request(`${base}/skills`);
console.log("NOAUTH", a.status);

const b = await request(`${base}/skills`, { authorization: `Bearer ${token}` });
console.log("AUTH", b.status);

try {
  const list = JSON.parse(b.body);
  console.log("FIRST", list[0]);
} catch {
  console.log("BODY", b.body.slice(0, 200));
}
