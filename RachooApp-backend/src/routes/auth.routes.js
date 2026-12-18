import { Router } from "express";
import { register, login, confirmarEmail, reenviarConfirmacao, esqueciSenha, redefinirSenha, entrarComGoogle } from "../controllers/auth.controller.js";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.post("/confirmar-email", confirmarEmail);
router.post("/reenviar-confirmacao", reenviarConfirmacao);
router.post("/esqueci-senha", esqueciSenha);
router.post("/redefinir-senha", redefinirSenha);
router.post("/google", entrarComGoogle);

export default router;
