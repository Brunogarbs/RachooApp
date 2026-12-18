import { createContext, useState } from "react";
import api from "../api/api";
import { desligarPush } from "../utils/push";

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext();

function lerUsuarioSalvo() {
  try {
    return JSON.parse(localStorage.getItem("user"));
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(lerUsuarioSalvo);

  function salvarSessao(data) {
    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));
    setUser(data.user);
  }

  async function login(email, senha) {
    const { data } = await api.post("/auth/login", { email, senha });
    salvarSessao(data);
  }

  // Login (ou cadastro) com o Google: credencial = ID token do botão
  async function entrarComGoogle(credencial, convite) {
    // O aviso de idade e Termos fica junto do botão do Google (vale para conta nova)
    const { data } = await api.post("/auth/google", { credencial, convite: convite || undefined, aceiteTermos: true });
    salvarSessao(data);
    return data;
  }

  // A conta só entra depois de confirmar o email: devolve { email, emailEnviado }
  // convite: código do link de convite que trouxe a pessoa (opcional)
  async function register(nome, email, senha, convite, aceiteTermos) {
    const { data } = await api.post("/auth/register", { nome, email, senha, convite: convite || undefined, aceiteTermos });
    return data;
  }

  async function esqueciSenha(email) {
    await api.post("/auth/esqueci-senha", { email });
  }

  async function redefinirSenha(token, senha) {
    const { data } = await api.post("/auth/redefinir-senha", { token, senha });
    salvarSessao(data);
  }

  async function confirmarEmail(token, senha) {
    const { data } = await api.post("/auth/confirmar-email", { token, senha });
    salvarSessao(data);
  }

  async function reenviarConfirmacao(email, convite) {
    await api.post("/auth/reenviar-confirmacao", { email, convite: convite || undefined });
  }

  // Trocar a senha: os outros aparelhos saem e este recebe um token novo
  async function trocarSenha(senhaAtual, novaSenha) {
    const { data } = await api.put("/me/senha", { senhaAtual, novaSenha });
    salvarSessao(data);
  }

  // Depois de editar a conta (nome)
  function atualizarUsuario(dados) {
    const novo = { ...user, ...dados };
    localStorage.setItem("user", JSON.stringify(novo));
    setUser(novo);
  }

  function logout() {
    // Este aparelho para de receber notificações da conta
    void desligarPush(localStorage.getItem("token"));
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, login, entrarComGoogle, register, confirmarEmail, reenviarConfirmacao, esqueciSenha, redefinirSenha, trocarSenha, atualizarUsuario, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
