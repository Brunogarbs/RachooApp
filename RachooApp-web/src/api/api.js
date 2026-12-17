import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:3333"
});

api.interceptors.request.use(config => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Token expirado/inválido: limpa a sessão e volta para o login
api.interceptors.response.use(
  response => response,
  error => {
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
