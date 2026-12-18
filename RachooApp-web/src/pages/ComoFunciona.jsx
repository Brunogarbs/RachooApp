import { Link } from "react-router-dom";
import BarraTopo from "../components/BarraTopo";
import Icone from "../components/Icone";
import VideoTutorial from "../components/VideoTutorial";

const PASSOS = [
  {
    icone: "casa",
    titulo: "Crie o evento",
    texto: "Uma viagem, o churrasco do fim de semana, as contas da república. Cada evento tem sua própria conta."
  },
  {
    icone: "convidar",
    titulo: "Chame a galera",
    texto: "Mande o link de convite ou adicione pelo email. Quem não tem email entra só com o nome, e você cuida por ele."
  },
  {
    icone: "recibo",
    titulo: "Lance os gastos",
    texto: "Diga quem pagou e como dividir: igual, por valores ou por porcentagem. Dá para anexar a foto da nota."
  },
  {
    icone: "pagamento",
    titulo: "Acerte as contas",
    texto: "O Rachoo App calcula o menor número de PIX para zerar tudo. Pague pelo QR Code ou pelo PIX copia e cola, já com o valor, e marque como pago com o comprovante."
  }
];

const PERGUNTAS = [
  {
    p: "Quem vê o evento?",
    r: "Quem organiza e as pessoas que entraram pelo convite ou foram adicionadas com o email da conta."
  },
  {
    p: "Quem pode lançar gastos?",
    r: "Todo mundo que está no evento. Cada um edita e exclui os gastos que lançou ou que pagou; quem organiza pode mexer em todos."
  },
  {
    p: "Errei um pagamento. E agora?",
    r: "Abra a aba Pagamentos, toque no pagamento e use Desfazer pagamento. O acerto é recalculado na hora."
  }
];

export default function ComoFunciona() {
  return (
    <>
      <BarraTopo />
      <main className="pagina">
        <h1 className="titulo-pagina">Como funciona</h1>
        <p className="suave" style={{ marginTop: 6 }}>Racha a conta em quatro passos, sem planilha e sem calculadora.</p>

        <section className="cartao video-cartao" aria-label="Vídeo passo a passo">
          <VideoTutorial />
          <p className="suave pequeno">Veja em menos de um minuto, do evento criado ao PIX pago.</p>
        </section>

        <ol className="passos">
          {PASSOS.map((passo, i) => (
            <li key={passo.titulo} className="cartao passo">
              <span className="passo-icone"><Icone nome={passo.icone} /></span>
              <div>
                <h2>
                  <span className="passo-numero">{i + 1}</span>
                  {passo.titulo}
                </h2>
                <p className="suave">{passo.texto}</p>
              </div>
            </li>
          ))}
        </ol>

        <h2 className="secao-titulo">Dúvidas</h2>
        <div className="cartao lista-agrupada">
          {PERGUNTAS.map(({ p, r }) => (
            <details key={p} className="pergunta">
              <summary>
                {p}
                <span className="expandir" aria-hidden="true"><Icone nome="chevron" tamanho={16} /></span>
              </summary>
              <p className="suave">{r}</p>
            </details>
          ))}
        </div>

        <Link to="/eventos" className="btn btn-largo" style={{ marginTop: 28 }}>Ir para meus eventos</Link>
      </main>
    </>
  );
}
