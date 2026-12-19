import express from "express";
import {
  crearTask,
  actualizarTask,
  eliminarTask,
  listarTasks,
  listarTasksPorProyecto,
  listarTasksPorDesarrollador,
  listarTasksPorProyectoYDev,
  obtenerTareasOrdenadasController,
  iniciarTareas,
  pausarOCompletarTareaController
} from "./task.controller.js";
import { authAdmin, auth } from "../../middlewares/auth.js";
import { authorizeCurrentProject, authorizeCurrentTask, authorizeCompanyRecords } from '../companies/tenant.auth.js';
import { addTask } from "./task.service.js";
import Task from './task.model.js';
import Project from '../projects/project.model.js';
import { listWorkSessions, correctWorkSession } from './timeCorrection.service.js';
import {
  listarTareasPendientesDeCalificar,
  calificarTareaParaPreferencias
} from "../taskPreference/taskPreference.controller.js";

const router = express.Router();

router.get('/:taskId/sesiones', auth, authorizeCurrentTask(), async (req, res) => {
  try { res.json(await listWorkSessions(req.params.taskId, req.user)); }
  catch (error) { res.status(error.status || 500).json({ error: error.status ? error.message : 'No se pudieron cargar las sesiones.' }); }
});
router.patch('/:taskId/sesiones/:sessionId', auth, authorizeCurrentTask(), async (req, res) => {
  try {
    const result = await correctWorkSession(req.params.taskId, req.params.sessionId, req.body, req.user);
    req.auditRegistrada = true;
    res.json(result);
  } catch (error) {
    console.error('Corrección de tiempo:', error.message);
    res.status(error.status || 500).json({ error: error.status ? error.message : 'No se pudo guardar la corrección. No se aplicaron cambios.' });
  }
});

// Preferencias de habilidades del desarrollador
router.get("/mis-tareas/pendientes-calificacion", auth, listarTareasPendientesDeCalificar);
router.post("/:taskId/calificar-preferencia", auth, async (req, res, next) => {
  try {
    if (req.user.rol !== 'user' || !mongoose.isValidObjectId(req.params.taskId)) return res.status(404).json({ error: 'Tarea no encontrada' });
    const task = await Task.findById(req.params.taskId).select('proyecto').lean();
    const project = task && await Project.exists({ _id: task.proyecto, empresa: req.user.empresa ?? null });
    if (!project) return res.status(404).json({ error: 'Tarea no encontrada' });
    return next();
  } catch (error) { return next(error); }
}, calificarTareaParaPreferencias);

// Crear
router.post("/:projectId", authAdmin, authorizeCurrentProject('projectId', { adminOnly: true }), crearTask);

// Actualización de tarea
router.patch("/:taskId", authAdmin, authorizeCurrentTask({ adminOnly: true }), actualizarTask);

// Eliminar
router.delete("/:taskId", authAdmin, authorizeCurrentTask({ adminOnly: true }), eliminarTask);

// Listar por proyecto
router.get("/proyecto/:projectId", auth, authorizeCurrentProject(), listarTasksPorProyecto);

// Listar por desarrollador
router.get("/desarrollador/:userId", auth, listarTasksPorDesarrollador);

// Listar todas las tareas (solo admin)
router.get("/", authAdmin, listarTasks)

// Listar tarea por proyecto y desarrollador
router.get("/proyecto/:projectId/desarrollador/:developerId", auth, authorizeCurrentProject(), (req, res, next) => {
  if (req.user.rol === 'user' && String(req.user._id) !== req.params.developerId) return res.status(404).json({ error: 'No encontrado' });
  next();
}, listarTasksPorProyectoYDev);

// Obtener tareas ordenadas por prioridad y dificultad
router.get("/ordenadas/:projectId", authAdmin, authorizeCurrentProject('projectId', { adminOnly: true }), obtenerTareasOrdenadasController);

// Cambiar el estado de una tarea a "en curso"
router.put("/:taskId/iniciar", auth, authorizeCurrentTask(), iniciarTareas)

