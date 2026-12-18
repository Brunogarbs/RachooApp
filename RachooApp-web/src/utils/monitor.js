/* global __SENTRY_DSN__ */
// Relatório de erros do site (Sentry), carregado só quando SENTRY_DSN_WEB
// existe. Nada pessoal vai junto: sem email, sem query (links de senha têm
// token) e sem o conteúdo das requisições.
const limparUrl = url => (typeof url === "string" ? url.split("?")[0].split("#")[0] : url);

export async function ligarMonitor() {
  if (!__SENTRY_DSN__) return;
  const Sentry = await import("@sentry/react");
  Sentry.init({
    dsn: __SENTRY_DSN__,
    environment: import.meta.env.MODE,
    sendDefaultPii: false,
    tracesSampleRate: 0,
    beforeSend(evento) {
      if (evento.request) evento.request = { url: limparUrl(evento.request.url) };
      delete evento.user;
      return evento;
    },
    beforeBreadcrumb(migalha) {
      if (migalha.category === "console") return null;
      if (migalha.data) {
        for (const chave of ["url", "from", "to"]) migalha.data[chave] = limparUrl(migalha.data[chave]);
      }
      return migalha;
    }
  });
}
