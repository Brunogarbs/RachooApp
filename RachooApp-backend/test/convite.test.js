import { test } from "node:test";
import assert from "node:assert/strict";
import { codigoConviteValido, gerarCodigoConvite, gerarTokenConvitePessoa } from "../src/utils/verificacao.js";

test("link individual usa o mesmo formato do link do evento (rota /convite/<codigo>)", () => {
  const token = gerarTokenConvitePessoa();
  assert.ok(codigoConviteValido(token));
  assert.equal(token.length, 22);
  assert.notEqual(token.length, gerarCodigoConvite().length);
  assert.notEqual(gerarTokenConvitePessoa(), token);
});
