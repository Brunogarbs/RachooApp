// Categorias de gasto (o site tem a mesma lista em src/utils/categorias.js,
// com nome e emoji). Gasto sem categoria fica com null.
export const CATEGORIAS = [
  "comida",
  "mercado",
  "bebidas",
  "transporte",
  "hospedagem",
  "lazer",
  "contas",
  "compras",
  "saude",
  "outros"
];

export const categoriaValida = valor => CATEGORIAS.includes(valor);
