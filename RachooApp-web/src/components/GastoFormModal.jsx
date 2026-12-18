import { useState } from "react";
import api, { mensagemErro } from "../api/api";
import { formatarReais } from "../utils/format";
import { useAviso } from "./Aviso";
import Folha from "./Folha";
import { CATEGORIAS, sugerirCategoria } from "../utils/categorias";

const TIPOS = [
  { value: "igual", label: "Igual" },
  { value: "valores", label: "Valores" },
  { value: "porcentagem", label: "%" }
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
  if (diferenca === 0) return "Divisão fechada";
  const abs = Math.abs(diferenca);
  const quanto = tipo === "valores"
    ? formatarReais(abs / 100)
    : `${(abs / 100).toLocaleString("pt-BR")}%`;
  return diferenca > 0 ? `Faltam ${quanto}` : `Sobram ${quanto}`;
}

// Valores iniciais do formulário: vazio (novo gasto) ou a partir de um gasto
// existente (edição), reconstruindo os campos por pessoa
function estadoInicial(gasto, pessoas, euId) {
  if (!gasto) {
    return {
      descricao: "",
      categoria: null,
      valor: "",
      // Quem lança normalmente foi quem pagou
      pagoPorId: euId && pessoas.some(p => p.id === euId) ? euId : "",
      tipo: "igual",
      selecionados: pessoas.map(p => p.id), // padrão: todos
      partes: {}
    };
  }

  const tipo = gasto.tipoDivisao || "igual";
  return {
    descricao: gasto.descricao,
    categoria: gasto.categoria ?? null,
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
// euId: pessoa de quem está logado (vira o pagador padrão de um gasto novo)
export default function GastoFormModal({ pessoas, eventoId, gasto, euId, onClose, onSaved }) {
  const [inicial] = useState(() => estadoInicial(gasto, pessoas, euId));
  const [descricao, setDescricao] = useState(inicial.descricao);
  const [categoria, setCategoria] = useState(inicial.categoria);
  // Enquanto a pessoa não escolhe, a categoria acompanha a descrição
  const [categoriaEscolhida, setCategoriaEscolhida] = useState(Boolean(inicial.categoria));

  function mudarDescricao(texto) {
    setDescricao(texto);
    if (!categoriaEscolhida) setCategoria(sugerirCategoria(texto));
  }

  function escolherCategoria(id) {
    setCategoriaEscolhida(true);
    setCategoria(atual => (atual === id ? null : id));
  }
  const [valor, setValor] = useState(inicial.valor);
  const [pagoPorId, setPagoPorId] = useState(inicial.pagoPorId);
  const [tipo, setTipo] = useState(inicial.tipo);
  const [selecionados, setSelecionados] = useState(inicial.selecionados);
  const [partes, setPartes] = useState(inicial.partes); // pessoaId -> valor ou percentual digitado
  const [salvando, setSalvando] = useState(false);
  const avisar = useAviso();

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
      avisar("Preencha descrição, valor, quem pagou e quem participa", "erro");
      return;
    }
    if (numero(valor) <= 0) {
      avisar("O valor precisa ser maior que zero", "erro");
      return;
    }
    if (diferenca !== 0) {
      avisar(`A divisão não fecha: ${textoDiferenca(tipo, diferenca)}`, "erro");
      return;
    }

    const corpo = { descricao, categoria, valor: numero(valor), pagoPorId, eventoId, tipoDivisao: tipo };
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
      avisar(gasto ? "Gasto salvo" : "Gasto adicionado");
      onSaved();
    } catch (err) {
      avisar(mensagemErro(err, "Não foi possível salvar o gasto"), "erro");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Folha titulo={gasto ? "Editar gasto" : "Novo gasto"} onClose={onClose}>
      <form onSubmit={salvar}>
        <label className="campo">
          <span>O que foi</span>
          <input value={descricao} onChange={e => mudarDescricao(e.target.value)} placeholder="Ex.: Mercado" />
        </label>

        <div className="campo">
          <span id="categoria-gasto">Categoria</span>
          <div className="categorias-escolha" role="group" aria-labelledby="categoria-gasto">
            {CATEGORIAS.map(c => (
              <button
                key={c.id}
                type="button"
                className="chip-categoria"
                aria-pressed={categoria === c.id}
                onClick={() => escolherCategoria(c.id)}
              >
                <span aria-hidden="true">{c.emoji}</span>
                {c.nome}
              </button>
            ))}
          </div>
        </div>

        <div className="campo-linha">
          <label className="campo">
            <span>Valor (R$)</span>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              value={valor}
              onChange={e => setValor(e.target.value)}
            />
          </label>
          <label className="campo">
            <span>Quem pagou</span>
            <select value={pagoPorId} onChange={e => setPagoPorId(e.target.value)}>
              <option value="">Escolha</option>
              {pessoas.map(p => (
                <option key={p.id} value={p.id}>{p.nome}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="campo">
          <span id="tipo-divisao">Como dividir</span>
          <div className="segmentos" role="group" aria-labelledby="tipo-divisao">
            {TIPOS.map(t => (
              <button
                key={t.value}
                type="button"
                aria-pressed={tipo === t.value}
                onClick={() => { setTipo(t.value); setPartes({}); }}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <ul className="lista" aria-label="Quem participa do gasto">
          {pessoas.map(p => {
            const marcado = selecionados.includes(p.id);
            return (
              <li key={p.id} className="item" style={{ minHeight: 56, padding: "4px 0" }}>
                <label className="item-corpo" style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 48 }}>
                  <input type="checkbox" checked={marcado} onChange={() => togglePessoa(p.id)} />
                  <span className="item-titulo">{p.nome}</span>
                </label>
                {tipo !== "igual" && marcado && (
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    style={{ width: 110 }}
                    placeholder={tipo === "valores" ? "R$" : "%"}
                    aria-label={`${tipo === "valores" ? "Valor" : "Percentual"} de ${p.nome}`}
                    value={partes[p.id] ?? ""}
                    onChange={e => setPartes({ ...partes, [p.id]: e.target.value })}
                  />
                )}
                {tipo === "igual" && marcado && valor && selecionados.length > 0 && (
                  <span className="valor suave">
                    {formatarReais(Math.floor(centavos(valor) / selecionados.length) / 100)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        {tipo !== "igual" && (
          <div className="pontilhado" style={{ marginTop: 4 }}>
            <span className={diferenca === 0 ? "recebe" : "deve"} style={{ fontWeight: 650 }}>
              {textoDiferenca(tipo, diferenca)}
            </span>
            <span className="pontos" />
            <button type="button" className="btn-texto" onClick={preencherIgualmente}>
              Dividir igual
            </button>
          </div>
        )}

        <button type="submit" className="btn btn-largo" style={{ marginTop: 16 }} disabled={salvando}>
          {gasto ? "Salvar gasto" : "Adicionar gasto"}
        </button>
      </form>
    </Folha>
  );
}
