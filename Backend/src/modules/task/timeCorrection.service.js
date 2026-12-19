import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import Task from './task.model.js';
import Session from './sesionTrabajo.js';
import TaskLog from './taskLog.model.js';
import Project from '../projects/project.model.js';
import User from '../users/user.model.js';
import FinalReport from '../reports/report.model.js';
import AuditEvent from '../audit/audit.model.js';

function fail(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}

export function validateCorrection(data) {
  const { tiempoTrabajadoHoras: hours, revision, motivo } = data || {};
  if (typeof hours !== 'number' || !Number.isFinite(hours) || hours < 0 || hours > 87600) {
    fail('Ingresá un tiempo válido entre 0 y 87.600 horas.');
  }
  if (!Number.isInteger(revision) || revision < 0) fail('Falta la versión de la sesión. Volvé a cargarla.');
  if (typeof motivo !== 'string' || motivo.trim().length < 5 || motivo.trim().length > 500) {
    fail('Indicá el motivo de la corrección (entre 5 y 500 caracteres).');
  }
  return { hours, revision, reason: motivo.trim() };
}

async function authorizedTask(taskId, actor, session = null) {
  if (!mongoose.isValidObjectId(taskId)) fail('Tarea no encontrada.', 404);
  const task = await Task.findById(taskId).session(session);
  if (!task || !['admin', 'user'].includes(actor.rol)) fail('Tarea no encontrada.', 404);
  const project = await Project.findOne({ _id: task.proyecto, empresa: actor.empresa ?? null }).session(session);
  if (!project || (actor.rol === 'user' && String(task.desarrolladorAsignado) !== String(actor._id))) {
    fail('Tarea no encontrada.', 404);
  }
  return { task, project };
}

export async function listWorkSessions(taskId, actor) {
  const { task } = await authorizedTask(taskId, actor);
  const sessions = await Session.find({ tareaId: taskId }).sort({ fechaInicio: -1 }).lean();
  return sessions.map(item => ({
    _id: item._id, fechaInicio: item.fechaInicio, fechaFin: item.fechaFin,
    tiempoTrabajadoHoras: item.tiempoTrabajadoHoras, estado: item.estado,
    editadaManualmente: item.editadaManualmente, motivoEdicion: item.motivoEdicion,
    revision: item.revisionTiempo || 0,
    editable: task.estado !== 'en curso' && !task.cronometroActivo && !task.sesionActiva && item.estado === 'cerrada' && !!item.fechaFin &&
      (actor.rol === 'admin' || String(item.desarrolladorAsignado) === String(actor._id)),
  }));
}

