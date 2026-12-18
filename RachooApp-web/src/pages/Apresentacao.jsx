/* global __CONTATO_EMAIL__ */
import { useEffect, useRef } from "react";
import { Link, Navigate } from "react-router-dom";
import Marca from "../components/Marca";
import Icone from "../components/Icone";
import VideoTutorial from "../components/VideoTutorial";
import { mudarTema, useTema } from "../utils/tema";
import "./apresentacao.css";

const CONTATO = __CONTATO_EMAIL__;

// Comanda de exemplo: 5 pessoas, R$ 340,00, R$ 68,00 para cada
const GASTOS = [
  { item: "Carne", quem: "Bruno", valor: "210,00" },
  { item: "Bebidas", quem: "Ana", valor: "96,00" },
  { item: "Carvão e gelo", quem: "Caio", valor: "34,00" }
];
const ACERTOS = [
  { de: "Dani", para: "Bruno", valor: "68,00" },
  { de: "Edu", para: "Bruno", valor: "68,00" },
  { de: "Caio", para: "Ana", valor: "28,00" },
  { de: "Caio", para: "Bruno", valor: "6,00" }
];

const PASSOS = [
  {
    titulo: "Crie o evento e chame a galera",
    texto: "Viagem, churrasco, as contas da casa. Mande o link no grupo e cada um entra com a própria conta."
  },
  {
    titulo: "Lance os gastos",
    texto: "Quem pagou, quanto foi e entre quem dividir: em partes iguais, por valor ou por porcentagem."
  },
  {
    titulo: "Acerte no PIX",
    texto: "O app mostra quem paga quem, com o menor número de PIX, e já entrega o copia e cola com o valor."
  }
];

const RECURSOS = [
  { icone: "pagamento", titulo: "PIX pronto", texto: "QR Code e copia e cola já com o valor certo. É só colar no app do banco." },
  { icone: "pessoas", titulo: "Divide do seu jeito", texto: "Igual para todos, por valor de cada um ou por porcentagem." },
  { icone: "certo", titulo: "Menos transferências", texto: "O app cruza as dívidas para a conta fechar com o mínimo de PIX." },
  { icone: "clipe", titulo: "Comprovantes", texto: "Foto da nota e do PIX guardadas junto do gasto e do pagamento." },
  { icone: "relogio", titulo: "Histórico", texto: "Quem lançou, editou ou pagou cada coisa, com data e hora." },
  { icone: "sino", titulo: "Avisos no celular", texto: "Notificação quando entra um gasto novo ou alguém paga você." },
  { icone: "recibo", titulo: "Categorias", texto: "Comida, transporte, hospedagem: veja para onde foi o dinheiro." },
  { icone: "convidar", titulo: "Lembrete sem climão", texto: "O app manda por email o lembrete de quanto cada um deve." }
];

const PERGUNTAS = [
  {
    p: "O Rachoo App mexe no meu dinheiro?",
    r: "Não. Ele faz as contas e prepara o PIX copia e cola. O pagamento acontece no app do seu banco, como sempre."
  },
  { p: "Quanto custa?", r: "Hoje é grátis. Se um dia houver plano pago, o preço aparece antes de qualquer cobrança." },
  {
    p: "Preciso baixar alguma coisa?",
    r: "Não. Funciona no navegador do celular ou do computador, e dá para instalar na tela inicial como um app."
  },
  {
    p: "Meus amigos precisam ter conta?",
    r: "Não. Você pode adicionar alguém só com o nome e cuidar da parte dele. Quem cria conta acompanha o evento e marca os próprios pagamentos."
  },
  {
    p: "Como cuidam dos meus dados?",
    r: "Guardamos só o necessário para dividir as contas, e você pode baixar seus dados ou excluir a conta quando quiser. Os detalhes estão na Política de privacidade."
  },
  { p: "Tem idade mínima?", r: "Sim. O Rachoo App é para maiores de 18 anos." }
];

// Mostra cada bloco quando ele entra na tela (só uma vez)
function useRevelar() {
  const raiz = useRef(null);
  useEffect(() => {
    const elementos = raiz.current?.querySelectorAll(".revelar, .observar") ?? [];
    if (!("IntersectionObserver" in window)) {
      elementos.forEach(el => el.classList.add("visivel"));
      return;
    }
    const observador = new IntersectionObserver(
      entradas => entradas.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add("visivel");
          observador.unobserve(e.target);
        }
      }),
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
    );
    elementos.forEach(el => observador.observe(el));
    return () => observador.disconnect();
  }, []);
  return raiz;
}

// Cor da barra do navegador igual ao fundo da apresentação (escuro ou branco)
function useBarraDaApresentacao(tema) {
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    const antes = meta?.getAttribute("content");
    meta?.setAttribute("content", tema === "escuro" ? "#0f172a" : "#ffffff");
    document.body.classList.add("corpo-apresentacao");
    return () => {
      if (antes) meta?.setAttribute("content", antes);
      document.body.classList.remove("corpo-apresentacao");
    };
  }, [tema]);
}

