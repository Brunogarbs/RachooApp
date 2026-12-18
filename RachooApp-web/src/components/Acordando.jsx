import { useEffect, useState } from "react";
import api, { ouvirPendentes } from "../api/api";
import { Simbolo } from "./Marca";

const ESPERA_MS = 3500;

// Faixa no topo quando a API demora: no plano grátis do Render ela dorme
// depois de ~15 min parada e leva até um minuto para acordar.
export default function Acordando() {
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    // Já cutuca a API ao abrir o app, para ela ir acordando
    api.get("/health").catch(() => {});

    let timer;
    const parar = ouvirPendentes(pendentes => {
      clearTimeout(timer);
      if (pendentes > 0) {
        timer = setTimeout(() => setVisivel(true), ESPERA_MS);
      } else {
        setVisivel(false);
      }
    });
    return () => {
      parar();
      clearTimeout(timer);
    };
  }, []);

  if (!visivel) return null;

  return (
    <div className="acordando" role="status">
      <span className="acordando-logo"><Simbolo className="simbolo-girando" /></span>
      <span>
        <strong>Acordando o servidor…</strong>
        <br />
        Na primeira vez do dia pode levar até um minuto.
      </span>
    </div>
  );
}
