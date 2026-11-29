import { Router } from "express";
import { authAdmin } from "../../middlewares/auth.js";
import { processCsvRows } from './csvImport.service.js';
import {
  importarDesarrolladores,
  importarHabilidades,
  importarProyectos,
  importarTareas
} from "./import.controller.js";

const router = Router();
router.post('/csv/:type/:action', authAdmin, async (req, res) => {
  if (!['preview', 'confirm'].includes(req.params.action)) return res.status(404).json({ error: 'Acción no disponible.' });
  try { return res.json({ resultados: await processCsvRows(req.params.type, req.body?.filas, req.user, req.params.action === 'confirm') }); }
  catch (error) { return res.status(400).json({ error: error.message }); }
});

router.post("/developers", authAdmin, importarDesarrolladores);
router.post("/skills", authAdmin, importarHabilidades);
router.post("/projects", authAdmin, importarProyectos);
router.post("/tasks", authAdmin, importarTareas);

export default router;
