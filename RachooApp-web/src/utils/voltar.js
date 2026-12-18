// Só aceita caminhos do próprio site (nada de "//outro-site.com")
export function destinoSeguro(caminho) {
  return typeof caminho === "string" && /^\/(?!\/)/.test(caminho) ? caminho : null;
}

// /convite/<codigo> => <codigo>
export function codigoDoVoltar(caminho) {
  return caminho?.match(/^\/convite\/([A-Za-z0-9_-]{8,32})/)?.[1] ?? null;
}
