import test from "node:test";
import assert from "node:assert/strict";
import { agruparPorDia, iconeDaAtividade, rotuloDia } from "./historico.js";

const agora = new Date(2026, 11, 18, 15, 0);

test("rótulo do dia", () => {
  assert.equal(rotuloDia(new Date(2026, 11, 18, 0, 5), agora), "Hoje");
  assert.equal(rotuloDia(new Date(2026, 11, 17, 23, 59), agora), "Ontem");
  assert.equal(rotuloDia(new Date(2026, 11, 2, 10), agora), "2 de dezembro");
  assert.equal(rotuloDia(new Date(2025, 0, 9, 10), agora), "9 de janeiro de 2025");
});

test("agrupa itens seguidos do mesmo dia", () => {
  const itens = [
    { id: 1, createdAt: new Date(2026, 11, 18, 14) },
    { id: 2, createdAt: new Date(2026, 11, 18, 9) },
    { id: 3, createdAt: new Date(2026, 11, 16, 9) }
  ];
  const grupos = agruparPorDia(itens, agora);
  assert.deepEqual(grupos.map(g => [g.dia, g.itens.map(i => i.id)]), [["Hoje", [1, 2]], ["16 de dezembro", [3]]]);
});

test("ícone por tipo", () => {
  assert.equal(iconeDaAtividade("gasto_editado"), "recibo");
  assert.equal(iconeDaAtividade("pix_alterado"), "cadeado");
  assert.equal(iconeDaAtividade("pessoa_entrou"), "convidar");
});
