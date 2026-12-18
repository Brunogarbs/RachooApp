import express, { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import {
  createEvento,
  listEventos,
  getEventoById,
  updateEvento,
  deleteEvento,
  createExemplos,
  novoLinkConvite,
  enviarFotoEvento,
  apagarFotoEvento,
  verFotoEvento,
  verHistorico,
  FOTO_MAXIMA
} from "../controllers/evento.controller.js";

const router = Router();

router.use(authMiddleware);

router.post("/", createEvento);
router.post("/exemplos", createExemplos);
router.get("/", listEventos);
router.get("/:id", getEventoById);
router.put("/:id", updateEvento);
router.delete("/:id", deleteEvento);
router.post("/:id/convite/novo", novoLinkConvite);
router.get("/:id/foto", verFotoEvento);
router.get("/:id/historico", verHistorico);
router.put("/:id/foto", express.raw({ type: () => true, limit: FOTO_MAXIMA }), enviarFotoEvento);
router.delete("/:id/foto", apagarFotoEvento);

export default router;
