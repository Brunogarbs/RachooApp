/* global __GOOGLE_CLIENT_ID__ */
// Client ID do login com Google (vem do build: GOOGLE_CLIENT_ID). Vazio: desligado.
export const GOOGLE_CLIENT_ID = __GOOGLE_CLIENT_ID__;
export const googleDisponivel = Boolean(GOOGLE_CLIENT_ID);
