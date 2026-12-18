import { useCallback, useContext, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import api, { mensagemErro } from "../api/api";
import { AuthContext } from "../contexts/AuthContext";
import { useAviso } from "../components/Aviso";
import EventoFormModal from "../components/EventoFormModal";
import GastoFormModal from "../components/GastoFormModal";
import { formatarReais } from "../utils/format";
import ValorAnimado from "../components/ValorAnimado";
import Carimbo from "../components/Carimbo";
import ConvidarFolha from "../components/ConvidarFolha";
import PagarFolha from "../components/PagarFolha";
import HistoricoLista from "../components/HistoricoLista";
import Comprovantes from "../components/Comprovantes";
import BarraTopo from "../components/BarraTopo";
import Avatar from "../components/Avatar";
import Icone from "../components/Icone";
import { formatarChavePix } from "../utils/pix";
import EventoAvatar from "../components/EventoAvatar";
import ExplicacaoFolha from "../components/ExplicacaoFolha";
import PessoaFolha from "../components/PessoaFolha";
import LinkPessoaFolha from "../components/LinkPessoaFolha";
import ResumoCategorias from "../components/ResumoCategorias";
import { categoria as dadosCategoria, totaisPorCategoria } from "../utils/categorias";
import Folha from "../components/Folha";
import Deslizante from "../components/Deslizante";

const DESCRICAO_DIVISAO = {
  igual: "Dividido igualmente",
  valores: "Dividido por valores",
  porcentagem: "Dividido por porcentagem"
};

const ABAS = [
  { id: "resumo", label: "Resumo", icone: "resumo" },
  { id: "gastos", label: "Gastos", icone: "recibo" },
  { id: "pessoas", label: "Pessoas", icone: "pessoas" },
  { id: "pagamentos", label: "Pagamentos", icone: "pagamento" },
  { id: "historico", label: "Histórico", icone: "relogio" }
];

const somar = itens => itens.reduce((total, t) => total + Math.round(t.valor * 100), 0) / 100;
const dataCurta = iso => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");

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
      <button className="btn btn-pequeno btn-cinza" onClick={() => onCopiar(pessoa.pixChave)}>
        <Icone nome="copiar" tamanho={16} />
        Copiar
      </button>
    </div>
  );
}

// Linha de lista que abre e fecha, com a seta indicando o estado
// Arrastar para a esquerda exclui (onExcluir), para a direita edita (onEditar)
function LinhaExpansivel({ aberto, onAlternar, inicio, titulo, subtitulo, fim, onEditar, onExcluir, rotuloExcluir, children }) {
  return (
    <li className={`linha ${aberto ? "aberta" : ""}`}>
      <Deslizante onEditar={onEditar} onExcluir={onExcluir} rotuloExcluir={rotuloExcluir}>
        <button type="button" className="linha-botao" aria-expanded={aberto} onClick={onAlternar}>
          {inicio}
          <span className="item-corpo">
            <span className="item-titulo">{titulo}</span>
            <span className="suave pequeno linha-sub">{subtitulo}</span>
          </span>
          {fim}
          <span className="expandir" aria-hidden="true">
            <Icone nome="chevron" tamanho={16} />
          </span>
        </button>
      </Deslizante>
      {aberto && <div className="linha-detalhe">{children}</div>}
    </li>
  );
}

function ContadorAnexos({ n }) {
  if (!n) return null;
  return (
    <span className="contador-anexos" aria-label={`${n} ${n === 1 ? "comprovante" : "comprovantes"}`}>
      <Icone nome="clipe" tamanho={14} />
      {n}
    </span>
  );
}

