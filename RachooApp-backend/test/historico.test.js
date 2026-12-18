import test from "node:test";
import assert from "node:assert/strict";
import { mudancasDoGasto, reais } from "../src/services/historico.service.js";

const base = {
  descricao: "Mercado",
  valorCentavos: 8000,
  pagoPorId: "a",
  categoria: "mercado",
  tipoDivisao: "igual",
  divisoes: [{ pessoaId: "a", valorCentavos: 4000 }, { pessoaId: "b", valorCentavos: 4000 }]
};

test("reais formata em BRL", () => {
  assert.equal(reais(184000), "R$ 1.840,00");
  assert.equal(reais(9050), "R$ 90,50");
});

test("gasto sem mudança não gera texto", () => {
  const igual = { ...base, divisoes: [...base.divisoes].reverse() };
  assert.deepEqual(mudancasDoGasto(base, igual, {}), []);
});

test("divisão igual só muda quando muda quem participa", () => {
  const maisCaro = { ...base, valorCentavos: 9000, divisoes: [{ pessoaId: "a", valorCentavos: 4500 }, { pessoaId: "b", valorCentavos: 4500 }] };
  assert.deepEqual(mudancasDoGasto(base, maisCaro, {}), ["valor de R$ 80,00 para R$ 90,00"]);
  const semB = { ...base, divisoes: [{ pessoaId: "a", valorCentavos: 8000 }] };
  assert.deepEqual(mudancasDoGasto(base, semB, {}), ["divisão"]);
});

test("descreve o que mudou no gasto", () => {
  const depois = {
    ...base,
    descricao: "Mercado do sábado",
    valorCentavos: 9000,
    pagoPorId: "b",
    categoria: null,
    tipoDivisao: "valores",
    divisoes: [{ pessoaId: "a", valorCentavos: 5000 }, { pessoaId: "b", valorCentavos: 4000 }]
  };
  assert.deepEqual(mudancasDoGasto(base, depois, { b: "Bia" }), [
    'nome para "Mercado do sábado"',
    "valor de R$ 80,00 para R$ 90,00",
    "quem pagou para Bia",
    "categoria",
    "divisão"
  ]);
});
