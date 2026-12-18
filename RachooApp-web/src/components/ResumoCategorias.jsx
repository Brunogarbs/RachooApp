import { totaisPorCategoria } from "../utils/categorias";
import { formatarReais } from "../utils/format";

export default function ResumoCategorias({ gastos, onEscolher }) {
  const linhas = totaisPorCategoria(gastos);
  // Só faz sentido quando alguma categoria foi usada
  if (!linhas.some(l => l.id !== "sem")) return null;
  const total = linhas.reduce((s, l) => s + l.valor, 0);

  return (
    <section className="secao">
      <h2 className="secao-titulo">Para onde foi o dinheiro</h2>
      <div className="cartao categorias-resumo">
        {linhas.map((l, i) => (
          <button key={l.id} type="button" className="categoria-linha" onClick={() => onEscolher(l.id)}>
            <span className="emoji" aria-hidden="true">{l.emoji}</span>
            <span className="nome">{l.nome}</span>
            <span className="valor">
              {formatarReais(l.valor)}
              <span className="suave pequeno categoria-pct">{Math.round((l.valor / total) * 100)}%</span>
            </span>
            <span className="categoria-barra" aria-hidden="true">
              <span style={{ width: `${(l.valor / linhas[0].valor) * 100}%`, animationDelay: `${i * 60}ms` }} />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
