import { useEffect, useState } from "react";
import { mensagemErro } from "../api/api";
import { useAviso } from "./Aviso";
import Icone from "./Icone";
import { desligarPush, ehIOS, estadoPush, estaInstalado, ligarPush } from "../utils/push";
import { instalar, ouvirInstalacao, podeInstalar } from "../utils/instalar";

// Conta > App e notificações: instalar na tela inicial e ligar o push
export default function AppNotificacoes() {
  const avisar = useAviso();
  const [estado, setEstado] = useState(null);
  const [mudando, setMudando] = useState(false);
  const [instalavel, setInstalavel] = useState(podeInstalar());
  const instalado = estaInstalado();
  const iosNoNavegador = ehIOS() && !instalado;

  useEffect(() => {
    estadoPush().then(setEstado);
    return ouvirInstalacao(setInstalavel);
  }, []);

  async function alternar() {
    setMudando(true);
    try {
      if (estado === "ligado") {
        await desligarPush();
        setEstado("desligado");
        avisar("Notificações desligadas neste aparelho");
      } else {
        const novo = await ligarPush();
        setEstado(novo);
        if (novo === "ligado") avisar("Notificações ligadas");
      }
    } catch (err) {
      avisar(mensagemErro(err, "Não foi possível ligar as notificações"), "erro");
    } finally {
      setMudando(false);
    }
  }

  return (
    <div className="cartao cartao-form app-notificacoes">
      {!instalado && instalavel && (
        <button type="button" className="btn btn-largo" onClick={() => instalar()}>
          <Icone nome="baixar" tamanho={18} />
          Instalar o app
        </button>
      )}
      {iosNoNavegador && (
        <p className="dica-ios">
          <Icone nome="compartilhar" tamanho={18} />
          <span>
            Para instalar e receber notificações no iPhone, abra no Safari, toque em <strong>Compartilhar</strong> e
            depois em <strong>Adicionar à Tela de Início</strong>.
          </span>
        </p>
      )}

      {estado && estado !== "indisponivel" && !iosNoNavegador && (
        <div className="interruptor-linha">
          <span className="item-corpo">
            <span className="item-titulo" id="rotulo-push">Notificações neste aparelho</span>
            <span className="suave pequeno linha-sub">
              {estado === "bloqueado"
                ? "Bloqueadas no navegador. Libere nas configurações do site para ligar."
                : "Gasto novo, pagamento registrado, lembrete e troca da sua chave PIX."}
            </span>
          </span>
          <button
            type="button"
            role="switch"
            className="interruptor"
            aria-checked={estado === "ligado"}
            aria-labelledby="rotulo-push"
            disabled={mudando || estado === "bloqueado"}
            onClick={alternar}
          />
        </div>
      )}
      {estado === "indisponivel" && !iosNoNavegador && (
        <p className="suave pequeno" style={{ margin: 0 }}>Este navegador não recebe notificações.</p>
      )}
    </div>
  );
}
