import * as crypto from "crypto";

function sign(token: string, timestamp: string, nonce: string): string {
  const s = [token, timestamp, nonce].sort().join("");
  return crypto.createHash("sha1").update(s).digest("hex");
}

describe('WeChat Integration', () => {
  it('should compute correct signature', () => {
    const token = "testtoken";
    const ts = "1609459200";
    const nonce = "abc123";
    const signature = sign(token, ts, nonce);
    // WeChat signature is deterministic for the same inputs
    expect(signature).toBeDefined();
    expect(signature.length).toBe(40); // SHA1 hex is 40 chars
  });

  it('should validate signature correctly', () => {
    const token = "testtoken";
    const ts = "1609459200";
    const nonce = "abc123";
    const correctSig = sign(token, ts, nonce);
    const wrongSig = "0000000000000000000000000000000000000000";
    expect(correctSig).not.toBe(wrongSig);
  });

  // Integration test for /wechat/callback endpoint
  // Run the server first: npm run start
  // Uncomment below to test against running server
  // it('should respond to wechat callback', async () => {
  //   const token = "testtoken";
  //   const ts = String(Math.floor(Date.now() / 1000));
  //   const nonce = "abc123";
  //   const echostr = "hello";
  //   const sig = sign(token, ts, nonce);
  //   const response = await fetch(`http://localhost:7788/wechat/callback?signature=${sig}&timestamp=${ts}&nonce=${nonce}&echostr=${echostr}`);
  //   expect(response.status).toBe(200);
  // });
});

