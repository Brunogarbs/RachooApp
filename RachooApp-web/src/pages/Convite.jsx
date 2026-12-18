import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import api, { mensagemErro } from "../api/api";
import Marca from "../components/Marca";
import { formatarReais } from "../utils/format";

// Aberta pelo link de convite (/convite/<codigo>). Sem login: mostra o
// evento e leva para entrar ou criar conta, voltando para cá depois.
// Logado: a pessoa escolhe quem é no evento (ou entra como nova).
// Link individual (de uma pessoa, ex.: Larissa): só confirma "sou a Larissa"
// e assume o que já está no nome dela.
export default function Convite() {
  const { codigo } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const logado = Boolean(localStorage.getItem("token"));

  const [convite, setConvite] = useState(null); // { evento, organizador, ...situacao }
  const [erro, setErro] = useState("");
  const [usado, setUsado] = useState(false); // link individual já usado
  const [escolha, setEscolha] = useState("nova"); // id de uma vaga ou "nova"
  const [entrando, setEntrando] = useState(false);

  useEffect(() => {
    let ativo = true;
    const rota = logado ? `/convites/${codigo}/situacao` : `/convites/${codigo}`;
    api.get(rota)
      .then(({ data }) => {
        if (!ativo) return;
        // Acabou de criar a conta com o email do convite: já está no evento,
        // então vai direto conferir os dados (nome e PIX)
        if (data.jaParticipa && params.get("novo") === "1" && (!data.pessoa || data.pessoa.souEu)) {
          navigate(`/eventos/${data.eventoId}/meus-dados?novo=1`, { replace: true });
          return;
        }
        setConvite(data);
      })
      .catch(err => {
        if (!ativo) return;
        setUsado(err?.response?.status === 410);
        setErro(mensagemErro(err, "Não foi possível abrir o convite"));
      });
    return () => { ativo = false; };
  }, [codigo, logado, params, navigate]);

  async function entrar() {
    setEntrando(true);
    setErro("");
    try {
      const { data } = await api.post(`/convites/${codigo}/entrar`, {
        pessoaId: escolha === "nova" ? undefined : escolha
      });
      navigate(`/eventos/${data.eventoId}/meus-dados?novo=1`, { replace: true });
    } catch (err) {
      setErro(mensagemErro(err));
      setEntrando(false);
    }
  }

  const pessoa = convite?.pessoa ?? null;
  const voltar = encodeURIComponent(`/convite/${codigo}`);
  const email = params.get("email") ? `&email=${encodeURIComponent(params.get("email"))}` : "";

  if (erro && !convite) {
    return (
      <main className="pagina entrada">
        <Marca grande />
        <h1 className="entrada-lema">{usado ? "Convite já usado" : "Convite inválido"}</h1>
        <p className="entrada-texto">{erro}</p>
        <Link to="/eventos" className="btn btn-largo">Ir para o Rachoo App</Link>
      </main>
    );
  }

  if (!convite) {
    return <main className="pagina entrada"><p className="vazio">Abrindo convite…</p></main>;
  }

  return (
    <main className="pagina entrada">
      <Marca grande />
      <div className="convite-cartao">
        {convite.icone && <span className="convite-icone" aria-hidden="true">{convite.icone}</span>}
        <p className="suave">
          {pessoa
            ? <>{convite.organizador} colocou você como <strong>{pessoa.nome}</strong> em</>
            : <>{convite.organizador} chamou você para dividir as contas de</>}
        </p>
        <h1>{convite.evento}</h1>
        {convite.descricao && <p className="convite-descricao">{convite.descricao}</p>}
      </div>

      {!logado && (
        <>
          {pessoa && (
            <p className="entrada-texto">
              Entre ou crie sua conta para ficar com o que já está no nome de {pessoa.nome}.
            </p>
          )}
          <Link to={`/login?modo=cadastro&voltar=${voltar}${email}`} className="btn btn-largo">
            Criar conta e entrar
          </Link>
          <Link
            to={`/login?voltar=${voltar}${email}`}
            className="btn btn-secundario btn-largo"
            style={{ marginTop: 10 }}
          >
            Já tenho conta
          </Link>
        </>
      )}

      {logado && pessoa && <ConfirmarPessoa convite={convite} erro={erro} entrando={entrando} onEntrar={entrar} />}

      {logado && !pessoa && convite.jaParticipa && (
        <>
          <p className="entrada-texto">Você já participa deste evento.</p>
          <Link to={`/eventos/${convite.eventoId}`} className="btn btn-largo">Abrir o evento</Link>
        </>
      )}

      {logado && !pessoa && !convite.jaParticipa && (
        <>
          {convite.vagas.length > 0 && (
            <fieldset className="escolha-vaga">
              <legend>Quem é você neste evento?</legend>
              {convite.vagas.map(v => (
                <label key={v.id} className="opcao">
                  <input
                    type="radio"
                    name="vaga"
                    checked={escolha === v.id}
                    onChange={() => setEscolha(v.id)}
                  />
                  <span>{v.nome}</span>
                </label>
              ))}
              <label className="opcao">
                <input type="radio" name="vaga" checked={escolha === "nova"} onChange={() => setEscolha("nova")} />
                <span>Não estou na lista</span>
              </label>
            </fieldset>
          )}
          {erro && <p className="erro" role="alert">{erro}</p>}
          <button type="button" className="btn btn-largo" onClick={entrar} disabled={entrando}>
            Entrar no evento
          </button>
        </>
      )}
    </main>
  );
}

// Link individual, logado: "Você é a Larissa?" com o resumo do que está no nome dela
function ConfirmarPessoa({ convite, erro, entrando, onEntrar }) {
  const { pessoa } = convite;

  if (pessoa.souEu) {
    return (
      <>
        <p className="entrada-texto">Você já é {pessoa.nome} neste evento.</p>
        <Link to={`/eventos/${convite.eventoId}`} className="btn btn-largo">Abrir o evento</Link>
      </>
    );
  }

  if (convite.jaParticipa) {
    return (
      <>
        <p className="entrada-texto">
          {convite.comoQuem
            ? `Você já está neste evento como ${convite.comoQuem}.`
            : "Você já participa deste evento."}{" "}
          Este convite é para {pessoa.nome}: se for engano, fale com {convite.organizador}.
        </p>
        <Link to={`/eventos/${convite.eventoId}`} className="btn btn-largo">Abrir o evento</Link>
      </>
    );
  }

  const saldo = pessoa.saldo;
  return (
    <>
      <dl className="convite-resumo" aria-label={`O que está no nome de ${pessoa.nome}`}>
        <div><dt>Pagou</dt><dd className="valor">{formatarReais(pessoa.pagou)}</dd></div>
        <div><dt>Consumiu</dt><dd className="valor">{formatarReais(pessoa.devia)}</dd></div>
        <div>
          <dt>{saldo < 0 ? "Deve" : saldo > 0 ? "Tem a receber" : "Situação"}</dt>
          <dd className={`valor ${saldo < 0 ? "deve" : saldo > 0 ? "recebe" : ""}`}>
            {saldo === 0 ? "Em dia" : formatarReais(Math.abs(saldo))}
          </dd>
        </div>
      </dl>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <button type="button" className="btn btn-largo" onClick={onEntrar} disabled={entrando}>
        {entrando ? "Entrando…" : `Sou ${pessoa.nome}, entrar no evento`}
      </button>
      <p className="suave pequeno convite-nao-sou">
        Não é {pessoa.nome}? Peça o link certo para {convite.organizador}.
      </p>
    </>
  );
}
