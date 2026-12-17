import { useEffect, useRef, useState } from "react";
import { formatarReais } from "../utils/format";

const DURACAO = 900;
const semMovimento = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Valor em reais que "roda" até o número certo, como numa registradora
export default function ValorAnimado({ valor, className = "" }) {
  const [mostrado, setMostrado] = useState(() => (semMovimento() ? valor : 0));
  const atual = useRef(mostrado);

  useEffect(() => {
    const de = atual.current;
    if (de === valor) return;
    const duracao = semMovimento() ? 0 : DURACAO;
    let quadro;
    const inicio = performance.now();
    const passo = agora => {
      const t = duracao ? Math.min(1, (agora - inicio) / duracao) : 1;
      const suave = 1 - Math.pow(1 - t, 3);
      const v = Math.round((de + (valor - de) * suave) * 100) / 100;
      atual.current = v;
      setMostrado(v);
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [valor]);

  return (
    <span className={className} aria-label={formatarReais(valor)}>
      <span aria-hidden="true">{formatarReais(mostrado)}</span>
    </span>
  );
}
