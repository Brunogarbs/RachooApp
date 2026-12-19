import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { AvisoProvider } from "./components/Aviso";

// Páginas públicas (pré-renderizadas no build): vêm no pacote principal
import Apresentacao from "./pages/Apresentacao";
import { Privacidade, Termos } from "./pages/Legal";
import ProtectedRoute from "./components/ProtectedRoute";
import Acordando from "./components/Acordando";
import TemaFlutuante from "./components/TemaFlutuante";

// O resto do app carrega sob demanda: a página inicial fica leve
const Login = lazy(() => import("./pages/Login"));
const ConfirmarEmail = lazy(() => import("./pages/ConfirmarEmail"));
const RedefinirSenha = lazy(() => import("./pages/RedefinirSenha"));
const Convite = lazy(() => import("./pages/Convite"));
const Eventos = lazy(() => import("./pages/Eventos"));
const EventoDashboard = lazy(() => import("./pages/EventoDashboard"));
const Conta = lazy(() => import("./pages/Conta"));
const MeusDados = lazy(() => import("./pages/MeusDados"));
const ComoFunciona = lazy(() => import("./pages/ComoFunciona"));

// Rotas sem o roteador: o site usa BrowserRouter; a pré-renderização, StaticRouter
export function Rotas() {
  return (
    <AuthProvider>
      <AvisoProvider>
        <Acordando />
        <TemaFlutuante />
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<Apresentacao />} />
            <Route path="/login" element={<Login />} />
            <Route path="/confirmar-email" element={<ConfirmarEmail />} />
            <Route path="/redefinir-senha" element={<RedefinirSenha />} />
            <Route path="/convite/:codigo" element={<Convite />} />
            <Route path="/eventos" element={<ProtectedRoute><Eventos /></ProtectedRoute>} />
            <Route path="/eventos/:id" element={<ProtectedRoute><EventoDashboard /></ProtectedRoute>} />
            <Route path="/eventos/:id/meus-dados" element={<ProtectedRoute><MeusDados /></ProtectedRoute>} />
            <Route path="/conta" element={<ProtectedRoute><Conta /></ProtectedRoute>} />
            <Route path="/como-funciona" element={<ProtectedRoute><ComoFunciona /></ProtectedRoute>} />
            <Route path="/termos" element={<Termos />} />
            <Route path="/privacidade" element={<Privacidade />} />
            <Route path="*" element={<Navigate to="/eventos" replace />} />
          </Routes>
        </Suspense>
      </AvisoProvider>
    </AuthProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Rotas />
    </BrowserRouter>
  );
}
