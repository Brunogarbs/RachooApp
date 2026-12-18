// PIX copia e cola (BR Code estático do Banco Central): o texto que o app do
// banco entende para pagar uma chave PIX, já com valor. O mesmo texto vira o
// QR Code. Formato EMV: cada campo é ID (2 dígitos) + tamanho (2) + valor.

const campo = (id, valor) => `${id}${String(valor.length).padStart(2, "0")}${valor}`;

// CRC16-CCITT (polinômio 0x1021, início 0xFFFF), exigido no fim do código
export function crc16(texto) {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(texto)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

// Nome e cidade: sem acento, só caracteres simples e no tamanho máximo
function simples(texto, maximo) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 .-]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maximo)
    .trim();
}

// chave: como a API guarda (CPF/CNPJ só caracteres, telefone +55..., email,
// chave aleatória). valor: em reais (opcional). descricao: aparece no app do
// banco de quem paga, se couber.
export function pixCopiaECola({ chave, nome, cidade = "BRASIL", valor, descricao, txid = "***" }) {
  if (!chave) return null;

  let conta = campo("00", "br.gov.bcb.pix") + campo("01", chave);
  const info = simples(descricao, 40);
  if (info && conta.length + 4 + info.length <= 99) conta += campo("02", info);
  if (conta.length > 99) return null;

  const partes = [
    campo("00", "01"),
    campo("26", conta),
    campo("52", "0000"),
    campo("53", "986"),
    valor > 0 ? campo("54", Number(valor).toFixed(2)) : "",
    campo("58", "BR"),
    campo("59", simples(nome, 25) || "RECEBEDOR"),
    campo("60", simples(cidade, 15) || "BRASIL"),
    campo("62", campo("05", txid))
  ].join("");

  const semCrc = `${partes}6304`;
  return semCrc + crc16(semCrc);
}
