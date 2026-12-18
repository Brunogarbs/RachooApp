import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { AvisoProvider } from "./components/Aviso";

import Login from "./pages/Login";
import ConfirmarEmail from "./pages/ConfirmarEmail";
import RedefinirSenha from "./pages/RedefinirSenha";
import Convite from "./pages/Convite";
import Eventos from "./pages/Eventos";
import EventoDashboard from "./pages/EventoDashboard";
import Conta from "./pages/Conta";
import MeusDados from "./pages/MeusDados";
import ComoFunciona from "./pages/ComoFunciona";
import Apresentacao from "./pages/Apresentacao";
import { Privacidade, Termos } from "./pages/Legal";
import ProtectedRoute from "./components/ProtectedRoute";
import Acordando from "./components/Acordando";
import TemaFlutuante from "./components/TemaFlutuante";

export default function App() {
  return (
    <AuthProvider>
      <AvisoProvider>
        <Acordando />
        <BrowserRouter>
          <TemaFlutuante />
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
        </BrowserRouter>
      </AvisoProvider>
    </AuthProvider>
  );
}
