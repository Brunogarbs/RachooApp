import { prisma } from "../lib/prisma.js";
import { emailDeConvite, enviarEmail, urlDoApp } from "../lib/email.js";
import { filtroEmail } from "../utils/http.js";

// Um convite por pessoa por minuto: ninguém enche a caixa dos outros
export const INTERVALO_CONVITE_MS = 60 * 1000;

export function conviteEnviadoHaPouco(pessoa) {
  return Boolean(pessoa.conviteEnviadoEm) &&
    Date.now() - pessoa.conviteEnviadoEm.getTime() < INTERVALO_CONVITE_MS;
}

// Usuário com email confirmado (só esses contam como "tem conta")
export function buscarUsuarioConfirmado(email) {
  return prisma.user.findFirst({
    where: { email: filtroEmail(email), emailVerificadoEm: { not: null } },
    select: { id: true, nome: true, email: true }
  });
}

// Manda o convite por email para uma pessoa do evento.
// Quem já tem conta recebe o link do evento; quem não tem, o link para se
// cadastrar com este email (ao confirmar, entra no evento sozinho).
// Devolve true se o email saiu.
export async function enviarConvite({ pessoa, evento, quemConvida }) {
  if (!pessoa.email) return false;

  const user = await buscarUsuarioConfirmado(pessoa.email);
  const app = urlDoApp();
  const link = user
    ? `${app}/eventos/${evento.id}`
    : `${app}/convite/${evento.codigoConvite}?email=${encodeURIComponent(pessoa.email)}`;

  await prisma.pessoa.update({ where: { id: pessoa.id }, data: { conviteEnviadoEm: new Date() } });

  try {
    await enviarEmail(emailDeConvite({
      para: pessoa.email,
      nome: user?.nome ?? pessoa.nome,
      quemConvida: quemConvida.nome,
      evento: evento.nome,
      link,
      temConta: Boolean(user)
    }));
    return true;
  } catch (err) {
    console.error(`Convite não enviado: ${err.message}`);
    return false;
  }
}
