import { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { mensagemErro } from "../api/api";
import { AuthContext } from "../contexts/AuthContext";
import EventoFormModal from "../components/EventoFormModal";

export default function Eventos() {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const [eventos, setEventos] = useState(null);
  const [versao, setVersao] = useState(0); // incrementar => recarrega a lista
  const [modal, setModal] = useState({ aberto: false, modo: "create", eventoId: null });

  useEffect(() => {
    let ativo = true;
    api.get("/eventos")
      .then(({ data }) => ativo && setEventos(data))
      .catch(err => alert(mensagemErro(err, "Erro ao carregar eventos")));
    return () => { ativo = false; };
  }, [versao]);

  const recarregar = () => setVersao(v => v + 1);

  async function excluirEvento(id) {
    if (!window.confirm("Excluir evento? Todos os gastos serão perdidos.")) return;
    try {
      await api.delete(`/eventos/${id}`);
      recarregar();
    } catch (err) {
      alert(mensagemErro(err));
    }
  }

  function sair() {
    logout();
    navigate("/login");
  }

  return (
    <div>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>Meus Eventos</h1>
        <div>
          {user && <span style={{ marginRight: 8 }}>Olá, {user.nome}</span>}
          <button onClick={sair}>Sair</button>
        </div>
      </header>

      <button onClick={() => setModal({ aberto: true, modo: "create", eventoId: null })}>
        Criar evento
      </button>

      {eventos === null && <p>Carregando...</p>}
      {eventos?.length === 0 && <p>Você ainda não tem eventos.</p>}

      <ul>
        {(eventos || []).map(ev => (
          <li key={ev.id}>
            <strong>{ev.nome}</strong>{" "}
            {ev.papel === "participante" && (
              <span style={{ color: "#666" }}>(participante · criado por {ev.criadoPor}) </span>
            )}
            <button onClick={() => navigate(`/eventos/${ev.id}`)}>Entrar</button>
            {ev.papel === "dono" && (
              <>
                <button onClick={() => setModal({ aberto: true, modo: "edit", eventoId: ev.id })}>
                  Editar
                </button>
                <button onClick={() => excluirEvento(ev.id)}>Excluir</button>
              </>
            )}
          </li>
        ))}
      </ul>

      <EventoFormModal
        aberto={modal.aberto}
        modo={modal.modo}
        eventoId={modal.eventoId}
        onClose={() => setModal(m => ({ ...m, aberto: false }))}
        onSuccess={(id, modo) => {
          if (modo === "create") {
            navigate(`/eventos/${id}`);
          } else {
            recarregar();
          }
        }}
      />
    </div>
  );
}
