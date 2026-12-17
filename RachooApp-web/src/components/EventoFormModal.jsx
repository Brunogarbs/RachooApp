import { useEffect, useState } from "react";
import api, { mensagemErro } from "../api/api";
import { useAviso } from "./Aviso";
import Folha from "./Folha";

// exemplo e teclado do celular para cada tipo de chave
const PIX_TIPOS = [
  { value: "CPF", label: "CPF", exemplo: "000.000.000-00", teclado: "numeric" },
  { value: "EMAIL", label: "Email", exemplo: "nome@email.com", teclado: "email" },
  { value: "TELEFONE", label: "Telefone", exemplo: "(11) 98888-7777", teclado: "tel" },
  { value: "CHAVE_ALEATORIA", label: "Chave aleatória", exemplo: "Cole a chave", teclado: "text" }
];

const pessoaVazia = { nome: "", email: "", pixTipo: "", pixChave: "" };

function CamposPessoa({ pessoa, onChange }) {
  const editar = campo => e => onChange({ ...pessoa, [campo]: e.target.value });
  const tipoPix = PIX_TIPOS.find(t => t.value === pessoa.pixTipo);
  return (
    <>
      <div className="campo-linha">
        <label className="campo">
          <span>Nome</span>
          <input value={pessoa.nome} onChange={editar("nome")} />
        </label>
        <label className="campo">
          <span>Email</span>
          <input type="email" inputMode="email" value={pessoa.email} onChange={editar("email")} />
        </label>
      </div>
      <div className="campo-linha">
        <label className="campo">
          <span>Tipo do PIX</span>
          <select value={pessoa.pixTipo || ""} onChange={editar("pixTipo")}>
            <option value="">Escolha</option>
            {PIX_TIPOS.map(t => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </label>
        <label className="campo">
          <span>Chave PIX</span>
          <input
            value={pessoa.pixChave || ""}
            onChange={editar("pixChave")}
            placeholder={tipoPix?.exemplo}
            inputMode={tipoPix?.teclado}
            autoCapitalize="off"
          />
        </label>
      </div>
    </>
  );
}

// O conteúdo é montado só quando a folha abre, então o estado sempre
// começa limpo e não precisamos "resetar" nada num useEffect.
function EventoFormConteudo({ modo, eventoId, onClose, onSuccess, onDelete }) {
  const avisar = useAviso();
  const [nome, setNome] = useState("");
  const [pessoas, setPessoas] = useState([]); // modo edit: vindas da API
  const [pessoasTemp, setPessoasTemp] = useState([]); // modo create: ainda não salvas
  const [novaPessoa, setNovaPessoa] = useState(pessoaVazia);
  const [pessoaEditando, setPessoaEditando] = useState(null);
  const [versaoPessoas, setVersaoPessoas] = useState(0);
  const [salvando, setSalvando] = useState(false);

  // Modo create: o usuário logado entra como organizador do evento
  useEffect(() => {
    if (modo !== "create") return;
    api.get("/me").then(({ data }) => {
      const criador = { nome: data.nome, email: data.email, criador: true };
      setPessoasTemp(prev => [criador, ...prev.filter(p => !p.criador)]);
    });
  }, [modo]);

  // Modo edit: carrega o evento
  useEffect(() => {
    if (modo !== "edit" || !eventoId) return;
    api.get(`/eventos/${eventoId}`).then(({ data }) => setNome(data.nome));
  }, [modo, eventoId]);

  // Modo edit: carrega (e recarrega) as pessoas
  useEffect(() => {
    if (modo !== "edit" || !eventoId) return;
    api.get(`/pessoas/evento/${eventoId}`).then(({ data }) => setPessoas(data));
  }, [modo, eventoId, versaoPessoas]);

  const recarregarPessoas = () => setVersaoPessoas(v => v + 1);
  const lista = modo === "create" ? pessoasTemp : pessoas;
  const novaCompleta = novaPessoa.nome && novaPessoa.email && novaPessoa.pixTipo && novaPessoa.pixChave;

  async function adicionarPessoa() {
    if (!novaCompleta) {
      avisar("Preencha nome, email, tipo e chave do PIX", "erro");
      return;
    }
    const email = novaPessoa.email.trim().toLowerCase();
    if (lista.some(p => p.email.toLowerCase() === email)) {
      avisar("Já tem alguém com esse email no evento", "erro");
      return;
    }

    if (modo === "create") {
      setPessoasTemp(prev => [...prev, { ...novaPessoa }]);
    } else {
      try {
        await api.post("/pessoas", { ...novaPessoa, eventoId });
        recarregarPessoas();
      } catch (err) {
        avisar(mensagemErro(err), "erro");
        return;
      }
    }
    setNovaPessoa(pessoaVazia);
  }

  async function salvar(e) {
    e.preventDefault();
    if (!nome.trim()) {
      avisar("Dê um nome ao evento", "erro");
      return;
    }

    setSalvando(true);
    try {
      if (modo === "create") {
        const { data } = await api.post("/eventos", { nome });
        for (const p of pessoasTemp) {
          await api.post("/pessoas", {
            nome: p.nome,
            email: p.email,
            pixTipo: p.pixTipo,
            pixChave: p.pixChave,
            eventoId: data.id
          });
        }
        avisar("Evento criado");
        onSuccess(data.id, modo);
      } else {
        await api.put(`/eventos/${eventoId}`, { nome });
        avisar("Evento salvo");
        onSuccess(eventoId, modo);
      }
      onClose();
    } catch (err) {
      avisar(mensagemErro(err, "Não foi possível salvar o evento"), "erro");
    } finally {
      setSalvando(false);
    }
  }

  async function removerPessoa(p) {
    if (!window.confirm(`Remover ${p.nome} do evento?`)) return;
    try {
      await api.delete(`/pessoas/${p.id}`);
      recarregarPessoas();
    } catch (err) {
      avisar(mensagemErro(err), "erro");
    }
  }

  async function salvarPessoaEditada() {
    try {
      await api.put(`/pessoas/${pessoaEditando.id}`, {
        nome: pessoaEditando.nome,
        email: pessoaEditando.email,
        pixTipo: pessoaEditando.pixTipo,
        pixChave: pessoaEditando.pixChave
      });
      setPessoaEditando(null);
      recarregarPessoas();
    } catch (err) {
      avisar(mensagemErro(err), "erro");
    }
  }

  async function excluirEvento() {
    if (!window.confirm("Excluir o evento? Gastos e pagamentos serão apagados.")) return;
    try {
      await api.delete(`/eventos/${eventoId}`);
      avisar("Evento excluído");
      onDelete?.();
    } catch (err) {
      avisar(mensagemErro(err), "erro");
    }
  }

  return (
    <Folha titulo={modo === "create" ? "Novo evento" : "Editar evento"} onClose={onClose}>
      <form id="form-evento" onSubmit={salvar}>
        <label className="campo">
          <span>Nome do evento</span>
          <input
            value={nome}
            onChange={e => setNome(e.target.value)}
            placeholder="Ex.: Praia em janeiro"
          />
        </label>
      </form>

      <h3 style={{ marginTop: 8 }}>Quem participa</h3>
      <ul className="lista">
        {lista.map((p, i) => (
          <li key={p.id || p.email}>
            {pessoaEditando?.id && pessoaEditando.id === p.id ? (
              <div style={{ padding: "12px 0" }}>
                <CamposPessoa pessoa={pessoaEditando} onChange={setPessoaEditando} />
                <div className="acoes" style={{ marginTop: 0 }}>
                  <button type="button" className="btn btn-pequeno" onClick={salvarPessoaEditada}>
                    Salvar pessoa
                  </button>
                  <button type="button" className="btn-texto" onClick={() => setPessoaEditando(null)}>
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <div className="item">
                <div className="item-corpo">
                  <div className="item-titulo">
                    {p.nome}{" "}
                    {p.criador && <span className="etiqueta neutra">você</span>}
                  </div>
                  <div className="suave pequeno">{p.email}</div>
                  {p.pixChave && <div className="suave pequeno">PIX: {p.pixChave}</div>}
                </div>
                {modo === "edit" ? (
                  <>
                    <button type="button" className="btn-texto" onClick={() => setPessoaEditando(p)}>
                      Editar
                    </button>
                    <button type="button" className="btn-texto perigo" onClick={() => removerPessoa(p)}>
                      Remover
                    </button>
                  </>
                ) : !p.criador && (
                  <button
                    type="button"
                    className="btn-texto perigo"
                    onClick={() => setPessoasTemp(prev => prev.filter((_, idx) => idx !== i))}
                  >
                    Remover
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>

      <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--linha)" }}>
        <h3 style={{ marginBottom: 10 }}>Adicionar pessoa</h3>
        <CamposPessoa pessoa={novaPessoa} onChange={setNovaPessoa} />
        <button type="button" className="btn btn-secundario btn-largo" onClick={adicionarPessoa}>
          Adicionar ao evento
        </button>
        <p className="suave pequeno" style={{ marginTop: 8 }}>
          Quem tiver conta no rachoo com esse email vai ver o evento.
        </p>
      </div>

      <button
        type="submit"
        form="form-evento"
        className="btn btn-largo"
        style={{ marginTop: 24 }}
        disabled={salvando}
      >
        {modo === "create" ? "Criar evento" : "Salvar evento"}
      </button>

      {modo === "edit" && (
        <button
          type="button"
          className="btn-texto perigo"
          style={{ width: "100%", justifyContent: "center", marginTop: 8 }}
          onClick={excluirEvento}
        >
          Excluir evento
        </button>
      )}
    </Folha>
  );
}

export default function EventoFormModal({ aberto, modo, eventoId, onClose, onSuccess, onDelete }) {
  if (!aberto) return null;
  // key: troca de evento/modo => componente novo, estado limpo
  return (
    <EventoFormConteudo
      key={`${modo}-${eventoId}`}
      modo={modo}
      eventoId={eventoId}
      onClose={onClose}
      onSuccess={onSuccess}
      onDelete={onDelete}
    />
  );
}
