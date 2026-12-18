import { useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { mensagemErro } from "../api/api";
import { AuthContext } from "../contexts/AuthContext";
import { useAviso } from "../components/Aviso";
import BarraTopo from "../components/BarraTopo";
import Avatar from "../components/Avatar";
import Icone from "../components/Icone";
import { SeletorTema } from "../components/MenuLateral";

export default function Conta() {
  const { user, atualizarUsuario, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const avisar = useAviso();

  const [nome, setNome] = useState(user?.nome || "");
  const [salvandoNome, setSalvandoNome] = useState(false);
  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [salvandoSenha, setSalvandoSenha] = useState(false);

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
      await api.put("/me/senha", { senhaAtual, novaSenha });
      setSenhaAtual("");
      setNovaSenha("");
      avisar("Senha trocada");
    } catch (err) {
      avisar(mensagemErro(err), "erro");
    } finally {
      setSalvandoSenha(false);
    }
  }

  function sair() {
    logout();
    navigate("/login");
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
          <label className="campo">
            <span>Senha atual</span>
            <input type="password" value={senhaAtual} onChange={e => setSenhaAtual(e.target.value)} autoComplete="current-password" />
          </label>
          <label className="campo">
            <span>Nova senha</span>
            <input
              type="password"
              value={novaSenha}
              onChange={e => setNovaSenha(e.target.value)}
              autoComplete="new-password"
              placeholder="Pelo menos 6 caracteres"
            />
          </label>
          <button className="btn btn-largo btn-cinza" disabled={salvandoSenha || !senhaAtual || novaSenha.length < 6}>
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
      </main>
    </>
  );
}
