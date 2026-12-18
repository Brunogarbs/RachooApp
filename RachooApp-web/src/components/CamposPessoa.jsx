import { useEffect, useState } from "react";
import api from "../api/api";
import { mascaraDocumento, mascaraTelefone, tipoDoDocumento } from "../utils/pix";
import { emailOk } from "../utils/pessoa";

// exemplo e teclado do celular para cada tipo de chave
// "DOC" junta CPF e CNPJ: o tipo certo sai do que foi digitado
const PIX_TIPOS = [
  { value: "DOC", label: "CPF ou CNPJ", exemplo: "000.000.000-00", teclado: "numeric" },
  { value: "EMAIL", label: "Email", exemplo: "nome@email.com", teclado: "email" },
  { value: "TELEFONE", label: "Telefone", exemplo: "(11) 98888-7777", teclado: "tel" },
  { value: "CHAVE_ALEATORIA", label: "Chave aleatória", exemplo: "Cole a chave", teclado: "text" }
];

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

export default function CamposPessoa({ pessoa, onChange, buscar = false, emailFixo = false }) {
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
          <span>{emailFixo ? "Email" : "Email (opcional)"}</span>
          <input
            type="email"
            inputMode="email"
            autoCapitalize="off"
            value={pessoa.email || ""}
            onChange={editar("email")}
            disabled={emailFixo}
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

