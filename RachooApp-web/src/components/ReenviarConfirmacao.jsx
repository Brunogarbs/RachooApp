import { useContext, useEffect, useState } from "react";
import { AuthContext } from "../contexts/AuthContext";
import { mensagemErro } from "../api/api";

// A API manda no máximo um email por minuto para cada conta
const INTERVALO = 60;

export default function ReenviarConfirmacao({ email, convite, esperarAntes = true }) {
  const { reenviarConfirmacao } = useContext(AuthContext);
  const [falta, setFalta] = useState(esperarAntes ? INTERVALO : 0);
  const [enviando, setEnviando] = useState(false);
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (falta === 0) return;
    const timer = setTimeout(() => setFalta(f => f - 1), 1000);
    return () => clearTimeout(timer);
  }, [falta]);

  async function reenviar() {
    setEnviando(true);
    setErro("");
    setMensagem("");
    try {
      await reenviarConfirmacao(email, convite);
      setMensagem("Enviamos um novo link.");
      setFalta(INTERVALO);
    } catch (err) {
      setErro(mensagemErro(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="reenviar">
      <p className="suave pequeno">Não chegou? Olhe também no spam e na aba Promoções.</p>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {mensagem && <p className="pequeno" role="status">{mensagem}</p>}
      <button
        type="button"
        className="btn btn-secundario btn-largo"
        disabled={falta > 0 || enviando}
        onClick={reenviar}
      >
        {falta > 0 ? `Reenviar em ${falta}s` : "Reenviar email"}
      </button>
    </div>
  );
}
