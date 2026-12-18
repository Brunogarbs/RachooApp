// Categorias de gasto (a API aceita os mesmos ids: src/utils/categorias.js).
// palavras: pistas na descrição para sugerir a categoria sozinho. Valem como
// palavra inteira (com ou sem "s" no fim); terminada em * vale como começo.
export const CATEGORIAS = [
  { id: "comida", nome: "Comida", emoji: "🍽️", palavras: ["restaurante", "jantar", "almoco", "lanche", "pizza", "ifood", "hamburguer", "sushi", "padaria", "cafe", "acai", "sobremesa", "churrasco", "comida", "marmita", "rodizio"] },
  { id: "mercado", nome: "Mercado", emoji: "🛒", palavras: ["mercado", "supermercado", "feira", "atacad*", "hortifruti", "carne", "acougue", "carvao", "gelo", "pao"] },
  { id: "bebidas", nome: "Bebidas", emoji: "🍺", palavras: ["cerveja", "bebida", "chopp", "vinho", "drink", "refri", "whisky", "vodka", "bar", "balada", "agua"] },
  { id: "transporte", nome: "Transporte", emoji: "🚗", palavras: ["uber", "99", "taxi", "gasolina", "combustivel", "pedagio", "estacionamento", "onibus", "passagem", "aviao", "voo", "metro", "aluguel de carro", "carro"] },
  { id: "hospedagem", nome: "Hospedagem", emoji: "🏠", palavras: ["airbnb", "hotel", "pousada", "hostel", "hospedagem", "diaria", "chale", "casa"] },
  { id: "lazer", nome: "Lazer", emoji: "🎉", palavras: ["ingresso", "show", "cinema", "passeio", "festa", "parque", "museu", "jogo", "barco", "trilha", "teatro"] },
  { id: "contas", nome: "Contas da casa", emoji: "💡", palavras: ["aluguel", "luz", "energia", "agua e esgoto", "internet", "gas", "condominio", "faxina", "diarista", "iptu", "netflix", "spotify", "assinatura"] },
  { id: "compras", nome: "Compras", emoji: "🛍️", palavras: ["presente", "roupa", "loja", "shopping", "compra", "decoracao"] },
  { id: "saude", nome: "Saúde", emoji: "💊", palavras: ["farmacia", "remedio", "medico", "consulta", "exame", "hospital"] },
  { id: "outros", nome: "Outros", emoji: "📦", palavras: [] }
];

const porId = Object.fromEntries(CATEGORIAS.map(c => [c.id, c]));
export const categoria = id => porId[id] || null;

const semAcento = texto => ` ${texto} `.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Sugere a categoria pela descrição ("Uber pro aeroporto" -> transporte).
// Ganha a pista mais comprida que aparecer, para "agua e esgoto" vencer "agua".
export function sugerirCategoria(descricao) {
  const texto = semAcento(descricao || "");
  let melhor = null;
  for (const c of CATEGORIAS) {
    for (const p of c.palavras) {
      const regra = p.endsWith("*") ? `\\b${p.slice(0, -1)}` : `\\b${p}s?\\b`;
      const achou = new RegExp(regra).test(texto);
      if (achou && (!melhor || p.length > melhor.tamanho)) melhor = { id: c.id, tamanho: p.length };
    }
  }
  return melhor?.id ?? null;
}

const SEM = { id: "sem", nome: "Sem categoria", emoji: "🧾" };

// Total por categoria, do maior para o menor. Tocar numa linha abre os
// gastos daquela categoria.
export function totaisPorCategoria(gastos) {
  const totais = new Map();
  for (const g of gastos) {
    const id = g.categoria || "sem";
    totais.set(id, (totais.get(id) || 0) + Math.round(g.valor * 100));
  }
  return [...totais.entries()]
    .map(([id, centavos]) => ({ ...(categoria(id) || SEM), id, valor: centavos / 100 }))
    .sort((a, b) => b.valor - a.valor);
}
