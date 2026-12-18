import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import {
  createPessoa,
  listPessoas,
  updatePix,
  updatePessoa,
  deletePessoa,
  reenviarConvite,
  enviarLembretePagamento,
  verMeusDados,
  atualizarMeusDados
} from "../controllers/pessoa.controller.js";

const router = Router();

router.use(authMiddleware);

router.post("/", createPessoa);
router.get("/evento/:eventoId", listPessoas);
router.get("/meus-dados/:eventoId", verMeusDados);
router.put("/meus-dados/:eventoId", atualizarMeusDados);
router.post("/:id/lembrete", enviarLembretePagamento);
router.put("/:id/pix", updatePix);
router.post("/:id/convite", reenviarConvite);
router.put("/:id", updatePessoa);
router.delete("/:id", deletePessoa);

export default router;
