import { useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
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

export default function Conta() {
  const { user, atualizarUsuario, trocarSenha: trocarMinhaSenha, logout } = useContext(AuthContext);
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
      await api.delete("/me", { data: { senha: senhaExcluir } });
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

        <h2 className="secao-titulo">Senha</h2>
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

        <h2 className="secao-titulo">Aparência</h2>
        <div className="cartao cartao-form">
          <SeletorTema />
        </div>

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
              <CampoSenha rotulo="Digite sua senha para confirmar" valor={senhaExcluir} onChange={setSenhaExcluir} autoFocus />
              <label className="opcao pequeno" style={{ marginBottom: 16 }}>
                <input type="checkbox" checked={confirmaExcluir} onChange={e => setConfirmaExcluir(e.target.checked)} />
                <span>Entendi que vou perder o acesso e os eventos que organizo</span>
              </label>
              <button className="btn btn-largo btn-perigo" disabled={apagando || !senhaExcluir || !confirmaExcluir}>
                {apagando ? "Excluindo…" : "Excluir conta para sempre"}
              </button>
            </form>
          </Folha>
        )}
      </main>
    </>
  );
}
