import { useState } from "react";
import api, { mensagemErro } from "../api/api";
import { formatarReais } from "../utils/format";

const TIPOS = [
  { value: "igual", label: "Igualmente" },
  { value: "valores", label: "Por valores (R$)" },
  { value: "porcentagem", label: "Por porcentagem (%)" }
];

const numero = v => Number(String(v ?? "").replace(",", "."));
const centavos = v => Math.round(numero(v) * 100);

// Diferença entre o que foi distribuído e o esperado (em centavos ou
// centésimos de %), para mostrar "faltam/sobram" enquanto o usuário digita
function calcularDiferenca(tipo, valor, selecionados, partes) {
  if (tipo === "igual") return 0;
  const alvo = tipo === "valores" ? centavos(valor) : 10000;
  const soma = selecionados.reduce((total, id) => total + (centavos(partes[id]) || 0), 0);
  return alvo - soma;
}

function textoDiferenca(tipo, diferenca) {
  if (diferenca === 0) return "✔ Divisão fechada";
  const abs = Math.abs(diferenca);
  const quanto = tipo === "valores"
    ? formatarReais(abs / 100)
    : `${(abs / 100).toLocaleString("pt-BR")}%`;
  return diferenca > 0 ? `Faltam ${quanto}` : `Sobram ${quanto}`;
}

// Valores iniciais do formulário: vazio (novo gasto) ou a partir de um gasto
// existente (edição), reconstruindo os campos por pessoa
function estadoInicial(gasto, pessoas) {
  if (!gasto) {
    return {
      descricao: "",
      valor: "",
      pagoPorId: "",
      tipo: "igual",
      selecionados: pessoas.map(p => p.id), // padrão: todos
      partes: {}
    };
  }

  const tipo = gasto.tipoDivisao || "igual";
  return {
    descricao: gasto.descricao,
    valor: String(gasto.valor),
    pagoPorId: gasto.pagoPorId,
    tipo,
    selecionados: gasto.divisoes.map(d => d.pessoaId),
    partes: tipo === "igual"
      ? {}
      : Object.fromEntries(gasto.divisoes.map(d => [
        d.pessoaId,
        String(tipo === "valores" ? d.valor : d.percentual)
      ]))
  };
}

// gasto: ausente = criar; presente = editar esse gasto
export default function GastoFormModal({ pessoas, eventoId, gasto, onClose, onSaved }) {
  const [inicial] = useState(() => estadoInicial(gasto, pessoas));
  const [descricao, setDescricao] = useState(inicial.descricao);
  const [valor, setValor] = useState(inicial.valor);
  const [pagoPorId, setPagoPorId] = useState(inicial.pagoPorId);
  const [tipo, setTipo] = useState(inicial.tipo);
  const [selecionados, setSelecionados] = useState(inicial.selecionados);
  const [partes, setPartes] = useState(inicial.partes); // pessoaId -> valor ou percentual digitado
  const [salvando, setSalvando] = useState(false);

  const diferenca = calcularDiferenca(tipo, valor, selecionados, partes);

  function togglePessoa(id) {
    setSelecionados(prev => (prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]));
  }

  // Preenche as partes de forma igual, como ponto de partida para ajustes
  function preencherIgualmente() {
    if (!selecionados.length) return;
    const total = tipo === "valores" ? centavos(valor) : 10000;
    const base = Math.floor(total / selecionados.length);
    const resto = total - base * selecionados.length;
    setPartes(Object.fromEntries(
      selecionados.map((id, i) => [id, String((base + (i < resto ? 1 : 0)) / 100)])
    ));
  }

  async function salvar(e) {
    e.preventDefault();

    if (!descricao.trim() || !valor || !pagoPorId || selecionados.length === 0) {
      alert("Preencha descrição, valor, quem pagou e quem participa");
      return;
    }
    if (numero(valor) <= 0) {
      alert("O valor deve ser maior que zero");
      return;
    }
    if (diferenca !== 0) {
      alert(`A divisão não fecha (${textoDiferenca(tipo, diferenca)}).`);
      return;
    }

    const corpo = { descricao, valor: numero(valor), pagoPorId, eventoId, tipoDivisao: tipo };
    if (tipo === "igual") {
      corpo.pessoasIds = selecionados;
    } else {
      const campo = tipo === "valores" ? "valor" : "percentual";
      corpo.divisoes = selecionados.map(pessoaId => ({ pessoaId, [campo]: numero(partes[pessoaId]) }));
    }

    setSalvando(true);
    try {
      if (gasto) {
        await api.put(`/gastos/${gasto.id}`, corpo);
      } else {
        await api.post("/gastos", corpo);
      }
      onSaved();
    } catch (err) {
      alert(mensagemErro(err, "Erro ao salvar gasto"));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div style={overlayStyle}>
      <div style={modalStyle}>
        <h2>{gasto ? "Editar Gasto" : "Novo Gasto"}</h2>

        <form onSubmit={salvar}>
          <input placeholder="Descrição" value={descricao} onChange={e => setDescricao(e.target.value)} />

          <input
            type="number"
            step="0.01"
            min="0.01"
            placeholder="Valor"
            value={valor}
            onChange={e => setValor(e.target.value)}
          />

          <select value={pagoPorId} onChange={e => setPagoPorId(e.target.value)}>
            <option value="">Quem pagou?</option>
            {pessoas.map(p => (
              <option key={p.id} value={p.id}>{p.nome}</option>
            ))}
          </select>

          <p style={{ marginBottom: 4 }}>Dividir:</p>
          <select value={tipo} onChange={e => { setTipo(e.target.value); setPartes({}); }}>
            {TIPOS.map(t => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>

          <p style={{ marginBottom: 4 }}>Entre:</p>
          {pessoas.map(p => {
            const marcado = selecionados.includes(p.id);
            return (
              <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                <label style={{ flex: 1 }}>
                  <input type="checkbox" checked={marcado} onChange={() => togglePessoa(p.id)} />
                  {p.nome}
                </label>
                {tipo !== "igual" && marcado && (
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    style={{ width: 90 }}
                    placeholder={tipo === "valores" ? "R$" : "%"}
                    aria-label={`${tipo === "valores" ? "Valor" : "Percentual"} de ${p.nome}`}
                    value={partes[p.id] ?? ""}
                    onChange={e => setPartes({ ...partes, [p.id]: e.target.value })}
                  />
                )}
              </div>
            );
          })}

          {tipo !== "igual" && (
            <p style={{ color: diferenca === 0 ? "green" : "#b45309" }}>
              {textoDiferenca(tipo, diferenca)}{" "}
              <button type="button" onClick={preencherIgualmente}>Preencher igualmente</button>
            </p>
          )}

          <div style={{ marginTop: 10 }}>
            <button type="submit" disabled={salvando}>Salvar</button>
            <button type="button" onClick={onClose}>Cancelar</button>
          </div>
        </form>
      </div>
    </div>
  );
}

const overlayStyle = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,0.4)",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  zIndex: 1000
};

const modalStyle = {
  background: "#fff",
  padding: 20,
  borderRadius: 8,
  width: 360,
  maxHeight: "90vh",
  overflowY: "auto"
};
