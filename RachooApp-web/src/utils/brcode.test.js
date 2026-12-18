import { test } from "node:test";
import assert from "node:assert/strict";
import { crc16, pixCopiaECola } from "./brcode.js";

test("exemplo do manual do BR Code (Banco Central)", () => {
  const codigo = pixCopiaECola({
    chave: "123e4567-e12b-12d1-a456-426655440000",
    nome: "Fulano de Tal",
    cidade: "BRASILIA"
  });
  assert.equal(
    codigo,
    "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D"
  );
});

test("CRC16-CCITT confere com o valor de referência", () => {
  assert.equal(crc16("123456789"), "29B1");
});

test("com valor, nome com acento e descrição", () => {
  const codigo = pixCopiaECola({ chave: "+5511988887777", nome: "João Conceição da Silva Júnior", valor: 42.5, descricao: "Rachoo: Praia 2027" });
  assert.match(codigo, /540542\.50/);
  assert.match(codigo, /5925Joao Conceicao da Silva J/);
  assert.match(codigo, /0217Rachoo Praia 2027/);
  assert.equal(codigo.slice(-4), crc16(codigo.slice(0, -4)));
});

test("chave email longa: descrição fica de fora para caber no limite", () => {
  const chave = `${"a".repeat(60)}@exemplo.com.br` // 75 caracteres (máximo do PIX: 77);
  const codigo = pixCopiaECola({ chave, nome: "Ana", valor: 10, descricao: "Evento" });
  assert.ok(codigo.includes(chave));
  assert.ok(!codigo.includes("Evento"));
});

test("sem chave: nada", () => {
  assert.equal(pixCopiaECola({ chave: "", nome: "x" }), null);
});
