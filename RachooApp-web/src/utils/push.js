import api from "../api/api";

// Notificações push (Web Push) deste aparelho.

export function pushSuportado() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

// iPhone/iPad só recebem push com o app instalado na Tela de Início
export function ehIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function estaInstalado() {
  return window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;
}

export function registrarServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}

// Chave VAPID (base64url) -> bytes, como o PushManager pede
export function chaveParaBytes(base64) {
  const padrao = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padrao), c => c.charCodeAt(0));
}

async function inscricaoAtual() {
  if (!pushSuportado()) return null;
  const registro = await navigator.serviceWorker.getRegistration();
  return registro ? registro.pushManager.getSubscription() : null;
}

// "ligado" | "desligado" | "bloqueado" | "indisponivel"
export async function estadoPush() {
  if (!pushSuportado()) return "indisponivel";
  if (Notification.permission === "denied") return "bloqueado";
  const inscricao = await inscricaoAtual();
  return inscricao && Notification.permission === "granted" ? "ligado" : "desligado";
}

export async function ligarPush() {
  const permissao = await Notification.requestPermission();
  if (permissao !== "granted") return permissao === "denied" ? "bloqueado" : "desligado";

  const registro = (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.register("/sw.js"));
  await navigator.serviceWorker.ready;
  const { data } = await api.get("/push/chave");
  let inscricao = await registro.pushManager.getSubscription();
  if (!inscricao) {
    inscricao = await registro.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: chaveParaBytes(data.chave)
    });
  }
  await api.post("/push/inscrever", inscricao.toJSON());
  return "ligado";
}

// Desliga neste aparelho. token: o da sessão (no logout ele já foi apagado
// quando a requisição sai)
export async function desligarPush(token = localStorage.getItem("token")) {
  const inscricao = await inscricaoAtual().catch(() => null);
  if (!inscricao) return;
  if (token) {
    await api
      .delete("/push/inscrever", { data: { endpoint: inscricao.endpoint }, headers: { Authorization: `Bearer ${token}` } })
      .catch(() => {});
  }
  await inscricao.unsubscribe().catch(() => {});
}
