import rateLimit from "express-rate-limit";

// Limites de uso. RATE_LIMIT_FATOR multiplica todos (útil em testes locais).
const fator = Math.max(1, Number(process.env.RATE_LIMIT_FATOR) || 1);

function limite({ minutos, maximo, porUsuario = false, mensagem, ...resto }) {
  return rateLimit({
    windowMs: minutos * 60 * 1000,
    limit: maximo * fator,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    // Rotas logadas contam por conta (o authMiddleware roda antes)
    ...(porUsuario && { keyGenerator: req => `u:${req.userId}` }),
    message: { error: mensagem },
    ...resto
  });
}

// Freia tentativas de adivinhar senha e criação de contas em massa
export const limiteAuth = limite({
  minutos: 15,
  maximo: Number(process.env.AUTH_RATE_LIMIT) || 20,
  mensagem: "Muitas tentativas. Aguarde alguns minutos e tente de novo."
});

// Teto geral por IP: ninguém usa o app assim, só robôs
export const limiteGeral = limite({
  minutos: 5,
  maximo: 600,
  mensagem: "Muitas requisições. Aguarde um pouco e tente de novo.",
  skip: req => req.path === "/health"
});

// Rotas que conferem a senha de quem já está logado (trocar senha, excluir conta)
export const limiteSenha = limite({
  minutos: 15,
  maximo: 10,
  porUsuario: true,
  mensagem: "Muitas tentativas. Aguarde alguns minutos e tente de novo."
});

// Busca de conta por email: não pode virar jeito de descobrir quem usa o app
export const limiteBusca = limite({
  minutos: 15,
  maximo: 60,
  porUsuario: true,
  mensagem: "Muitas buscas. Aguarde alguns minutos."
});

// Tudo que manda email para outra pessoa (convite, lembrete): protege as
// caixas dos outros e a conta de email do app
export const limiteEmails = limite({
  minutos: 60,
  maximo: 40,
  porUsuario: true,
  mensagem: "Muitos emails enviados. Aguarde um pouco antes de convidar mais gente.",
  // Adicionar pessoa sem email (ou sem convite) não manda nada
  skip: req => req.method === "POST" && req.path === "/" && (!req.body?.email || req.body?.enviarConvite === false)
});
