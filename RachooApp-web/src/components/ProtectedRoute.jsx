import { Navigate, useLocation } from "react-router-dom";

// Sem login: vai para o login e volta para cá depois (ex.: link do email)
export default function ProtectedRoute({ children }) {
  const token = localStorage.getItem("token");
  const { pathname } = useLocation();
  if (token) return children;
  const voltar = pathname !== "/eventos" ? `?voltar=${encodeURIComponent(pathname)}` : "";
  return <Navigate to={`/login${voltar}`} replace />;
}
