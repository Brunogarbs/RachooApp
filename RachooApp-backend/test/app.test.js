import { test, before, after } from "node:test";
import assert from "node:assert/strict";

// Passa pelo app de verdade (rotas + tratamento de erros), sem banco
let servidor, base;

before(async () => {
  process.env.JWT_SECRET ||= "segredo-de-teste-segredo-de-teste-123";
  delete process.env.GOOGLE_CLIENT_ID;
  const { default: app } = await import("../src/app.js");
  servidor = app.listen(0);
  await new Promise(r => servidor.once("listening", r));
  base = `http://localhost:${servidor.address().port}`;
});

after(() => servidor.close());

test("login com Google sem configuração: 503 com mensagem (não 500)", async () => {
  const r = await fetch(`${base}/auth/google`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ credencial: "x" })
  });
  assert.equal(r.status, 503);
  assert.match((await r.json()).error, /não está configurado/);
});

test("rota inexistente: 404 em JSON; JSON quebrado: 400", async () => {
  assert.equal((await fetch(`${base}/nao-existe`)).status, 404);
  const r = await fetch(`${base}/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: "{" });
  assert.equal(r.status, 400);
});

test("convite com código malformado: 404 sem consultar o banco", async () => {
  const r = await fetch(`${base}/convites/${encodeURIComponent("não!")}`);
  assert.equal(r.status, 404);
  assert.match((await r.json()).error, /Convite inválido/);
});
