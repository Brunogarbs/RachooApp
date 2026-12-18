import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { chavePublica, inscrever, cancelar } from "../controllers/push.controller.js";

const router = Router();

router.use(authMiddleware);

router.get("/chave", chavePublica);
router.post("/inscrever", inscrever);
router.delete("/inscrever", cancelar);

export default router;
