import { useEffect, useState } from "react";
import { enderecoFotoEvento } from "../utils/comprovantes";

// Foto do evento, ou o emoji escolhido, ou a inicial do nome
export default function EventoAvatar({ evento, tamanho = "medio", previa }) {
  const [endereco, setEndereco] = useState(null);
  const versao = evento.fotoAtualizadaEm;

  useEffect(() => {
    if (!versao || previa) return;
    let ativo = true;
    enderecoFotoEvento(evento.id, versao)
      .then(url => ativo && setEndereco(url))
      .catch(() => {});
    return () => { ativo = false; };
  }, [evento.id, versao, previa]);

  const foto = previa || (versao && endereco);
  return (
    <span className={`evento-avatar evento-avatar-${tamanho}`} aria-hidden="true">
      {foto ? (
        <img src={foto} alt="" />
      ) : evento.icone ? (
        <span className="evento-avatar-icone">{evento.icone}</span>
      ) : (
        <span className="evento-avatar-inicial">{(evento.nome || "?").trim().charAt(0).toUpperCase()}</span>
      )}
    </span>
  );
}
