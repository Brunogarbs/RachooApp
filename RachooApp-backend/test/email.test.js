import { test } from "node:test";
import assert from "node:assert/strict";
import { emailDeConfirmacao, primeiroNome } from "../src/lib/email.js";
import { gerarTokenDeVerificacao, hashDoToken } from "../src/utils/verificacao.js";

test("primeiroNome só aceita o que parece nome", () => {
  assert.equal(primeiroNome("Bruno Garbs"), "Bruno");
  assert.equal(primeiroNome("  Ana-Clara  "), "Ana-Clara");
  assert.equal(primeiroNome("visite.site.com"), null);
  assert.equal(primeiroNome("<b>oi</b>"), null);
  assert.equal(primeiroNome(""), null);
});

test("email de confirmação tem o link em texto e html, escapado", () => {
  const link = "https://rachoo.app/confirmar-email?token=abc&x=1";
  const m = emailDeConfirmacao({ para: "a@b.com", nome: "Maria Silva", link, horas: 24 });
  assert.equal(m.para, "a@b.com");
  assert.match(m.texto, /Olá, Maria!/);
  assert.ok(m.texto.includes(link));
  assert.ok(m.html.includes("token=abc&amp;x=1"));
  assert.match(m.texto, /24 horas/);
});

test("nome estranho não entra no email", () => {
  const m = emailDeConfirmacao({ para: "a@b.com", nome: "<script>", link: "https://x/y", horas: 24 });
  assert.match(m.texto, /^Olá!/);
  assert.ok(!m.html.includes("<script>"));
});

test("token de verificação: aleatório, e só o hash vai ao banco", () => {
  const a = gerarTokenDeVerificacao();
  const b = gerarTokenDeVerificacao();
  assert.notEqual(a.token, b.token);
  assert.match(a.token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(a.hash, hashDoToken(a.token));
  assert.notEqual(a.hash, a.token);
});
