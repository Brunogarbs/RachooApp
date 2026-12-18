import { useEffect, useRef, useState } from "react";
import { useTema } from "../utils/tema";
import { GOOGLE_CLIENT_ID as CLIENT_ID } from "../utils/google";

// Botão oficial "Continuar com o Google" (Google Identity Services).
// O Google devolve uma credencial (ID token) que a API confere.

let carregando = null;
let iniciado = false;
// Quem recebe a próxima credencial (o botão que está na tela)
let receber = null;

function carregarGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve();
  carregando ??= new Promise((pronto, falha) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = pronto;
    script.onerror = () => {
      carregando = null;
      falha(new Error("Google indisponível"));
    };
    document.head.appendChild(script);
  });
  return carregando;
}

// texto: "continue_with" | "signin_with" | "signup_with"
export default function BotaoGoogle({ onCredencial, texto = "continue_with" }) {
  const caixa = useRef(null);
  const { tema } = useTema();
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    receber = onCredencial;
    return () => {
      if (receber === onCredencial) receber = null;
    };
  }, [onCredencial]);

  useEffect(() => {
    if (!CLIENT_ID) return;
    let ativo = true;
    carregarGoogle()
      .then(() => {
        if (!ativo || !caixa.current) return;
        if (!iniciado) {
          window.google.accounts.id.initialize({
            client_id: CLIENT_ID,
            callback: resposta => receber?.(resposta.credential),
            ux_mode: "popup",
            auto_select: false
          });
          iniciado = true;
        }
        caixa.current.replaceChildren();
        window.google.accounts.id.renderButton(caixa.current, {
          type: "standard",
          theme: tema === "escuro" ? "filled_black" : "outline",
          size: "large",
          shape: "pill",
          text: texto,
          logo_alignment: "center",
          locale: "pt-BR",
          width: Math.min(400, Math.max(200, caixa.current.offsetWidth))
        });
      })
      .catch(() => ativo && setFalhou(true));
    return () => {
      ativo = false;
    };
  }, [tema, texto]);

  if (!CLIENT_ID) return null;
  if (falhou) {
    return <p className="suave pequeno botao-google-falhou">Não foi possível carregar o login do Google. Confira a internet.</p>;
  }
  return <div className="botao-google" ref={caixa} />;
}
