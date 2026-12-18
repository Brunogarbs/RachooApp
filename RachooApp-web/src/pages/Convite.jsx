import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import api, { mensagemErro } from "../api/api";
import Marca from "../components/Marca";

// Aberta pelo link de convite (/convite/<codigo>). Sem login: mostra o
// evento e leva para entrar ou criar conta, voltando para cá depois.
// Logado: a pessoa escolhe quem é no evento (ou entra como nova).
export default function Convite() {
  const { codigo } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const logado = Boolean(localStorage.getItem("token"));

  const [convite, setConvite] = useState(null); // { evento, organizador, ...situacao }
  const [erro, setErro] = useState("");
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
        if (data.jaParticipa && params.get("novo") === "1") {
          navigate(`/eventos/${data.eventoId}/meus-dados?novo=1`, { replace: true });
          return;
        }
        setConvite(data);
      })
      .catch(err => ativo && setErro(mensagemErro(err, "Não foi possível abrir o convite")));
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

  const voltar = encodeURIComponent(`/convite/${codigo}`);
  const email = params.get("email") ? `&email=${encodeURIComponent(params.get("email"))}` : "";

  if (erro && !convite) {
    return (
      <main className="pagina entrada">
        <Marca grande />
        <h1 className="entrada-lema">Convite inválido</h1>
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
        <p className="suave">{convite.organizador} chamou você para dividir as contas de</p>
        <h1>{convite.evento}</h1>
        {convite.descricao && <p className="convite-descricao">{convite.descricao}</p>}
      </div>

      {!logado && (
        <>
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

      {logado && convite.jaParticipa && (
        <>
          <p className="entrada-texto">Você já participa deste evento.</p>
          <Link to={`/eventos/${convite.eventoId}`} className="btn btn-largo">Abrir o evento</Link>
        </>
      )}

      {logado && !convite.jaParticipa && (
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
