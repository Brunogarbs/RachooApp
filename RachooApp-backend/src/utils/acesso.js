import { prisma } from "../lib/prisma.js";
import { HttpError } from "./http.js";

// Garante que o evento existe e pertence ao usuário logado
export async function buscarEventoDoUsuario(eventoId, userId) {
  const evento = await prisma.evento.findFirst({
    where: { id: String(eventoId ?? ""), userId }
  });

  if (!evento) {
    throw new HttpError(404, "Evento não encontrado");
  }

  return evento;
}

// Garante que a pessoa existe e pertence a um evento do usuário logado
export async function buscarPessoaDoUsuario(pessoaId, userId) {
  const pessoa = await prisma.pessoa.findFirst({
    where: { id: pessoaId, evento: { userId } }
  });

  if (!pessoa) {
    throw new HttpError(404, "Pessoa não encontrada");
  }

  return pessoa;
}
