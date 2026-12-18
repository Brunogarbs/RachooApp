import { prisma } from "../lib/prisma.js";
import { buscarAcessoEvento, buscarEventoDoUsuario } from "../utils/acesso.js";
import { tipoDoArquivo } from "./comprovante.controller.js";
import { texto } from "../utils/http.js";
import { criarExemplos } from "../services/exemplos.service.js";
import { gerarCodigoConvite } from "../utils/verificacao.js";
import { buscarDadosEvento, calcularSaldos } from "../services/divisao.service.js";
import { paraReais } from "../utils/dinheiro.js";
import { listarHistorico, registrar } from "../services/historico.service.js";

const ICONE_MAXIMO = 16;
const DESCRICAO_MAXIMA = 280;
export const FOTO_MAXIMA = 1024 * 1024; // 1 MB (o app manda reduzida)

// Lê nome, descrição e ícone do corpo. Retorna { erro } ou { dados }
function lerEvento(body, parcial = false) {
  const dados = {};
  if (!parcial || body?.nome !== undefined) {
    dados.nome = texto(body?.nome);
    if (!dados.nome) return { erro: "Nome do evento é obrigatório" };
    if (dados.nome.length > 80) return { erro: "Nome do evento muito longo" };
  }
  if (body?.descricao !== undefined) {
    dados.descricao = texto(body.descricao) || null;
    if (dados.descricao && dados.descricao.length > DESCRICAO_MAXIMA) {
      return { erro: `A descrição pode ter até ${DESCRICAO_MAXIMA} caracteres` };
    }
  }
  if (body?.icone !== undefined) {
    dados.icone = texto(body.icone) || null;
    // Só emoji: nada de letra, número ou texto comprido
    if (dados.icone && (dados.icone.length > ICONE_MAXIMO || /[\p{L}\p{N}<>]/u.test(dados.icone))) {
      return { erro: "Ícone inválido" };
    }
  }
  return { dados };
}

// Criar evento. Quem cria já entra como pessoa do evento.
export async function createEvento(req, res) {
  const { dados, erro } = lerEvento(req.body);
  if (erro) {
    return res.status(400).json({ error: erro });
  }

  const user = await prisma.user.findUnique({ where: { id: req.userId }, select: { nome: true, email: true, pixTipo: true, pixChave: true } });
  const evento = await prisma.evento.create({
    data: {
      ...dados,
      userId: req.userId,
      codigoConvite: gerarCodigoConvite(),
      pessoas: { create: { nome: user.nome, email: user.email, userId: req.userId, pixTipo: user.pixTipo, pixChave: user.pixChave } }
    }
  });
  await registrar({ eventoId: evento.id, userId: req.userId, tipo: "evento_criado", texto: "criou o evento" });

  return res.status(201).json(evento);
}

// Listar eventos do usuário: os que ele criou e os de que participa
// (pessoa do evento vinculada à conta dele pelo email)
export async function listEventos(req, res) {
  const eventos = await prisma.evento.findMany({
    where: {
      OR: [{ userId: req.userId }, { pessoas: { some: { userId: req.userId } } }]
    },
    include: { user: { select: { nome: true } } },
    orderBy: { createdAt: "desc" }
  });

  // Resumo para o card de cada evento: totais e a situação de quem está logado
  const resumos = await Promise.all(eventos.map(async evento => {
    const { pessoas, gastos, pagamentos } = await buscarDadosEvento(evento.id);
    const saldos = calcularSaldos(pessoas, gastos, pagamentos);
    const eu = saldos.find(s => s.pessoa.userId === req.userId);
    return {
      totalGasto: paraReais(saldos.reduce((soma, s) => soma + s.pagou, 0)),
      totalPessoas: pessoas.length,
      totalGastos: gastos.length,
      meuSaldo: eu ? paraReais(eu.saldo) : null
    };
  }));

  return res.json(
    eventos.map(({ user, ...evento }, i) => ({
      ...evento,
      ...resumos[i],
      papel: evento.userId === req.userId ? "dono" : "participante",
      criadoPor: user.nome
    }))
  );
}

// Buscar evento por ID
export async function getEventoById(req, res) {
  const evento = await buscarEventoDoUsuario(req.params.id, req.userId);
  return res.json(evento);
}

