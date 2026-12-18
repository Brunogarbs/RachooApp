import { useState } from "react";
import api, { mensagemErro } from "../api/api";
import { erroPessoa } from "../utils/pessoa";
import { formatarChavePix } from "../utils/pix";
import { useAviso } from "./Aviso";
import CamposPessoa from "./CamposPessoa";
import Folha from "./Folha";

// Organizador edita uma pessoa do evento (nome, email e PIX)
export default function PessoaFolha({ pessoa, onClose, onSalva }) {
  const avisar = useAviso();
  const [dados, setDados] = useState({
    nome: pessoa.nome,
    email: pessoa.email || "",
    pixTipo: pessoa.pixTipo || "",
    pixChave: formatarChavePix(pessoa.pixTipo, pessoa.pixChave) || ""
  });
  const [salvando, setSalvando] = useState(false);
  // A pessoa com conta usa o email da conta: não muda por aqui
  const emailFixo = Boolean(pessoa.temConta);

  async function salvar(e) {
    e.preventDefault();
    const erro = erroPessoa(dados);
    if (erro) {
      avisar(erro, "erro");
      return;
    }
    setSalvando(true);
    try {
      const corpo = { nome: dados.nome, pixTipo: dados.pixTipo, pixChave: dados.pixChave };
      if (!emailFixo) corpo.email = dados.email.trim().toLowerCase();
      await api.put(`/pessoas/${pessoa.id}`, corpo);
      avisar("Pessoa salva");
      onSalva();
    } catch (err) {
      avisar(mensagemErro(err), "erro");
      setSalvando(false);
    }
  }

  return (
    <Folha titulo={`Editar ${pessoa.nome}`} onClose={onClose}>
      <form onSubmit={salvar}>
        <CamposPessoa pessoa={dados} onChange={setDados} emailFixo={emailFixo} />
        {emailFixo && <p className="suave pequeno">O email é o da conta de {pessoa.nome} e não muda por aqui.</p>}
        <button className="btn btn-largo" style={{ marginTop: 16 }} disabled={salvando}>
          {salvando ? "Salvando…" : "Salvar"}
        </button>
      </form>
    </Folha>
  );
}
