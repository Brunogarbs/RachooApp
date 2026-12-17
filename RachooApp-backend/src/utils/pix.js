import { emailValido } from "./http.js";

export const PIX_TIPOS = ["CPF", "EMAIL", "TELEFONE", "CHAVE_ALEATORIA"];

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

// Valida a chave conforme o tipo e devolve no formato usado pelo PIX.
// Retorna { chave } ou { erro }.
export function normalizarChavePix(tipo, chave) {
  const valor = String(chave ?? "").trim();

  switch (tipo) {
    case "CPF": {
      const cpf = apenasDigitos(valor);
      return cpfValido(cpf) ? { chave: cpf } : { erro: "CPF inválido para chave PIX" };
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
