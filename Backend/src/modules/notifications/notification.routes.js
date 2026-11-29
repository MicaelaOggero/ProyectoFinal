// routes/notifications.routes.js (o tasklog.routes.js)
import express from "express";
import { calificarCalidadDesdeNotificacionController, obtenerNotificacionesController } from "../notifications/notification.controller.js";
import { authAdmin, auth } from "../../middlewares/auth.js";
import Notification from './notification.model.js';
import mongoose from 'mongoose';

const router = express.Router();

// Obtener notificaciones 
router.get("/", auth, obtenerNotificacionesController);
router.patch('/:notificationId/leida', auth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.notificationId)) return res.status(404).json({ error: 'Notificación no encontrada' });
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.notificationId, receptor: req.user._id },
      { $set: { leida: true, leidaEn: new Date() } }, { new: true }
    );
    if (!notification) return res.status(404).json({ error: 'Notificación no encontrada' });
    return res.json({ ok: true });
  } catch (error) { return next(error); }
});

// Admin califica calidad desde una notificación
router.patch("/:notificationId/calificar", authAdmin,calificarCalidadDesdeNotificacionController);

export default router;
