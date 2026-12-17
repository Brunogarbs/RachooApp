import { createContext, useState } from "react";
import api from "../api/api";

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

  // A conta só entra depois de confirmar o email: devolve { email, emailEnviado }
  async function register(nome, email, senha) {
    const { data } = await api.post("/auth/register", { nome, email, senha });
    return data;
  }

  async function confirmarEmail(token, senha) {
    const { data } = await api.post("/auth/confirmar-email", { token, senha });
    salvarSessao(data);
  }

  async function reenviarConfirmacao(email) {
    await api.post("/auth/reenviar-confirmacao", { email });
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, login, register, confirmarEmail, reenviarConfirmacao, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
