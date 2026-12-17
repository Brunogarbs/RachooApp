import { gerarDashboardEvento } from "../services/dashboard.service.js";
import { buscarEventoDoUsuario } from "../utils/acesso.js";

export async function dashboardEvento(req, res) {
  const evento = await buscarEventoDoUsuario(req.params.eventoId, req.userId);
  const dashboard = await gerarDashboardEvento(evento.id);

  return res.json({ evento: { id: evento.id, nome: evento.nome }, ...dashboard });
}
