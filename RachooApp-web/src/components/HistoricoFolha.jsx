import { useCallback, useEffect, useState } from "react";
import api, { mensagemErro } from "../api/api";
import { agruparPorDia, iconeDaAtividade } from "../utils/historico";
import Folha from "./Folha";
import Icone from "./Icone";

const hora = data => new Date(data).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

// Tudo o que aconteceu no evento, do mais novo para o mais antigo
export default function HistoricoFolha({ eventoId, onClose }) {
  const [itens, setItens] = useState([]);
  const [mais, setMais] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async antes => {
    setCarregando(true);
    setErro("");
    try {
      const { data } = await api.get(`/eventos/${eventoId}/historico`, { params: antes ? { antes } : {} });
      setItens(atual => (antes ? [...atual, ...data.itens] : data.itens));
      setMais(data.mais);
    } catch (err) {
      setErro(mensagemErro(err, "Não foi possível carregar o histórico"));
    } finally {
      setCarregando(false);
    }
  }, [eventoId]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  return (
    <Folha titulo="Histórico" onClose={onClose}>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {!carregando && !erro && itens.length === 0 && (
        <p className="suave historico-vazio">
          Nada registrado ainda. Gastos, pagamentos e mudanças de PIX passam a aparecer aqui.
        </p>
      )}
      {agruparPorDia(itens).map(grupo => (
        <section key={grupo.dia} className="historico-dia">
          <h3 className="historico-dia-titulo">{grupo.dia}</h3>
          <ol className="historico-lista">
            {grupo.itens.map(item => (
              <li key={item.id} className={`historico-item ${item.tipo === "pix_alterado" ? "alerta" : ""}`}>
                <span className="historico-icone"><Icone nome={iconeDaAtividade(item.tipo)} tamanho={16} /></span>
                <p className="historico-texto">
                  <strong>{item.souEu ? "Você" : item.autor}</strong> {item.texto}
                  <time className="suave pequeno" dateTime={item.createdAt}>{hora(item.createdAt)}</time>
                </p>
              </li>
            ))}
          </ol>
        </section>
      ))}
      {carregando && <p className="suave historico-vazio">Carregando…</p>}
      {mais && !carregando && (
        <button type="button" className="btn btn-largo btn-cinza historico-mais" onClick={() => carregar(itens.at(-1).id)}>
          Carregar mais
        </button>
      )}
    </Folha>
  );
}
