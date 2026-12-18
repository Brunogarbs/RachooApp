import { useContext, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { mensagemErro } from "../api/api";
import { AuthContext } from "../contexts/AuthContext";
import { useAviso } from "../components/Aviso";
import BarraTopo from "../components/BarraTopo";
import Avatar from "../components/Avatar";
import Icone from "../components/Icone";
import { SeletorTema } from "../components/MenuLateral";
import Folha from "../components/Folha";
import { CampoSenha, CamposSenhaNova } from "../components/CampoSenha";
import { senhaValida } from "../utils/senha";
import BotaoGoogle from "../components/BotaoGoogle";
import AppNotificacoes from "../components/AppNotificacoes";
import MinhaChavePix from "../components/MinhaChavePix";
import AvisoSpam from "../components/AvisoSpam";

export default function Conta() {
  const { user, atualizarUsuario, trocarSenha: trocarMinhaSenha, esqueciSenha, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const avisar = useAviso();

  const [nome, setNome] = useState(user?.nome || "");
  const [salvandoNome, setSalvandoNome] = useState(false);
  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [repetirSenha, setRepetirSenha] = useState("");
  const [salvandoSenha, setSalvandoSenha] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [senhaExcluir, setSenhaExcluir] = useState("");
  const [confirmaExcluir, setConfirmaExcluir] = useState(false);
  const [apagando, setApagando] = useState(false);
  // { temSenha, temGoogle }: quem entra só pelo Google não tem senha
  const [acesso, setAcesso] = useState(null);
  const [credencialGoogle, setCredencialGoogle] = useState(null);
  const [linkSenhaEnviado, setLinkSenhaEnviado] = useState(false);
  const [baixando, setBaixando] = useState(false);
  const semSenha = acesso?.temSenha === false;

  useEffect(() => {
    api.get("/me").then(({ data }) => setAcesso(data)).catch(() => {});
  }, []);

  async function criarSenha() {
    try {
      await esqueciSenha(user.email);
      setLinkSenhaEnviado(true);
    } catch (err) {
      avisar(mensagemErro(err), "erro");
    }
  }

  async function salvarNome(e) {
    e.preventDefault();
    setSalvandoNome(true);
    try {
      const { data } = await api.put("/me", { nome });
      atualizarUsuario({ nome: data.nome });
      avisar("Nome atualizado");
    } catch (err) {
      avisar(mensagemErro(err), "erro");
    } finally {
      setSalvandoNome(false);
    }
  }

  async function trocarSenha(e) {
    e.preventDefault();
    setSalvandoSenha(true);
    try {
      await trocarMinhaSenha(senhaAtual, novaSenha);
      setSenhaAtual("");
      setNovaSenha("");
      setRepetirSenha("");
      avisar("Senha trocada. Os outros aparelhos foram desconectados.");
    } catch (err) {
      avisar(mensagemErro(err), "erro");
    } finally {
      setSalvandoSenha(false);
    }
  }

  async function excluirConta(e) {
    e.preventDefault();
    setApagando(true);
    try {
      await api.delete("/me", { data: semSenha ? { credencialGoogle } : { senha: senhaExcluir } });
      logout();
      navigate("/login", { replace: true });
    } catch (err) {
      avisar(mensagemErro(err), "erro");
      setApagando(false);
    }
  }

  function sair() {
    logout();
    navigate("/login");
  }

  // Perdeu o celular ou entrou num computador dos outros
  async function baixarDados() {
    setBaixando(true);
    try {
      const { data } = await api.get("/me/dados", { responseType: "blob" });
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `rachooapp-meus-dados-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      avisar("Arquivo com seus dados baixado");
    } catch (err) {
      avisar(mensagemErro(err, "Não foi possível baixar seus dados"), "erro");
    } finally {
      setBaixando(false);
    }
  }

  async function sairDeTodos() {
    try {
      await api.post("/me/sair-de-todos");
    } catch (err) {
      return avisar(mensagemErro(err), "erro");
    }
    sair();
  }

  return (
    <>
      <BarraTopo />
      <main className="pagina">
        <div className="conta-cabeca">
          <Avatar nome={user?.nome} tamanho="enorme" />
          <h1>{user?.nome}</h1>
          <p className="suave">{user?.email}</p>
        </div>

        <h2 className="secao-titulo">Seus dados</h2>
        <form className="cartao cartao-form" onSubmit={salvarNome}>
          <label className="campo">
            <span>Nome</span>
            <input value={nome} onChange={e => setNome(e.target.value)} autoComplete="name" />
          </label>
          <label className="campo">
            <span>Email</span>
            <input value={user?.email || ""} disabled />
          </label>
          <button className="btn btn-largo" disabled={salvandoNome || !nome.trim() || nome.trim() === user?.nome}>
            {salvandoNome ? "Salvando…" : "Salvar nome"}
          </button>
        </form>

        <MinhaChavePix conta={acesso} />

        <h2 className="secao-titulo">Senha</h2>
        {semSenha ? (
          <div className="cartao cartao-form">
            <p className="entrada-texto" style={{ margin: "0 0 14px" }}>
              Você entra com o Google. Se quiser entrar também com email e senha, crie uma senha:
              mandamos um link para <strong>{user?.email}</strong>.
            </p>
            {linkSenhaEnviado ? (
              <>
                <p className="suave pequeno" role="status">Link enviado para {user?.email}. Ele vale por 1 hora.</p>
                <AvisoSpam />
              </>
            ) : (
              <button type="button" className="btn btn-largo btn-cinza" onClick={criarSenha}>
                <Icone nome="cadeado" tamanho={18} />
                Criar senha
              </button>
            )}
          </div>
        ) : (
        <form className="cartao cartao-form" onSubmit={trocarSenha}>
          <CampoSenha rotulo="Senha atual" valor={senhaAtual} onChange={setSenhaAtual} />
          <CamposSenhaNova
            senha={novaSenha}
            onSenha={setNovaSenha}
            repetir={repetirSenha}
            onRepetir={setRepetirSenha}
            rotulo="Nova senha"
          />
          <button className="btn btn-largo btn-cinza" disabled={salvandoSenha || !senhaAtual || !senhaValida(novaSenha) || novaSenha !== repetirSenha}>
            <Icone nome="cadeado" tamanho={18} />
            {salvandoSenha ? "Trocando…" : "Trocar senha"}
          </button>
        </form>
        )}

        <h2 className="secao-titulo">App e notificações</h2>
        <AppNotificacoes />

        <h2 className="secao-titulo">Aparência</h2>
        <div className="cartao cartao-form">
          <SeletorTema />
        </div>

        <h2 className="secao-titulo">Privacidade</h2>
        <ul className="cartao lista-agrupada">
          <li className="linha">
            <button type="button" className="linha-botao" onClick={baixarDados} disabled={baixando}>
              <span className="atalho-icone"><Icone nome="baixar" /></span>
              <span className="item-corpo">
                <span className="item-titulo">{baixando ? "Preparando…" : "Baixar meus dados"}</span>
                <span className="suave pequeno linha-sub">Arquivo com os dados da sua conta no Rachoo App</span>
              </span>
            </button>
          </li>
          <li className="linha">
            <Link to="/privacidade" className="linha-botao">
              <span className="atalho-icone"><Icone nome="cadeado" /></span>
              <span className="item-corpo item-titulo">Política de privacidade</span>
              <Icone nome="chevron" tamanho={16} className="cartao-seta" />
            </Link>
          </li>
          <li className="linha">
            <Link to="/termos" className="linha-botao">
              <span className="atalho-icone"><Icone nome="documento" /></span>
              <span className="item-corpo item-titulo">Termos de uso</span>
              <Icone nome="chevron" tamanho={16} className="cartao-seta" />
            </Link>
          </li>
        </ul>

        <button type="button" className="btn btn-largo btn-cinza perigo-texto" style={{ marginTop: 28 }} onClick={sair}>
          <Icone nome="sair" tamanho={18} />
          Sair da conta
        </button>

        <button type="button" className="btn-texto excluir-conta" onClick={sairDeTodos}>
          Sair de todos os aparelhos
        </button>

        <button type="button" className="btn-texto perigo excluir-conta" onClick={() => setExcluindo(true)}>
          Excluir minha conta
        </button>

        {excluindo && (
          <Folha titulo="Excluir conta" onClose={() => setExcluindo(false)}>
            <form onSubmit={excluirConta}>
              <p className="entrada-texto">
                Esta ação não pode ser desfeita. Os <strong>eventos que você organiza</strong> serão apagados,
                com gastos, pagamentos e comprovantes. Nos eventos dos outros, você continua na conta deles,
                só que sem acesso.
              </p>
              {semSenha ? (
                credencialGoogle ? (
                  <p className="aviso-google-ok" role="status"><Icone nome="certo" tamanho={16} /> Conta Google confirmada</p>
                ) : (
                  <>
                    <p className="suave pequeno" style={{ margin: "0 0 10px" }}>Confirme que é você entrando com o Google:</p>
                    <BotaoGoogle onCredencial={setCredencialGoogle} texto="continue_with" />
                  </>
                )
              ) : (
                <CampoSenha rotulo="Digite sua senha para confirmar" valor={senhaExcluir} onChange={setSenhaExcluir} autoFocus />
              )}
              <label className="opcao pequeno" style={{ marginBottom: 16 }}>
                <input type="checkbox" checked={confirmaExcluir} onChange={e => setConfirmaExcluir(e.target.checked)} />
                <span>Entendi que vou perder o acesso e os eventos que organizo</span>
              </label>
              <button className="btn btn-largo btn-perigo" disabled={apagando || !(semSenha ? credencialGoogle : senhaExcluir) || !confirmaExcluir}>
                {apagando ? "Excluindo…" : "Excluir conta para sempre"}
              </button>
            </form>
          </Folha>
        )}
      </main>
    </>
  );
}
