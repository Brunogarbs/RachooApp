import { useEffect, useRef, useState } from "react";
import api, { mensagemErro } from "../api/api";
import { useAviso } from "./Aviso";
import Folha from "./Folha";
import Icone from "./Icone";

// Link de convite só de uma pessoa (ex.: Larissa). Quem abrir entra com a
// conta do Rachoo App (ou cria uma) e assume essa pessoa no evento, com tudo
// o que já está no nome dela. Vale uma vez.
export default function LinkPessoaFolha({ pessoa, nomeEvento, onClose, onMudou }) {
  const avisar = useAviso();
  const [token, setToken] = useState(pessoa.linkConvite);
  const [ocupado, setOcupado] = useState(false);
  const mudou = useRef(onMudou);
  mudou.current = onMudou;

  // Abriu sem link: já cria um
  useEffect(() => {
    if (token) return;
    let ativo = true;
    api.post(`/pessoas/${pessoa.id}/link-convite`)
      .then(({ data }) => {
        if (!ativo) return;
        setToken(data.token);
        mudou.current?.();
      })
      .catch(err => avisar(mensagemErro(err), "erro"));
    return () => { ativo = false; };
  }, [pessoa.id, token, avisar]);

  const link = token ? `${window.location.origin}/convite/${token}` : "";
  const mensagem = `Oi, ${pessoa.nome}! Te coloquei no "${nomeEvento}" no Rachoo App. Entra por este link para ver o que é seu:`;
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
      await navigator.share({ title: `Rachoo App: ${nomeEvento}`, text: mensagem, url: link });
    } catch {
      // cancelado pelo usuário: nada a fazer
    }
  }

  async function novoLink() {
    if (!window.confirm(`Gerar um link novo para ${pessoa.nome}? O atual para de funcionar.`)) return;
    setOcupado(true);
    try {
      const { data } = await api.post(`/pessoas/${pessoa.id}/link-convite`, { novo: true });
      setToken(data.token);
      onMudou?.();
      avisar("Link novo gerado");
    } catch (err) {
      avisar(mensagemErro(err), "erro");
    } finally {
      setOcupado(false);
    }
  }

  async function cancelar() {
    if (!window.confirm(`Cancelar o link de ${pessoa.nome}? Ele para de funcionar.`)) return;
    setOcupado(true);
    try {
      await api.delete(`/pessoas/${pessoa.id}/link-convite`);
      avisar("Link cancelado");
      onMudou?.();
      onClose();
    } catch (err) {
      avisar(mensagemErro(err), "erro");
      setOcupado(false);
    }
  }

  return (
    <Folha titulo={`Convite para ${pessoa.nome}`} onClose={onClose}>
      <p className="suave" style={{ marginBottom: 12 }}>
        Mande este link só para {pessoa.nome}. Quem entrar por ele assume tudo o que já está
        no nome de {pessoa.nome} neste evento: gastos, divisões e pagamentos. O link vale uma vez.
      </p>

      <div className="link-convite" aria-live="polite">
        {link || "Gerando link…"}
      </div>

      {podeCompartilhar && (
        <button type="button" className="btn btn-largo" onClick={compartilhar} disabled={!link}>
          <Icone nome="compartilhar" tamanho={18} />
          Compartilhar link
        </button>
      )}
      <a
        className={`btn btn-largo ${podeCompartilhar ? "btn-cinza" : ""}`}
        style={{ marginTop: podeCompartilhar ? 10 : 0 }}
        href={link ? `https://wa.me/?text=${encodeURIComponent(`${mensagem} ${link}`)}` : undefined}
        target="_blank"
        rel="noopener noreferrer"
        aria-disabled={!link}
      >
        Enviar pelo WhatsApp
      </a>
      <button type="button" className="btn btn-cinza btn-largo" style={{ marginTop: 10 }} onClick={copiar} disabled={!link}>
        <Icone nome="copiar" tamanho={18} />
        Copiar link
      </button>

      <div className="link-pessoa-acoes">
        <button type="button" className="btn-texto" onClick={novoLink} disabled={ocupado || !token}>
          Gerar link novo
        </button>
        <button type="button" className="btn-texto perigo-texto" onClick={cancelar} disabled={ocupado || !token}>
          Cancelar link
        </button>
      </div>
    </Folha>
  );
}
