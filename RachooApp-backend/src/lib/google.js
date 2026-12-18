// Login com Google: confere o ID token (JWT) que o botão do Google entrega
// ao site. A assinatura é conferida com as chaves públicas do Google.
import { createRemoteJWKSet, jwtVerify } from "jose";
import { HttpError } from "../utils/http.js";

const EMISSORES = ["https://accounts.google.com", "accounts.google.com"];

export function googleClientId() {
  return (process.env.GOOGLE_CLIENT_ID || "").trim();
}

// GOOGLE_JWKS_URL só vale fora de produção: os testes usam chaves próprias
function enderecoDasChaves() {
  const teste = process.env.NODE_ENV !== "production" && process.env.GOOGLE_JWKS_URL;
  return teste || "https://www.googleapis.com/oauth2/v3/certs";
}

let chaves;
let chavesDe;
function chavesDoGoogle() {
  const url = enderecoDasChaves();
  if (!chaves || chavesDe !== url) {
    chaves = createRemoteJWKSet(new URL(url));
    chavesDe = url;
  }
  return chaves;
}

// Devolve { googleId, email, nome, emitidoEm } ou lança 401
export async function verificarTokenGoogle(credencial) {
  const clientId = googleClientId();
  if (!clientId) {
    throw new HttpError(503, "Login com Google não está configurado");
  }
  if (typeof credencial !== "string" || credencial.length > 4096) {
    throw new HttpError(400, "Credencial do Google ausente");
  }

  let payload;
  try {
    ({ payload } = await jwtVerify(credencial, chavesDoGoogle(), {
      issuer: EMISSORES,
      audience: clientId,
      algorithms: ["RS256"],
      clockTolerance: 30
    }));
  } catch {
    throw new HttpError(401, "Não foi possível confirmar sua conta Google. Tente de novo.");
  }

  // Só email confirmado pelo Google vale como prova de que a pessoa é dona dele
  if (!payload.sub || !payload.email || payload.email_verified !== true) {
    throw new HttpError(401, "Sua conta Google não tem um email confirmado");
  }

  return {
    googleId: String(payload.sub),
    email: String(payload.email),
    nome: typeof payload.name === "string" ? payload.name.trim().slice(0, 80) : "",
    emitidoEm: payload.iat ? payload.iat * 1000 : 0
  };
}
