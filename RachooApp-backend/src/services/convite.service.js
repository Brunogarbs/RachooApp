import { prisma } from "../lib/prisma.js";
import { emailDeConvite, emailDeLembrete, enviarEmail, urlDoApp } from "../lib/email.js";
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

// Um lembrete de pagamento por pessoa por hora
export const INTERVALO_LEMBRETE_MS = 60 * 60 * 1000;

export function lembreteEnviadoHaPouco(pessoa) {
  return Boolean(pessoa.lembreteEnviadoEm) &&
    Date.now() - pessoa.lembreteEnviadoEm.getTime() < INTERVALO_LEMBRETE_MS;
}

// Manda por email o lembrete do que a pessoa deve no evento. Devolve true se saiu.
export async function enviarLembrete({ pessoa, evento, quemLembra, total, dividas }) {
  const user = await buscarUsuarioConfirmado(pessoa.email);
  const app = urlDoApp();
  const link = user
    ? `${app}/eventos/${evento.id}`
    : `${app}/convite/${evento.codigoConvite}?email=${encodeURIComponent(pessoa.email)}`;

  await prisma.pessoa.update({ where: { id: pessoa.id }, data: { lembreteEnviadoEm: new Date() } });

  try {
    await enviarEmail(emailDeLembrete({
      para: pessoa.email,
      nome: user?.nome ?? pessoa.nome,
      quemLembra,
      evento: evento.nome,
      total,
      dividas,
      link,
      temConta: Boolean(user)
    }));
    return true;
  } catch (err) {
    console.error(`Lembrete não enviado: ${err.message}`);
    return false;
  }
}
