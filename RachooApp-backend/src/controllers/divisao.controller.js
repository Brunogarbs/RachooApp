import { calcularDivisaoFinal } from "../services/divisao.service.js";
import { buscarAcessoEvento } from "../utils/acesso.js";

// Disponível para o dono e para os participantes do evento
export async function resumoEvento(req, res) {
  const { evento } = await buscarAcessoEvento(req.params.eventoId, req.userId);
  const resultado = await calcularDivisaoFinal(evento.id);

  return res.json(resultado);
}
