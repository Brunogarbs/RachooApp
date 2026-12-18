import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import api, { mensagemErro } from "../api/api";
import { enviarComprovante } from "../utils/comprovantes";
import { formatarReais } from "../utils/format";
import { formatarChavePix } from "../utils/pix";
import { pixCopiaECola } from "../utils/brcode";
import { useAviso } from "./Aviso";
import Avatar from "./Avatar";
import Folha from "./Folha";
import Icone from "./Icone";

// Pagar (QR Code e PIX copia e cola com o valor) e registrar o pagamento do
// acerto, com comprovante opcional.
// transferencia: { de, para, valor }; nome(pessoa) devolve "Você" para quem está logado
export default function PagarFolha({ eventoId, nomeEvento, transferencia: t, nome, onClose, onPago }) {
  const avisar = useAviso();
  const entrada = useRef(null);
  const [arquivo, setArquivo] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [qr, setQr] = useState(null);
  const souEuQuemPaga = nome(t.de) === "Você";

  const codigo = useMemo(() => pixCopiaECola({
    chave: t.para.pixChave,
    nome: t.para.nome,
    valor: t.valor,
    descricao: nomeEvento ? `Rachoo ${nomeEvento}` : "Rachoo"
  }), [t.para.pixChave, t.para.nome, t.valor, nomeEvento]);

  useEffect(() => {
    if (!codigo) return;
    let ativo = true;
    QRCode.toDataURL(codigo, { margin: 1, width: 440, errorCorrectionLevel: "M" })
      .then(url => ativo && setQr(url))
      .catch(() => {});
    return () => { ativo = false; };
  }, [codigo]);

  async function copiar(texto, aviso) {
    try {
      await navigator.clipboard.writeText(texto);
      avisar(aviso);
    } catch {
      avisar(`Não deu para copiar: ${texto}`, "erro");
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
    <Folha titulo={souEuQuemPaga ? "Pagar com PIX" : "Registrar pagamento"} onClose={onClose}>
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
          De {souEuQuemPaga ? "você" : t.de.nome} para {nome(t.para) === "Você" ? "você" : t.para.nome}
        </p>
      </div>

      {codigo ? (
        <div className="pix-pagar">
          {qr && <img className="pix-qr" src={qr} alt={`QR Code do PIX de ${formatarReais(t.valor)} para ${t.para.nome}`} />}
          <button
            type="button"
            className="btn btn-largo"
            onClick={() => copiar(codigo, "Código PIX copiado. Cole no app do banco, em PIX copia e cola.")}
          >
            <Icone nome="copiar" tamanho={18} />
            Copiar código PIX
          </button>
          <p className="suave pequeno pix-ajuda">
            No app do banco, escolha <strong>PIX copia e cola</strong> ou leia o QR Code: o valor já vai preenchido.
          </p>
          <div className="pix">
            <div className="pix-chave">
              <span className="suave">Ou use a chave de {t.para.nome}</span>
              <br />
              {formatarChavePix(t.para.pixTipo, t.para.pixChave)}
            </div>
            <button type="button" className="btn btn-pequeno btn-cinza" onClick={() => copiar(t.para.pixChave, "Chave PIX copiada")}>
              <Icone nome="copiar" tamanho={16} />
              Chave
            </button>
          </div>
        </div>
      ) : (
        <p className="suave pequeno pix-ajuda">
          {t.para.nome} ainda não cadastrou a chave PIX. Combine o pagamento e registre aqui.
        </p>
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
        {salvando ? "Salvando…" : souEuQuemPaga ? "Já paguei" : "Confirmar pagamento"}
      </button>
    </Folha>
  );
}
