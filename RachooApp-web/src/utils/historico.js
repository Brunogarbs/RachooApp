// Rótulo do dia de um item do histórico: Hoje, Ontem ou a data por extenso
export function rotuloDia(data, agora = new Date()) {
  const d = new Date(data);
  const meiaNoite = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dias = Math.round((meiaNoite(agora) - meiaNoite(d)) / 86400000);
  if (dias === 0) return "Hoje";
  if (dias === 1) return "Ontem";
  const opcoes = { day: "numeric", month: "long" };
  if (d.getFullYear() !== agora.getFullYear()) opcoes.year = "numeric";
  return d.toLocaleDateString("pt-BR", opcoes);
}

// Junta os itens (já do mais novo para o mais antigo) por dia
export function agruparPorDia(itens, agora = new Date()) {
  const grupos = [];
  for (const item of itens) {
    const dia = rotuloDia(item.createdAt, agora);
    const ultimo = grupos.at(-1);
    if (ultimo?.dia === dia) ultimo.itens.push(item);
    else grupos.push({ dia, itens: [item] });
  }
  return grupos;
}

// Ícone de cada tipo de atividade
export function iconeDaAtividade(tipo) {
  if (tipo.startsWith("gasto")) return "recibo";
  if (tipo.startsWith("pagamento")) return "pagamento";
  if (tipo === "pix_alterado") return "cadeado";
  if (tipo === "comprovante") return "clipe";
  if (tipo.startsWith("evento")) return "editar";
  if (tipo === "pessoa_adicionada" || tipo === "pessoa_entrou") return "convidar";
  return "pessoa";
}
