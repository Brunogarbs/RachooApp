import { emailValido } from "./http.js";

export const PIX_TIPOS = ["CPF", "CNPJ", "EMAIL", "TELEFONE", "CHAVE_ALEATORIA"];

const apenasDigitos = valor => valor.replace(/\D/g, "");

function cpfValido(cpf) {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const digito = n => {
    const soma = [...cpf.slice(0, n)].reduce((s, d, i) => s + Number(d) * (n + 1 - i), 0);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(9) === Number(cpf[9]) && digito(10) === Number(cpf[10]);
}

// CNPJ numérico ou alfanumérico (Receita, a partir de jul/2026): 12
// caracteres A-Z/0-9 + 2 dígitos verificadores. Cada caractere vale
// (código ASCII - 48), o que mantém o cálculo antigo para os números.
export function cnpjValido(cnpj) {
  if (!/^[A-Z0-9]{12}\d{2}$/.test(cnpj) || /^(\d)\1{13}$/.test(cnpj)) return false;
  const digito = n => {
    const pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = pesos.reduce((s, peso, i) => s + (cnpj.charCodeAt(i) - 48) * peso, 0);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  return digito(12) === Number(cnpj[12]) && digito(13) === Number(cnpj[13]);
}

// Valida a chave conforme o tipo e devolve no formato usado pelo PIX.
// Retorna { chave } ou { erro }.
export function normalizarChavePix(tipo, chave) {
  const valor = String(chave ?? "").trim();

  switch (tipo) {
    case "CPF": {
      const cpf = apenasDigitos(valor);
      return cpfValido(cpf) ? { chave: cpf } : { erro: "CPF inválido para chave PIX" };
    }
    case "CNPJ": {
      const cnpj = valor.toUpperCase().replace(/[^A-Z0-9]/g, "");
      return cnpjValido(cnpj) ? { chave: cnpj } : { erro: "CNPJ inválido para chave PIX" };
    }
    case "EMAIL": {
      const email = valor.toLowerCase();
      return emailValido(email) && email.length <= 77
        ? { chave: email }
        : { erro: "Email inválido para chave PIX" };
    }
    case "TELEFONE": {
      // Aceita "(11) 98888-7777", "11988887777" ou "+55 11 98888-7777"
      let numero = apenasDigitos(valor);
      if ((numero.length === 12 || numero.length === 13) && numero.startsWith("55")) {
        numero = numero.slice(2);
      }
      return /^[1-9]{2}9?\d{8}$/.test(numero)
        ? { chave: `+55${numero}` }
        : { erro: "Telefone inválido para chave PIX (use DDD + número)" };
    }
    case "CHAVE_ALEATORIA": {
      const uuid = valor.toLowerCase();
      return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(uuid)
        ? { chave: uuid }
        : { erro: "Chave aleatória inválida (formato: 8-4-4-4-12 caracteres)" };
    }
    default:
      return { erro: `Tipo de PIX inválido. Use: ${PIX_TIPOS.join(", ")}` };
  }
}