function Comanda() {
  return (
    <div className="comanda-palco observar" aria-label="Exemplo: churrasco de R$ 340,00 entre 5 pessoas, acertado com 4 PIX" role="img">
      <div className="comanda-fenda" aria-hidden="true" />
      <div className="comanda" aria-hidden="true">
        <div className="comanda-topo">
          <strong>Churrasco de sábado</strong>
          <span>5 pessoas</span>
        </div>
        <ul className="comanda-itens">
          {GASTOS.map(g => (
            <li key={g.item}>
              <span>{g.item}<small>{g.quem} pagou</small></span>
              <span className="comanda-pontos" />
              <span className="comanda-valor">R$ {g.valor}</span>
            </li>
          ))}
        </ul>
        <div className="comanda-total">
          <span>Total</span>
          <span className="comanda-valor">R$ 340,00</span>
        </div>
        <p className="comanda-cada">R$ 68,00 para cada um</p>
        <p className="comanda-subtitulo">Quem paga quem</p>
        <ul className="comanda-acertos">
          {ACERTOS.map((a, i) => (
            <li key={i} style={{ "--i": i }}>
              <span>{a.de} <span className="comanda-seta">→</span> {a.para}</span>
              <span className="comanda-valor">R$ {a.valor}</span>
              <span className="comanda-pix">PIX</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function Apresentacao() {
  const raiz = useRevelar();
  const { tema } = useTema();
  useBarraDaApresentacao(tema);
  if (localStorage.getItem("token")) return <Navigate to="/eventos" replace />;

  return (
    <div className="apresentacao" ref={raiz}>
      <header className="ap-topo">
        <Marca />
        <div className="ap-topo-acoes">
          <button
            type="button"
            className="ap-tema"
            onClick={() => mudarTema(tema === "escuro" ? "claro" : "escuro")}
            aria-label={tema === "escuro" ? "Usar tema claro" : "Usar tema escuro"}
          >
            <Icone nome={tema === "escuro" ? "sol" : "lua"} />
          </button>
          <Link to="/login" className="ap-entrar">Entrar</Link>
        </div>
      </header>

      <main>
        <section className="ap-hero">
          <div className="ap-hero-texto">
            <h1>
              <span className="ap-linha" style={{ "--i": 0 }}>Racha a conta.</span>
              <span className="ap-linha" style={{ "--i": 1 }}>Acerta no PIX.</span>
            </h1>
            <p className="ap-sub ap-entra" style={{ "--i": 2 }}>
              Lance os gastos do grupo, o app faz a conta e cada um paga a sua parte com o PIX pronto.
              Sem planilha, sem calculadora e sem climão.
            </p>
            <div className="ap-acoes ap-entra" style={{ "--i": 3 }}>
              <Link to="/login?modo=cadastro" className="ap-botao">Criar conta grátis</Link>
              <Link to="/login" className="ap-botao-texto">Já tenho conta</Link>
            </div>
            <p className="ap-nota ap-entra" style={{ "--i": 4 }}>Funciona no navegador e instala no celular.</p>
          </div>
          <Comanda />
        </section>

        <section className="ap-secao" aria-labelledby="ap-como">
          <h2 id="ap-como" className="revelar">Três passos e a conta fecha</h2>
          <ol className="ap-passos">
            {PASSOS.map((passo, i) => (
              <li key={passo.titulo} className="revelar" style={{ "--atraso": `${i * 120}ms` }}>
                <span className="ap-passo-numero">{i + 1}</span>
                <h3>{passo.titulo}</h3>
                <p>{passo.texto}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="ap-secao ap-video" aria-labelledby="ap-video">
          <div className="revelar">
            <h2 id="ap-video">Veja funcionando</h2>
            <p>Em menos de um minuto: o evento criado, a galera chamada, os gastos lançados e o PIX pago.</p>
          </div>
          <div className="revelar" style={{ "--atraso": "120ms" }}>
            <VideoTutorial />
          </div>
        </section>

        <section className="ap-secao" aria-labelledby="ap-recursos">
          <h2 id="ap-recursos" className="revelar">Tudo o que o grupo precisa para acertar</h2>
          <ul className="ap-recursos">
            {RECURSOS.map((r, i) => (
              <li key={r.titulo} className="revelar" style={{ "--atraso": `${(i % 2) * 90}ms` }}>
                <span className="ap-recurso-icone"><Icone nome={r.icone} tamanho={20} /></span>
                <div>
                  <h3>{r.titulo}</h3>
                  <p>{r.texto}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="ap-secao" aria-labelledby="ap-perguntas">
          <h2 id="ap-perguntas" className="revelar">Perguntas</h2>
          <div className="ap-perguntas revelar">
            {PERGUNTAS.map(q => (
              <details key={q.p}>
                <summary>
                  {q.p}
                  <span className="ap-mais" aria-hidden="true" />
                </summary>
                <p>{q.r}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="ap-final revelar">
          <h2>Bora rachar?</h2>
          <p>Crie o primeiro evento em menos de um minuto.</p>
          <Link to="/login?modo=cadastro" className="ap-botao">Criar conta grátis</Link>
        </section>
      </main>

      <footer className="ap-rodape">
        <Marca />
        <nav aria-label="Links do rodapé">
          <Link to="/termos">Termos de uso</Link>
          <Link to="/privacidade">Privacidade</Link>
          <a href="https://instagram.com/rachooapp" target="_blank" rel="noopener noreferrer">Instagram</a>
          {CONTATO && <a href={`mailto:${CONTATO}`}>Contato</a>}
        </nav>
        <p>Rachoo App. Racha a conta. Acerta no PIX.</p>
      </footer>
    </div>
  );
}
