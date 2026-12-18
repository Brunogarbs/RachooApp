import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { SignJWT, exportJWK, generateKeyPair } from "jose";

// Chaves próprias no lugar das do Google (GOOGLE_JWKS_URL só vale fora de produção)
let servidor, chave, outraChave;
const CLIENT_ID = "teste.apps.googleusercontent.com";

before(async () => {
  const par = await generateKeyPair("RS256", { extractable: true });
  chave = par.privateKey;
  outraChave = (await generateKeyPair("RS256")).privateKey;
  const publica = await exportJWK(par.publicKey);
  servidor = http.createServer((req, res) => {
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ keys: [{ ...publica, kid: "k1", alg: "RS256", use: "sig" }] }));
  });
  await new Promise(r => servidor.listen(0, r));
  process.env.GOOGLE_JWKS_URL = `http://localhost:${servidor.address().port}/certs`;
  process.env.GOOGLE_CLIENT_ID = CLIENT_ID;
});

after(() => servidor.close());

function token(dados = {}, { assinarCom = chave, aud = CLIENT_ID, iss = "https://accounts.google.com", exp = "5m" } = {}) {
  return new SignJWT({ email: "ana@example.com", email_verified: true, name: "Ana Souza", ...dados })
    .setProtectedHeader({ alg: "RS256", kid: "k1" })
    .setSubject("1234567890")
    .setIssuer(iss)
    .setAudience(aud)
    .setIssuedAt()
    .setExpirationTime(exp)
    .sign(assinarCom);
}

test("token do Google válido: devolve id, email e nome", async () => {
  const { verificarTokenGoogle } = await import("../src/lib/google.js");
  const g = await verificarTokenGoogle(await token());
  assert.equal(g.googleId, "1234567890");
  assert.equal(g.email, "ana@example.com");
  assert.equal(g.nome, "Ana Souza");
});

test("token do Google recusado: assinatura, app, emissor, validade e email não confirmado", async () => {
  const { verificarTokenGoogle } = await import("../src/lib/google.js");
  const recusa = async (t, status = 401) => assert.rejects(verificarTokenGoogle(await t), e => e.status === status);
  await recusa(token({}, { assinarCom: outraChave }));
  await recusa(token({}, { aud: "outro-app.apps.googleusercontent.com" }));
  await recusa(token({}, { iss: "https://evil.example" }));
  await recusa(token({}, { exp: Math.floor(Date.now() / 1000) - 120 }));
  await recusa(token({ email_verified: false }));
  await recusa(Promise.resolve("nao-e-um-jwt"));
  await recusa(Promise.resolve(undefined), 400);
});

test("sem GOOGLE_CLIENT_ID: login com Google desligado (503)", async () => {
  const { verificarTokenGoogle } = await import("../src/lib/google.js");
  const antes = process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_ID;
  await assert.rejects(verificarTokenGoogle(await token()), e => e.status === 503);
  process.env.GOOGLE_CLIENT_ID = antes;
});
