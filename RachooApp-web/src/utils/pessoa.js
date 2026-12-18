export const pessoaVazia = { nome: "", email: "", pixTipo: "", pixChave: "", enviarConvite: true };

export const emailOk = email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

// Confere o formulário de pessoa antes de mandar. Devolve a mensagem de erro ou null.
export function erroPessoa(p) {
  if (!p.nome.trim()) return "Preencha o nome";
  const email = (p.email || "").trim();
  if (email && !emailOk(email)) return "Email inválido";
  if (Boolean(p.pixTipo) !== Boolean(p.pixChave)) {
    return "Preencha o tipo e a chave do PIX juntos (ou deixe os dois vazios)";
  }
  return null;
}
