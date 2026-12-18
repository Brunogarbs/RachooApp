import { useLocation } from "react-router-dom";
import { mudarTema, useTema } from "../utils/tema";
import Icone from "./Icone";

// Nas telas sem a barra do topo (login, cadastro, convite, links do email),
// o botão de tema fica sozinho no canto
const TELAS = ["/login", "/confirmar-email", "/redefinir-senha", "/convite/"];

export default function TemaFlutuante() {
  const { pathname } = useLocation();
  const { tema } = useTema();
  if (!TELAS.some(t => pathname.startsWith(t))) return null;
  return (
    <button
      type="button"
      className="botao-icone tema-flutuante"
      onClick={() => mudarTema(tema === "escuro" ? "claro" : "escuro")}
      aria-label={tema === "escuro" ? "Usar tema claro" : "Usar tema escuro"}
    >
      <Icone nome={tema === "escuro" ? "sol" : "lua"} />
    </button>
  );
}
