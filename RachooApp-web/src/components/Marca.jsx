import { Link } from "react-router-dom";
import { SIMBOLO_ALTURA, SIMBOLO_AZUL, SIMBOLO_DOURADO, SIMBOLO_LARGURA } from "../utils/simbolo";

// Só o símbolo (dois elos). No tema escuro o elo azul fica branco.
export function Simbolo({ className = "" }) {
  return (
    <svg className={`simbolo ${className}`} viewBox={`0 0 ${SIMBOLO_LARGURA} ${SIMBOLO_ALTURA}`} aria-hidden="true" focusable="false">
      <path className="simbolo-azul" d={SIMBOLO_AZUL} />
      <path className="simbolo-dourado" d={SIMBOLO_DOURADO} />
    </svg>
  );
}

// Logo do Rachoo App: símbolo + nome. Com "to", vira link.
export default function Marca({ grande = false, to }) {
  const conteudo = (
    <>
      <Simbolo />
      <span className="marca-nome">Rachoo<span className="marca-app">App</span></span>
    </>
  );
  const classe = `marca ${grande ? "marca-grande" : ""}`;
  return to
    ? <Link to={to} className={classe} aria-label="Rachoo App, início">{conteudo}</Link>
    : <span className={classe} role="img" aria-label="Rachoo App">{conteudo}</span>;
}
