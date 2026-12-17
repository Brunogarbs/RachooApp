import { useState, useContext } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { AuthContext } from "../contexts/AuthContext";
import { mensagemErro } from "../api/api";

export default function Login() {
  const { login, register } = useContext(AuthContext);
  const navigate = useNavigate();

  const [modo, setModo] = useState("login"); // "login" | "cadastro"
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  // Já logado: não mostra a tela de login
  if (localStorage.getItem("token")) {
    return <Navigate to="/eventos" replace />;
  }

  const cadastro = modo === "cadastro";

  async function handleSubmit(e) {
    e.preventDefault();
    setErro("");
    setEnviando(true);

    try {
      if (cadastro) {
        await register(nome, email, senha);
      } else {
        await login(email, senha);
      }
      navigate("/eventos");
    } catch (err) {
      setErro(mensagemErro(err));
    } finally {
      setEnviando(false);
    }
  }

  function alternarModo() {
    setModo(cadastro ? "login" : "cadastro");
    setErro("");
  }

  return (
    <main className="pagina entrada">
      <span className="marca">rachoo</span>
      <p className="entrada-lema">Racha a conta. Acerta no PIX.</p>

      <form onSubmit={handleSubmit}>
        {cadastro && (
          <label className="campo">
            <span>Seu nome</span>
            <input value={nome} onChange={e => setNome(e.target.value)} autoComplete="name" required />
          </label>
        )}

        <label className="campo">
          <span>Email</span>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            autoComplete="email"
            inputMode="email"
            required
          />
        </label>

        <label className="campo">
          <span>Senha</span>
          <input
            type="password"
            value={senha}
            onChange={e => setSenha(e.target.value)}
            autoComplete={cadastro ? "new-password" : "current-password"}
            minLength={cadastro ? 6 : undefined}
            required
          />
        </label>

        {erro && <p className="erro" role="alert">{erro}</p>}

        <button type="submit" className="btn btn-largo" disabled={enviando}>
          {cadastro ? "Criar conta" : "Entrar"}
        </button>
      </form>

      <p className="suave pequeno" style={{ marginTop: 16, textAlign: "center" }}>
        {cadastro ? "Já tem conta?" : "Primeira vez por aqui?"}{" "}
        <button type="button" className="btn-texto" onClick={alternarModo}>
          {cadastro ? "Entrar" : "Criar conta"}
        </button>
      </p>
    </main>
  );
}
