import { useContext, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { mensagemErro } from "../api/api";
import { AuthContext } from "../contexts/AuthContext";
import { useAviso } from "../components/Aviso";
import EventoFormModal from "../components/EventoFormModal";

export default function Eventos() {
  const { logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const avisar = useAviso();

  const [eventos, setEventos] = useState(null);
  const [criando, setCriando] = useState(false);
  const [criandoExemplos, setCriandoExemplos] = useState(false);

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

  function sair() {
    logout();
    navigate("/login");
  }

  return (
    <main className="pagina com-barra">
      <header className="topo">
        <span className="marca">rachoo</span>
        <button className="btn-texto" onClick={sair}>Sair</button>
      </header>

      <h1>Seus eventos</h1>

      {eventos === null && <p className="vazio">Carregando…</p>}

      {eventos?.length === 0 && (
        <>
          <p className="vazio">
            Nenhum evento ainda. Crie um para a viagem, o churrasco ou a república e chame a galera.
          </p>
          <p className="suave pequeno">Quer ver como funciona antes?</p>
          <button
            className="btn btn-secundario btn-largo"
            onClick={criarExemplos}
            disabled={criandoExemplos}
            style={{ marginTop: 10 }}
          >
            {criandoExemplos ? "Criando exemplos…" : "Criar eventos de exemplo"}
          </button>
        </>
      )}

      {eventos?.length > 0 && (
        <ul className="lista secao">
          {eventos.map(ev => (
            <li key={ev.id}>
              <Link className="item" to={`/eventos/${ev.id}`}>
                <div className="item-corpo">
                  <div className="item-titulo">{ev.nome}</div>
                  <div className="suave pequeno">
                    {ev.papel === "dono" ? "Você organiza" : `Organizado por ${ev.criadoPor}`}
                  </div>
                </div>
                <span className="chevron" aria-hidden="true">›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="barra-acao">
        <div>
          <button className="btn btn-largo" onClick={() => setCriando(true)}>Novo evento</button>
        </div>
      </div>

      <EventoFormModal
        aberto={criando}
        modo="create"
        onClose={() => setCriando(false)}
        onSuccess={id => navigate(`/eventos/${id}`)}
      />
    </main>
  );
}
