import { useSyncExternalStore } from "react";

// Preferência de aparência: "claro", "escuro" ou "sistema" (segue o celular).
// O index.html aplica o tema antes do React carregar, para não piscar.
const CHAVE = "tema";
const PREFERENCIAS = ["claro", "escuro", "sistema"];
const midiaEscura = window.matchMedia("(prefers-color-scheme: dark)");
const ouvintes = new Set();

function lerPreferencia() {
  const salvo = localStorage.getItem(CHAVE);
  return PREFERENCIAS.includes(salvo) ? salvo : "sistema";
}

function resolver(preferencia) {
  if (preferencia === "sistema") return midiaEscura.matches ? "escuro" : "claro";
  return preferencia;
}

function aplicar() {
  const tema = resolver(lerPreferencia());
  document.documentElement.dataset.tema = tema;
  const cor = tema === "escuro" ? "#0f172a" : "#f2f2f7";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", cor);
  ouvintes.forEach(fn => fn());
}

midiaEscura.addEventListener("change", aplicar);
aplicar();

export function mudarTema(preferencia) {
  localStorage.setItem(CHAVE, preferencia);
  aplicar();
}

function assinar(fn) {
  ouvintes.add(fn);
  return () => ouvintes.delete(fn);
}

// { preferencia, tema } — tema é o que está na tela (claro/escuro)
export function useTema() {
  // Terceiro argumento: valor na pré-renderização do build (sem navegador)
  const preferencia = useSyncExternalStore(assinar, lerPreferencia, () => "sistema");
  const tema = useSyncExternalStore(assinar, () => document.documentElement.dataset.tema, () => "claro");
  return { preferencia, tema };
}
