import { useRef, useState } from "react";
import api, { mensagemErro } from "../api/api";
import { enviarComprovante } from "../utils/comprovantes";
import { formatarReais } from "../utils/format";
import { formatarChavePix } from "../utils/pix";
import { useAviso } from "./Aviso";
import Avatar from "./Avatar";
import Folha from "./Folha";
import Icone from "./Icone";

// Registrar um pagamento do acerto, com comprovante opcional.
// transferencia: { de, para, valor }; nome(pessoa) devolve "Você" para quem está logado
export default function PagarFolha({ eventoId, transferencia: t, nome, onClose, onPago }) {
  const avisar = useAviso();
  const entrada = useRef(null);
  const [arquivo, setArquivo] = useState(null);
  const [salvando, setSalvando] = useState(false);

  async function copiarPix() {
    try {
      await navigator.clipboard.writeText(t.para.pixChave);
      avisar("Chave PIX copiada");
    } catch {
      avisar(`Não deu para copiar. Chave: ${t.para.pixChave}`, "erro");
    }
  }

  async function confirmar() {
    setSalvando(true);
    try {
      const { data: pagamento } = await api.post("/pagamentos", {
        eventoId,
        deId: t.de.id,
        paraId: t.para.id,
        valor: t.valor
      });
      if (arquivo) {
        try {
          await enviarComprovante({ pagamentoId: pagamento.id }, arquivo);
        } catch (err) {
          avisar(mensagemErro(err, `Pagamento salvo, mas o comprovante falhou: ${err.message}`), "erro");
        }
      }
      onPago(t);
    } catch (err) {
      avisar(mensagemErro(err, "Não foi possível registrar o pagamento"), "erro");
      setSalvando(false);
    }
  }

  return (
    <Folha titulo="Registrar pagamento" onClose={onClose}>
      <div className="pagar-resumo">
        <div className="pagar-pessoas">
          <Avatar nome={t.de.nome} />
          <span className="pagar-seta" aria-hidden="true">
            <Icone nome="chevron" tamanho={18} />
          </span>
          <Avatar nome={t.para.nome} />
        </div>
        <p className="pagar-valor">{formatarReais(t.valor)}</p>
        <p className="suave">
          De {nome(t.de)} para {nome(t.para) === "Você" ? "você" : t.para.nome}
        </p>
      </div>

      {t.para.pixChave && (
        <div className="pix">
          <div className="pix-chave">
            <span className="suave">PIX de {t.para.nome}</span>
            <br />
            {formatarChavePix(t.para.pixTipo, t.para.pixChave)}
          </div>
          <button type="button" className="btn btn-pequeno btn-cinza" onClick={copiarPix}>
            <Icone nome="copiar" tamanho={16} />
            Copiar
          </button>
        </div>
      )}

      <div className="anexo-escolher">
        <button type="button" className="anexo-botao" onClick={() => entrada.current?.click()}>
          <span className="anexo-icone"><Icone nome="clipe" /></span>
          <span className="item-corpo">
            <span className="item-titulo">{arquivo ? arquivo.name : "Anexar comprovante"}</span>
            <span className="suave pequeno" style={{ display: "block" }}>
              {arquivo ? "Toque para trocar" : "Foto ou PDF do PIX (opcional)"}
            </span>
          </span>
        </button>
        {arquivo && (
          <button type="button" className="botao-icone" aria-label="Tirar anexo" onClick={() => setArquivo(null)}>
            <Icone nome="fechar" tamanho={18} />
          </button>
        )}
      </div>
      <input
        ref={entrada}
        type="file"
        accept="image/*,application/pdf"
        hidden
        onChange={e => setArquivo(e.target.files[0] || null)}
      />

      <button type="button" className="btn btn-largo" style={{ marginTop: 18 }} onClick={confirmar} disabled={salvando}>
        {salvando ? "Salvando…" : "Confirmar pagamento"}
      </button>
    </Folha>
  );
}
