import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { AvisoProvider } from "./components/Aviso";

import Login from "./pages/Login";
import ConfirmarEmail from "./pages/ConfirmarEmail";
import RedefinirSenha from "./pages/RedefinirSenha";
import Convite from "./pages/Convite";
import Eventos from "./pages/Eventos";
import EventoDashboard from "./pages/EventoDashboard";
import ProtectedRoute from "./components/ProtectedRoute";
import Acordando from "./components/Acordando";

export default function App() {
  return (
    <AuthProvider>
      <AvisoProvider>
        <Acordando />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Navigate to="/eventos" replace />} />
            <Route path="/login" element={<Login />} />
            <Route path="/confirmar-email" element={<ConfirmarEmail />} />
            <Route path="/redefinir-senha" element={<RedefinirSenha />} />
            <Route path="/convite/:codigo" element={<Convite />} />
            <Route path="/eventos" element={<ProtectedRoute><Eventos /></ProtectedRoute>} />
            <Route path="/eventos/:id" element={<ProtectedRoute><EventoDashboard /></ProtectedRoute>} />
            <Route path="*" element={<Navigate to="/eventos" replace />} />
          </Routes>
        </BrowserRouter>
      </AvisoProvider>
    </AuthProvider>
  );
}
