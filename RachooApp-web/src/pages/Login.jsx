import { useState, useContext, useEffect } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { AuthContext } from "../contexts/AuthContext";
import { mensagemErro } from "../api/api";
import ReenviarConfirmacao from "../components/ReenviarConfirmacao";

export default function Login() {
  const { login, register } = useContext(AuthContext);
  const navigate = useNavigate();

  const [modo, setModo] = useState("login"); // "login" | "cadastro" | "confira"
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [demorando, setDemorando] = useState(false);
  // Login recusado porque o email ainda não foi confirmado
  const [naoConfirmado, setNaoConfirmado] = useState(false);
  // Resposta do cadastro: { email, emailEnviado }
  const [cadastrado, setCadastrado] = useState(null);

  // No plano grátis do Render a API "dorme" e leva ~1 min para acordar
  useEffect(() => {
    if (!enviando) return;
    const timer = setTimeout(() => setDemorando(true), 4000);
    return () => {
      clearTimeout(timer);
      setDemorando(false);
    };
  }, [enviando]);

  // Já logado: não mostra a tela de login
  if (localStorage.getItem("token")) {
    return <Navigate to="/eventos" replace />;
  }

  const cadastro = modo === "cadastro";

  async function handleSubmit(e) {
    e.preventDefault();
    setErro("");
    setNaoConfirmado(false);
    setEnviando(true);

    try {
      if (cadastro) {
        setCadastrado(await register(nome, email, senha));
        setSenha("");
        setModo("confira");
      } else {
        await login(email, senha);
        navigate("/eventos");
      }
    } catch (err) {
      setErro(mensagemErro(err));
      setNaoConfirmado(err?.response?.data?.codigo === "email_nao_confirmado");
    } finally {
      setEnviando(false);
    }
  }

  function alternarModo() {
    setModo(cadastro ? "login" : "cadastro");
    setErro("");
    setNaoConfirmado(false);
  }

  if (modo === "confira") {
    return (
      <main className="pagina entrada">
        <span className="marca">rachoo</span>
        <h1 className="entrada-lema">Confira seu email</h1>
        {cadastrado?.emailEnviado === false ? (
          <p className="entrada-texto">
            Sua conta foi criada, mas não conseguimos enviar o email para <strong>{cadastrado.email}</strong> agora.
            Tente reenviar daqui a pouco.
          </p>
        ) : (
          <p className="entrada-texto">
            Enviamos um link para <strong>{cadastrado?.email}</strong>. Abra o email e toque em
            {" "}<strong>Confirmar meu email</strong> para ativar sua conta.
          </p>
        )}
        <ReenviarConfirmacao email={cadastrado?.email} esperarAntes={cadastrado?.emailEnviado !== false} />
        <p className="suave pequeno" style={{ marginTop: 16, textAlign: "center" }}>
          Já confirmou?{" "}
          <button type="button" className="btn-texto" onClick={() => setModo("login")}>
            Entrar
          </button>
        </p>
      </main>
    );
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
        {demorando && (
          <p className="suave pequeno" role="status" style={{ marginBottom: 14 }}>
            Acordando o servidor. Na primeira vez do dia isso pode levar até um minuto.
          </p>
        )}

        <button type="submit" className="btn btn-largo" disabled={enviando}>
          {cadastro ? "Criar conta" : "Entrar"}
        </button>
      </form>

      {naoConfirmado && <ReenviarConfirmacao email={email} esperarAntes={false} />}

      <p className="suave pequeno" style={{ marginTop: 16, textAlign: "center" }}>
        {cadastro ? "Já tem conta?" : "Primeira vez por aqui?"}{" "}
        <button type="button" className="btn-texto" onClick={alternarModo}>
          {cadastro ? "Entrar" : "Criar conta"}
        </button>
      </p>
    </main>
  );
}
