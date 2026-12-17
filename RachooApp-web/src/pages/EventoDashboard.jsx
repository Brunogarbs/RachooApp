import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api, { mensagemErro } from "../api/api";
import AccordionItem from "../components/AccordionItem";
import GastoFormModal from "../components/GastoFormModal";
import { formatarReais } from "../utils/format";

const DESCRICAO_DIVISAO = {
  igual: "igualmente",
  valores: "por valores",
  porcentagem: "por porcentagem"
};

// Agrupa as transferências por quem vai receber
function agruparPorRecebedor(acertoFinal) {
  const agrupado = {};

  for (const item of acertoFinal) {
    const id = item.para.id;
    agrupado[id] ??= { recebedor: item.para, total: 0, devedores: [] };
    agrupado[id].total += item.valor;
    agrupado[id].devedores.push({ id: item.de.id, nome: item.de.nome, valor: item.valor });
  }

  return Object.values(agrupado);
}

export default function EventoDashboard() {
  const { id: eventoId } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [versao, setVersao] = useState(0); // incrementar => recarrega
  // null = fechado; { gasto: null } = novo gasto; { gasto } = editar esse gasto
  const [formGasto, setFormGasto] = useState(null);

  useEffect(() => {
    let ativo = true;
    api.get(`/dashboard/evento/${eventoId}`)
      .then(({ data }) => ativo && setData(data))
      .catch(err => {
        alert(mensagemErro(err, "Erro ao carregar evento"));
        navigate("/eventos");
      });
    return () => { ativo = false; };
  }, [eventoId, versao, navigate]);

  const recarregar = () => setVersao(v => v + 1);

  async function excluirGasto(id) {
    if (!window.confirm("Excluir este gasto?")) return;
    try {
      await api.delete(`/gastos/${id}`);
      recarregar();
    } catch (err) {
      alert(mensagemErro(err));
    }
  }

  async function copiarPix(pix) {
    try {
      await navigator.clipboard.writeText(pix);
      alert("PIX copiado!");
    } catch {
      alert(`Não foi possível copiar. Chave PIX: ${pix}`);
    }
  }

  async function marcarComoPago(de, para, valor) {
    if (!window.confirm(`Confirmar que ${de.nome} pagou ${formatarReais(valor)} a ${para.nome}?`)) return;
    try {
      await api.post("/pagamentos", { eventoId, deId: de.id, paraId: para.id, valor });
      recarregar();
    } catch (err) {
      alert(mensagemErro(err, "Erro ao registrar pagamento"));
    }
  }

  async function desfazerPagamento(id) {
    if (!window.confirm("Desfazer este pagamento?")) return;
    try {
      await api.delete(`/pagamentos/${id}`);
      recarregar();
    } catch (err) {
      alert(mensagemErro(err));
    }
  }

  if (!data) return <p>Carregando evento...</p>;

  const ehDono = data.papel === "dono";
  const eu = data.minhaPessoaId;
  // Dono registra qualquer pagamento; participante só os seus
  const podeMexer = (deId, paraId) => ehDono || (eu && (deId === eu || paraId === eu));
  const nomeExibido = pessoa => (pessoa.id === eu ? `${pessoa.nome} (você)` : pessoa.nome);

  const acertoAgrupado = agruparPorRecebedor(data.acertoFinal || []);
  const minhasPendencias = (data.acertoFinal || []).filter(t => t.de.id === eu);

  return (
    <div>
      <Link to="/eventos">← Meus eventos</Link>
      <h1>{data.evento?.nome || "Resumo do Evento"}</h1>
      {!ehDono && <p style={{ color: "#666" }}>Você participa deste evento (somente leitura).</p>}

      {minhasPendencias.length > 0 && (
        <div style={{ background: "#fff4e5", padding: 10, borderRadius: 6 }}>
          {minhasPendencias.map(t => (
            <p key={t.para.id} style={{ margin: 4 }}>
              Você deve <strong>{formatarReais(t.valor)}</strong> a <strong>{t.para.nome}</strong>
              {t.para.pixChave && <> — PIX ({t.para.pixTipo}): {t.para.pixChave}</>}
            </p>
          ))}
        </div>
      )}

      {/* RESUMO */}
      <div>
        <p>Total gasto: {formatarReais(data.resumo.totalGasto)}</p>
        <p>Pessoas: {data.resumo.totalPessoas}</p>
      </div>
      <hr />

      {ehDono && (
        <>
          <button onClick={() => setFormGasto({ gasto: null })} disabled={data.pessoas.length === 0}>
            ➕ Adicionar gasto
          </button>
          {data.pessoas.length === 0 && (
            <p>Adicione pessoas ao evento (em “Editar”) antes de lançar gastos.</p>
          )}
          <hr />
        </>
      )}
      <h2>Histórico de Gastos</h2>

      {data.gastos.length === 0 && <p>Nenhum gasto registrado.</p>}

      {data.gastos.map(gasto => (
        <AccordionItem
          key={gasto.id}
          title={`${gasto.descricao} — ${formatarReais(gasto.valor)}`}
        >
          <p><strong>Pago por:</strong> {gasto.pagoPor.nome}</p>

          <p>
            <strong>Dividido {DESCRICAO_DIVISAO[gasto.tipoDivisao] || DESCRICAO_DIVISAO.igual} entre:</strong>
          </p>
          <ul>
            {gasto.divisoes.map(d => (
              <li key={d.id}>
                {d.pessoa.nome} → {formatarReais(d.valor)}
                {d.percentual != null && ` (${d.percentual.toLocaleString("pt-BR")}%)`}
              </li>
            ))}
          </ul>
          {ehDono && (
            <>
              <button onClick={() => setFormGasto({ gasto })}>✏️ Editar gasto</button>
              <button onClick={() => excluirGasto(gasto.id)}>🗑️ Excluir gasto</button>
            </>
          )}
        </AccordionItem>
      ))}
      <hr />

      {/* PESSOAS */}
      <h2>Pessoas</h2>
      <ul>
        {data.pessoas.map(p => (
          <li key={p.id}>
            <strong>{nomeExibido(p)}</strong> <br />
            Pagou: {formatarReais(p.pagou)} <br />
            Consumiu: {formatarReais(p.devia)} <br />
            {(p.enviou > 0 || p.recebeu > 0) && (
              <>
                Acertos: enviou {formatarReais(p.enviou)}, recebeu {formatarReais(p.recebeu)} <br />
              </>
            )}
            {p.saldo === 0 ? (
              <strong style={{ color: "green" }}>Quitado ✔</strong>
            ) : p.saldo < 0 ? (
              <>A pagar: <strong style={{ color: "red" }}>{formatarReais(-p.saldo)}</strong></>
            ) : (
              <>A receber: <strong style={{ color: "green" }}>{formatarReais(p.saldo)}</strong></>
            )}
          </li>
        ))}
      </ul>

      <hr />

      {/* ACERTO FINAL */}
      <h2>Acerto Final</h2>

      {acertoAgrupado.length === 0 && <p>Todos estão com as contas em dia 🎉</p>}

      <ul>
        {acertoAgrupado.map(({ recebedor, total, devedores }) => (
          <li key={recebedor.id} style={{ marginBottom: 12 }}>
            <strong>{nomeExibido(recebedor)}</strong> recebe <strong>{formatarReais(total)}</strong>
            <ul>
              {devedores.map(dev => (
                <li key={dev.id}>
                  {nomeExibido(dev)} → {formatarReais(dev.valor)}
                  {podeMexer(dev.id, recebedor.id) && (
                    <button
                      style={{ marginLeft: 8 }}
                      onClick={() => marcarComoPago(dev, recebedor, dev.valor)}
                    >
                      ✔ Marcar como pago
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <div style={{ marginTop: 4 }}>
              {recebedor.pixChave ? (
                <>
                  <span>PIX ({recebedor.pixTipo}): {recebedor.pixChave}</span>
                  <button style={{ marginLeft: 8 }} onClick={() => copiarPix(recebedor.pixChave)}>
                    📋 Copiar PIX
                  </button>
                </>
              ) : (
                <span style={{ color: "red" }}>Pessoa sem PIX cadastrado</span>
              )}
            </div>
          </li>
        ))}
      </ul>

      {data.pagamentos.length > 0 && (
        <>
          <hr />
          <h2>Pagamentos realizados</h2>
          <ul>
            {data.pagamentos.map(pg => (
              <li key={pg.id}>
                {nomeExibido(pg.de)} pagou {formatarReais(pg.valor)} a {nomeExibido(pg.para)}{" "}
                <span style={{ color: "#666" }}>
                  ({new Date(pg.createdAt).toLocaleDateString("pt-BR")})
                </span>
                {podeMexer(pg.de.id, pg.para.id) && (
                  <button style={{ marginLeft: 8 }} onClick={() => desfazerPagamento(pg.id)}>
                    Desfazer
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {formGasto && (
        <GastoFormModal
          key={formGasto.gasto?.id ?? "novo"}
          pessoas={data.pessoas}
          eventoId={eventoId}
          gasto={formGasto.gasto}
          onClose={() => setFormGasto(null)}
          onSaved={() => {
            setFormGasto(null);
            recarregar();
          }}
        />
      )}
    </div>
  );
}
