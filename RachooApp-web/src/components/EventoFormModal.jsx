import { useEffect, useState } from "react";
import api, { mensagemErro } from "../api/api";
import { useAviso } from "./Aviso";
import Folha from "./Folha";
import { formatarChavePix, mascaraDocumento, mascaraTelefone, tipoDoDocumento } from "../utils/pix";

// exemplo e teclado do celular para cada tipo de chave
// "DOC" junta CPF e CNPJ: o tipo certo sai do que foi digitado
const PIX_TIPOS = [
  { value: "DOC", label: "CPF ou CNPJ", exemplo: "000.000.000-00", teclado: "numeric" },
  { value: "EMAIL", label: "Email", exemplo: "nome@email.com", teclado: "email" },
  { value: "TELEFONE", label: "Telefone", exemplo: "(11) 98888-7777", teclado: "tel" },
  { value: "CHAVE_ALEATORIA", label: "Chave aleatória", exemplo: "Cole a chave", teclado: "text" }
];

const pessoaVazia = { nome: "", email: "", pixTipo: "", pixChave: "", enviarConvite: true };

const emailOk = email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

// Enquanto digita o email, pesquisa se a pessoa já tem conta e diz que
// convite ela vai receber. Também preenche o nome, se estiver vazio.
function BuscaPorEmail({ pessoa, onChange }) {
  const email = pessoa.email.trim().toLowerCase();
  const [resultado, setResultado] = useState(null); // { email, cadastrado, nome }

  useEffect(() => {
    if (!emailOk(email)) return;
    let ativo = true;
    const timer = setTimeout(() => {
      api.get("/me/buscar-usuario", { params: { email } })
        .then(({ data }) => ativo && setResultado({ email, ...data }))
        .catch(() => {});
    }, 450);
    return () => {
      ativo = false;
      clearTimeout(timer);
    };
  }, [email]);

  if (!email) {
    return (
      <p className="busca-email suave pequeno">
        Sem email? Tudo bem: a pessoa pode entrar depois pelo link de convite do evento.
      </p>
    );
  }
  if (!emailOk(email) || resultado?.email !== email) return null;

  return (
    <div className={`busca-email ${resultado.cadastrado ? "tem-conta" : ""}`}>
      <p className="pequeno">
        {resultado.cadastrado
          ? <><strong>{resultado.nome}</strong> já usa o rachoo e vai ver o evento.</>
          : "Ainda não tem conta no rachoo."}
        {resultado.cadastrado && !pessoa.nome && (
          <>
            {" "}
            <button type="button" className="btn-texto" onClick={() => onChange({ ...pessoa, nome: resultado.nome })}>
              Usar o nome
            </button>
          </>
        )}
      </p>
      <label className="opcao pequeno">
        <input
          type="checkbox"
          checked={pessoa.enviarConvite}
          onChange={e => onChange({ ...pessoa, enviarConvite: e.target.checked })}
        />
        <span>
          {resultado.cadastrado ? "Avisar por email que foi adicionada" : "Enviar convite por email para se cadastrar"}
        </span>
      </label>
    </div>
  );
}

const ehDocumento = tipo => tipo === "CPF" || tipo === "CNPJ";

