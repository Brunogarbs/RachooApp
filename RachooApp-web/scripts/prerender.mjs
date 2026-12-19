// Depois do build: gera o HTML pronto das páginas públicas (/, /termos,
// /privacidade) com título, descrição, endereço canônico, Open Graph e dados
// estruturados. As telas do app usam o app.html, vazio e marcado "noindex".
import { readFileSync, rmSync, writeFileSync } from "node:fs";

const SITE = "https://rachooapp.com.br";
const dist = new URL("../dist/", import.meta.url);
const ssr = new URL("../dist-ssr/", import.meta.url);

// A pré-renderização roda no Node: o mínimo de navegador que os módulos usam
// ao carregar (tema, sessão). Nada disso vai para o HTML.
const memoria = new Map();
globalThis.localStorage = {
  getItem: k => memoria.get(k) ?? null,
  setItem: (k, v) => memoria.set(k, String(v)),
  removeItem: k => memoria.delete(k)
};
globalThis.window = globalThis;
globalThis.location = { href: `${SITE}/`, origin: SITE, pathname: "/", search: "" };
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
globalThis.document = {
  documentElement: { dataset: {} },
  querySelector: () => null,
  body: { classList: { add() {}, remove() {} } }
};

const { render, PERGUNTAS } = await import(new URL("prerender.js", ssr));
const modelo = readFileSync(new URL("index.html", dist), "utf8");

const escapar = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// JSON dentro de <script>: "<" escapado para não fechar a tag
const jsonLd = dados => `<script type="application/ld+json">${JSON.stringify(dados).replace(/</g, "\\u003c")}</script>`;

const DADOS_INICIO = [
  {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Rachoo App",
    url: `${SITE}/`,
    description: "Divida as contas do grupo e acerte pelo PIX, com o copia e cola pronto para cada pessoa.",
    applicationCategory: "FinanceApplication",
    operatingSystem: "Web, Android, iOS",
    inLanguage: "pt-BR",
    image: `${SITE}/og-imagem.png`,
    offers: { "@type": "Offer", price: "0", priceCurrency: "BRL" }
  },
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Rachoo App",
    url: `${SITE}/`,
    logo: `${SITE}/icon-512.png`,
    sameAs: ["https://instagram.com/rachooapp"]
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: PERGUNTAS.map(({ p, r }) => ({
      "@type": "Question",
      name: p,
      acceptedAnswer: { "@type": "Answer", text: r }
    }))
  }
];

const PAGINAS = [
  {
    url: "/",
    arquivo: "index.html",
    titulo: "Rachoo App: racha a conta, acerta no PIX",
    descricao: "Divida as contas do grupo e acerte pelo PIX. Viagem, churrasco, república: cada um vê quanto deve e paga com PIX copia e cola.",
    dados: DADOS_INICIO
  },
  {
    url: "/termos",
    arquivo: "termos.html",
    titulo: "Termos de uso | Rachoo App",
    descricao: "Termos de uso do Rachoo App, o app para dividir as contas do grupo e acertar pelo PIX."
  },
  {
    url: "/privacidade",
    arquivo: "privacidade.html",
    titulo: "Política de privacidade | Rachoo App",
    descricao: "Como o Rachoo App trata seus dados: o que guardamos, por quê e como baixar ou excluir tudo (LGPD)."
  }
];

function trocarCabeca(html, { titulo, descricao }) {
  return html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapar(titulo)}</title>`)
    .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${escapar(descricao)}" />`);
}

function conferir(cond, msg) {
  if (!cond) {
    console.error(`❌ prerender: ${msg}`);
    process.exit(1);
  }
}
conferir(modelo.includes("<!-- prerender:cabeca -->"), "marcador <!-- prerender:cabeca --> sumiu do index.html");
conferir(modelo.includes('<div id="root"></div>'), '<div id="root"></div> sumiu do index.html');

// Telas do app (login, eventos, convites...): fora dos buscadores
writeFileSync(
  new URL("app.html", dist),
  modelo.replace("<!-- prerender:cabeca -->", '<meta name="robots" content="noindex" />')
);

for (const pagina of PAGINAS) {
  const endereco = `${SITE}${pagina.url}`;
  const conteudo = render(pagina.url);
  conferir(conteudo.length > 500, `${pagina.url} saiu vazia`);
  const cabeca = [
    `<link rel="canonical" href="${endereco}" />`,
    `<meta property="og:url" content="${endereco}" />`,
    `<meta property="og:title" content="${escapar(pagina.titulo)}" />`,
    `<meta property="og:description" content="${escapar(pagina.descricao)}" />`,
    ...(pagina.dados ?? []).map(jsonLd)
  ].join("\n    ");
  const html = trocarCabeca(modelo, pagina)
    .replace("<!-- prerender:cabeca -->", cabeca)
    .replace('<div id="root"></div>', `<div id="root">${conteudo}</div>`);
  writeFileSync(new URL(pagina.arquivo, dist), html);
  console.log(`✓ ${pagina.url} → ${pagina.arquivo} (${Math.round(conteudo.length / 1024)} KB de HTML)`);
}

// Sitemap das páginas públicas
writeFileSync(
  new URL("sitemap.xml", dist),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGINAS.map(p => `  <url><loc>${SITE}${p.url}</loc></url>`).join("\n")}
</urlset>
`
);

rmSync(ssr, { recursive: true, force: true });
