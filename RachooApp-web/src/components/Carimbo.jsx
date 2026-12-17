import { useEffect } from "react";
import { formatarReais } from "../utils/format";

// Espalhamento fixo (pseudoaleatório pelo índice): o componente fica puro
const fracao = (i, semente) => {
  const x = Math.sin(i * 12.9898 + semente * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const MOEDAS = Array.from({ length: 16 }, (_, i) => ({
  id: i,
  x: Math.round(fracao(i, 1) * 92 + 4),
  atraso: Math.round(fracao(i, 2) * 450),
  duracao: Math.round(900 + fracao(i, 3) * 700),
  giro: Math.round(fracao(i, 4) * 720 - 360),
  tamanho: Math.round(26 + fracao(i, 5) * 18)
}));

// Comemoração de pagamento: carimbo "PAGO" e chuva de moedas.
// Some sozinho (ou com um toque).
export default function Carimbo({ valor, de, para, onFim }) {
  useEffect(() => {
    const t = setTimeout(onFim, 2000);
    return () => clearTimeout(t);
  }, [onFim]);

  return (
    <div className="comemoracao" onClick={onFim} role="status" aria-live="polite">
      {MOEDAS.map(m => (
        <span
          key={m.id}
          className="moeda moeda-caindo"
          aria-hidden="true"
          style={{
            left: `${m.x}%`,
            width: m.tamanho,
            height: m.tamanho,
            fontSize: m.tamanho * 0.36,
            animationDelay: `${m.atraso}ms`,
            animationDuration: `${m.duracao}ms`,
            "--giro": `${m.giro}deg`
          }}
        >
          R$
        </span>
      ))}
      <div className="carimbo">
        <span className="carimbo-titulo">Pago</span>
        <span className="carimbo-valor">{formatarReais(valor)}</span>
        <span className="carimbo-quem">{de} → {para}</span>
      </div>
    </div>
  );
}
