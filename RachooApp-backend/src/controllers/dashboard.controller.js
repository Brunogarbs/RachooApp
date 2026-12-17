import { gerarDashboardEvento } from "../services/dashboard.service.js";
import { buscarAcessoEvento } from "../utils/acesso.js";

// Disponível para o dono e para os participantes do evento
export async function dashboardEvento(req, res) {
  const { evento, papel, minhaPessoaId } = await buscarAcessoEvento(req.params.eventoId, req.userId);
  const dashboard = await gerarDashboardEvento(evento.id);

  return res.json({
    evento: { id: evento.id, nome: evento.nome },
    papel,
    minhaPessoaId,
    ...dashboard
  });
}
