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

  async function handleSubmit(e) {
    e.preventDefault();
    setErro("");
    setEnviando(true);

    try {
      if (modo === "login") {
        await login(email, senha);
      } else {
        await register(nome, email, senha);
      }
      navigate("/eventos");
    } catch (err) {
      setErro(mensagemErro(err));
    } finally {
      setEnviando(false);
    }
  }

  function alternarModo() {
    setModo(modo === "login" ? "cadastro" : "login");
    setErro("");
  }

  return (
    <form onSubmit={handleSubmit}>
      <h1>RachooApp</h1>
      <h3>{modo === "login" ? "Entrar" : "Criar conta"}</h3>

      {modo === "cadastro" && (
        <input
          placeholder="Nome"
          value={nome}
          onChange={e => setNome(e.target.value)}
          required
        />
      )}

      <input
        type="email"
        placeholder="Email"
        value={email}
        onChange={e => setEmail(e.target.value)}
        required
      />

      <input
        type="password"
        placeholder="Senha"
        value={senha}
        onChange={e => setSenha(e.target.value)}
        minLength={modo === "cadastro" ? 6 : undefined}
        required
      />

      {erro && <p style={{ color: "red" }}>{erro}</p>}

      <button type="submit" disabled={enviando}>
        {modo === "login" ? "Entrar" : "Cadastrar"}
      </button>

      <p>
        <button type="button" onClick={alternarModo}>
          {modo === "login" ? "Não tem conta? Cadastre-se" : "Já tem conta? Entrar"}
        </button>
      </p>
    </form>
  );
}
