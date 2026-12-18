import { useEffect, useState } from "react";
import api, { mensagemErro } from "../api/api";
import { useAviso } from "./Aviso";
import Folha from "./Folha";
import Icone from "./Icone";
import CamposPessoa from "./CamposPessoa";
import { erroPessoa, pessoaVazia } from "../utils/pessoa";

// Tudo para chamar gente para o evento:
// - link de convite: copiar, compartilhar (WhatsApp etc.) ou trocar;
// - adicionar pessoa pelo nome (e email, opcional): com email, vai convite.
export default function ConvidarFolha({ eventoId, nomeEvento, onClose, onAdicionada, onLinkPessoa }) {
  const avisar = useAviso();
  const [codigo, setCodigo] = useState(null);
  const [trocando, setTrocando] = useState(false);
  const [novaPessoa, setNovaPessoa] = useState(pessoaVazia);
  const [adicionando, setAdicionando] = useState(false);
  // Última pessoa adicionada sem conta: dá para mandar o link só dela
  const [recente, setRecente] = useState(null);

  async function adicionar(e) {
    e.preventDefault();
    const erro = erroPessoa(novaPessoa);
    if (erro) {
      avisar(erro, "erro");
      return;
    }
    setAdicionando(true);
    try {
      const email = novaPessoa.email.trim().toLowerCase();
      const { data } = await api.post("/pessoas", { ...novaPessoa, email, eventoId });
      if (data.conviteEnviado === true) avisar(`${data.nome} adicionado. Convite enviado para ${email}: se não chegar, peça para olhar o spam`);
      else if (data.conviteEnviado === false) avisar("Pessoa adicionada, mas o email não saiu agora. Tente reenviar.", "erro");
      else avisar(`${data.nome} adicionado ao evento`);
      setNovaPessoa(pessoaVazia);
      setRecente(data.userId ? null : { id: data.id, nome: data.nome, linkConvite: null });
      onAdicionada?.();
    } catch (err) {
      avisar(mensagemErro(err), "erro");
    } finally {
      setAdicionando(false);
    }
  }

  useEffect(() => {
    api.get(`/eventos/${eventoId}`)
      .then(({ data }) => setCodigo(data.codigoConvite))
      .catch(err => avisar(mensagemErro(err), "erro"));
  }, [eventoId, avisar]);

  const link = codigo ? `${window.location.origin}/convite/${codigo}` : "";
  const podeCompartilhar = typeof navigator.share === "function";

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      avisar("Link copiado");
    } catch {
      avisar("Não deu para copiar. Segure no link para copiar.", "erro");
    }
  }

  async function compartilhar() {
    try {
      await navigator.share({
        title: `Rachoo App: ${nomeEvento}`,
        text: `Entra no "${nomeEvento}" no Rachoo App para a gente dividir as contas:`,
        url: link
      });
    } catch {
      // cancelado pelo usuário: nada a fazer
    }
  }

  async function novoLink() {
    if (!window.confirm("Gerar um link novo? O link atual para de funcionar.")) return;
    setTrocando(true);
    try {
      const { data } = await api.post(`/eventos/${eventoId}/convite/novo`);
      setCodigo(data.codigoConvite);
      avisar("Link novo gerado");
    } catch (err) {
      avisar(mensagemErro(err), "erro");
    } finally {
      setTrocando(false);
    }
  }

  return (
    <Folha titulo="Convidar pessoas" onClose={onClose}>
      <p className="suave" style={{ marginBottom: 12 }}>
        Mande o link no grupo. Quem abrir entra com a conta do Rachoo App (ou cria uma)
        e escolhe quem é no evento.
      </p>

      <div className="link-convite" aria-live="polite">
        {link || "Carregando…"}
      </div>

      {podeCompartilhar && (
        <button type="button" className="btn btn-largo" onClick={compartilhar} disabled={!link}>
          <Icone nome="convidar" tamanho={18} />
          Compartilhar link
        </button>
      )}
      <button
        type="button"
        className={`btn btn-largo ${podeCompartilhar ? "btn-cinza" : ""}`}
        style={{ marginTop: 10 }}
        onClick={copiar}
        disabled={!link}
      >
        <Icone nome="copiar" tamanho={18} />
        Copiar link
      </button>

      <form className="convite-email" onSubmit={adicionar}>
        <h3>Adicionar pessoa</h3>
        <p className="suave pequeno">
          Só o nome é obrigatório. Com email, quem já tem conta recebe o aviso do evento; quem não tem,
          um convite para se cadastrar.
        </p>
        <CamposPessoa pessoa={novaPessoa} onChange={setNovaPessoa} buscar />
        <button type="submit" className="btn btn-cinza btn-largo" disabled={adicionando}>
          <Icone nome="convidar" tamanho={18} />
          {adicionando ? "Adicionando…" : "Adicionar ao evento"}
        </button>
      </form>

      {recente && onLinkPessoa && (
        <div className="link-pessoa-sugestao">
          <p className="pequeno">Mande um link só para {recente.nome}: quem entrar por ele assume o que já está nesse nome.</p>
          <button type="button" className="btn btn-cinza btn-largo" onClick={() => onLinkPessoa(recente)}>
            <Icone nome="link" tamanho={18} />
            Link de convite para {recente.nome}
          </button>
        </div>
      )}

      <button
        type="button"
        className="btn-texto"
        style={{ width: "100%", justifyContent: "center", marginTop: 12 }}
        onClick={novoLink}
        disabled={trocando || !codigo}
      >
        Gerar link novo (desativa o atual)
      </button>
    </Folha>
  );
}