export default function EventoDashboard() {
  const { id: eventoId } = useParams();
  const navigate = useNavigate();
  const avisar = useAviso();
  const { user } = useContext(AuthContext);
  const [busca, setBusca] = useSearchParams();
  const aba = ABAS.some(a => a.id === busca.get("aba")) ? busca.get("aba") : "resumo";

  const [data, setData] = useState(null);
  const [versao, setVersao] = useState(0); // incrementar => recarrega
  const [abertos, setAbertos] = useState(() => new Set());
  // null = fechado; { gasto: null } = novo gasto; { gasto } = editar esse gasto
  const [formGasto, setFormGasto] = useState(null);
  const [editandoEvento, setEditandoEvento] = useState(false);
  const [convidando, setConvidando] = useState(() => busca.get("convidar") === "1");
  const [pagando, setPagando] = useState(null);
  const [explicando, setExplicando] = useState(null);
  const [adicionando, setAdicionando] = useState(false);
  const [editandoPessoa, setEditandoPessoa] = useState(null);
  const [linkDe, setLinkDe] = useState(null); // pessoa do link de convite aberto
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

  function irPara(id, extra = {}) {
    setBusca(id === "resumo" ? {} : { aba: id, ...extra }, { replace: true });
    window.scrollTo({ top: 0 });
  }

  // Filtro da aba Gastos por categoria (?cat=mercado; "sem" = sem categoria)
  const filtroCategoria = busca.get("cat");
  function filtrarCategoria(id) {
    irPara("gastos", id ? { cat: id } : {});
  }

  function alternar(id) {
    setAbertos(atual => {
      const novo = new Set(atual);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });
  }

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

  function pago(t) {
    setPagando(null);
    setComemoracao({ valor: t.valor, de: nome(t.de), para: nome(t.para) });
    recarregar();
  }

  async function lembrar(pessoa) {
    if (!window.confirm(`Mandar um lembrete por email para ${pessoa.nome}?`)) return;
    try {
      await api.post(`/pessoas/${pessoa.id}/lembrete`);
      avisar(`Lembrete enviado para ${pessoa.nome}. Se não chegar, peça para olhar o spam`);
    } catch (err) {
      avisar(mensagemErro(err), "erro");
    }
  }

  async function reenviarConvite(pessoa) {
    try {
      await api.post(`/pessoas/${pessoa.id}/convite`);
      avisar(`Convite reenviado para ${pessoa.email}. Se não chegar, peça para olhar o spam`);
    } catch (err) {
      avisar(mensagemErro(err), "erro");
    }
  }

  async function removerPessoa(pessoa) {
    if (!window.confirm(`Remover ${pessoa.nome} do evento?`)) return;
    try {
      await api.delete(`/pessoas/${pessoa.id}`);
      avisar(`${pessoa.nome} saiu do evento`);
      recarregar();
    } catch (err) {
      avisar(mensagemErro(err), "erro");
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

  const eu = data?.minhaPessoaId;
  const nome = pessoa => (pessoa.id === eu ? "Você" : pessoa.nome);

  if (!data) {
    return (
      <>
        <BarraTopo voltar="/eventos" />
        <main className="pagina"><p className="vazio">Carregando evento…</p></main>
      </>
    );
  }

  const ehDono = data.papel === "dono";
  // Dono registra qualquer pagamento; participante só os seus
  const podeMexer = (deId, paraId) => ehDono || (eu && (deId === eu || paraId === eu));
  // Gasto: o organizador, quem lançou e quem pagou podem editar, excluir e anexar
  const podeMexerNoGasto = gasto => ehDono || gasto.criadoPorId === user?.id || Boolean(eu && gasto.pagoPor.id === eu);

  const acerto = data.acertoFinal || [];
  const devo = acerto.filter(t => t.de.id === eu);
  const recebo = acerto.filter(t => t.para.id === eu);
  const grupos = agruparPorRecebedor(acerto);
  const { totalGasto, totalGastos, totalPessoas } = data.resumo;
  // Organizador e participantes lançam gastos
  // Categorias que aparecem nos gastos (para os filtros) e os gastos filtrados
  const categoriasUsadas = totaisPorCategoria(data.gastos);
  const gastosVisiveis = filtroCategoria
    ? data.gastos.filter(g => (g.categoria || "sem") === filtroCategoria)
    : data.gastos;
  const mostrarFab = (ehDono || Boolean(eu)) && ["resumo", "gastos", "pessoas"].includes(aba);
  // "+": quem organiza escolhe entre gasto e pessoas; os outros só lançam gasto
  const novoGasto = () => setFormGasto({ gasto: null });
  const tocarMais = () => (ehDono ? setAdicionando(true) : novoGasto());
  const pessoaPorId = id => data.pessoas.find(p => p.id === id);
  const minhaPessoa = eu ? pessoaPorId(eu) : null;
  // Lembrete: o organizador, ou quem tem a receber daquela pessoa
  const recebeDe = devedorId => acerto.some(t => t.de.id === devedorId && t.para.id === eu);
  const podeLembrar = devedor => devedor.id !== eu && pessoaPorId(devedor.id)?.temEmail &&
    acerto.some(t => t.de.id === devedor.id) && (ehDono || recebeDe(devedor.id));

  return (
    <>
      <BarraTopo voltar="/eventos">
        {ehDono && (
          <button type="button" className="botao-icone" onClick={() => setEditandoEvento(true)} aria-label="Editar evento">
            <Icone nome="editar" />
          </button>
        )}
      </BarraTopo>

      <main className="pagina com-abas">
        <div className="evento-cabeca">
          <EventoAvatar evento={data.evento} tamanho="grande" />
          <h1>{data.evento.nome}</h1>
          {data.evento.descricao && <p className="evento-descricao">{data.evento.descricao}</p>}
          <p className="suave">
            {formatarReais(totalGasto)} em {totalGastos} {totalGastos === 1 ? "gasto" : "gastos"},
            entre {totalPessoas} {totalPessoas === 1 ? "pessoa" : "pessoas"}
          </p>
        </div>

        {aba === "resumo" && (
          <div id="aba-resumo" role="tabpanel" className="aba-conteudo">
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
                        <button className="btn btn-largo" style={{ marginTop: 10 }} onClick={() => setPagando(t)}>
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

            {minhaPessoa && !minhaPessoa.pixChave && (
              <Link to="/conta#pix" className="cartao aviso-dados">
                <span className="atalho-icone"><Icone nome="pagamento" /></span>
                <span className="item-corpo">
                  <span className="item-titulo">Cadastre seu PIX</span>
                  <span className="suave pequeno linha-sub">Assim quem te deve já sabe para onde mandar.</span>
                </span>
                <Icone nome="chevron" tamanho={18} className="cartao-seta" />
              </Link>
            )}


            {/* QUEM PAGA QUEM */}
            <section className="secao">
              <h2 className="secao-titulo">Quem paga quem</h2>
              {grupos.length === 0 && (
                <p className="cartao vazio">
                  {data.gastos.length ? "Conta fechada. Ninguém deve nada." : "Os acertos aparecem aqui quando houver gastos."}
                </p>
              )}
              {grupos.map(({ recebedor, transferencias }) => (
                <div key={recebedor.id} className="cartao credor">
                  <div className="credor-cabeca">
                    <Avatar nome={recebedor.nome} />
                    <h3>Para {recebedor.id === eu ? "você" : recebedor.nome}</h3>
                  </div>
                  {transferencias.map(t => (
                    <Pontilhado
                      key={t.de.id}
                      rotulo={
                        <span className="rotulo-com-info">
                          {nome(t.de)}
                          <button
                            type="button"
                            className="botao-info"
                            onClick={() => setExplicando(t)}
                            aria-label={`Por que ${nome(t.de)} paga ${t.para.nome}?`}
                          >
                            <Icone nome="info" tamanho={16} />
                          </button>
                        </span>
                      }
                      valor={t.valor}
                      className="deve"
                    >
                      {podeLembrar(t.de) && (
                        <button
                          type="button"
                          className="botao-icone botao-lembrar"
                          onClick={() => lembrar(t.de)}
                          aria-label={`Lembrar ${t.de.nome} por email`}
                        >
                          <Icone nome="sino" tamanho={18} />
                        </button>
                      )}
                      {podeMexer(t.de.id, t.para.id) && (
                        <button
                          className={`btn btn-pequeno ${t.de.id === eu ? "" : "btn-cinza"}`}
                          onClick={() => setPagando(t)}
                        >
                          {t.de.id === eu ? "Pagar" : "Pago"}
                        </button>
                      )}
                    </Pontilhado>
                  ))}
                  {recebedor.id !== eu && <Pix pessoa={recebedor} onCopiar={copiarPix} />}
                </div>
              ))}
            </section>

            <ResumoCategorias gastos={data.gastos} onEscolher={filtrarCategoria} />
          </div>
        )}

        {aba === "gastos" && (
          <div id="aba-gastos" role="tabpanel" className="aba-conteudo">
            {data.gastos.length === 0 ? (
              <p className="cartao vazio">
                {ehDono || eu
                  ? "Nenhum gasto ainda. Toque em Gasto para lançar o primeiro."
                  : "Nenhum gasto lançado ainda."}
              </p>
            ) : (
              <>
              {categoriasUsadas.length > 1 && (
                <div className="categorias-escolha filtro-categorias" role="group" aria-label="Filtrar por categoria">
                  <button type="button" className="chip-categoria" aria-pressed={!filtroCategoria} onClick={() => filtrarCategoria(null)}>
                    Todas
                  </button>
                  {categoriasUsadas.map(c => (
                    <button
                      key={c.id}
                      type="button"
                      className="chip-categoria"
                      aria-pressed={filtroCategoria === c.id}
                      onClick={() => filtrarCategoria(filtroCategoria === c.id ? null : c.id)}
                    >
                      <span aria-hidden="true">{c.emoji}</span>
                      {c.nome}
                    </button>
                  ))}
                </div>
              )}
              <ul className="cartao lista-agrupada">
                {gastosVisiveis.map(gasto => (
                  <LinhaExpansivel
                    key={gasto.id}
                    aberto={abertos.has(gasto.id)}
                    onAlternar={() => alternar(gasto.id)}
                    onEditar={podeMexerNoGasto(gasto) ? () => setFormGasto({ gasto }) : undefined}
                    onExcluir={podeMexerNoGasto(gasto) ? () => excluirGasto(gasto) : undefined}
                    inicio={dadosCategoria(gasto.categoria)
                      ? <span className="icone-categoria" title={dadosCategoria(gasto.categoria).nome}>{dadosCategoria(gasto.categoria).emoji}</span>
                      : <Avatar nome={gasto.pagoPor.nome} />}
                    titulo={gasto.descricao}
                    subtitulo={`${nome(gasto.pagoPor)} pagou, ${dataCurta(gasto.createdAt)}`}
                    fim={
                      <span className="linha-fim">
                        <span className="valor">{formatarReais(gasto.valor)}</span>
                        <ContadorAnexos n={gasto.comprovantes?.length} />
                      </span>
                    }
                  >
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
                    <Comprovantes
                      comprovantes={gasto.comprovantes}
                      alvo={{ gastoId: gasto.id }}
                      podeEditar={podeMexerNoGasto(gasto)}
                      onMudou={recarregar}
                    />
                    {podeMexerNoGasto(gasto) && (
                      <div className="acoes">
                        <button className="btn btn-pequeno btn-cinza" onClick={() => setFormGasto({ gasto })}>
                          <Icone nome="editar" tamanho={16} />
                          Editar
                        </button>
                        <button className="btn btn-pequeno btn-cinza perigo-texto" onClick={() => excluirGasto(gasto)}>
                          <Icone nome="lixo" tamanho={16} />
                          Excluir
                        </button>
                      </div>
                    )}
                  </LinhaExpansivel>
                ))}
              </ul>
              </>
            )}
          </div>
        )}

        {aba === "pessoas" && (
          <div id="aba-pessoas" role="tabpanel" className="aba-conteudo">
            <ul className="cartao lista-agrupada">
              {data.pessoas.map(p => {
                const ehEu = p.id === eu;
                const etiqueta = p.saldo === 0 ? (
                  <span className="etiqueta neutra">em dia</span>
                ) : p.saldo < 0 ? (
                  <span className="etiqueta deve">deve {formatarReais(-p.saldo)}</span>
                ) : (
                  <span className="etiqueta recebe">recebe {formatarReais(p.saldo)}</span>
                );
                const lembra = podeLembrar(p);
                if (!ehDono && !lembra) {
                  const corpo = (
                    <>
                      <Avatar nome={p.nome} />
                      <span className="item-corpo">
                        <span className="item-titulo">{ehEu ? `${p.nome} (você)` : p.nome}</span>
                        <span className="suave pequeno linha-sub">Pagou {formatarReais(p.pagou)}</span>
                        <span className="suave pequeno linha-sub">Consumiu {formatarReais(p.devia)}</span>
                      </span>
                      {etiqueta}
                    </>
                  );
                  return (
                    <li key={p.id} className="linha">
                      {ehEu ? (
                        // Tocar em si mesmo: seu nome neste evento
                        <Link to={`/eventos/${eventoId}/meus-dados`} className="linha-botao" aria-label="Seus dados neste evento">
                          {corpo}
                        </Link>
                      ) : (
                        <div className="linha-botao estatica">{corpo}</div>
                      )}
                    </li>
                  );
                }
                return (
                  <LinhaExpansivel
                    key={p.id}
                    aberto={abertos.has(p.id)}
                    onAlternar={() => alternar(p.id)}
                    onEditar={ehDono ? () => setEditandoPessoa(p) : undefined}
                    onExcluir={ehDono && !ehEu ? () => removerPessoa(p) : undefined}
                    rotuloExcluir="Remover"
                    inicio={<Avatar nome={p.nome} />}
                    titulo={ehEu ? `${p.nome} (você)` : p.nome}
                    subtitulo={<>Pagou {formatarReais(p.pagou)}<br />Consumiu {formatarReais(p.devia)}</>}
                    fim={etiqueta}
                  >
                    {ehDono && (
                      <p className="suave pequeno">
                        {p.email || "Sem email"}
                        {p.temConta ? ", com conta no Rachoo App" : p.email ? ", convidado (ainda sem conta)" : ""}
                        {!p.temConta && p.linkConvite ? ". Link de convite ativo" : ""}
                      </p>
                    )}
                    {p.pixChave && (
                      <p className="suave pequeno">PIX: {formatarChavePix(p.pixTipo, p.pixChave)}</p>
                    )}
                    <div className="acoes">
                      {ehDono && (
                        <button className="btn btn-pequeno btn-cinza" onClick={() => setEditandoPessoa(p)}>
                          <Icone nome="editar" tamanho={16} />
                          Editar
                        </button>
                      )}
                      {lembra && (
                        <button className="btn btn-pequeno btn-cinza" onClick={() => lembrar(p)}>
                          <Icone nome="sino" tamanho={16} />
                          Lembrar pagamento
                        </button>
                      )}
                      {ehDono && !p.temConta && (
                        <button className="btn btn-pequeno btn-cinza" onClick={() => setLinkDe(p)}>
                          <Icone nome="link" tamanho={16} />
                          Link de convite
                        </button>
                      )}
                      {ehDono && p.email && !p.temConta && (
                        <button className="btn btn-pequeno btn-cinza" onClick={() => reenviarConvite(p)}>
                          Reenviar convite
                        </button>
                      )}
                      {ehDono && !ehEu && (
                        <button className="btn btn-pequeno btn-cinza perigo-texto" onClick={() => removerPessoa(p)}>
                          <Icone nome="lixo" tamanho={16} />
                          Remover
                        </button>
                      )}
                    </div>
                  </LinhaExpansivel>
                );
              })}
            </ul>
          </div>
        )}

        {aba === "pagamentos" && (
          <div id="aba-pagamentos" role="tabpanel" className="aba-conteudo">
            {data.pagamentos.length === 0 ? (
              <p className="cartao vazio">Quando alguém pagar, toque em Pago no Resumo para registrar aqui.</p>
            ) : (
              <ul className="cartao lista-agrupada">
                {data.pagamentos.map(pg => {
                  const mexe = podeMexer(pg.de.id, pg.para.id);
                  return (
                    <LinhaExpansivel
                      key={pg.id}
                      aberto={abertos.has(pg.id)}
                      onAlternar={() => alternar(pg.id)}
                      onExcluir={mexe ? () => desfazerPagamento(pg.id) : undefined}
                      rotuloExcluir="Desfazer"
                      inicio={<Avatar nome={pg.de.nome} />}
                      titulo={`${nome(pg.de)} pagou ${pg.para.id === eu ? "você" : pg.para.nome}`}
                      subtitulo={dataCurta(pg.createdAt)}
                      fim={
                        <span className="linha-fim">
                          <span className="valor recebe">{formatarReais(pg.valor)}</span>
                          <ContadorAnexos n={pg.comprovantes?.length} />
                        </span>
                      }
                    >
                      <Comprovantes
                        comprovantes={pg.comprovantes}
                        alvo={{ pagamentoId: pg.id }}
                        podeEditar={mexe}
                        onMudou={recarregar}
                      />
                      {!mexe && !pg.comprovantes?.length && (
                        <p className="suave pequeno">Sem comprovante anexado.</p>
                      )}
                      {mexe && (
                        <div className="acoes">
                          <button className="btn btn-pequeno btn-cinza perigo-texto" onClick={() => desfazerPagamento(pg.id)}>
                            Desfazer pagamento
                          </button>
                        </div>
                      )}
                    </LinhaExpansivel>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {aba === "historico" && (
          <div id="aba-historico" role="tabpanel" className="aba-conteudo">
            <HistoricoLista eventoId={eventoId} />
          </div>
        )}
      </main>

      {mostrarFab && (
        <button
          type="button"
          className="fab fab-redondo"
          onClick={tocarMais}
          aria-label={ehDono ? "Adicionar" : "Adicionar gasto"}
          aria-haspopup={ehDono ? "dialog" : undefined}
        >
          <Icone nome="mais" tamanho={26} />
        </button>
      )}

      <nav className="abas" role="tablist" aria-label="Seções do evento">
        <div className="abas-conteudo">
          {ABAS.map(a => {
            const n = a.id === "gastos" ? data.gastos.length : a.id === "pagamentos" ? data.pagamentos.length : 0;
            return (
              <button
                key={a.id}
                type="button"
                role="tab"
                aria-selected={aba === a.id}
                aria-controls={`aba-${a.id}`}
                onClick={() => irPara(a.id)}
              >
                <span className="aba-icone">
                  <Icone nome={a.icone} />
                  {n > 0 && <span className="aba-contador">{n}</span>}
                </span>
                {a.label}
              </button>
            );
          })}
        </div>
      </nav>

      {formGasto && (
        <GastoFormModal
          key={formGasto.gasto?.id ?? "novo"}
          pessoas={data.pessoas}
          eventoId={eventoId}
          gasto={formGasto.gasto}
          euId={eu}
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
          onClose={() => {
            setConvidando(false);
            if (busca.has("convidar")) setBusca({}, { replace: true });
          }}
          onAdicionada={recarregar}
          onLinkPessoa={pessoa => {
            setConvidando(false);
            if (busca.has("convidar")) setBusca({}, { replace: true });
            setLinkDe(pessoa);
          }}
        />
      )}
      {pagando && (
        <PagarFolha
          eventoId={eventoId}
          nomeEvento={data.evento.nome}
          transferencia={pagando}
          nome={nome}
          onClose={() => setPagando(null)}
          onPago={pago}
        />
      )}
      {adicionando && (
        <Folha titulo="Adicionar" onClose={() => setAdicionando(false)}>
          <ul className="cartao lista-agrupada menu-adicionar">
            <li className="linha">
              <button type="button" className="linha-botao" onClick={() => { setAdicionando(false); novoGasto(); }}>
                <span className="atalho-icone"><Icone nome="recibo" /></span>
                <span className="item-corpo">
                  <span className="item-titulo">Gasto</span>
                  <span className="suave pequeno linha-sub">Quem pagou, quanto e como dividir</span>
                </span>
                <Icone nome="chevron" tamanho={16} className="cartao-seta" />
              </button>
            </li>
            <li className="linha">
              <button type="button" className="linha-botao" onClick={() => { setAdicionando(false); setConvidando(true); }}>
                <span className="atalho-icone"><Icone nome="convidar" /></span>
                <span className="item-corpo">
                  <span className="item-titulo">Pessoas</span>
                  <span className="suave pequeno linha-sub">Link de convite ou pelo email</span>
                </span>
                <Icone nome="chevron" tamanho={16} className="cartao-seta" />
              </button>
            </li>
          </ul>
        </Folha>
      )}
      {explicando && (
        <ExplicacaoFolha
          transferencia={explicando}
          pessoas={data.pessoas}
          gastos={data.gastos}
          nome={nome}
          onClose={() => setExplicando(null)}
        />
      )}
      {linkDe && (
        <LinkPessoaFolha
          pessoa={linkDe}
          nomeEvento={data.evento.nome}
          onClose={() => setLinkDe(null)}
          onMudou={recarregar}
        />
      )}

      {editandoPessoa && (
        <PessoaFolha
          pessoa={editandoPessoa}
          onClose={() => setEditandoPessoa(null)}
          onSalva={() => {
            setEditandoPessoa(null);
            recarregar();
          }}
        />
      )}
      {comemoracao && <Carimbo {...comemoracao} onFim={fecharComemoracao} />}
    </>
  );
}
