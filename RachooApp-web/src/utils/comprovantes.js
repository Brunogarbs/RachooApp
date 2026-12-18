import api from "../api/api";

export const TAMANHO_MAXIMO = 3 * 1024 * 1024;
const LADO_MAXIMO = 1600;

// Fotos de celular passam de 4 MB: reduz para no máximo `lado` px em JPEG
// antes de enviar. PDF vai como está.
export async function reduzirImagem(arquivo, lado = LADO_MAXIMO) {
  if (arquivo.type === "application/pdf") return arquivo;
  try {
    const imagem = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
    const escala = Math.min(1, lado / Math.max(imagem.width, imagem.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(imagem.width * escala);
    canvas.height = Math.round(imagem.height * escala);
    canvas.getContext("2d").drawImage(imagem, 0, 0, canvas.width, canvas.height);
    imagem.close?.();
    const blob = await new Promise(ok => canvas.toBlob(ok, "image/jpeg", 0.8));
    if (!blob) return arquivo;
    const nome = arquivo.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], nome, { type: "image/jpeg" });
  } catch {
    return arquivo;
  }
}

// alvo: { gastoId } ou { pagamentoId }
export async function enviarComprovante(alvo, arquivo) {
  const pronto = await reduzirImagem(arquivo);
  if (pronto.size > TAMANHO_MAXIMO) {
    throw new Error("Arquivo grande demais (máximo 3 MB)");
  }
  const { data } = await api.post("/comprovantes", pronto, {
    params: alvo,
    headers: {
      "Content-Type": pronto.type || "application/octet-stream",
      "x-nome-arquivo": encodeURIComponent(pronto.name || "comprovante")
    }
  });
  return data;
}

// O arquivo exige login, então vem por XHR e vira um endereço blob: local
const enderecos = new Map();
export async function enderecoComprovante(id) {
  if (!enderecos.has(id)) {
    const pedido = api
      .get(`/comprovantes/${id}`, { responseType: "blob" })
      .then(({ data }) => URL.createObjectURL(data));
    enderecos.set(id, pedido);
    pedido.catch(() => enderecos.delete(id));
  }
  return enderecos.get(id);
}

export function apagarComprovante(id) {
  enderecos.delete(id);
  return api.delete(`/comprovantes/${id}`);
}

// Foto do evento: quadrada não precisa, só pequena (512px)
export async function enviarFotoEvento(eventoId, arquivo) {
  const pronto = await reduzirImagem(arquivo, 512);
  if (!pronto.type.startsWith("image/")) throw new Error("Escolha uma imagem");
  if (pronto.size > 1024 * 1024) throw new Error("Imagem grande demais");
  const { data } = await api.put(`/eventos/${eventoId}/foto`, pronto, {
    headers: { "Content-Type": pronto.type }
  });
  return data;
}

// Endereço local da foto do evento; versao (fotoAtualizadaEm) troca o cache
export function enderecoFotoEvento(eventoId, versao) {
  const chave = `evento:${eventoId}:${versao}`;
  if (!enderecos.has(chave)) {
    const pedido = api
      .get(`/eventos/${eventoId}/foto`, { responseType: "blob" })
      .then(({ data }) => URL.createObjectURL(data));
    enderecos.set(chave, pedido);
    pedido.catch(() => enderecos.delete(chave));
  }
  return enderecos.get(chave);
}
