// Service worker do Rachoo App: notificações push. Não guarda páginas em cache
// (o app sempre carrega a versão mais nova da rede).

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", evento => evento.waitUntil(self.clients.claim()));

self.addEventListener("push", evento => {
  let dados = {};
  try {
    dados = evento.data ? evento.data.json() : {};
  } catch {
    dados = { corpo: evento.data?.text() };
  }
  evento.waitUntil(
    self.registration.showNotification(dados.titulo || "Rachoo App", {
      body: dados.corpo || "",
      icon: "/icon-192.png",
      badge: "/badge-96.png",
      tag: dados.tag,
      lang: "pt-BR",
      data: { url: dados.url || "/eventos" }
    })
  );
});

// Tocar na notificação: abre o app no lugar certo (reaproveita a aba aberta)
self.addEventListener("notificationclick", evento => {
  evento.notification.close();
  const caminho = evento.notification.data?.url || "/eventos";
  const destino = new URL(caminho.startsWith("/") ? caminho : "/eventos", self.location.origin).href;
  evento.waitUntil(
    (async () => {
      const abertas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const aba = abertas.find(c => new URL(c.url).origin === self.location.origin);
      if (aba) {
        await aba.focus();
        return aba.navigate(destino).catch(() => aba);
      }
      return self.clients.openWindow(destino);
    })()
  );
});
