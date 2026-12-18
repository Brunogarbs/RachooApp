import express, { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import {
  TAMANHO_MAXIMO,
  enviarComprovante,
  verComprovante,
  apagarComprovante
} from "../controllers/comprovante.controller.js";

const router = Router();

router.use(authMiddleware);

// O corpo é o próprio arquivo (o tipo real é conferido pelos bytes)
router.post("/", express.raw({ type: () => true, limit: TAMANHO_MAXIMO }), enviarComprovante);
router.get("/:id", verComprovante);
router.delete("/:id", apagarComprovante);

export default router;
