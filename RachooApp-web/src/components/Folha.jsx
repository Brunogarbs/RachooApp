import { useCallback, useEffect, useRef, useState } from "react";
import Icone from "./Icone";

const DISTANCIA_FECHAR = 110; // px puxados para baixo que fecham a folha
const VELOCIDADE_FECHAR = 0.6; // px/ms: um puxão rápido também fecha
const DURACAO_SAIDA = 220;

// Algum elemento entre o alvo e a folha já rolou? Então o gesto é rolagem.
function conteudoRolado(alvo, folha) {
  for (let el = alvo; el && el !== folha; el = el.parentElement) {
    if (el.scrollTop > 0) return true;
  }
  return folha.scrollTop > 0;
}

// Folha que sobe do rodapé (bottom sheet). Fecha com Esc, tocando fora,
// no X ou puxando para baixo.
export default function Folha({ titulo, onClose, children }) {
  const folha = useRef(null);
  const gesto = useRef(null);
  const [puxado, setPuxado] = useState(0);
  const [saindo, setSaindo] = useState(false);
  const [voltando, setVoltando] = useState(false);

  useEffect(() => {
    const fecharComEsc = e => e.key === "Escape" && onClose();
    document.addEventListener("keydown", fecharComEsc);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", fecharComEsc);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const sair = useCallback(() => {
    setSaindo(true);
    setTimeout(onClose, DURACAO_SAIDA);
  }, [onClose]);

  const comecar = useCallback((x, y, alvo, sempre) => {
    const el = folha.current;
    if (!el) return;
    // Pela alça e pelo título sempre arrasta; no conteúdo, só se ele está no topo
    if (!sempre && conteudoRolado(alvo, el)) return;
    gesto.current = { x, y, t: performance.now(), decidido: null, dy: 0 };
  }, []);

  const mover = useCallback((x, y, evento) => {
    const g = gesto.current;
    if (!g) return;
    const dx = x - g.x;
    const dy = y - g.y;
    if (!g.decidido) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      g.decidido = dy > 0 && dy > Math.abs(dx) ? "puxar" : "outro";
      if (g.decidido === "outro") {
        gesto.current = null;
        return;
      }
      setVoltando(false);
    }
    evento?.preventDefault();
    g.dy = Math.max(0, dy);
    g.ultimo = { y, t: performance.now() };
    setPuxado(g.dy);
  }, []);

  const soltar = useCallback(() => {
    const g = gesto.current;
    gesto.current = null;
    if (!g || g.decidido !== "puxar") return;
    const tempo = Math.max(1, (g.ultimo?.t ?? performance.now()) - g.t);
    const velocidade = g.dy / tempo;
    if (g.dy > DISTANCIA_FECHAR || (velocidade > VELOCIDADE_FECHAR && g.dy > 30)) {
      sair();
    } else {
      setVoltando(true);
      setPuxado(0);
    }
  }, [sair]);

  // Toque: precisa de touchmove não passivo para segurar a rolagem enquanto puxa
  useEffect(() => {
    const el = folha.current;
    if (!el) return;
    const inicio = e => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      comecar(t.clientX, t.clientY, e.target, Boolean(e.target.closest?.(".folha-arrastar")));
    };
    const meio = e => {
      const t = e.touches[0];
      if (t) mover(t.clientX, t.clientY, e);
    };
    el.addEventListener("touchstart", inicio, { passive: true });
    el.addEventListener("touchmove", meio, { passive: false });
    el.addEventListener("touchend", soltar);
    el.addEventListener("touchcancel", soltar);
    return () => {
      el.removeEventListener("touchstart", inicio);
      el.removeEventListener("touchmove", meio);
      el.removeEventListener("touchend", soltar);
      el.removeEventListener("touchcancel", soltar);
    };
  }, [comecar, mover, soltar]);

  // Mouse: arrasta pela alça ou pelo título
  function mousePressionar(e) {
    if (e.pointerType !== "mouse" || e.button !== 0 || e.target.closest("button")) return;
    comecar(e.clientX, e.clientY, e.target, true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }

  const estilo = saindo
    ? { transform: "translateY(100%)", transition: `transform ${DURACAO_SAIDA}ms ease-in` }
    : puxado
      ? { transform: `translateY(${puxado}px)`, transition: "none" }
      : voltando
        ? { transition: "transform 0.25s cubic-bezier(0.2, 0.9, 0.2, 1)" }
        : undefined;

  return (
    <div
      className={`folha-fundo ${saindo ? "saindo" : ""}`}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div ref={folha} className="folha" role="dialog" aria-modal="true" aria-label={titulo} style={estilo}>
        <div
          className="folha-arrastar"
          onPointerDown={mousePressionar}
          onPointerMove={e => e.pointerType === "mouse" && mover(e.clientX, e.clientY)}
          onPointerUp={e => e.pointerType === "mouse" && soltar()}
        >
          <div className="folha-alca" />
          <div className="folha-topo">
            <h2>{titulo}</h2>
            <button type="button" className="botao-icone botao-fechar" onClick={onClose} aria-label="Fechar">
              <Icone nome="fechar" tamanho={18} />
            </button>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
