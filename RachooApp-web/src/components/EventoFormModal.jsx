import { useEffect, useState } from "react";
import api, { mensagemErro } from "../api/api";

const PIX_TIPOS = [
  { value: "CPF", label: "CPF" },
  { value: "EMAIL", label: "Email" },
  { value: "TELEFONE", label: "Telefone" },
  { value: "CHAVE_ALEATORIA", label: "Chave Aleatória" }
];

const pessoaVazia = { nome: "", email: "", pixTipo: "", pixChave: "" };

function PixSelect({ value, onChange }) {
  return (
    <select value={value || ""} onChange={e => onChange(e.target.value)}>
      <option value="">Tipo do PIX</option>
      {PIX_TIPOS.map(t => (
        <option key={t.value} value={t.value}>{t.label}</option>
      ))}
    </select>
  );
}

// O modal é montado só quando aberto (ver render no final), então o estado
// sempre começa limpo e não precisamos "resetar" nada num useEffect.
function EventoFormConteudo({ modo, eventoId, onClose, onSuccess }) {
  const [nome, setNome] = useState("");
  const [pessoas, setPessoas] = useState([]); // modo edit: vindas da API
  const [pessoasTemp, setPessoasTemp] = useState([]); // modo create: ainda não salvas
  const [novaPessoa, setNovaPessoa] = useState(pessoaVazia);
  const [pessoaEditando, setPessoaEditando] = useState(null);
  const [versaoPessoas, setVersaoPessoas] = useState(0);
  const [salvando, setSalvando] = useState(false);

  // Modo create: o usuário logado entra como criador do evento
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

  async function adicionarPessoa(e) {
    e.preventDefault();
    const { nome: nomeP, email, pixTipo, pixChave } = novaPessoa;

    if (!nomeP || !email || !pixTipo || !pixChave) {
      alert("Informe nome, email, tipo do PIX e chave PIX");
      return;
    }

    const lista = modo === "create" ? pessoasTemp : pessoas;
    if (lista.some(p => p.email.toLowerCase() === email.trim().toLowerCase())) {
      alert("Já existe uma pessoa com este email no evento");
      return;
    }

    if (modo === "create") {
      setPessoasTemp(prev => [...prev, { ...novaPessoa }]);
    } else {
      try {
        await api.post("/pessoas", { ...novaPessoa, eventoId });
        recarregarPessoas();
      } catch (err) {
        alert(mensagemErro(err));
        return;
      }
    }

    setNovaPessoa(pessoaVazia);
  }

  async function salvar() {
    if (!nome.trim()) {
      alert("Informe o nome do evento");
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
        onSuccess(data.id, modo);
      } else {
        await api.put(`/eventos/${eventoId}`, { nome });
        onSuccess(eventoId, modo);
      }
      onClose();
    } catch (err) {
      alert(mensagemErro(err, "Erro ao salvar evento"));
    } finally {
      setSalvando(false);
    }
  }

  async function removerPessoa(pessoaId) {
    if (!window.confirm("Remover esta pessoa do evento?")) return;
    try {
      await api.delete(`/pessoas/${pessoaId}`);
      recarregarPessoas();
    } catch (err) {
      alert(mensagemErro(err));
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
      alert(mensagemErro(err));
    }
  }

  const editar = campo => e => setPessoaEditando({ ...pessoaEditando, [campo]: e.target.value });
  const editarNova = campo => e => setNovaPessoa({ ...novaPessoa, [campo]: e.target.value });

  return (
    <div style={overlay}>
      <div style={modal}>
        <h2>{modo === "create" ? "Criar Evento" : "Editar Evento"}</h2>

        <input
          placeholder="Nome do evento"
          value={nome}
          onChange={e => setNome(e.target.value)}
        />

        <h4>Pessoas</h4>

        <form onSubmit={adicionarPessoa}>
          <input placeholder="Nome" value={novaPessoa.nome} onChange={editarNova("nome")} />
          <input type="email" placeholder="Email" value={novaPessoa.email} onChange={editarNova("email")} />
          <PixSelect
            value={novaPessoa.pixTipo}
            onChange={pixTipo => setNovaPessoa({ ...novaPessoa, pixTipo })}
          />
          <input placeholder="Chave PIX" value={novaPessoa.pixChave} onChange={editarNova("pixChave")} />
          <button
            type="submit"
            disabled={!novaPessoa.nome || !novaPessoa.email || !novaPessoa.pixTipo || !novaPessoa.pixChave}
          >
            Adicionar
          </button>
        </form>

        <ul>
          {(modo === "create" ? pessoasTemp : pessoas).map((p, i) => (
            <li key={p.id || p.email} style={{ marginBottom: 8 }}>
              {pessoaEditando?.id && pessoaEditando.id === p.id ? (
                <>
                  <input value={pessoaEditando.nome} onChange={editar("nome")} />
                  <input value={pessoaEditando.email} onChange={editar("email")} />
                  <PixSelect
                    value={pessoaEditando.pixTipo}
                    onChange={pixTipo => setPessoaEditando({ ...pessoaEditando, pixTipo })}
                  />
                  <input
                    value={pessoaEditando.pixChave || ""}
                    onChange={editar("pixChave")}
                    placeholder="Chave PIX"
                  />
                  <button type="button" onClick={salvarPessoaEditada} title="Salvar">💾</button>
                  <button type="button" onClick={() => setPessoaEditando(null)} title="Cancelar">❌</button>
                </>
              ) : (
                <>
                  <strong>{p.nome}</strong> ({p.email})
                  {p.pixChave && <span> — PIX: {p.pixChave}</span>}

                  {modo === "edit" ? (
                    <>
                      <button type="button" onClick={() => setPessoaEditando(p)} title="Editar">✏️</button>
                      <button type="button" onClick={() => removerPessoa(p.id)} title="Remover">🗑️</button>
                    </>
                  ) : p.criador ? (
                    <span style={{ marginLeft: 8, color: "#666" }}>(criador)</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPessoasTemp(prev => prev.filter((_, idx) => idx !== i))}
                      title="Remover"
                    >
                      🗑️
                    </button>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>

        <div style={{ marginTop: 12 }}>
          <button onClick={salvar} disabled={salvando}>
            {modo === "create" ? "Criar evento" : "Salvar alterações"}
          </button>
          <button onClick={onClose}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

export default function EventoFormModal({ aberto, modo, eventoId, onClose, onSuccess }) {
  if (!aberto) return null;
  // key: troca de evento/modo => componente novo, estado limpo
  return (
    <EventoFormConteudo
      key={`${modo}-${eventoId}`}
      modo={modo}
      eventoId={eventoId}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}

const overlay = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,.4)",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  zIndex: 999
};

const modal = {
  background: "#fff",
  padding: 20,
  borderRadius: 8,
  width: 420,
  maxHeight: "90vh",
  overflowY: "auto"
};
