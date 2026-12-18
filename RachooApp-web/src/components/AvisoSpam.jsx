import Icone from "./Icone";

// Aviso em destaque sempre que dizemos que um email foi enviado:
// os primeiros emails de um remetente novo costumam cair no spam.
export default function AvisoSpam({ className = "" }) {
  return (
    <p className={`aviso-spam ${className}`} role="note">
      <Icone nome="info" tamanho={18} />
      <span>
        <strong>Não achou o email?</strong> Confira a pasta de <strong>spam</strong> (ou lixo eletrônico) e a aba
        Promoções. Se estiver lá, marque como “não é spam” para os próximos chegarem na caixa de entrada.
      </span>
    </p>
  );
}
