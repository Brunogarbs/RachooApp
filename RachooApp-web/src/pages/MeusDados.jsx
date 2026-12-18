import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import api, { mensagemErro } from "../api/api";
import { useAviso } from "../components/Aviso";
import BarraTopo from "../components/BarraTopo";
import CamposPessoa from "../components/CamposPessoa";
import Icone from "../components/Icone";
import { erroPessoa } from "../utils/pessoa";
import { formatarChavePix } from "../utils/pix";

// Seus dados neste evento: como aparece para a galera e o PIX para receber.
// Abre sozinha logo depois de entrar pelo convite (?novo=1).
export default function MeusDados() {
  const { id: eventoId } = useParams();
  const [params] = useSearchParams();
  const novo = params.get("novo") === "1";
  const navigate = useNavigate();
  const avisar = useAviso();
  const [dados, setDados] = useState(null);
  const [evento, setEvento] = useState(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let ativo = true;
    api.get(`/pessoas/meus-dados/${eventoId}`)
      .then(({ data }) => {
        if (!ativo) return;
        setEvento(data.evento);
        setDados({
          nome: data.nome,
          email: data.email || "",
          pixTipo: data.pixTipo || "",
          pixChave: formatarChavePix(data.pixTipo, data.pixChave) || ""
        });
      })
      .catch(err => {
        avisar(mensagemErro(err, "Não foi possível abrir seus dados"), "erro");
        navigate(`/eventos/${eventoId}`, { replace: true });
      });
    return () => { ativo = false; };
  }, [eventoId, avisar, navigate]);

  async function salvar(e) {
    e.preventDefault();
    const erro = erroPessoa(dados);
    if (erro) {
      avisar(erro, "erro");
      return;
    }
    setSalvando(true);
    try {
      await api.put(`/pessoas/meus-dados/${eventoId}`, {
        nome: dados.nome,
        pixTipo: dados.pixTipo,
        pixChave: dados.pixChave
      });
      avisar("Dados salvos");
      navigate(`/eventos/${eventoId}`, { replace: true });
    } catch (err) {
      avisar(mensagemErro(err), "erro");
      setSalvando(false);
    }
  }

  return (
    <>
      <BarraTopo voltar={`/eventos/${eventoId}`} rotuloVoltar="Evento" />
      <main className="pagina">
        <h1 className="titulo-pagina">{novo ? "Bem-vindo ao evento!" : "Meus dados"}</h1>
        <p className="suave" style={{ marginTop: 6 }}>
          {novo
            ? <>Você entrou em <strong>{evento?.nome}</strong>. Confira como seu nome aparece e cadastre seu PIX para receber da galera.</>
            : <>Como você aparece em <strong>{evento?.nome}</strong> e o PIX para receber.</>}
        </p>

        {!dados ? (
          <p className="vazio">Carregando…</p>
        ) : (
          <form className="cartao cartao-form" style={{ marginTop: 18 }} onSubmit={salvar}>
            <CamposPessoa pessoa={dados} onChange={setDados} emailFixo />
            <p className="suave pequeno" style={{ marginBottom: 16 }}>
              O nome vale só para este evento. A chave PIX é da sua conta e vale em todos os seus eventos.
            </p>
            <button className="btn btn-largo" disabled={salvando}>
              <Icone nome="certo" tamanho={18} />
              {salvando ? "Salvando…" : "Salvar"}
            </button>
          </form>
        )}

        {novo && (
          <Link to={`/eventos/${eventoId}`} className="btn btn-largo btn-cinza" style={{ marginTop: 12 }}>
            Fazer isso depois
          </Link>
        )}
      </main>
    </>
  );
}
