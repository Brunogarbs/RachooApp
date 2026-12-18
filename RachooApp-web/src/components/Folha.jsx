import { useEffect } from "react";
import Icone from "./Icone";

// Folha que sobe do rodapé (bottom sheet). Fecha com Esc ou tocando fora.
export default function Folha({ titulo, onClose, children }) {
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

  return (
    <div className="folha-fundo" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="folha" role="dialog" aria-modal="true" aria-label={titulo}>
        <div className="folha-alca" />
        <div className="folha-topo">
          <h2>{titulo}</h2>
          <button type="button" className="botao-icone botao-fechar" onClick={onClose} aria-label="Fechar">
            <Icone nome="fechar" tamanho={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
