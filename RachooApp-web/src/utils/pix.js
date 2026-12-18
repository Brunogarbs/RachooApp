// Máscaras e formatação das chaves PIX. O servidor valida de verdade
// (dígitos do CPF/CNPJ, DDD...); aqui é só para digitar e ler fácil.

const so = (valor, padrao) => String(valor ?? "").replace(padrao, "");

// Aplica um molde como "000.000.000-00" (0 = um caractere da entrada)
function moldar(caracteres, molde) {
  let saida = "";
  let i = 0;
  for (const m of molde) {
    if (i >= caracteres.length) break;
    if (m === "0") saida += caracteres[i++];
    else saida += m;
  }
  return saida;
}

// CNPJ alfanumérico (a partir de jul/2026) tem letras nas 12 primeiras posições
export function tipoDoDocumento(valor) {
  const limpo = so(valor, /[^0-9A-Za-z]/g);
  return /[A-Za-z]/.test(limpo) || limpo.length > 11 ? "CNPJ" : "CPF";
}

export function mascaraDocumento(valor) {
  const limpo = so(valor, /[^0-9A-Za-z]/g).toUpperCase().slice(0, 14);
  return tipoDoDocumento(limpo) === "CNPJ"
    ? moldar(limpo, "00.000.000/0000-00")
    : moldar(limpo, "000.000.000-00");
}

export function mascaraTelefone(valor) {
  let numero = so(valor, /\D/g);
  // +55 colado (ex.: "+55 11 9...") sai da máscara: o servidor põe de volta
  if (numero.length > 11 && numero.startsWith("55")) numero = numero.slice(2);
  numero = numero.slice(0, 11);
  return numero.length > 10 ? moldar(numero, "(00) 00000-0000") : moldar(numero, "(00) 0000-0000");
}

// Para mostrar uma chave salva (o servidor guarda só dígitos / +55...)
export function formatarChavePix(tipo, chave) {
  if (!chave) return "";
  if (tipo === "CPF" || tipo === "CNPJ") return mascaraDocumento(chave);
  if (tipo === "TELEFONE") return mascaraTelefone(chave.replace(/^\+55/, ""));
  return chave;
}
