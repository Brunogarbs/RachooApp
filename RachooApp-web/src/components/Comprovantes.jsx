import { useEffect, useRef, useState } from "react";
import { mensagemErro } from "../api/api";
import { apagarComprovante, enderecoComprovante, enviarComprovante } from "../utils/comprovantes";
import { useAviso } from "./Aviso";
import Folha from "./Folha";
import Icone from "./Icone";

const ehPdf = c => c.tipo === "application/pdf";

function Miniatura({ comprovante, onAbrir }) {
  const [endereco, setEndereco] = useState(null);

  useEffect(() => {
    if (ehPdf(comprovante)) return;
    let ativo = true;
    enderecoComprovante(comprovante.id)
      .then(url => ativo && setEndereco(url))
      .catch(() => {});
    return () => { ativo = false; };
  }, [comprovante]);

  return (
    <button type="button" className="miniatura" onClick={() => onAbrir(comprovante)} aria-label={`Abrir ${comprovante.nome}`}>
      {ehPdf(comprovante) ? (
        <span className="miniatura-pdf">
          <Icone nome="documento" />
          PDF
        </span>
      ) : endereco ? (
        <img src={endereco} alt="" />
      ) : (
        <span className="miniatura-carregando" />
      )}
    </button>
  );
}

function Visualizador({ comprovante, podeApagar, onApagar, onClose }) {
  const [endereco, setEndereco] = useState(null);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let ativo = true;
    enderecoComprovante(comprovante.id)
      .then(url => ativo && setEndereco(url))
      .catch(() => ativo && setErro(true));
    return () => { ativo = false; };
  }, [comprovante]);

  return (
    <Folha titulo="Comprovante" onClose={onClose}>
      {erro && <p className="erro">Não foi possível abrir o comprovante.</p>}
      {!erro && !endereco && <p className="vazio">Carregando…</p>}
      {endereco && !ehPdf(comprovante) && <img className="comprovante-grande" src={endereco} alt={comprovante.nome} />}
      {endereco && ehPdf(comprovante) && (
        <a className="btn btn-largo" href={endereco} target="_blank" rel="noreferrer" download={comprovante.nome}>
          <Icone nome="documento" />
          Abrir PDF
        </a>
      )}
      <p className="suave pequeno" style={{ marginTop: 10 }}>
        {comprovante.nome}, enviado em {new Date(comprovante.createdAt).toLocaleDateString("pt-BR")}
      </p>
      {podeApagar && (
        <button type="button" className="btn btn-largo btn-cinza perigo-texto" style={{ marginTop: 16 }} onClick={onApagar}>
          <Icone nome="lixo" />
          Apagar comprovante
        </button>
      )}
    </Folha>
  );
}

// Lista de comprovantes de um gasto ou pagamento, com botão para anexar.
// alvo: { gastoId } ou { pagamentoId }
export default function Comprovantes({ comprovantes = [], alvo, podeEditar, onMudou }) {
  const avisar = useAviso();
  const entrada = useRef(null);
  const [enviando, setEnviando] = useState(false);
  const [aberto, setAberto] = useState(null);

  if (!podeEditar && comprovantes.length === 0) return null;

  async function escolher(e) {
    const arquivos = [...e.target.files];
    e.target.value = "";
    if (!arquivos.length) return;
    setEnviando(true);
    try {
      for (const arquivo of arquivos) await enviarComprovante(alvo, arquivo);
      avisar(arquivos.length > 1 ? "Comprovantes anexados" : "Comprovante anexado");
      onMudou();
    } catch (err) {
      avisar(mensagemErro(err, err.message || "Não foi possível anexar"), "erro");
    } finally {
      setEnviando(false);
    }
  }

  async function apagar() {
    if (!window.confirm("Apagar este comprovante?")) return;
    try {
      await apagarComprovante(aberto.id);
      setAberto(null);
      avisar("Comprovante apagado");
      onMudou();
    } catch (err) {
      avisar(mensagemErro(err), "erro");
    }
  }

  return (
    <div className="comprovantes">
      <span className="rotulo-grupo">Comprovantes</span>
      <div className="comprovantes-lista">
        {comprovantes.map(c => (
          <Miniatura key={c.id} comprovante={c} onAbrir={setAberto} />
        ))}
        {podeEditar && comprovantes.length < 5 && (
          <button
            type="button"
            className="miniatura miniatura-anexar"
            onClick={() => entrada.current?.click()}
            disabled={enviando}
          >
            {enviando ? <span className="girando" aria-hidden="true" /> : <Icone nome="clipe" />}
            {enviando ? "Enviando" : "Anexar"}
          </button>
        )}
      </div>
      <input
        ref={entrada}
        type="file"
        accept="image/*,application/pdf"
        multiple
        hidden
        onChange={escolher}
      />
      {aberto && (
        <Visualizador
          comprovante={aberto}
          podeApagar={podeEditar}
          onApagar={apagar}
          onClose={() => setAberto(null)}
        />
      )}
    </div>
  );
}
