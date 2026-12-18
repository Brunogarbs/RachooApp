import { useEffect, useState } from "react";
import api, { mensagemErro } from "../api/api";
import { useAviso } from "./Aviso";
import Folha from "./Folha";

// Link de convite do evento: copiar, compartilhar (WhatsApp etc.) ou trocar.
// Quem abre o link entra (ou cria conta) e escolhe quem é no evento.
export default function ConvidarFolha({ eventoId, nomeEvento, onClose, onAdicionarPorEmail }) {
  const avisar = useAviso();
  const [codigo, setCodigo] = useState(null);
  const [trocando, setTrocando] = useState(false);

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
        title: `rachoo: ${nomeEvento}`,
        text: `Entra no "${nomeEvento}" no rachoo para a gente dividir as contas:`,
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
        Mande o link no grupo. Quem abrir entra com a conta do rachoo (ou cria uma)
        e escolhe quem é no evento.
      </p>

      <div className="link-convite" aria-live="polite">
        {link || "Carregando…"}
      </div>

      {podeCompartilhar && (
        <button type="button" className="btn btn-largo" onClick={compartilhar} disabled={!link}>
          Compartilhar link
        </button>
      )}
      <button
        type="button"
        className={`btn btn-largo ${podeCompartilhar ? "btn-secundario" : ""}`}
        style={{ marginTop: 10 }}
        onClick={copiar}
        disabled={!link}
      >
        Copiar link
      </button>

      <div className="convite-email">
        <h3>Convidar por email</h3>
        <p className="suave pequeno">
          Adicione a pessoa com o email dela: quem já tem conta recebe o convite para o evento; quem não tem,
          um convite para se cadastrar.
        </p>
        <button type="button" className="btn btn-secundario btn-largo" onClick={onAdicionarPorEmail}>
          Adicionar pessoa por email
        </button>
      </div>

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
