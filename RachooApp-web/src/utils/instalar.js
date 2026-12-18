// Guarda o pedido de instalação do navegador (Android/Chrome/Edge) para
// mostrar o botão "Instalar app" na hora que a pessoa quiser.
let pedido = null;
const ouvintes = new Set();

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    pedido = e;
    ouvintes.forEach(fn => fn(true));
  });
  window.addEventListener("appinstalled", () => {
    pedido = null;
    ouvintes.forEach(fn => fn(false));
  });
}

export function podeInstalar() {
  return Boolean(pedido);
}

export function ouvirInstalacao(fn) {
  ouvintes.add(fn);
  return () => ouvintes.delete(fn);
}

export async function instalar() {
  if (!pedido) return false;
  const atual = pedido;
  pedido = null;
  ouvintes.forEach(fn => fn(false));
  await atual.prompt();
  const { outcome } = await atual.userChoice;
  return outcome === "accepted";
}
