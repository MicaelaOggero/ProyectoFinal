import test from 'node:test';
import assert from 'node:assert/strict';
import Project from '../projects/project.model.js';
import Task from '../task/task.model.js';
import Session from '../task/sesionTrabajo.js';
import TaskLog from '../task/taskLog.model.js';
import User from '../users/user.model.js';
import Simulation from '../simulationAssignment/simulationAssignment.model.js';
import FinalProjectReport from './report.model.js';
import PerformanceFeedback from '../performanceFeedback/performanceFeedback.model.js';
import '../assignment/assignment.model.js';
import { getWeeklyProjectMetrics, getWeeklyTasksReport, getFinalProjectReport } from './report.service.js';

test('el resumen semanal muestra el estado actual y conserva sesiones cortas', async t => {
  const saved = { sessions: Session.find, logs: TaskLog.find, tasks: Task.find, users: User.find };
  t.after(() => { Session.find = saved.sessions; TaskLog.find = saved.logs; Task.find = saved.tasks; User.find = saved.users; });
  Session.find = filter => {
    assert.equal(filter.fechaFin.$lt.toISOString(), '2026-11-30T03:00:00.000Z');
    return { lean: async () => [{ tareaId: 't1', desarrolladorAsignado: 'd1', tiempoTrabajadoHoras: 1 / 3600 }] };
  };
  TaskLog.find = () => ({ lean: async () => [] });
  Task.find = () => ({ select: () => ({ lean: async () => [{ _id: 't1', estado: 'en curso', desarrolladorAsignado: 'd1' }, { _id: 't2', estado: 'pendiente' }] }) });
  User.find = () => ({ select: () => ({ lean: async () => [{ _id: 'd1', costoPorHora: 10 }] }) });
  const result = await getWeeklyProjectMetrics({ projectId: 'p', weekStart: '2026-11-23T03:00:00Z', weekEnd: '2026-11-30T03:00:00Z' });
  assert.equal(result.tareasEnProgreso, 1);
  assert.equal(result.tareasPendientes, 1);
  assert.equal(result.sesionesCerradas, 1);
  assert.ok(result.horasTrabajadas > 0);
});

test('el detalle semanal muestra tareas en curso aunque su sesión siga abierta', async t => {
  const saved = { project: Project.findById, sessions: Session.find, logs: TaskLog.find, tasks: Task.find, users: User.find, simulation: Simulation.findOne };
  t.after(() => { Project.findById = saved.project; Session.find = saved.sessions; TaskLog.find = saved.logs; Task.find = saved.tasks; User.find = saved.users; Simulation.findOne = saved.simulation; });
  Project.findById = () => ({ select: () => ({ lean: async () => ({ empresa: 'a' }) }) });
  Task.find = () => ({ lean: async () => [{ _id: 't1', estado: 'en curso', descripcion: 'Tarea', tiempoEstimadoHoras: 4, desarrolladorAsignado: 'd1' }] });
  Session.find = () => ({ lean: async () => [] });
  TaskLog.find = () => ({ lean: async () => [] });
  User.find = () => ({ select: () => ({ lean: async () => [{ _id: 'd1', nombre: 'Ana' }] }) });
  Simulation.findOne = () => ({ sort: () => ({ populate: async () => null }) });
  const result = await getWeeklyTasksReport({ projectId: 'p', weekStart: '2026-11-23T03:00:00Z', weekEnd: '2026-11-30T03:00:00Z' });
  assert.equal(result.tareasEnProgreso.length, 1);
  assert.equal(result.tareasEnProgreso[0].horasEsperadas, 4);
  assert.equal(result.tareasEnProgreso[0].horasInvertidas, 0);
});

test('la lectura del reporte final conserva los valores de formatos anteriores', async t => {
  const original = FinalProjectReport.findOne;
  t.after(() => { FinalProjectReport.findOne = original; });
  const legacy = { desarrolladores: [{ realHours: 1.5, promedioCalidad: 4 }] };
  FinalProjectReport.findOne = () => ({ sort: () => ({ lean: async () => legacy }) });
  const report = await getFinalProjectReport('project');
  assert.equal(report.desarrolladores[0].realHours, 1.5);
  assert.equal(report.desarrolladores[0].promedioCalidad, 4);
});

test('un reporte final con tiempo corregido se regenera con las nuevas horas y costos', async t => {
  const stale = { _id: 'report', revisionTiempoPendiente: 'correction-1', real: { tiempoTotalReal: 215 } };
  t.mock.method(FinalProjectReport, 'findOne', () => ({ sort: () => ({ lean: async () => stale }) }));
  t.mock.method(Project, 'findById', () => ({ lean: async () => ({
    estado: 'finalizado', fechaInicioReal: new Date('2026-11-30'), fechaFinReal: new Date('2026-12-08'), puntajeCalidad: 4,
  }) }));
  t.mock.method(Task, 'find', () => ({ lean: async () => [{ _id: 't1', desarrolladorAsignado: 'd1', estado: 'completada' }] }));
  t.mock.method(TaskLog, 'find', () => ({ lean: async () => [{ tarea: 't1', desarrollador: 'd1', puntuacionCalidad: 4, estado: 'completada' }] }));
  t.mock.method(Session, 'find', () => ({ lean: async () => [{ tareaId: 't1', desarrolladorAsignado: 'd1', tiempoTrabajadoHoras: 2 }] }));
  t.mock.method(Simulation, 'findOne', () => ({ sort: () => ({ populate: async () => ({ asignaciones: [], tiempoTotalEstimado: 2 }) }) }));
  t.mock.method(PerformanceFeedback, 'find', () => ({ lean: async () => [] }));
  t.mock.method(User, 'find', () => ({ select: () => ({ lean: async () => [{ _id: 'd1', costoPorHora: 10, rendimientoHistorico: { promedioPorcentaje: 100 } }] }) }));
  t.mock.method(FinalProjectReport, 'findOneAndUpdate', (filter, update) => {
    assert.equal(filter.revisionTiempoPendiente, 'correction-1');
    return { lean: async () => update.$set };
  });
  const report = await getFinalProjectReport('project');
  assert.deepEqual(report.real.tiempoTotalReal, { valor: 2, unidad: 'horas' });
  assert.equal(report.real.costoTotalReal, 20);
  assert.equal(report.desarrolladores[0].promedioRendimiento, 100);
  assert.equal(report.revisionTiempoPendiente, null);
});

test('si no puede regenerarse el reporte no devuelve las horas anteriores', async t => {
  t.mock.method(FinalProjectReport, 'findOne', () => ({ sort: () => ({ lean: async () => ({ revisionTiempoPendiente: 'new-time', real: { tiempoTotalReal: 215 } }) }) }));
  t.mock.method(Project, 'findById', () => ({ lean: async () => null }));
  await assert.rejects(getFinalProjectReport('project'), /Proyecto no encontrado/);
});
