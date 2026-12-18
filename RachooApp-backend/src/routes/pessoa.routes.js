import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { limiteEmails } from "../middlewares/limites.js";
import {
  createPessoa,
  listPessoas,
  updatePix,
  updatePessoa,
  deletePessoa,
  reenviarConvite,
  gerarLinkConvite,
  cancelarLinkConvite,
  enviarLembretePagamento,
  verMeusDados,
  atualizarMeusDados
} from "../controllers/pessoa.controller.js";

const router = Router();

router.use(authMiddleware);

router.post("/", limiteEmails, createPessoa);
router.get("/evento/:eventoId", listPessoas);
router.get("/meus-dados/:eventoId", verMeusDados);
router.put("/meus-dados/:eventoId", atualizarMeusDados);
router.post("/:id/lembrete", limiteEmails, enviarLembretePagamento);
router.put("/:id/pix", updatePix);
router.post("/:id/convite", limiteEmails, reenviarConvite);
router.post("/:id/link-convite", gerarLinkConvite);
router.delete("/:id/link-convite", cancelarLinkConvite);
router.put("/:id", updatePessoa);
router.delete("/:id", deletePessoa);

export default router;
