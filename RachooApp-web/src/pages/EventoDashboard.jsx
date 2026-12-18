import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api, { mensagemErro } from "../api/api";
import { useAviso } from "../components/Aviso";
import EventoFormModal from "../components/EventoFormModal";
import GastoFormModal from "../components/GastoFormModal";
import { formatarReais } from "../utils/format";
import ValorAnimado from "../components/ValorAnimado";
import Carimbo from "../components/Carimbo";
import ConvidarFolha from "../components/ConvidarFolha";
import { formatarChavePix } from "../utils/pix";

const DESCRICAO_DIVISAO = {
  igual: "Dividido igualmente",
  valores: "Dividido por valores",
  porcentagem: "Dividido por porcentagem"
};

const ABAS = [
  { id: "gastos", label: "Gastos" },
  { id: "pessoas", label: "Pessoas" },
  { id: "pagamentos", label: "Pagamentos" }
];

const somar = itens => itens.reduce((total, t) => total + Math.round(t.valor * 100), 0) / 100;

// Agrupa as transferências por quem vai receber
function agruparPorRecebedor(acertoFinal) {
  const agrupado = {};
  for (const t of acertoFinal) {
    agrupado[t.para.id] ??= { recebedor: t.para, transferencias: [] };
    agrupado[t.para.id].transferencias.push(t);
  }
  return Object.values(agrupado);
}

// nome ..................... R$ 0,00
function Pontilhado({ rotulo, valor, className = "", children }) {
  return (
    <div className="pontilhado">
      <span>{rotulo}</span>
      <span className="pontos" aria-hidden="true" />
      <span className={`valor ${className}`}>{formatarReais(valor)}</span>
      {children}
    </div>
  );
}

function Pix({ pessoa, onCopiar }) {
  if (!pessoa.pixChave) {
    return <p className="suave pequeno" style={{ marginTop: 8 }}>{pessoa.nome} ainda não cadastrou PIX.</p>;
  }
  return (
    <div className="pix">
      <div className="pix-chave">
        <span className="suave">PIX de {pessoa.nome}</span>
        <br />
        {formatarChavePix(pessoa.pixTipo, pessoa.pixChave)}
      </div>
      <button className="btn btn-pequeno btn-secundario" onClick={() => onCopiar(pessoa.pixChave)}>
        Copiar
      </button>
    </div>
  );
}

