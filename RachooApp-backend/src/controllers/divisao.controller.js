import { calcularDivisaoFinal } from "../services/divisao.service.js";
import { buscarEventoDoUsuario } from "../utils/acesso.js";

export async function resumoEvento(req, res) {
  const evento = await buscarEventoDoUsuario(req.params.eventoId, req.userId);
  const resultado = await calcularDivisaoFinal(evento.id);

  return res.json(resultado);
}
