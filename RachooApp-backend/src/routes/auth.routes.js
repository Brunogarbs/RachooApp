import { Router } from "express";
import { register, login, confirmarEmail, reenviarConfirmacao } from "../controllers/auth.controller.js";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.post("/confirmar-email", confirmarEmail);
router.post("/reenviar-confirmacao", reenviarConfirmacao);

export default router;
