import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";

export function assinarToken(user) {
  return jwt.sign({ id: user.id, v: user.tokenVersao ?? 0 }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "7d"
  });
}

// Confere a assinatura e também se a sessão ainda vale: a conta existe e a
// senha não foi trocada (nem pediu "sair de todos os aparelhos") depois que
// o token foi emitido.
export async function authMiddleware(req, res, next) {
  const [tipo, token] = (req.headers.authorization || "").split(" ");

  if (tipo !== "Bearer" || !token) {
    return res.status(401).json({ error: "Token não informado" });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return res.status(401).json({ error: "Token inválido" });
  }

  const user = typeof decoded?.id === "string"
    ? await prisma.user.findUnique({ where: { id: decoded.id }, select: { tokenVersao: true } })
    : null;
  if (!user || (decoded.v ?? 0) !== user.tokenVersao) {
    return res.status(401).json({ error: "Sua sessão expirou. Entre de novo." });
  }

  req.userId = decoded.id;
  return next();
}
