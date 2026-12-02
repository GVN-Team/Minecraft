// Cloudflare Worker（ダッシュボードで Worker を作って、このコードを貼り付ける）
// 必要な設定：R2バケットを「BUCKET」という名前でバインドする（Settings → Bindings）
const PROJECT_ID = "commandler";
const PLANS = {}; // 例: {"Firebaseのuid":"GOLD"}  未登録の人は COPPER
const FILES = { "copper-sample.mcworld": "COPPER" }; // R2のファイル名 → 必要な最低プラン
const RANK = { COPPER: 0, IRON: 1, GOLD: 2, DIAMOND: 3, NETHERITE: 4, COMMAND: 5 };
const SECRET = "17af6e526e3161a8cd4e2e3d4f4d060f0f9c947b2456335922f903a54fd75bc7";
const TTL = 60;
const JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Allow-Methods": "POST, GET, OPTIONS" };
const enc = new TextEncoder();
const b64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const reply = (body, status = 200) => new Response(body, { status, headers: CORS });

async function verifyIdToken(token) {
  const [h, p, s] = token.split(".");
  const dec = new TextDecoder();
  const header = JSON.parse(dec.decode(b64u(h)));
  const payload = JSON.parse(dec.decode(b64u(p)));
  if (header.alg !== "RS256") throw new Error("alg");
  const jwks = await (await fetch(JWKS_URL, { cf: { cacheTtl: 3600 } })).json();
  const jwk = jwks.keys.find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("kid");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64u(s), enc.encode(h + "." + p));
  if (!ok || payload.aud !== PROJECT_ID || payload.iss !== "https://securetoken.google.com/" + PROJECT_ID || payload.exp < Date.now() / 1000 || !payload.sub) throw new Error("token");
  return payload;
}
async function sign(text) {
  const key = await crypto.subtle.importKey("raw", enc.encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), path = url.pathname;
    if (req.method === "OPTIONS") return reply(null);

    if (path === "/api/link" && req.method === "POST") {
      try {
        const user = await verifyIdToken((req.headers.get("Authorization") || "").replace(/^Bearer /, ""));
        const { file } = await req.json();
        const need = FILES[file];
        if (!need) return reply("not found", 404);
        const plan = PLANS[user.sub] || "COPPER";
        if ((RANK[plan] ?? 0) < RANK[need]) return reply("plan required", 403);
        const exp = Math.floor(Date.now() / 1000) + TTL;
        const sig = await sign(file + "." + exp);
        return Response.json({ url: `${url.origin}/dl/${encodeURIComponent(file)}?exp=${exp}&sig=${sig}`, expiresIn: TTL }, { headers: CORS });
      } catch (e) {
        return reply("unauthorized", 401);
      }
    }

    if (path.startsWith("/dl/") && req.method === "GET") {
      const file = decodeURIComponent(path.slice(4));
      const exp = Number(url.searchParams.get("exp"));
      const sig = url.searchParams.get("sig") || "";
      if (!FILES[file] || !exp || exp < Date.now() / 1000 || sig !== (await sign(file + "." + exp))) return reply("expired or invalid", 403);
      const obj = await env.BUCKET.get(file);
      if (!obj) return reply("not found", 404);
      return new Response(obj.body, { headers: { ...CORS, "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="${file}"`, "Cache-Control": "no-store" } });
    }
    return reply("ok");
  },
};
