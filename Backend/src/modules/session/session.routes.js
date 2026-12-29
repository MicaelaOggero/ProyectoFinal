import { Router } from "express";
import { auth, authToken } from "../../middlewares/auth.js";
import { requireCompleteProfile } from "../../middlewares/profileComplete.js";
import * as sessionController from "./session.controller.js";

const router = Router();

// Rutas de autenticación

// Registro tradicional, login y logout
router.post("/register", (req, res) => res.status(403).json({ error: 'Para registrarte necesitás una invitación de tu empresa.' }));
router.post("/login", sessionController.loginUser);
router.delete("/logout", sessionController.logoutUser);

// Gestión de perfil

// Obtener perfil del usuario logueado, actualizar su info y resetear su password
router.get("/profile", auth, sessionController.getProfile);

// Actualizar mi perfil del usuario logueado
router.put("/me", auth, sessionController.updateMe);

// Google OAuth

// Iniciar login con Google
router.get("/auth/google", sessionController.googleAuth);

// Callback de Google
router.get("/auth/google/callback", sessionController.googleCallback);

// Obtener sesión de Google (datos del usuario)
router.get("/google-session", auth, sessionController.getGoogleSession);
export default router;

// Solicitar y confirmar reseteo por email
router.post("/password-reset/request", sessionController.requestPasswordReset);
router.post("/password-reset/confirm", sessionController.confirmPasswordReset);

// Dashboard (info del usuario logueado)
router.get("/dashboard", auth, requireCompleteProfile, sessionController.dashboardController);
router.get("/developer-dashboard", auth, requireCompleteProfile, sessionController.developerDashboardController);