export async function correctWorkSession(taskId, sessionId, data, actor) {
  const { hours, revision, reason } = validateCorrection(data);
  if (!mongoose.isValidObjectId(sessionId)) fail('Sesión no encontrada.', 404);
  return mongoose.connection.transaction(async dbSession => {
    const { task, project } = await authorizedTask(taskId, actor, dbSession);
    if (task.estado === 'en curso' || task.cronometroActivo || task.sesionActiva) fail('Pausá o completá la tarea antes de corregir su tiempo.', 409);
    const work = await Session.findOne({ _id: sessionId, tareaId: taskId, proyectoId: project._id }).session(dbSession);
    if (!work || (actor.rol !== 'admin' && String(work.desarrolladorAsignado) !== String(actor._id))) {
      fail('Sesión no encontrada.', 404);
    }
    if (work.estado !== 'cerrada' || !work.fechaFin) fail('Solo se pueden corregir sesiones cerradas.', 409);
    if ((work.revisionTiempo || 0) !== revision) fail('Otra persona modificó esta sesión. Volvé a cargarla.', 409);
    const previous = work.tiempoTrabajadoHoras;
    if (hours === previous) fail('El tiempo ingresado es igual al registrado.');
    work.tiempoTrabajadoHoras = hours;
    work.editadaManualmente = true;
    work.motivoEdicion = reason;
    work.revisionTiempo = revision + 1;
    await work.save({ session: dbSession });

    // Preserve any legacy time that has no sessions, as well as other developers' work.
    const previousTotal = Number(task.tiempoInvertidoHoras) || 0;
    const total = previousTotal + hours - previous;
    if (total < -0.00000001) fail('El total de la tarea no coincide con sus sesiones. Debe revisarlo un administrador.', 409);
    task.tiempoInvertidoHoras = Math.max(0, total);
    task.porcentajeTiempoInvertido = task.tiempoEstimadoHoras > 0 ? task.tiempoInvertidoHoras / task.tiempoEstimadoHoras * 100 : 0;
    task.retrasada = task.tiempoInvertidoHoras > task.tiempoEstimadoHoras ||
      (!['completada', 'cancelada'].includes(task.estado) && !!task.fechaEstimadaFin && new Date() > task.fechaEstimadaFin);
    task.historial.push({ campo: 'tiempoInvertidoHoras', valorAnterior: previousTotal,
      valorNuevo: { horas: task.tiempoInvertidoHoras, sesion: work._id, motivo: reason }, cambiadoPor: actor._id, fechaCambio: new Date() });
    await task.save({ session: dbSession });

    // Completion records store the task total. Keep quality scores and dates intact.
    const logs = await TaskLog.find({ tarea: taskId }).session(dbSession);
    const affectedDevelopers = new Set();
    for (const log of logs) {
      log.tiempoInvertidoHoras = task.tiempoInvertidoHoras;
      if (log.estado !== 'cancelada') log.estado = task.tiempoInvertidoHoras > log.duracionEstimadaHoras ? 'retrasada' :
        task.tiempoInvertidoHoras < log.duracionEstimadaHoras ? 'adelantada' : 'completada';
      await log.save({ session: dbSession });
      affectedDevelopers.add(String(log.desarrollador));
    }
    for (const developerId of affectedDevelopers) {
      const allLogs = await TaskLog.find({ desarrollador: developerId }).session(dbSession);
      const values = allLogs.filter(log => log.tiempoInvertidoHoras > 0 && Number.isFinite(log.duracionEstimadaHoras))
        .map(log => log.duracionEstimadaHoras / log.tiempoInvertidoHoras * 100).filter(Number.isFinite);
      await User.updateOne({ _id: developerId }, { $set: {
        'rendimientoHistorico.promedioPorcentaje': values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0,
        'rendimientoHistorico.tareasCompletadas': values.length,
      } }, { session: dbSession });
    }
    const tasks = await Task.find({ proyecto: project._id }).session(dbSession);
    project.tiempoInvertidoTotalMinutos = tasks.reduce((sum, item) => sum + Math.round((item.tiempoInvertidoHoras || 0) * 60), 0);
    await project.save({ session: dbSession });
    await FinalReport.updateMany({ proyecto: project._id }, { $set: { revisionTiempoPendiente: randomUUID() } }, { session: dbSession });
    await AuditEvent.create([{
      empresa: actor.empresa ?? null, usuario: actor._id, accion: 'Corrección de tiempo', recurso: 'Tarea',
      ruta: `/api/task/${taskId}/sesiones/${sessionId}`, campos: ['tiempoInvertidoHoras'],
      cambios: [{ campo: 'tiempoInvertidoHoras', anterior: { total: previousTotal, sesion: sessionId, horasSesion: previous },
        nuevo: { total: task.tiempoInvertidoHoras, sesion: sessionId, horasSesion: hours, motivo: reason } }],
    }], { session: dbSession });
    return { message: 'Tiempo corregido correctamente.', task: {
      _id: task._id, tiempoInvertidoHoras: task.tiempoInvertidoHoras,
      porcentajeTiempoInvertido: task.porcentajeTiempoInvertido, retrasada: task.retrasada, historial: task.historial,
    } };
  });
}
