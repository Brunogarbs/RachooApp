import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { limiteBusca, limiteSenha } from "../middlewares/limites.js";
import { me, buscarUsuario, atualizarMe, trocarSenha, excluirConta, sairDeTodos, baixarMeusDados, atualizarMeuPix } from "../controllers/me.controller.js";

const router = Router();

router.use(authMiddleware);

router.get("/", me);
router.get("/buscar-usuario", limiteBusca, buscarUsuario);
router.put("/", atualizarMe);
router.put("/pix", atualizarMeuPix);
router.put("/senha", limiteSenha, trocarSenha);
router.post("/sair-de-todos", sairDeTodos);
router.get("/dados", limiteBusca, baixarMeusDados);
router.delete("/", limiteSenha, excluirConta);

export default router;
