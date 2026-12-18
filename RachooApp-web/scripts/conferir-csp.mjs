// Confere, depois do build, que a Content-Security-Policy do vercel.json
// ainda bate com o site: o script inline do index.html (tema) precisa estar
// liberado pelo hash, e o endereço da API precisa estar em connect-src.
// Sem isso o navegador bloquearia o script ou as chamadas à API.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../dist/index.html", import.meta.url), "utf8");
const vercel = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
const csp = vercel.headers
  .flatMap(regra => regra.headers)
  .find(h => h.key === "Content-Security-Policy").value;

const problemas = [];

for (const [, codigo] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
  const hash = `'sha256-${createHash("sha256").update(codigo).digest("base64")}'`;
  if (!csp.includes(hash)) {
    problemas.push(`o script inline do index.html mudou: troque o hash em script-src do vercel.json por ${hash}`);
  }
}

const api = process.env.API_URL || process.env.VITE_API_URL || "";
if (api.startsWith("https://")) {
  const origem = new URL(api).origin;
  const connect = csp.split(";").find(d => d.trim().startsWith("connect-src")) || "";
  if (!connect.split(/\s+/).includes(origem)) {
    problemas.push(`a API (${origem}) não está em connect-src do vercel.json`);
  }
}

// Relatório de erros: o host do DSN precisa casar com algum *.ingest... liberado
const dsn = (process.env.SENTRY_DSN_WEB || "").trim();
if (dsn) {
  const host = new URL(dsn).host;
  const connect = (csp.split(";").find(d => d.trim().startsWith("connect-src")) || "").split(/\s+/);
  const liberado = connect.some(f => f === `https://${host}` || (f.startsWith("https://*.") && host.endsWith(f.slice("https://*".length))));
  if (!liberado) problemas.push(`o Sentry (${host}) não está em connect-src do vercel.json`);
}

if (problemas.length) {
  for (const p of problemas) console.error(`❌ CSP: ${p}`);
  process.exit(1);
}
console.log("✓ CSP do vercel.json confere com o build");
