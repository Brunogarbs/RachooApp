import { useContext, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AuthContext } from "../contexts/AuthContext";
import { mensagemErro } from "../api/api";

// Aberta pelo link do email. Pede a senha para só quem criou a conta
// poder ativá-la; com ela, já entra.
export default function ConfirmarEmail() {
  const { confirmarEmail } = useContext(AuthContext);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token");
  // Veio de um link de convite: depois de confirmar, volta para ele
  const convite = params.get("convite");

  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [linkInvalido, setLinkInvalido] = useState(!token);
  const [enviando, setEnviando] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    try {
      await confirmarEmail(token, senha);
      navigate(convite ? `/convite/${encodeURIComponent(convite)}` : "/eventos", { replace: true });
    } catch (err) {
      if (err?.response?.data?.codigo === "token_invalido") {
        setLinkInvalido(true);
      }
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
          {erro || "Este link de confirmação está incompleto. Entre com seu email e senha para pedir outro."}
        </p>
        <Link to="/login" className="btn btn-largo">Ir para o login</Link>
      </main>
    );
  }

  return (
    <main className="pagina entrada">
      <span className="marca">rachoo</span>
      <h1 className="entrada-lema">Confirmar email</h1>
      <p className="entrada-texto">Para ativar sua conta, digite a senha que você criou no cadastro.</p>

      <form onSubmit={handleSubmit}>
        <label className="campo">
          <span>Senha</span>
          <input
            type="password"
            value={senha}
            onChange={e => setSenha(e.target.value)}
            autoComplete="current-password"
            autoFocus
            required
          />
        </label>

        {erro && <p className="erro" role="alert">{erro}</p>}

        <button type="submit" className="btn btn-largo" disabled={enviando}>
          Confirmar e entrar
        </button>
      </form>

      <p className="suave pequeno" style={{ marginTop: 16, textAlign: "center" }}>
        Não foi você quem criou esta conta? Feche esta página: sem a senha, ela não é ativada.
      </p>
    </main>
  );
}
