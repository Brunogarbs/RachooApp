import { useContext, useState } from "react";
import { Link } from "react-router-dom";
import { AuthContext } from "../contexts/AuthContext";
import { mudarTema, useTema } from "../utils/tema";
import Avatar from "./Avatar";
import Icone from "./Icone";
import MenuLateral from "./MenuLateral";
import Marca from "./Marca";

// Barra do topo (translúcida, fixa ao rolar): menu ou voltar à esquerda,
// troca de tema e avatar à direita.
export default function BarraTopo({ voltar, rotuloVoltar = "Eventos", children }) {
  const { user } = useContext(AuthContext);
  const { tema } = useTema();
  const [menuAberto, setMenuAberto] = useState(false);

  return (
    <>
      <header className="barra-topo">
        <div className="barra-topo-conteudo">
          {voltar ? (
            <Link to={voltar} className="voltar">
              <Icone nome="voltar" tamanho={20} />
              {rotuloVoltar}
            </Link>
          ) : (
            <div className="barra-topo-marca">
              <button type="button" className="botao-icone" onClick={() => setMenuAberto(true)} aria-label="Abrir menu">
                <Icone nome="menu" />
              </button>
              <Marca to="/eventos" />
            </div>
          )}

          <div className="barra-topo-acoes">
            {children}
            <button
              type="button"
              className="botao-icone"
              onClick={() => mudarTema(tema === "escuro" ? "claro" : "escuro")}
              aria-label={tema === "escuro" ? "Usar tema claro" : "Usar tema escuro"}
            >
              <Icone nome={tema === "escuro" ? "sol" : "lua"} />
            </button>
            {user && (
              <button type="button" className="botao-avatar" onClick={() => setMenuAberto(true)} aria-label="Abrir menu da conta">
                <Avatar nome={user.nome} tamanho="pequeno" />
              </button>
            )}
          </div>
        </div>
      </header>
      {menuAberto && <MenuLateral onClose={() => setMenuAberto(false)} />}
    </>
  );
}
