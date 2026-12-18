import * as Sentry from "@sentry/node";

// Relatório de erros (Sentry). Só liga com SENTRY_DSN. Nada pessoal vai
// junto: sem cabeçalhos (token), corpo (senha), cookies, query ou IP.
const ligado = Boolean(process.env.SENTRY_DSN);

if (ligado) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || "development",
    release: process.env.RENDER_GIT_COMMIT,
    sendDefaultPii: false,
    tracesSampleRate: 0,
    beforeSend(evento) {
      if (evento.request) {
        evento.request = { method: evento.request.method, url: evento.request.url?.split("?")[0] };
      }
      delete evento.user;
      return evento;
    },
    beforeBreadcrumb(migalha) {
      // Logs do console podem ter email/links com token
      return migalha.category === "console" ? null : migalha;
    }
  });
}

// Erro inesperado (500): manda para o Sentry com a rota, sem dados da pessoa
export function capturarErro(err, req) {
  if (!ligado) return;
  Sentry.withScope(escopo => {
    escopo.setTag("rota", req?.route?.path ? `${req.baseUrl}${req.route.path}` : "desconhecida");
    escopo.setContext("requisicao", { method: req?.method, path: req?.baseUrl ? req.baseUrl : req?.path });
    Sentry.captureException(err);
  });
}
