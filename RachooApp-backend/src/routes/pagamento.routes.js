import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { createPagamento, deletePagamento } from "../controllers/pagamento.controller.js";

const router = Router();

router.use(authMiddleware);

router.post("/", createPagamento);
router.delete("/:id", deletePagamento);

export default router;
