import { useEffect, useRef, useState } from "react";
import api, { mensagemErro } from "../api/api";
import { enviarFotoEvento } from "../utils/comprovantes";
import { useAviso } from "./Aviso";
import EventoAvatar from "./EventoAvatar";
import Folha from "./Folha";
import Icone from "./Icone";

const ICONES = ["🏖️", "🍖", "🍻", "🏠", "✈️", "🎉", "🎂", "⚽", "🏕️", "🛒", "🍕", "🎮", "🎵", "🚗", "💼", "❤️"];
const DESCRICAO_MAXIMA = 280;

// Dados do evento: nome, descrição e foto ou ícone. As pessoas entram por
// "Convidar pessoas" (link ou email), não por aqui.
// O conteúdo é montado só quando a folha abre: o estado sempre começa limpo.
function EventoFormConteudo({ modo, eventoId, onClose, onSuccess, onDelete }) {
  const avisar = useAviso();
  const entradaFoto = useRef(null);
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [icone, setIcone] = useState(null);
  const [fotoAtual, setFotoAtual] = useState(null); // fotoAtualizadaEm do evento salvo
  const [fotoNova, setFotoNova] = useState(null); // { arquivo, previa }
  const [tirarFoto, setTirarFoto] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (modo !== "edit" || !eventoId) return;
    api.get(`/eventos/${eventoId}`).then(({ data }) => {
      setNome(data.nome);
      setDescricao(data.descricao || "");
      setIcone(data.icone);
      setFotoAtual(data.fotoAtualizadaEm);
    });
  }, [modo, eventoId]);

  useEffect(() => () => fotoNova && URL.revokeObjectURL(fotoNova.previa), [fotoNova]);

  function escolherFoto(e) {
    const arquivo = e.target.files[0];
    e.target.value = "";
    if (!arquivo) return;
    if (!arquivo.type.startsWith("image/")) {
      avisar("Escolha uma imagem", "erro");
      return;
    }
    setFotoNova({ arquivo, previa: URL.createObjectURL(arquivo) });
    setTirarFoto(false);
  }

  function escolherIcone(emoji) {
    setIcone(atual => (atual === emoji ? null : emoji));
  }

  const temFoto = Boolean(fotoNova) || (Boolean(fotoAtual) && !tirarFoto);

  async function salvar(e) {
    e.preventDefault();
    if (!nome.trim()) {
      avisar("Dê um nome ao evento", "erro");
      return;
    }

    setSalvando(true);
    try {
      const dados = { nome, descricao, icone: icone || "" };
      const id = modo === "create"
        ? (await api.post("/eventos", dados)).data.id
        : (await api.put(`/eventos/${eventoId}`, dados), eventoId);

      if (fotoNova) {
        try {
          await enviarFotoEvento(id, fotoNova.arquivo);
        } catch (err) {
          avisar(mensagemErro(err, `Evento salvo, mas a foto falhou: ${err.message}`), "erro");
        }
      } else if (tirarFoto) {
        await api.delete(`/eventos/${id}/foto`);
      }

      avisar(modo === "create" ? "Evento criado" : "Evento salvo");
      onSuccess(id, modo);
      onClose();
    } catch (err) {
      avisar(mensagemErro(err, "Não foi possível salvar o evento"), "erro");
    } finally {
      setSalvando(false);
    }
  }

  async function excluirEvento() {
    if (!window.confirm("Excluir o evento? Gastos e pagamentos serão apagados.")) return;
    try {
      await api.delete(`/eventos/${eventoId}`);
      avisar("Evento excluído");
      onDelete?.();
    } catch (err) {
      avisar(mensagemErro(err), "erro");
    }
  }

  const previa = { id: eventoId, nome, icone, fotoAtualizadaEm: tirarFoto ? null : fotoAtual };

  return (
    <Folha titulo={modo === "create" ? "Novo evento" : "Editar evento"} onClose={onClose}>
      <form onSubmit={salvar}>
        <div className="evento-foto-editar">
          <button
            type="button"
            className="evento-foto-botao"
            onClick={() => entradaFoto.current?.click()}
            aria-label={temFoto ? "Trocar foto" : "Colocar foto"}
          >
            <EventoAvatar evento={previa} tamanho="grande" previa={fotoNova?.previa} />
            <span className="evento-foto-camera"><Icone nome="camera" tamanho={16} /></span>
          </button>
          <div className="evento-foto-acoes">
            <button type="button" className="btn btn-pequeno btn-cinza" onClick={() => entradaFoto.current?.click()}>
              {temFoto ? "Trocar foto" : "Colocar foto"}
            </button>
            {temFoto && (
              <button
                type="button"
                className="btn-texto perigo"
                onClick={() => {
                  setFotoNova(null);
                  setTirarFoto(true);
                }}
              >
                Tirar foto
              </button>
            )}
          </div>
          <input ref={entradaFoto} type="file" accept="image/*" hidden onChange={escolherFoto} />
        </div>

        <label className="campo">
          <span>Nome do evento</span>
          <input
            value={nome}
            onChange={e => setNome(e.target.value)}
            placeholder="Ex.: Praia em janeiro"
            maxLength={80}
          />
        </label>

        <label className="campo">
          <span>Descrição (opcional)</span>
          <textarea
            value={descricao}
            onChange={e => setDescricao(e.target.value.slice(0, DESCRICAO_MAXIMA))}
            placeholder="Ex.: Casa alugada de 10 a 15/01. Mercado e gasolina a gente divide aqui."
            rows={3}
          />
          <small className="suave contador">{descricao.length}/{DESCRICAO_MAXIMA}</small>
        </label>

        <fieldset className="icones">
          <legend>{temFoto ? "Ícone (aparece quando não há foto)" : "Ícone"}</legend>
          <div className="icones-grade">
            {ICONES.map(emoji => (
              <button
                key={emoji}
                type="button"
                className="icone-opcao"
                aria-pressed={icone === emoji}
                aria-label={`Ícone ${emoji}`}
                onClick={() => escolherIcone(emoji)}
              >
                {emoji}
              </button>
            ))}
          </div>
        </fieldset>

        {modo === "create" && (
          <p className="suave pequeno" style={{ marginTop: 14 }}>
            Depois de criar, chame a galera pelo link ou pelo email em Convidar pessoas.
          </p>
        )}

        <button type="submit" className="btn btn-largo" style={{ marginTop: 18 }} disabled={salvando}>
          {salvando ? "Salvando…" : modo === "create" ? "Criar evento" : "Salvar evento"}
        </button>
      </form>

      {modo === "edit" && (
        <button
          type="button"
          className="btn-texto perigo"
          style={{ width: "100%", justifyContent: "center", marginTop: 8 }}
          onClick={excluirEvento}
        >
          Excluir evento
        </button>
      )}
    </Folha>
  );
}

export default function EventoFormModal({ aberto, modo, eventoId, onClose, onSuccess, onDelete }) {
  if (!aberto) return null;
  // key: troca de evento/modo => componente novo, estado limpo
  return (
    <EventoFormConteudo
      key={`${modo}-${eventoId}`}
      modo={modo}
      eventoId={eventoId}
      onClose={onClose}
      onSuccess={onSuccess}
      onDelete={onDelete}
    />
  );
}