function CamposPessoa({ pessoa, onChange, buscar = false }) {
  const editar = campo => e => onChange({ ...pessoa, [campo]: e.target.value });
  const tipoSelecionado = ehDocumento(pessoa.pixTipo) ? "DOC" : pessoa.pixTipo || "";
  const tipoPix = PIX_TIPOS.find(t => t.value === tipoSelecionado);

  function trocarTipo(e) {
    const valor = e.target.value;
    const pixTipo = valor === "DOC" ? tipoDoDocumento(pessoa.pixChave) : valor;
    // Ao trocar de tipo, a chave antiga quase nunca serve
    onChange({ ...pessoa, pixTipo, pixChave: "" });
  }

  function editarChave(e) {
    const valor = e.target.value;
    if (ehDocumento(pessoa.pixTipo)) {
      onChange({ ...pessoa, pixTipo: tipoDoDocumento(valor), pixChave: mascaraDocumento(valor) });
    } else if (pessoa.pixTipo === "TELEFONE") {
      onChange({ ...pessoa, pixChave: mascaraTelefone(valor) });
    } else {
      onChange({ ...pessoa, pixChave: valor });
    }
  }
  return (
    <>
      <div className="campo-linha">
        <label className="campo">
          <span>Nome</span>
          <input value={pessoa.nome} onChange={editar("nome")} />
        </label>
        <label className="campo">
          <span>Email (opcional)</span>
          <input
            type="email"
            inputMode="email"
            autoCapitalize="off"
            value={pessoa.email || ""}
            onChange={editar("email")}
          />
        </label>
      </div>
      {buscar && <BuscaPorEmail pessoa={pessoa} onChange={onChange} />}
      <div className="campo-linha">
        <label className="campo">
          <span>Tipo do PIX</span>
          <select value={tipoSelecionado} onChange={trocarTipo}>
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
            onChange={editarChave}
            placeholder={pessoa.pixTipo === "CNPJ" ? "00.000.000/0000-00" : tipoPix?.exemplo}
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
  async function adicionarPessoa() {
    if (!novaPessoa.nome.trim()) {
      avisar("Preencha o nome", "erro");
      return;
    }
    const email = novaPessoa.email.trim().toLowerCase();
    if (email && !emailOk(email)) {
      avisar("Email inválido", "erro");
      return;
    }
    if (email && lista.some(p => p.email?.toLowerCase() === email)) {
      avisar("Já tem alguém com esse email no evento", "erro");
      return;
    }
    if (Boolean(novaPessoa.pixTipo) !== Boolean(novaPessoa.pixChave)) {
      avisar("Preencha o tipo e a chave do PIX juntos (ou deixe os dois vazios)", "erro");
      return;
    }

    if (modo === "create") {
      setPessoasTemp(prev => [...prev, { ...novaPessoa, email }]);
    } else {
      try {
        const { data } = await api.post("/pessoas", { ...novaPessoa, email, eventoId });
        if (data.conviteEnviado === true) avisar(`Convite enviado para ${email}`);
        else if (data.conviteEnviado === false) avisar("Pessoa adicionada, mas o email não saiu agora. Tente reenviar.", "erro");
        else avisar("Pessoa adicionada");
        recarregarPessoas();
      } catch (err) {
        avisar(mensagemErro(err), "erro");
        return;
      }
    }
    setNovaPessoa(pessoaVazia);
  }

  async function reenviarConvite(p) {
    try {
      await api.post(`/pessoas/${p.id}/convite`);
      avisar(`Convite reenviado para ${p.email}`);
    } catch (err) {
      avisar(mensagemErro(err), "erro");
    }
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
        let convites = 0;
        for (const p of pessoasTemp) {
          const { data: pessoa } = await api.post("/pessoas", {
            nome: p.nome,
            email: p.email,
            pixTipo: p.pixTipo,
            pixChave: p.pixChave,
            enviarConvite: p.enviarConvite,
            eventoId: data.id
          });
          if (pessoa.conviteEnviado) convites++;
        }
        avisar(convites ? `Evento criado. ${convites} ${convites === 1 ? "convite enviado" : "convites enviados"} por email.` : "Evento criado");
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
          <li key={p.id || `${i}-${p.nome}`}>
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
                  <div className="suave pequeno">
                    {p.email || "sem email"}
                    {modo === "edit" && !p.criador && p.userId && <span className="etiqueta recebe">tem conta</span>}
                    {modo === "edit" && p.email && !p.userId && <span className="etiqueta neutra">convidado</span>}
                  </div>
                  {p.pixChave && <div className="suave pequeno">PIX: {formatarChavePix(p.pixTipo, p.pixChave)}</div>}
                </div>
                {modo === "edit" ? (
                  <>
                    {p.email && !p.userId && (
                      <button type="button" className="btn-texto" onClick={() => reenviarConvite(p)}>
                        Reenviar
                      </button>
                    )}
                    <button type="button" className="btn-texto" onClick={() => setPessoaEditando({ ...p, pixChave: formatarChavePix(p.pixTipo, p.pixChave) })}>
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
        <CamposPessoa pessoa={novaPessoa} onChange={setNovaPessoa} buscar />
        <button type="button" className="btn btn-secundario btn-largo" onClick={adicionarPessoa}>
          Adicionar ao evento
        </button>
        <p className="suave pequeno" style={{ marginTop: 8 }}>
          Só o nome é obrigatório. Para quem não tem email, use o link em "Convidar pessoas" no evento.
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