export default function EventoDashboard() {
  const { id: eventoId } = useParams();
  const navigate = useNavigate();
  const avisar = useAviso();

  const [data, setData] = useState(null);
  const [versao, setVersao] = useState(0); // incrementar => recarrega
  const [aba, setAba] = useState("gastos");
  const [gastoAberto, setGastoAberto] = useState(null);
  // null = fechado; { gasto: null } = novo gasto; { gasto } = editar esse gasto
  const [formGasto, setFormGasto] = useState(null);
  const [editandoEvento, setEditandoEvento] = useState(false);
  const [convidando, setConvidando] = useState(false);
  // { valor, de, para } enquanto o carimbo de "Pago" está na tela
  const [comemoracao, setComemoracao] = useState(null);
  const fecharComemoracao = useCallback(() => setComemoracao(null), []);

  useEffect(() => {
    let ativo = true;
    api.get(`/dashboard/evento/${eventoId}`)
      .then(({ data }) => ativo && setData(data))
      .catch(err => {
        avisar(mensagemErro(err, "Não foi possível abrir o evento"), "erro");
        navigate("/eventos");
      });
    return () => { ativo = false; };
  }, [eventoId, versao, navigate, avisar]);

  const recarregar = () => setVersao(v => v + 1);

  async function excluirGasto(gasto) {
    if (!window.confirm(`Excluir "${gasto.descricao}"?`)) return;
    try {
      await api.delete(`/gastos/${gasto.id}`);
      avisar("Gasto excluído");
      recarregar();
    } catch (err) {
      avisar(mensagemErro(err), "erro");
    }
  }

  async function copiarPix(pix) {
    try {
      await navigator.clipboard.writeText(pix);
      avisar("Chave PIX copiada");
    } catch {
      avisar(`Não deu para copiar. Chave: ${pix}`, "erro");
    }
  }

  async function marcarComoPago(t) {
    if (!window.confirm(`Confirmar que ${t.de.nome} pagou ${formatarReais(t.valor)} para ${t.para.nome}?`)) return;
    try {
      await api.post("/pagamentos", { eventoId, deId: t.de.id, paraId: t.para.id, valor: t.valor });
      const quem = pessoa => (pessoa.id === data.minhaPessoaId ? "Você" : pessoa.nome);
      setComemoracao({ valor: t.valor, de: quem(t.de), para: quem(t.para) });
      recarregar();
    } catch (err) {
      avisar(mensagemErro(err, "Não foi possível registrar o pagamento"), "erro");
    }
  }

  async function desfazerPagamento(id) {
    if (!window.confirm("Desfazer este pagamento?")) return;
    try {
      await api.delete(`/pagamentos/${id}`);
      avisar("Pagamento desfeito");
      recarregar();
    } catch (err) {
      avisar(mensagemErro(err), "erro");
    }
  }

  if (!data) return <main className="pagina"><p className="vazio">Carregando evento…</p></main>;

  const ehDono = data.papel === "dono";
  const eu = data.minhaPessoaId;
  // Dono registra qualquer pagamento; participante só os seus
  const podeMexer = (deId, paraId) => ehDono || (eu && (deId === eu || paraId === eu));
  const nome = pessoa => (pessoa.id === eu ? "Você" : pessoa.nome);

  const acerto = data.acertoFinal || [];
  const devo = acerto.filter(t => t.de.id === eu);
  const recebo = acerto.filter(t => t.para.id === eu);
  const grupos = agruparPorRecebedor(acerto);
  const { totalGasto, totalGastos, totalPessoas } = data.resumo;

  return (
    <main className={`pagina ${ehDono ? "com-barra" : ""}`}>
      <header className="topo">
        <Link to="/eventos" className="voltar">‹ Eventos</Link>
        {ehDono && (
          <button className="btn-texto" onClick={() => setEditandoEvento(true)}>Editar evento</button>
        )}
      </header>

      <h1>{data.evento.nome}</h1>
      <p className="suave" style={{ marginTop: 4 }}>
        {formatarReais(totalGasto)} em {totalGastos} {totalGastos === 1 ? "gasto" : "gastos"},
        entre {totalPessoas} {totalPessoas === 1 ? "pessoa" : "pessoas"}
      </p>
      {ehDono && (
        <button
          type="button"
          className="btn btn-secundario btn-pequeno convidar"
          onClick={() => setConvidando(true)}
        >
          Convidar pessoas
        </button>
      )}

      {/* SUA SITUAÇÃO: o que importa primeiro */}
      {eu && (
        <section className="situacao" aria-label="Sua situação">
          {devo.length > 0 ? (
            <>
              <p className="situacao-frase">Você deve</p>
              <ValorAnimado className="situacao-valor deve" valor={somar(devo)} />
              {devo.length === 1 && <p className="situacao-frase">para {devo[0].para.nome}</p>}
              {devo.map(t => (
                <div key={t.para.id} style={{ marginTop: 12 }}>
                  {devo.length > 1 && <Pontilhado rotulo={`para ${t.para.nome}`} valor={t.valor} />}
                  <Pix pessoa={t.para} onCopiar={copiarPix} />
                  <button className="btn btn-largo" style={{ marginTop: 10 }} onClick={() => marcarComoPago(t)}>
                    Já paguei {t.para.nome}
                  </button>
                </div>
              ))}
            </>
          ) : recebo.length > 0 ? (
            <>
              <p className="situacao-frase">Você tem a receber</p>
              <ValorAnimado className="situacao-valor recebe" valor={somar(recebo)} />
              {recebo.map(t => (
                <Pontilhado key={t.de.id} rotulo={`de ${t.de.nome}`} valor={t.valor} />
              ))}
            </>
          ) : (
            <>
              <p className="situacao-frase">Sua parte</p>
              {data.gastos.length ? (
                <span className="selo-quitado">Quitado</span>
              ) : (
                <span className="situacao-valor recebe">R$ 0,00</span>
              )}
              <p className="suave">
                {data.gastos.length ? "Você não deve nada e ninguém te deve." : "Ainda não há gastos no evento."}
              </p>
            </>
          )}
        </section>
      )}

      {/* QUEM PAGA QUEM */}
      <section className="secao">
        <h2>Quem paga quem</h2>
        {grupos.length === 0 && (
          <p className="vazio">
            {data.gastos.length ? "Conta fechada. Ninguém deve nada." : "Os acertos aparecem aqui quando houver gastos."}
          </p>
        )}
        {grupos.map(({ recebedor, transferencias }) => (
          <div key={recebedor.id} className="credor">
            <h3>Para {recebedor.id === eu ? "você" : recebedor.nome}</h3>
            {transferencias.map(t => (
              <Pontilhado key={t.de.id} rotulo={nome(t.de)} valor={t.valor} className="deve">
                {podeMexer(t.de.id, t.para.id) && (
                  <button className="btn btn-pequeno btn-secundario" onClick={() => marcarComoPago(t)}>
                    Pago
                  </button>
                )}
              </Pontilhado>
            ))}
            {recebedor.id !== eu && <Pix pessoa={recebedor} onCopiar={copiarPix} />}
          </div>
        ))}
      </section>

      {/* DETALHES */}
      <section className="secao">
        <div className="segmentos" role="tablist" aria-label="Detalhes do evento">
          {ABAS.map(a => (
            <button
              key={a.id}
              role="tab"
              aria-selected={aba === a.id}
              aria-controls={`aba-${a.id}`}
              onClick={() => setAba(a.id)}
            >
              {a.label}
              {a.id === "gastos" && data.gastos.length > 0 && ` (${data.gastos.length})`}
              {a.id === "pagamentos" && data.pagamentos.length > 0 && ` (${data.pagamentos.length})`}
            </button>
          ))}
        </div>

        {aba === "gastos" && (
          <div id="aba-gastos" role="tabpanel">
            {data.gastos.length === 0 && (
              <p className="vazio">
                {ehDono
                  ? "Nenhum gasto ainda. Toque em Adicionar gasto para lançar o primeiro."
                  : "Nenhum gasto lançado ainda."}
              </p>
            )}
            <ul className="lista">
              {data.gastos.map(gasto => {
                const aberto = gastoAberto === gasto.id;
                return (
                  <li key={gasto.id}>
                    <button
                      className="item"
                      aria-expanded={aberto}
                      onClick={() => setGastoAberto(aberto ? null : gasto.id)}
                    >
                      <div className="item-corpo">
                        <div className="item-titulo">{gasto.descricao}</div>
                        <div className="suave pequeno">{nome(gasto.pagoPor)} pagou</div>
                      </div>
                      <span className="valor">{formatarReais(gasto.valor)}</span>
                    </button>
                    {aberto && (
                      <div style={{ paddingBottom: 14 }}>
                        <p className="suave pequeno">
                          {DESCRICAO_DIVISAO[gasto.tipoDivisao] || DESCRICAO_DIVISAO.igual}
                        </p>
                        {gasto.divisoes.map(d => (
                          <Pontilhado
                            key={d.id}
                            rotulo={d.percentual != null
                              ? `${nome(d.pessoa)} (${d.percentual.toLocaleString("pt-BR")}%)`
                              : nome(d.pessoa)}
                            valor={d.valor}
                          />
                        ))}
                        {ehDono && (
                          <div className="acoes">
                            <button className="btn btn-pequeno btn-secundario" onClick={() => setFormGasto({ gasto })}>
                              Editar
                            </button>
                            <button className="btn-texto perigo" onClick={() => excluirGasto(gasto)}>
                              Excluir
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {aba === "pessoas" && (
          <ul id="aba-pessoas" role="tabpanel" className="lista">
            {data.pessoas.map(p => (
              <li key={p.id} className="item">
                <div className="item-corpo">
                  <div className="item-titulo">{p.id === eu ? `${p.nome} (você)` : p.nome}</div>
                  <div className="suave pequeno">
                    Pagou {formatarReais(p.pagou)}, consumiu {formatarReais(p.devia)}
                  </div>
                </div>
                {p.saldo === 0 ? (
                  <span className="etiqueta neutra">em dia</span>
                ) : p.saldo < 0 ? (
                  <span className="etiqueta deve">deve {formatarReais(-p.saldo)}</span>
                ) : (
                  <span className="etiqueta recebe">recebe {formatarReais(p.saldo)}</span>
                )}
              </li>
            ))}
          </ul>
        )}

        {aba === "pagamentos" && (
          <div id="aba-pagamentos" role="tabpanel">
            {data.pagamentos.length === 0 && (
              <p className="vazio">Quando alguém pagar, toque em Pago no acerto para registrar aqui.</p>
            )}
            <ul className="lista">
              {data.pagamentos.map(pg => (
                <li key={pg.id} className="item">
                  <div className="item-corpo">
                    <div className="item-titulo">
                      {nome(pg.de)} pagou {pg.para.id === eu ? "você" : pg.para.nome}
                    </div>
                    <div className="suave pequeno">{new Date(pg.createdAt).toLocaleDateString("pt-BR")}</div>
                  </div>
                  <span className="valor">{formatarReais(pg.valor)}</span>
                  {podeMexer(pg.de.id, pg.para.id) && (
                    <button className="btn-texto" onClick={() => desfazerPagamento(pg.id)}>Desfazer</button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {ehDono && (
        <div className="barra-acao">
          <div>
            <button
              className="btn btn-largo"
              onClick={() => setFormGasto({ gasto: null })}
              disabled={data.pessoas.length === 0}
            >
              Adicionar gasto
            </button>
          </div>
        </div>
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

      <EventoFormModal
        aberto={editandoEvento}
        modo="edit"
        eventoId={eventoId}
        onClose={() => setEditandoEvento(false)}
        onSuccess={recarregar}
        onDelete={() => navigate("/eventos")}
      />
      {convidando && (
        <ConvidarFolha
          eventoId={eventoId}
          nomeEvento={data.evento.nome}
          onClose={() => setConvidando(false)}
          onAdicionarPorEmail={() => {
            setConvidando(false);
            setEditandoEvento(true);
          }}
        />
      )}
      {comemoracao && <Carimbo {...comemoracao} onFim={fecharComemoracao} />}
    </main>
  );
}