// Atualizar evento (nome, descrição, ícone)
export async function updateEvento(req, res) {
  const { dados, erro } = lerEvento(req.body, true);
  if (erro) {
    return res.status(400).json({ error: erro });
  }

  const evento = await buscarEventoDoUsuario(req.params.id, req.userId);

  const eventoAtualizado = await prisma.evento.update({
    where: { id: evento.id },
    data: dados
  });
  if (eventoAtualizado.nome !== evento.nome) {
    await registrar({
      eventoId: evento.id,
      userId: req.userId,
      tipo: "evento_editado",
      texto: `renomeou o evento para "${eventoAtualizado.nome}"`
    });
  }

  return res.json(eventoAtualizado);
}

// Foto do evento: PUT com o arquivo no corpo (JPG, PNG ou WEBP)
export async function enviarFotoEvento(req, res) {
  const evento = await buscarEventoDoUsuario(req.params.id, req.userId);
  const dados = req.body;
  const tipo = Buffer.isBuffer(dados) ? tipoDoArquivo(dados) : null;
  if (!tipo || tipo === "application/pdf") {
    return res.status(400).json({ error: "Envie uma foto (JPG, PNG ou WEBP)" });
  }
  const agora = new Date();
  await prisma.$transaction([
    prisma.eventoFoto.upsert({
      where: { eventoId: evento.id },
      create: { eventoId: evento.id, tipo, dados },
      update: { tipo, dados }
    }),
    prisma.evento.update({ where: { id: evento.id }, data: { fotoAtualizadaEm: agora } })
  ]);
  return res.json({ fotoAtualizadaEm: agora });
}

export async function apagarFotoEvento(req, res) {
  const evento = await buscarEventoDoUsuario(req.params.id, req.userId);
  await prisma.$transaction([
    prisma.eventoFoto.deleteMany({ where: { eventoId: evento.id } }),
    prisma.evento.update({ where: { id: evento.id }, data: { fotoAtualizadaEm: null } })
  ]);
  return res.status(204).send();
}

// Qualquer pessoa do evento vê a foto
export async function verFotoEvento(req, res) {
  const { evento } = await buscarAcessoEvento(req.params.id, req.userId);
  const foto = await prisma.eventoFoto.findUnique({ where: { eventoId: evento.id } });
  if (!foto) {
    return res.status(404).json({ error: "Evento sem foto" });
  }
  res.set({
    "Content-Type": foto.tipo,
    "Cache-Control": "private, max-age=86400",
    "X-Content-Type-Options": "nosniff"
  });
  return res.send(Buffer.from(foto.dados));
}

// Excluir evento (pessoas, gastos e divisões são removidos em cascata)
export async function deleteEvento(req, res) {
  const evento = await buscarEventoDoUsuario(req.params.id, req.userId);

  await prisma.evento.delete({ where: { id: evento.id } });

  return res.status(204).send();
}

// Cria eventos de exemplo para conhecer o app. Só para quem ainda não
// organiza nenhum evento, para não virar jeito de encher o banco.
export async function createExemplos(req, res) {
  const jaTem = await prisma.evento.count({ where: { userId: req.userId } });
  if (jaTem > 0) {
    return res.status(409).json({ error: "Os exemplos só podem ser criados enquanto você não tem eventos" });
  }

  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  const eventos = await criarExemplos(user);

  return res.status(201).json(eventos);
}

// Gera um link de convite novo (o anterior deixa de funcionar)
export async function novoLinkConvite(req, res) {
  const evento = await buscarEventoDoUsuario(req.params.id, req.userId);

  const atualizado = await prisma.evento.update({
    where: { id: evento.id },
    data: { codigoConvite: gerarCodigoConvite() }
  });

  return res.json({ codigoConvite: atualizado.codigoConvite });
}

// Histórico do evento: qualquer pessoa do evento vê. ?antes= pagina.
export async function verHistorico(req, res) {
  const acesso = await buscarAcessoEvento(req.params.id, req.userId);
  const antes = typeof req.query.antes === "string" ? req.query.antes : null;
  return res.json(await listarHistorico(acesso.evento.id, req.userId, antes));
}
