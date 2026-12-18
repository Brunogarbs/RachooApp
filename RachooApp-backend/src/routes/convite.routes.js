import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { verConvite, situacaoConvite, entrarPeloConvite } from "../controllers/convite.controller.js";

const router = Router();

router.get("/:codigo", verConvite);
router.get("/:codigo/situacao", authMiddleware, situacaoConvite);
router.post("/:codigo/entrar", authMiddleware, entrarPeloConvite);

export default router;
