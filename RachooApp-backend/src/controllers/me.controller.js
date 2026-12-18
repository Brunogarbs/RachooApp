import { emailValido, normalizarEmail } from "../utils/http.js";
import { buscarUsuarioConfirmado } from "../services/convite.service.js";
import { prisma } from "../lib/prisma.js";

export async function me(req, res) {
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    select: { id: true, nome: true, email: true }
  });

  if (!user) {
    return res.status(404).json({ error: "Usuário não encontrado" });
  }

  return res.json(user);
}

// Busca por email ao adicionar alguém num evento: diz se já tem conta
// (email confirmado) para o app avisar que tipo de convite vai.
export async function buscarUsuario(req, res) {
  const email = normalizarEmail(req.query?.email);
  if (!emailValido(email)) {
    return res.status(400).json({ error: "Email inválido" });
  }
  const user = await buscarUsuarioConfirmado(email);
  return res.json(user ? { cadastrado: true, nome: user.nome } : { cadastrado: false });
}
