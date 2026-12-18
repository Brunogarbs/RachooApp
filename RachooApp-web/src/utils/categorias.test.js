import { test } from "node:test";
import assert from "node:assert/strict";
import { sugerirCategoria, categoria, CATEGORIAS } from "./categorias.js";

test("sugere categoria pela descrição", () => {
  assert.equal(sugerirCategoria("Uber pro aeroporto"), "transporte");
  assert.equal(sugerirCategoria("Airbnb (4 noites)"), "hospedagem");
  assert.equal(sugerirCategoria("Cerveja e refri"), "bebidas");
  assert.equal(sugerirCategoria("Açaí"), "comida");
  assert.equal(sugerirCategoria("Conta de água e esgoto"), "contas");
  assert.equal(sugerirCategoria("Farmácia"), "saude");
  assert.equal(sugerirCategoria("Mercado da semana"), "mercado");
  assert.equal(sugerirCategoria("Coisa aleatória"), null);
  assert.equal(sugerirCategoria(""), null);
});

test("não confunde pedaço de palavra", () => {
  assert.equal(sugerirCategoria("Gasto com bargain"), null); // "bar " só como palavra
  assert.equal(sugerirCategoria("Ingresso do show"), "lazer");
});

test("lista igual à da API", async () => {
  const { CATEGORIAS: daApi } = await import("../../../RachooApp-backend/src/utils/categorias.js");
  assert.deepEqual(CATEGORIAS.map(c => c.id), daApi);
  assert.equal(categoria("mercado").emoji, "🛒");
  assert.equal(categoria("x"), null);
});
