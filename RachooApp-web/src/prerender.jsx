/* eslint-disable react-refresh/only-export-components -- só roda no build, sem fast refresh */
// Entrada da pré-renderização (vite build --ssr): gera o HTML das páginas
// públicas no build, para buscadores e prévias de link lerem o conteúdo sem
// rodar JavaScript. No navegador, o React substitui esse HTML ao carregar.
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom";
import { Rotas } from "./App.jsx";

export { PERGUNTAS } from "./utils/perguntas.js";

export function render(url) {
  return renderToString(
    <StaticRouter location={url}>
      <Rotas />
    </StaticRouter>
  );
}
