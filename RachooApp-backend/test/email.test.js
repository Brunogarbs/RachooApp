import { test } from "node:test";
import assert from "node:assert/strict";
import { emailDeConfirmacao, emailDeConvite, emailDeRedefinicao, nomeDeEvento, primeiroNome } from "../src/lib/email.js";
import { codigoConviteValido, gerarCodigoConvite, gerarTokenDeVerificacao, hashDoToken } from "../src/utils/verificacao.js";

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

test("nome de evento com cara de endereço não entra no email", () => {
  assert.equal(nomeDeEvento("Churrasco de sábado!"), "Churrasco de sábado!");
  assert.equal(nomeDeEvento("ganhe dinheiro em site.com"), null);
  assert.equal(nomeDeEvento("http://golpe"), null);
});

test("convite: quem tem conta abre o evento, quem não tem cria a conta", () => {
  const base = { para: "a@b.com", nome: "Ana", quemConvida: "Bruno Garbs", evento: "Praia", link: "https://x/y" };
  const comConta = emailDeConvite({ ...base, temConta: true });
  const semConta = emailDeConvite({ ...base, temConta: false });
  assert.match(comConta.assunto, /^Bruno chamou você/);
  assert.match(comConta.texto, /Abrir o evento/);
  assert.match(semConta.texto, /Criar minha conta/);
  assert.match(semConta.texto, /evento "Praia"/);
  const suspeito = emailDeConvite({ ...base, evento: "visite golpe.com", quemConvida: "www.golpe.com", temConta: false });
  assert.ok(!suspeito.texto.includes("golpe"));
});

test("redefinição de senha diz a validade", () => {
  assert.match(emailDeRedefinicao({ para: "a@b.com", nome: "Ana", link: "https://x", minutos: 60 }).texto, /60 minutos/);
});

test("código de convite", () => {
  const c = gerarCodigoConvite();
  assert.ok(codigoConviteValido(c));
  assert.ok(codigoConviteValido("a1b2c3d4e5f6")); // formato dos eventos antigos (migration)
  assert.ok(!codigoConviteValido("../../x"));
  assert.ok(!codigoConviteValido("curto"));
});
