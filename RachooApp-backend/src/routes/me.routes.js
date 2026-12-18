import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { me, buscarUsuario, atualizarMe, trocarSenha } from "../controllers/me.controller.js";

const router = Router();

router.use(authMiddleware);

router.get("/", me);
router.get("/buscar-usuario", buscarUsuario);
router.put("/", atualizarMe);
router.put("/senha", trocarSenha);

export default router;
