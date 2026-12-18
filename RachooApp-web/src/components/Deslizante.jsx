import { useEffect, useRef, useState } from "react";
import Icone from "./Icone";

const LARGURA_BOTAO = 84; // quanto a linha anda para mostrar o botão
const LIMIAR_ABRIR = 44; // arrasto mínimo para deixar o botão aberto
const FRACAO_DIRETO = 0.55; // arrastar além disso da largura executa direto
const LIMIAR_GESTO = 8; // px antes de decidir se é arrasto lateral ou rolagem

// Só uma linha fica aberta por vez
let fecharAberta = null;

/**
 * Linha que desliza para os lados (como no iOS):
 * - da direita para a esquerda mostra "Excluir"; arrastar até o fim exclui
 * - da esquerda para a direita mostra "Editar"; arrastar até o fim edita
 * Quem chama decide a confirmação (onExcluir deve confirmar antes de apagar).
 * Sem onEditar/onExcluir, o lado correspondente não anda.
 */
export default function Deslizante({ onEditar, onExcluir, rotuloExcluir = "Excluir", rotuloEditar = "Editar", className = "", children }) {
  const raiz = useRef(null);
  const gesto = useRef(null);
  const arrastou = useRef(false);
  const [deslocamento, setDeslocamento] = useState(0);
  const [arrastando, setArrastando] = useState(false);
  const [aberta, setAberta] = useState(0); // -1 excluir à mostra, 1 editar à mostra
  const [largura, setLargura] = useState(320);

  const ativa = Boolean(onEditar || onExcluir);

  function fechar() {
    setAberta(0);
    setDeslocamento(0);
  }

  // Tocar fora fecha a linha aberta
  useEffect(() => {
    if (!aberta) return;
    function fora(e) {
      if (!raiz.current?.contains(e.target)) fechar();
    }
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  }, [aberta]);

  function limitar(x) {
    if (!onExcluir && x < 0) return 0;
    if (!onEditar && x > 0) return 0;
    return x;
  }

  function aoPressionar(e) {
    if (!ativa || (e.pointerType === "mouse" && e.button !== 0)) return;
    gesto.current = { x: e.clientX, y: e.clientY, base: deslocamento, decidido: null, id: e.pointerId };
    arrastou.current = false;
  }

  function aoMover(e) {
    const g = gesto.current;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.decidido) {
      if (Math.abs(dx) < LIMIAR_GESTO && Math.abs(dy) < LIMIAR_GESTO) return;
      g.decidido = Math.abs(dx) > Math.abs(dy) ? "lado" : "rolar";
      if (g.decidido === "rolar") {
        gesto.current = null;
        return;
      }
      if (fecharAberta && fecharAberta !== fechar) fecharAberta();
      fecharAberta = fechar;
      setLargura(raiz.current?.offsetWidth || 320);
      raiz.current?.setPointerCapture?.(e.pointerId);
      arrastou.current = true;
      setArrastando(true);
    }
    setDeslocamento(limitar(g.base + dx));
  }

  function aoSoltar(e) {
    const g = gesto.current;
    gesto.current = null;
    if (!g || g.id !== e.pointerId || g.decidido !== "lado") return;
    setArrastando(false);
    const x = deslocamento;
    if (x <= -largura * FRACAO_DIRETO && onExcluir) {
      fechar();
      onExcluir();
    } else if (x >= largura * FRACAO_DIRETO && onEditar) {
      fechar();
      onEditar();
    } else if (x <= -LIMIAR_ABRIR && onExcluir) {
      setAberta(-1);
      setDeslocamento(-LARGURA_BOTAO);
    } else if (x >= LIMIAR_ABRIR && onEditar) {
      setAberta(1);
      setDeslocamento(LARGURA_BOTAO);
    } else {
      fechar();
    }
  }

  // Depois de arrastar, o toque não vale como clique na linha
  function aoClicar(e) {
    if (arrastou.current) {
      e.preventDefault();
      e.stopPropagation();
      arrastou.current = false;
    } else if (aberta && !e.target.closest(".deslizante-acao")) {
      // Linha aberta: tocar nela só fecha
      e.preventDefault();
      e.stopPropagation();
      fechar();
    }
  }

  if (!ativa) return <div className={className}>{children}</div>;

  const direto = Math.abs(deslocamento) >= largura * FRACAO_DIRETO;

  return (
    <div
      ref={raiz}
      className={`deslizante ${className}`}
      onPointerDown={aoPressionar}
      onPointerMove={aoMover}
      onPointerUp={aoSoltar}
      onPointerCancel={aoSoltar}
      onClickCapture={aoClicar}
    >
      {onEditar && deslocamento > 0 && (
        <button
          type="button"
          className={`deslizante-acao editar ${direto ? "direto" : ""}`}
          style={{ width: Math.max(deslocamento, 0) }}
          tabIndex={aberta === 1 ? 0 : -1}
          aria-hidden={aberta !== 1}
          onClick={() => { fechar(); onEditar(); }}
        >
          <Icone nome="editar" tamanho={20} />
          <span>{rotuloEditar}</span>
        </button>
      )}
      {onExcluir && deslocamento < 0 && (
        <button
          type="button"
          className={`deslizante-acao excluir ${direto ? "direto" : ""}`}
          style={{ width: Math.max(-deslocamento, 0) }}
          tabIndex={aberta === -1 ? 0 : -1}
          aria-hidden={aberta !== -1}
          onClick={() => { fechar(); onExcluir(); }}
        >
          <Icone nome="lixo" tamanho={20} />
          <span>{rotuloExcluir}</span>
        </button>
      )}
      <div
        className={`deslizante-frente ${arrastando ? "arrastando" : ""}`}
        style={{ transform: deslocamento ? `translateX(${deslocamento}px)` : undefined }}
      >
        {children}
      </div>
    </div>
  );
}
