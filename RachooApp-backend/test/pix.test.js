import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizarChavePix } from "../src/utils/pix.js";

test("CPF: aceita com máscara e valida dígitos", () => {
  assert.deepEqual(normalizarChavePix("CPF", "529.982.247-25"), { chave: "52998224725" });
  assert.ok(normalizarChavePix("CPF", "529.982.247-26").erro);
  assert.ok(normalizarChavePix("CPF", "111.111.111-11").erro);
  assert.ok(normalizarChavePix("CPF", "123").erro);
});

test("telefone: normaliza para +55DDNUMERO", () => {
  assert.deepEqual(normalizarChavePix("TELEFONE", "(11) 98888-7777"), { chave: "+5511988887777" });
  assert.deepEqual(normalizarChavePix("TELEFONE", "+55 21 3333-4444"), { chave: "+552133334444" });
  assert.ok(normalizarChavePix("TELEFONE", "98888-7777").erro);
});

test("email e chave aleatória", () => {
  assert.deepEqual(normalizarChavePix("EMAIL", " Ana@X.com "), { chave: "ana@x.com" });
  assert.ok(normalizarChavePix("EMAIL", "ana@").erro);
  const uuid = "123E4567-E89B-12D3-A456-426614174000";
  assert.deepEqual(normalizarChavePix("CHAVE_ALEATORIA", uuid), { chave: uuid.toLowerCase() });
  assert.ok(normalizarChavePix("CHAVE_ALEATORIA", "abc").erro);
  assert.ok(normalizarChavePix("CNPJ", "x").erro);
});
