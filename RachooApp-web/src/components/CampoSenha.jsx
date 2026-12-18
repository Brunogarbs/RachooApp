import { useId, useState } from "react";
import { REGRAS_SENHA, forcaDaSenha } from "../utils/senha";
import Icone from "./Icone";

// Campo de senha com botão de mostrar/esconder
export function CampoSenha({ rotulo, valor, onChange, autoComplete = "current-password", autoFocus, placeholder }) {
  const [visivel, setVisivel] = useState(false);
  const id = useId();
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <span className="campo-senha">
        <input
          id={id}
          type={visivel ? "text" : "password"}
          value={valor}
          onChange={e => onChange(e.target.value)}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          placeholder={placeholder}
          required
        />
        <button
          type="button"
          className="botao-icone"
          onClick={() => setVisivel(v => !v)}
          aria-label={visivel ? "Esconder senha" : "Mostrar senha"}
        >
          <Icone nome={visivel ? "olhoFechado" : "olho"} tamanho={20} />
        </button>
      </span>
    </div>
  );
}

const NIVEIS = ["", "Fraca", "Fraca", "Boa", "Forte"];

// Senha nova + confirmação, com as regras e a força aparecendo enquanto digita
export function CamposSenhaNova({ senha, onSenha, repetir, onRepetir, rotulo = "Senha", autoFocus }) {
  const forca = forcaDaSenha(senha);
  const diferente = repetir.length > 0 && repetir !== senha;
  return (
    <>
      <CampoSenha rotulo={rotulo} valor={senha} onChange={onSenha} autoComplete="new-password" autoFocus={autoFocus} />
      {senha && (
        <div className="senha-forca" aria-live="polite">
          <div className={`senha-barras nivel-${forca}`} aria-hidden="true">
            <span /><span /><span /><span />
          </div>
          <span className="pequeno">{NIVEIS[forca]}</span>
        </div>
      )}
      <ul className="senha-regras">
        {REGRAS_SENHA.map(r => (
          <li key={r.id} className={r.ok(senha) ? "ok" : ""}>
            <Icone nome={r.ok(senha) ? "certo" : "ponto"} tamanho={14} />
            {r.texto}
          </li>
        ))}
      </ul>
      <CampoSenha rotulo="Confirme a senha" valor={repetir} onChange={onRepetir} autoComplete="new-password" />
      {diferente && <p className="senha-diferente pequeno" role="alert">As senhas não são iguais</p>}
    </>
  );
}
