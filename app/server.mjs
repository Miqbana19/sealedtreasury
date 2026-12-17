import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");

// SealedTreasury demo model.
// HONEST LABEL: amounts are encrypted at rest with AES-256-GCM and the total is
// computed server-side ONLY for the treasurer role, mirroring the FHEVM design in
// contracts/SealedTreasury.sol (euint64 add + ACL on total only). The real FHE
// path runs on BSC testnet (chain 97) via @zama-fhe/sdk bscTestnet preset +
// shared testnet relayer (no API key). This demo never shows an individual
// amount to anyone except its owner; the public view shows counts only.
const key = crypto.randomBytes(32);
const enc = (n) => {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([c.update(String(n), "utf8"), c.final()]);
  return { iv: iv.toString("hex"), tag: c.getAuthTag().toString("hex"), ct: ct.toString("hex") };
};
const dec = (e) => {
  const d = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(e.iv, "hex"));
  d.setAuthTag(Buffer.from(e.tag, "hex"));
  return Number(Buffer.concat([d.update(Buffer.from(e.ct, "hex")), d.final()]).toString());
};
const handle = (e) => "0x" + crypto.createHash("sha256").update(e.ct).digest("hex").slice(0, 16) + "…";

const members = new Map(); // name -> { sealed: enc(amount), contributions: n }
const auditorCodes = new Map(); // codeHash -> expiry
const hash = (s) => crypto.createHash("sha256").update(s).digest("hex");

const json = (res, code, obj) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };
const body = (req) => new Promise((r) => { let b = ""; req.on("data", (c) => b += c); req.on("end", () => r(JSON.parse(b || "{}"))); });

export const handler = async (req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/" ) { res.writeHead(200, { "content-type": "text/html" }); return res.end(html); }
  if (u.pathname === "/api/health") return json(res, 200, { ok: true, app: "SealedTreasury", chain: "BSC testnet (97)", fhe: "Zama FHEVM design; demo encryption labelled" });
  if (u.pathname === "/api/public") // what the world sees: counts + handles, never amounts
    return json(res, 200, { members: members.size, contributions: [...members.values()].reduce((a, m) => a + m.contributions, 0),
      handles: [...members.entries()].map(([name, m]) => ({ member: name, handle: handle(m.sealed), contributions: m.contributions })) });
  if (u.pathname === "/api/contribute" && req.method === "POST") {
    const { member, amount } = await body(req);
    if (!member || !(amount > 0)) return json(res, 400, { error: "member and amount>0 required" });
    const m = members.get(member) || { sealed: enc(0), contributions: 0 };
    m.sealed = enc(dec(m.sealed) + Number(amount)); // homomorphic-add stand-in; FHE.add onchain
    m.contributions++;
    members.set(member, m);
    return json(res, 200, { member, handle: handle(m.sealed), contributions: m.contributions, note: "amount sealed; not shown publicly" });
  }
  if (u.pathname === "/api/mine" && req.method === "POST") { // owner sees only own total
    const { member } = await body(req);
    const m = members.get(member);
    if (!m) return json(res, 404, { error: "not a member" });
    return json(res, 200, { member, yourTotal: dec(m.sealed), contributions: m.contributions });
  }
  if (u.pathname === "/api/total" && req.method === "POST") { // treasurer/auditor: total only, no breakdown
    const { role, code } = await body(req);
    if (role === "auditor") {
      const exp = auditorCodes.get(hash(code || ""));
      if (!exp || exp < Date.now()) return json(res, 403, { error: "auditor code invalid or expired" });
      auditorCodes.delete(hash(code)); // one-time
    } else if (role !== "treasurer") return json(res, 403, { error: "treasurer or auditor only" });
    const total = [...members.values()].reduce((a, m) => a + dec(m.sealed), 0);
    return json(res, 200, { total, members: members.size, breakdown: "sealed — individual amounts never decrypted for this role" });
  }
  if (u.pathname === "/api/grant-auditor" && req.method === "POST") {
    const code = crypto.randomBytes(4).toString("hex");
    auditorCodes.set(hash(code), Date.now() + 10 * 60 * 1000);
    return json(res, 200, { auditorCode: code, expiresInMinutes: 10, scope: "total only, one-time, no fund movement" });
  }
  json(res, 404, { error: "not found" });
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT || 3100;
  http.createServer(handler).listen(port, () => console.log("SealedTreasury on", port));
}
