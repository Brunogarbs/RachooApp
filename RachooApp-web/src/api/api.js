/* global __API_URL__ */
import axios from "axios";

const api = axios.create({
  // Definido no vite.config.js a partir de API_URL
  baseURL: __API_URL__
});

// Quantas requisições estão em andamento: o aviso de "acordando o servidor"
// aparece quando alguma demora (o plano grátis do Render dorme quando parado)
let pendentes = 0;
const ouvintes = new Set();
function mudarPendentes(delta) {
  pendentes = Math.max(0, pendentes + delta);
  ouvintes.forEach(fn => fn(pendentes));
}
export function ouvirPendentes(fn) {
  ouvintes.add(fn);
  return () => ouvintes.delete(fn);
}

api.interceptors.request.use(config => {
  mudarPendentes(1);
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Token expirado/inválido: limpa a sessão e volta para o login
api.interceptors.response.use(
  response => {
    mudarPendentes(-1);
    return response;
  },
  error => {
    mudarPendentes(-1);
    const ehLogin = error.config?.url?.startsWith("/auth/");
    if (error.response?.status === 401 && !ehLogin) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

// Extrai a mensagem de erro enviada pela API
export function mensagemErro(err, padrao = "Ocorreu um erro. Tente novamente.") {
  return err?.response?.data?.error || padrao;
}

export default api;
