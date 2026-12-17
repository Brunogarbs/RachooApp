import { test } from "node:test";
import assert from "node:assert/strict";
import { dividirCentavos, paraCentavos } from "../src/utils/dinheiro.js";
import { calcularSaldos, gerarTransferencias } from "../src/services/divisao.service.js";

const pessoa = (id) => ({ id, nome: id, pixTipo: null, pixChave: null });
// valores em reais nos testes, convertidos para centavos como no banco
const gasto = (pagoPorId, valor, partes) => ({
  pagoPorId,
  valorCentavos: paraCentavos(valor),
  divisoes: Object.entries(partes).map(([pessoaId, v]) => ({ pessoaId, valorCentavos: paraCentavos(v) }))
});

test("dividirCentavos distribui os centavos que sobram", () => {
  assert.deepEqual(dividirCentavos(10000, 3), [3334, 3333, 3333]);
  assert.deepEqual(dividirCentavos(1, 2), [1, 0]);
  assert.equal(dividirCentavos(12345, 7).reduce((a, b) => a + b), 12345);
});

test("paraCentavos evita erro de ponto flutuante", () => {
  assert.equal(paraCentavos(0.1 + 0.2), 30);
  assert.equal(paraCentavos("19.99"), 1999);
});

test("acerto: transferências zeram todos os saldos", () => {
  const pessoas = ["ana", "caio", "duda", "edu"].map(pessoa);
  const gastos = [
    gasto("ana", 100, { ana: 25, caio: 25, duda: 25, edu: 25 }),
    gasto("caio", 50, { ana: 12.5, caio: 12.5, duda: 12.5, edu: 12.5 })
  ];

  const saldos = calcularSaldos(pessoas, gastos);
  const transferencias = gerarTransferencias(saldos);

  const final = Object.fromEntries(saldos.map(s => [s.pessoa.id, s.saldo]));
  for (const t of transferencias) {
    final[t.de.id] += paraCentavos(t.valor);
    final[t.para.id] -= paraCentavos(t.valor);
    assert.ok(t.para.id, "transferência deve trazer o id do recebedor");
  }
  assert.ok(Object.values(final).every(v => v === 0));
  assert.equal(transferencias.length, 3);
});

test("acerto: sem gastos não há transferências", () => {
  assert.deepEqual(gerarTransferencias(calcularSaldos([pessoa("a")], [])), []);
});

test("pagamentos registrados abatem o acerto", () => {
  const pessoas = ["ana", "caio", "duda"].map(pessoa);
  const gastos = [gasto("caio", 300, { ana: 100, caio: 100, duda: 100 })];

  // Sem pagamentos: ana e duda devem 100 cada ao caio
  assert.equal(gerarTransferencias(calcularSaldos(pessoas, gastos)).length, 2);

  // Ana pagou tudo, duda pagou metade
  const pagamentos = [
    { deId: "ana", paraId: "caio", valorCentavos: 10000 },
    { deId: "duda", paraId: "caio", valorCentavos: 5000 }
  ];
  const saldos = calcularSaldos(pessoas, gastos, pagamentos);
  const transferencias = gerarTransferencias(saldos);

  assert.equal(saldos.find(s => s.pessoa.id === "ana").saldo, 0);
  assert.deepEqual(
    transferencias.map(t => [t.de.id, t.para.id, t.valor]),
    [["duda", "caio", 50]]
  );
});
