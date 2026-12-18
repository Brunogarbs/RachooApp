import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import api, { mensagemErro } from "../api/api";
import { useAviso } from "./Aviso";
import { CamposPix } from "./CamposPessoa";
import { formatarChavePix } from "../utils/pix";

// Conta > Chave PIX: uma chave só, que vale em todos os eventos
export default function MinhaChavePix({ conta }) {
  const avisar = useAviso();
  const { hash } = useLocation();
  const secao = useRef(null);
  const [salvo, setSalvo] = useState(null);
  const [pix, setPix] = useState({ pixTipo: "", pixChave: "" });
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!conta) return;
    const atual = { pixTipo: conta.pixTipo || "", pixChave: formatarChavePix(conta.pixTipo, conta.pixChave) || "" };
    setSalvo(atual);
    setPix(atual);
  }, [conta]);

  // Menu > Minha chave PIX abre a Conta já aqui
  useEffect(() => {
    if (hash === "#pix" && conta) secao.current?.scrollIntoView({ block: "start" });
  }, [hash, conta]);

  const mudou = salvo && (pix.pixTipo !== salvo.pixTipo || pix.pixChave !== salvo.pixChave);
  const incompleto = Boolean(pix.pixTipo) !== Boolean(pix.pixChave);

  async function salvar(e) {
    e.preventDefault();
    setSalvando(true);
    try {
      await api.put("/me/pix", pix);
      setSalvo(pix);
      avisar(pix.pixChave ? "Chave PIX salva em todos os seus eventos" : "Chave PIX removida dos seus eventos");
    } catch (err) {
      avisar(mensagemErro(err), "erro");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <>
      <h2 className="secao-titulo" id="pix" ref={secao}>Chave PIX</h2>
      <form className="cartao cartao-form" onSubmit={salvar}>
        <p className="suave pequeno" style={{ marginTop: 0 }}>
          Para quem te deve saber para onde pagar. Vale em todos os seus eventos, inclusive os próximos.
        </p>
        {conta ? <CamposPix valor={pix} onChange={setPix} /> : <p className="suave">Carregando…</p>}
        <button className="btn btn-largo" disabled={!mudou || incompleto || salvando}>
          {salvando ? "Salvando…" : "Salvar chave PIX"}
        </button>
      </form>
    </>
  );
}