// Cambiar el estado de una tarea a "pausada-completada"
router.put("/:taskId/accion", auth, authorizeCurrentTask(), pausarOCompletarTareaController);

// 📌 Ruta para crear varias tareas dentro de un proyecto
router.post("/bulk/:projectId", authAdmin, authorizeCurrentProject('projectId', { adminOnly: true }), async (req, res) => {
  const { projectId } = req.params;
  const tareas = req.body;

  if (!Array.isArray(tareas)) {
    return res.status(400).json({ error: "Debe enviar un arreglo de tareas" });
  }

  const resumen = [];

  for (const tareaData of tareas) {
    try {
      const task = await addTask({ ...tareaData, proyecto: projectId }, req.user._id);
      resumen.push({
        descripcion: tareaData.descripcion,
        estado: "ok",
        id: task._id
      });
    } catch (error) {
      resumen.push({
        descripcion: tareaData.descripcion,
        estado: "error",
        mensaje: error.message
      });
    }
  }

  res.json({ message: "Tareas procesadas", resumen });
});

// TaskLog masivos 
// routes/taskLog.routes.js
import TaskLog from "../task/taskLog.model.js";
import mongoose from "mongoose";
/**
 * POST /tasklogs/masivo
 * Inserta múltiples logs de tareas de manera masiva
 * Verifica que los IDs de tarea y desarrollador sean válidos
 */

import { actualizarRendimientoDesarrollador, actualizarPuntuacionCalidadDesarrollador } from "../users/user.service.js"; // importa tu función

router.post("/taskLog/masivo", authAdmin, authorizeCompanyRecords(req => req.body?.logs, { requireTask: true }), async (req, res) => {
  try {
    const logs = req.body.logs;

    if (!Array.isArray(logs) || logs.length === 0) {
      return res.status(400).json({ error: "No hay logs para guardar" });
    }

    // ✅ Filtrar logs con IDs válidos
    const logsValidos = logs.filter(
      (log) =>
        /* mongoose.Types.ObjectId.isValid(log.tarea) && */
        mongoose.Types.ObjectId.isValid(log.desarrollador)
    );

    if (logsValidos.length === 0) {
      return res.status(400).json({ error: "No hay logs con IDs válidos" });
    }

    // ✅ Insertar los logs válidos
    const resultado = await TaskLog.insertMany(logsValidos);

    // ✅ Obtener los IDs únicos de desarrolladores para actualizar su rendimiento
    const desarrolladoresAActualizar = [
      ...new Set(logsValidos.map((log) => log.desarrollador.toString())),
    ];

    // ✅ Actualizar rendimiento de cada desarrollador en paralelo
    const actualizaciones = await Promise.all(
      desarrolladoresAActualizar.map(async (devId) => {
        try {
          const nuevoPromedio = await actualizarRendimientoDesarrollador(devId);
          return { devId, nuevoPromedio };
        } catch (err) {
          console.error(`Error actualizando rendimiento de ${devId}:`, err);
          return { devId, error: err.message };
        }
      })
    );

    // Actualizar puntuación de calidad de cada desarrollador en paralelo
    const actualizacionesCalidad = await Promise.all(
      desarrolladoresAActualizar.map(async (devId) => {
        try {
          const nuevaPuntuacion = await actualizarPuntuacionCalidadDesarrollador(devId);
          return { devId, nuevaPuntuacion };
        } catch (err) {
          console.error(`Error actualizando puntuación de calidad de ${devId}:`, err);
          return { devId, error: err.message };
        }
      })
    );

    res.status(201).json({
      mensaje: "Logs guardados correctamente",
      cantidad: resultado.length,
      actualizaciones,
      actualizacionesCalidad,
      logs: resultado,
    });
  } catch (error) {
    console.error("❌ Error en /taskLog/masivo:", error);
    res.status(500).json({ error: error.message });
  }
});


export default router;
