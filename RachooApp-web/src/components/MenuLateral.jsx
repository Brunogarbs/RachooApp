import { useContext, useEffect, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { AuthContext } from "../contexts/AuthContext";
import { mudarTema, useTema } from "../utils/tema";
import Avatar from "./Avatar";
import Icone from "./Icone";
import { instalar, ouvirInstalacao, podeInstalar } from "../utils/instalar";

const APARENCIAS = [
  { id: "claro", label: "Claro" },
  { id: "escuro", label: "Escuro" },
  { id: "sistema", label: "Automático" }
];

export function SeletorTema() {
  const { preferencia } = useTema();
  return (
    <div className="segmentos" role="group" aria-label="Aparência">
      {APARENCIAS.map(a => (
        <button key={a.id} type="button" aria-pressed={preferencia === a.id} onClick={() => mudarTema(a.id)}>
          {a.label}
        </button>
      ))}
    </div>
  );
}

const LINKS = [
  { to: "/eventos", icone: "casa", label: "Meus eventos" },
  { to: "/conta", icone: "pessoa", label: "Minha conta" },
  { to: "/conta#pix", icone: "pagamento", label: "Minha chave PIX" },
  { to: "/como-funciona", icone: "ajuda", label: "Como funciona" }
];

export default function MenuLateral({ onClose }) {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const painel = useRef(null);
  const [instalavel, setInstalavel] = useState(podeInstalar());

  useEffect(() => ouvirInstalacao(setInstalavel), []);

  useEffect(() => {
    const fecharComEsc = e => e.key === "Escape" && onClose();
    document.addEventListener("keydown", fecharComEsc);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    painel.current?.querySelector("a, button")?.focus();
    return () => {
      document.removeEventListener("keydown", fecharComEsc);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  function sair() {
    logout();
    navigate("/login");
  }

  return (
    <div className="menu-fundo" onClick={e => e.target === e.currentTarget && onClose()}>
      <nav className="menu" ref={painel} aria-label="Menu">
        <div className="menu-perfil">
          <Avatar nome={user?.nome} tamanho="grande" />
          <div className="menu-perfil-texto">
            <strong>{user?.nome}</strong>
            <span className="suave pequeno">{user?.email}</span>
          </div>
          <button type="button" className="botao-icone" onClick={onClose} aria-label="Fechar menu">
            <Icone nome="fechar" />
          </button>
        </div>

        <ul className="menu-links">
          {LINKS.map(l => (
            <li key={l.to}>
              <NavLink
                to={l.to}
                end
                onClick={onClose}
                // Links com # (seção da página) não ficam marcados como "a página atual"
                className={({ isActive }) => `menu-link${isActive && !l.to.includes("#") ? " active" : ""}`}
              >
                <Icone nome={l.icone} />
                {l.label}
                <Icone nome="chevron" tamanho={16} className="menu-seta" />
              </NavLink>
            </li>
          ))}
          {instalavel && (
            <li>
              <button type="button" className="menu-link" onClick={() => instalar()}>
                <Icone nome="baixar" />
                Instalar o app
              </button>
            </li>
          )}
        </ul>

        <div className="menu-aparencia">
          <span className="rotulo-grupo">Aparência</span>
          <SeletorTema />
        </div>

        <button type="button" className="menu-link menu-sair" onClick={sair}>
          <Icone nome="sair" />
          Sair
        </button>

        <a className="menu-rodape" href="https://instagram.com/rachooapp" target="_blank" rel="noopener noreferrer">
          <Icone nome="instagram" tamanho={18} />
          Siga @rachooapp no Instagram
        </a>
      </nav>
    </div>
  );
}
