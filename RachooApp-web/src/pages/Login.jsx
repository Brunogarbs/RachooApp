import { useState, useContext, useCallback } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { AuthContext } from "../contexts/AuthContext";
import { mensagemErro } from "../api/api";
import ReenviarConfirmacao from "../components/ReenviarConfirmacao";
import { codigoDoVoltar, destinoSeguro } from "../utils/voltar";
import { CampoSenha, CamposSenhaNova } from "../components/CampoSenha";
import { senhaValida } from "../utils/senha";
import BotaoGoogle from "../components/BotaoGoogle";
import { googleDisponivel } from "../utils/google";

export default function Login() {
  const { login, entrarComGoogle, register, esqueciSenha } = useContext(AuthContext);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // ?voltar=/convite/abc: depois de entrar, volta para o convite
  const voltar = destinoSeguro(params.get("voltar"));
  const convite = codigoDoVoltar(voltar);

  // "login" | "cadastro" | "confira" | "esqueci" | "esqueci-enviado"
  const [modo, setModo] = useState(params.get("modo") === "cadastro" ? "cadastro" : "login");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState(params.get("email") || "");
  const [senha, setSenha] = useState("");
  const [repetir, setRepetir] = useState("");
  const [aceite, setAceite] = useState(false);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  // Login recusado porque o email ainda não foi confirmado
  const [naoConfirmado, setNaoConfirmado] = useState(false);
  // Resposta do cadastro: { email, emailEnviado }
  const [cadastrado, setCadastrado] = useState(null);

  // Entrando pelo Google: o próprio comGoogle decide para onde ir
  const [saindo, setSaindo] = useState(false);

  const comGoogle = useCallback(async credencial => {
    setErro("");
    setEnviando(true);
    setSaindo(true);
    try {
      await entrarComGoogle(credencial, convite);
      // Veio de um convite: volta para ele (e de lá para "meus dados")
      navigate(convite ? `/convite/${encodeURIComponent(convite)}?novo=1` : voltar || "/eventos", { replace: true });
    } catch (err) {
      setErro(mensagemErro(err));
      setEnviando(false);
      setSaindo(false);
    }
  }, [entrarComGoogle, convite, voltar, navigate]);

  // Já logado: não mostra a tela de login
  if (localStorage.getItem("token")) {
    if (saindo) return null;
    return <Navigate to={voltar || "/eventos"} replace />;
  }

  const cadastro = modo === "cadastro";

  function irPara(novo) {
    setModo(novo);
    setErro("");
    setNaoConfirmado(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErro("");
    setNaoConfirmado(false);
    setEnviando(true);

    try {
      if (modo === "esqueci") {
        await esqueciSenha(email);
        setModo("esqueci-enviado");
      } else if (cadastro) {
        if (!senhaValida(senha)) throw new Error("A senha precisa de 8 caracteres ou mais, com maiúscula, minúscula, número e caractere especial");
        if (senha !== repetir) throw new Error("As senhas não são iguais");
        setCadastrado(await register(nome, email, senha, convite, aceite));
        setSenha("");
        setRepetir("");
        setModo("confira");
      } else {
        await login(email, senha);
        navigate(voltar || "/eventos");
      }
    } catch (err) {
      setErro(err.response ? mensagemErro(err) : err.message);
      setNaoConfirmado(err?.response?.data?.codigo === "email_nao_confirmado");
    } finally {
      setEnviando(false);
    }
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
        <ReenviarConfirmacao
          email={cadastrado?.email}
          convite={convite}
          esperarAntes={cadastrado?.emailEnviado !== false}
        />
        <p className="suave pequeno" style={{ marginTop: 16, textAlign: "center" }}>
          Já confirmou?{" "}
          <button type="button" className="btn-texto" onClick={() => irPara("login")}>
            Entrar
          </button>
        </p>
      </main>
    );
  }

  if (modo === "esqueci-enviado") {
    return (
      <main className="pagina entrada">
        <span className="marca">rachoo</span>
        <h1 className="entrada-lema">Confira seu email</h1>
        <p className="entrada-texto">
          Se houver uma conta com <strong>{email}</strong>, enviamos um link para criar uma nova senha.
          Ele vale por 1 hora. Olhe também no spam.
        </p>
        <button type="button" className="btn btn-largo" onClick={() => irPara("login")}>
          Voltar para o login
        </button>
      </main>
    );
  }

  if (modo === "esqueci") {
    return (
      <main className="pagina entrada">
        <span className="marca">rachoo</span>
        <h1 className="entrada-lema">Esqueci minha senha</h1>
        <p className="entrada-texto">Digite o email da sua conta. Vamos mandar um link para você criar uma senha nova.</p>
        <form onSubmit={handleSubmit}>
          <label className="campo">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              autoComplete="email"
              inputMode="email"
              autoFocus
              required
            />
          </label>
          {erro && <p className="erro" role="alert">{erro}</p>}
          <button type="submit" className="btn btn-largo" disabled={enviando}>
            Enviar link
          </button>
        </form>
        <p className="suave pequeno" style={{ marginTop: 16, textAlign: "center" }}>
          Lembrou?{" "}
          <button type="button" className="btn-texto" onClick={() => irPara("login")}>
            Entrar
          </button>
        </p>
      </main>
    );
  }

  return (
    <main className="pagina entrada">
      <div className="entrada-marca">
        <span className="marca">rachoo</span>
        <span className="moeda moeda-lancada" aria-hidden="true">R$</span>
      </div>
      <p className="entrada-lema">
        {convite ? "Entre para participar do evento." : "Racha a conta. Acerta no PIX."}
      </p>

      {googleDisponivel && (
        <>
          <BotaoGoogle onCredencial={comGoogle} texto={cadastro ? "signup_with" : "continue_with"} />
          <p className="suave pequeno aceite-termos aceite-google">
            Ao continuar com o Google, você declara ter 18 anos ou mais e aceita os{" "}
            <Link to="/termos">Termos de uso</Link> e a <Link to="/privacidade">Política de privacidade</Link>.
          </p>
          <div className="divisor-ou"><span>ou com email</span></div>
        </>
      )}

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

        {cadastro ? (
          <CamposSenhaNova senha={senha} onSenha={setSenha} repetir={repetir} onRepetir={setRepetir} />
        ) : (
          <CampoSenha rotulo="Senha" valor={senha} onChange={setSenha} />
        )}

        {cadastro && (
          <label className="opcao pequeno aceite-caixa">
            <input type="checkbox" checked={aceite} onChange={e => setAceite(e.target.checked)} required />
            <span>
              Tenho 18 anos ou mais e aceito os <Link to="/termos">Termos de uso</Link> e a{" "}
              <Link to="/privacidade">Política de privacidade</Link>
            </span>
          </label>
        )}

        {erro && <p className="erro" role="alert">{erro}</p>}

        <button
          type="submit"
          className="btn btn-largo"
          disabled={enviando || (cadastro && (!senhaValida(senha) || senha !== repetir || !aceite))}
        >
          {cadastro ? "Criar conta" : "Entrar"}
        </button>
      </form>

      {!cadastro && (
        <button type="button" className="btn-texto esqueci" onClick={() => irPara("esqueci")}>
          Esqueci minha senha
        </button>
      )}

      {naoConfirmado && <ReenviarConfirmacao email={email} convite={convite} esperarAntes={false} />}

      <p className="suave pequeno" style={{ marginTop: 16, textAlign: "center" }}>
        {cadastro ? "Já tem conta?" : "Primeira vez por aqui?"}{" "}
        <button type="button" className="btn-texto" onClick={() => irPara(cadastro ? "login" : "cadastro")}>
          {cadastro ? "Entrar" : "Criar conta"}
        </button>
      </p>
      <p className="links-legais suave pequeno">
        <Link to="/termos">Termos de uso</Link>
        <Link to="/privacidade">Privacidade</Link>
      </p>
    </main>
  );
}
