import { useContext, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AuthContext } from "../contexts/AuthContext";
import { mensagemErro } from "../api/api";

// Aberta pelo link do email "Esqueci minha senha". Salva e já entra.
export default function RedefinirSenha() {
  const { redefinirSenha } = useContext(AuthContext);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token");

  const [senha, setSenha] = useState("");
  const [repetir, setRepetir] = useState("");
  const [erro, setErro] = useState("");
  const [linkInvalido, setLinkInvalido] = useState(!token);
  const [enviando, setEnviando] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setErro("");
    if (senha !== repetir) {
      setErro("As senhas não são iguais");
      return;
    }
    setEnviando(true);
    try {
      await redefinirSenha(token, senha);
      navigate("/eventos", { replace: true });
    } catch (err) {
      if (err?.response?.data?.codigo === "token_invalido") setLinkInvalido(true);
      setErro(mensagemErro(err));
    } finally {
      setEnviando(false);
    }
  }

  if (linkInvalido) {
    return (
      <main className="pagina entrada">
        <span className="marca">rachoo</span>
        <h1 className="entrada-lema">Link inválido</h1>
        <p className="entrada-texto">
          {erro || "Este link está incompleto."} Os links valem por 1 hora e só funcionam uma vez.
        </p>
        <Link to="/login" className="btn btn-largo">Ir para o login</Link>
      </main>
    );
  }

  return (
    <main className="pagina entrada">
      <span className="marca">rachoo</span>
      <h1 className="entrada-lema">Nova senha</h1>
      <form onSubmit={handleSubmit}>
        <label className="campo">
          <span>Nova senha</span>
          <input
            type="password"
            value={senha}
            onChange={e => setSenha(e.target.value)}
            autoComplete="new-password"
            minLength={6}
            autoFocus
            required
          />
        </label>
        <label className="campo">
          <span>Repita a senha</span>
          <input
            type="password"
            value={repetir}
            onChange={e => setRepetir(e.target.value)}
            autoComplete="new-password"
            minLength={6}
            required
          />
        </label>
        {erro && <p className="erro" role="alert">{erro}</p>}
        <button type="submit" className="btn btn-largo" disabled={enviando}>
          Salvar e entrar
        </button>
      </form>
    </main>
  );
}
