import { test } from "node:test";
import assert from "node:assert/strict";
import { dividirPorPercentual } from "../src/utils/dinheiro.js";
import { montarDivisoes } from "../src/services/gasto.service.js";

const valores = r => r.divisoes.map(d => d.valorCentavos / 100);

test("dividirPorPercentual fecha exatamente o total", () => {
  assert.deepEqual(dividirPorPercentual(10000, [5000, 3000, 2000]), [5000, 3000, 2000]);
  // 100,00 em 3 x 33,33% (+0,01%): sobra distribuída pelo maior resto
  const partes = dividirPorPercentual(10000, [3334, 3333, 3333]);
  assert.equal(partes.reduce((a, b) => a + b), 10000);
  assert.deepEqual(partes, [3334, 3333, 3333]);
  assert.equal(dividirPorPercentual(1001, [5000, 5000]).reduce((a, b) => a + b), 1001);
});

test("divisão igual (padrão)", () => {
  const r = montarDivisoes(10000, "igual", { pessoasIds: ["a", "b", "c", "a"] });
  assert.deepEqual(valores(r), [33.34, 33.33, 33.33]);
});

test("divisão por valores exige soma igual ao total", () => {
  const ok = montarDivisoes(10000, "valores", {
    divisoes: [{ pessoaId: "a", valor: 70 }, { pessoaId: "b", valor: "30.00" }]
  });
  assert.deepEqual(valores(ok), [70, 30]);

  const errado = montarDivisoes(10000, "valores", {
    divisoes: [{ pessoaId: "a", valor: 70 }, { pessoaId: "b", valor: 20 }]
  });
  assert.match(errado.erro, /soma da divisão/);

  const zero = montarDivisoes(10000, "valores", {
    divisoes: [{ pessoaId: "a", valor: 100 }, { pessoaId: "b", valor: 0 }]
  });
  assert.match(zero.erro, /maior que zero/);
});

test("divisão por porcentagem", () => {
  const r = montarDivisoes(15000, "porcentagem", {
    divisoes: [{ pessoaId: "a", percentual: 50 }, { pessoaId: "b", percentual: 25.5 }, { pessoaId: "c", percentual: 24.5 }]
  });
  assert.deepEqual(valores(r), [75, 38.25, 36.75]);
  assert.deepEqual(r.divisoes.map(d => d.percentual), [50, 25.5, 24.5]);

  const errado = montarDivisoes(15000, "porcentagem", {
    divisoes: [{ pessoaId: "a", percentual: 50 }, { pessoaId: "b", percentual: 40 }]
  });
  assert.match(errado.erro, /100%/);
});

test("rejeita tipo inválido e pessoa repetida", () => {
  assert.match(montarDivisoes(100, "cotas", {}).erro, /Tipo de divisão inválido/);
  const rep = montarDivisoes(100, "valores", {
    divisoes: [{ pessoaId: "a", valor: 0.5 }, { pessoaId: "a", valor: 0.5 }]
  });
  assert.match(rep.erro, /única vez/);
});
