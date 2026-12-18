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
  assert.ok(normalizarChavePix("PIX", "x").erro);
});

test("CNPJ: numérico e alfanumérico, com máscara", () => {
  assert.deepEqual(normalizarChavePix("CNPJ", "11.222.333/0001-81"), { chave: "11222333000181" });
  assert.ok(normalizarChavePix("CNPJ", "11.222.333/0001-82").erro);
  assert.ok(normalizarChavePix("CNPJ", "00.000.000/0000-00").erro);
  // exemplo da Receita Federal para o CNPJ alfanumérico
  assert.deepEqual(normalizarChavePix("CNPJ", "12.abc.345/01de-35"), { chave: "12ABC34501DE35" });
  assert.ok(normalizarChavePix("CNPJ", "12.ABC.345/01DE-36").erro);
});

test("senha forte: 8+ caracteres com maiúscula, minúscula, número e especial", async () => {
  const { erroSenha } = await import("../src/utils/http.js");
  assert.equal(erroSenha("Senha123!"), null);
  assert.equal(erroSenha("Ação@2026"), null);
  assert.match(erroSenha("Ab1!"), /8 caracteres/);
  assert.equal(erroSenha("senha123!"), "A senha precisa ter letra maiúscula");
  assert.equal(erroSenha("SENHA123!"), "A senha precisa ter letra minúscula");
  assert.equal(erroSenha("Senha!!!!"), "A senha precisa ter número");
  assert.match(erroSenha("Senha1234"), /^A senha precisa ter caractere especial/);
  assert.match(erroSenha("Senha 1234"), /caractere especial/); // espaço não conta
  assert.match(erroSenha("somenteletras"), /maiúscula, número e caractere especial/);
  assert.match(erroSenha("Aa1!".repeat(20)), /72/);
  assert.match(erroSenha(undefined), /8 caracteres/);
});
