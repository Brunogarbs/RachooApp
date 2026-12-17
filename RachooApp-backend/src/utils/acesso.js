import { prisma } from "../lib/prisma.js";
import { HttpError } from "./http.js";

// Garante que o evento existe e pertence ao usuário logado (dono)
export async function buscarEventoDoUsuario(eventoId, userId) {
  const evento = await prisma.evento.findFirst({
    where: { id: String(eventoId ?? ""), userId }
  });

  if (!evento) {
    throw new HttpError(404, "Evento não encontrado");
  }

  return evento;
}

// Acesso de leitura: dono do evento OU participante (pessoa do evento
// vinculada ao usuário pelo email). Retorna também o papel do usuário e
// a pessoa que o representa no evento.
export async function buscarAcessoEvento(eventoId, userId) {
  const evento = await prisma.evento.findFirst({
    where: {
      id: String(eventoId ?? ""),
      OR: [{ userId }, { pessoas: { some: { userId } } }]
    },
    include: { pessoas: { where: { userId }, select: { id: true } } }
  });

  if (!evento) {
    throw new HttpError(404, "Evento não encontrado");
  }

  const { pessoas, ...dados } = evento;

  return {
    evento: dados,
    papel: evento.userId === userId ? "dono" : "participante",
    minhaPessoaId: pessoas[0]?.id ?? null
  };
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
