import { useContext, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { mensagemErro } from "../api/api";
import { AuthContext } from "../contexts/AuthContext";
import { useAviso } from "../components/Aviso";
import EventoFormModal from "../components/EventoFormModal";
import BarraTopo from "../components/BarraTopo";
import Icone from "../components/Icone";
import EventoAvatar from "../components/EventoAvatar";
import Deslizante from "../components/Deslizante";
import Folha from "../components/Folha";
import VideoTutorial from "../components/VideoTutorial";
import { formatarReais } from "../utils/format";

function plural(n, um, varios) {
  return `${n} ${n === 1 ? um : varios}`;
}

function Situacao({ saldo, temGastos }) {
  if (saldo == null) return null;
  if (saldo < 0) return <span className="etiqueta deve">Você deve {formatarReais(-saldo)}</span>;
  if (saldo > 0) return <span className="etiqueta recebe">Você recebe {formatarReais(saldo)}</span>;
  return <span className="etiqueta neutra">{temGastos ? "Quitado" : "Sem gastos"}</span>;
}

function CartaoEvento({ evento: ev, onEditar, onExcluir }) {
  const dono = ev.papel === "dono";
  return (
    <li>
      <Deslizante
        className="deslizante-cartao"
        onEditar={dono ? () => onEditar(ev) : undefined}
        onExcluir={dono ? () => onExcluir(ev) : undefined}
      >
      <Link className="cartao-evento" to={`/eventos/${ev.id}`}>
        <div className="cartao-evento-topo">
          <EventoAvatar evento={ev} />
          <div className="item-corpo">
            <h2 className="cartao-evento-nome">{ev.nome}</h2>
            {ev.descricao && <p className="cartao-evento-descricao">{ev.descricao}</p>}
            <p className="suave pequeno">
              {plural(ev.totalPessoas ?? 0, "pessoa", "pessoas")}, {plural(ev.totalGastos ?? 0, "gasto", "gastos")}
            </p>
          </div>
          <span className={`etiqueta ${ev.papel === "dono" ? "destaque" : "neutra"}`}>
            {ev.papel === "dono" ? "Você organiza" : "Participante"}
          </span>
        </div>
        <div className="cartao-evento-rodape">
          <div>
            <span className="suave pequeno">Total</span>
            <span className="cartao-evento-total">{formatarReais(ev.totalGasto ?? 0)}</span>
          </div>
          <Situacao saldo={ev.meuSaldo} temGastos={ev.totalGastos > 0} />
          <Icone nome="chevron" tamanho={18} className="cartao-seta" />
        </div>
      </Link>
      </Deslizante>
    </li>
  );
}

export default function Eventos() {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const avisar = useAviso();

  const [eventos, setEventos] = useState(null);
  const [criando, setCriando] = useState(false);
  const [criandoExemplos, setCriandoExemplos] = useState(false);
  const [editando, setEditando] = useState(null);
  // Primeiro acesso neste aparelho: mostra o vídeo passo a passo uma vez
  const [tutorial, setTutorial] = useState(() => !localStorage.getItem("tutorialVisto"));

  function fecharTutorial() {
    localStorage.setItem("tutorialVisto", "1");
    setTutorial(false);
  }

  useEffect(() => {
    let ativo = true;
    api.get("/eventos")
      .then(({ data }) => ativo && setEventos(data))
      .catch(err => avisar(mensagemErro(err, "Não foi possível carregar seus eventos"), "erro"));
    return () => { ativo = false; };
  }, [avisar]);

  async function criarExemplos() {
    setCriandoExemplos(true);
    try {
      await api.post("/eventos/exemplos");
      const { data } = await api.get("/eventos");
      setEventos(data);
      avisar("Pronto! Criamos 3 eventos de exemplo para você explorar.");
    } catch (err) {
      avisar(mensagemErro(err, "Não foi possível criar os exemplos"), "erro");
    } finally {
      setCriandoExemplos(false);
    }
  }

  async function recarregar() {
    const { data } = await api.get("/eventos");
    setEventos(data);
  }

  async function excluirEvento(ev) {
    if (!window.confirm(`Excluir "${ev.nome}"? Gastos e pagamentos serão apagados.`)) return;
    try {
      await api.delete(`/eventos/${ev.id}`);
      avisar("Evento excluído");
      setEventos(atual => atual.filter(e => e.id !== ev.id));
    } catch (err) {
      avisar(mensagemErro(err), "erro");
    }
  }

  const primeiroNome = user?.nome?.trim().split(/\s+/)[0];

  return (
    <>
      <BarraTopo />
      <main className="pagina">
        <div className="titulo-grande">
          <div>
            {primeiroNome && <p className="saudacao">Olá, {primeiroNome}!</p>}
            <h1>Meus eventos</h1>
          </div>
          <button className="btn btn-pilula" onClick={() => setCriando(true)}>
            <Icone nome="mais" tamanho={18} />
            Novo evento
          </button>
        </div>

        {eventos === null && (
          <ul className="cartoes" aria-hidden="true">
            <li className="cartao-evento esqueleto" />
            <li className="cartao-evento esqueleto" />
          </ul>
        )}

        {eventos?.length === 0 && (
          <div className="cartao vazio-cartao">
            <span className="vazio-icone"><Icone nome="recibo" tamanho={28} /></span>
            <h2>Nenhum evento ainda</h2>
            <p className="suave">
              Crie um para a viagem, o churrasco ou a república e chame a galera.
            </p>
            <button className="btn btn-largo" onClick={() => setCriando(true)}>Criar evento</button>
            <button className="btn btn-largo btn-cinza" onClick={criarExemplos} disabled={criandoExemplos}>
              {criandoExemplos ? "Criando exemplos…" : "Criar eventos de exemplo"}
            </button>
          </div>
        )}

        {eventos?.length > 0 && (
          <ul className="cartoes">
            {eventos.map(ev => (
              <CartaoEvento key={ev.id} evento={ev} onEditar={setEditando} onExcluir={excluirEvento} />
            ))}
          </ul>
        )}
      </main>

      {tutorial && (
        <Folha titulo="Bem-vindo ao Rachoo App" onClose={fecharTutorial}>
          <p className="suave" style={{ marginBottom: 12 }}>
            Veja em menos de um minuto como funciona. O vídeo também fica em Como funciona, no menu.
          </p>
          <VideoTutorial autoPlay />
          <button type="button" className="btn btn-largo" style={{ marginTop: 14 }} onClick={fecharTutorial}>
            Começar
          </button>
        </Folha>
      )}

      <EventoFormModal
        aberto={criando}
        modo="create"
        onClose={() => setCriando(false)}
        onSuccess={id => navigate(`/eventos/${id}?convidar=1`)}
      />

      <EventoFormModal
        aberto={Boolean(editando)}
        modo="edit"
        eventoId={editando?.id}
        onClose={() => setEditando(null)}
        onSuccess={() => { setEditando(null); recarregar().catch(() => {}); }}
        onDelete={() => { setEditando(null); recarregar().catch(() => {}); }}
      />
    </>
  );
}
