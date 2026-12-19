import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Task from './task.model.js';
import Session from './sesionTrabajo.js';
import TaskLog from './taskLog.model.js';
import Project from '../projects/project.model.js';
import User from '../users/user.model.js';
import FinalReport from '../reports/report.model.js';
import AuditEvent from '../audit/audit.model.js';
import { validateCorrection, listWorkSessions, correctWorkSession } from './timeCorrection.service.js';

const ids = Object.fromEntries(['task', 'work', 'project', 'developer', 'company', 'other'].map(key => [key, new mongoose.Types.ObjectId().toString()]));
const actor = { _id: ids.developer, empresa: ids.company, rol: 'user' };
const correction = { tiempoTrabajadoHoras: 2.5, revision: 0, motivo: 'Olvidé detener el cronómetro.' };

// Model doubles run without connecting to any database and assert transaction propagation.
function fixture(t, overrides = {}) {
  const dbSession = {};
  const result = { writes: [], audit: null, invalidated: false };
  const doc = (value, name) => ({ ...value, async save(options) {
    assert.equal(options.session, dbSession);
    result.writes.push(name);
  } });
  const task = doc({ _id: ids.task, proyecto: ids.project, desarrolladorAsignado: ids.developer,
    estado: 'completada', tiempoEstimadoHoras: 2, tiempoInvertidoHoras: 218,
    historial: [], fechaRealFin: new Date('2026-12-08T12:00:00Z'), ...overrides.task }, 'task');
  const project = doc({ _id: ids.project, empresa: ids.company }, 'project');
  const work = doc({ _id: ids.work, tareaId: ids.task, proyectoId: ids.project,
    desarrolladorAsignado: ids.developer, tiempoTrabajadoHoras: 215, estado: 'cerrada',
    fechaInicio: new Date('2026-11-30'), fechaFin: new Date('2026-12-08'), ...overrides.work }, 'session');
  const log = doc({ tarea: ids.task, desarrollador: ids.developer, duracionEstimadaHoras: 2,
    tiempoInvertidoHoras: 218, puntuacionCalidad: 4, estado: 'retrasada' }, 'log');
  const query = value => ({ session(session) { assert.equal(session, dbSession); return Promise.resolve(value); } });
  t.mock.method(mongoose.connection, 'transaction', async callback => callback(dbSession));
  t.mock.method(Task, 'findById', () => query(task));
  t.mock.method(Project, 'findOne', filter => {
    assert.equal(String(filter.empresa), String(actor.empresa));
    return query(overrides.noProject ? null : project);
  });
  t.mock.method(Session, 'findOne', filter => {
    assert.equal(filter.tareaId, ids.task);
    assert.equal(String(filter.proyectoId), ids.project);
    return query(work);
  });
  t.mock.method(TaskLog, 'find', filter => query(filter.tarea ? [log] : [log, { duracionEstimadaHoras: 4, tiempoInvertidoHoras: 2 }]));
  t.mock.method(Task, 'find', () => query([task, { tiempoInvertidoHoras: 1 }]));
  t.mock.method(User, 'updateOne', async (filter, data, options) => {
    assert.equal(options.session, dbSession); result.performance = data.$set;
  });
  t.mock.method(FinalReport, 'updateMany', async (filter, data, options) => {
    assert.equal(options.session, dbSession);
    assert.equal(String(filter.proyecto), ids.project);
    assert.ok(data.$set.revisionTiempoPendiente);
    result.invalidated = true;
  });
  t.mock.method(AuditEvent, 'create', async (records, options) => {
    assert.equal(options.session, dbSession); result.audit = records[0];
  });
  return { task, project, work, log, result };
}

test('rechaza horas inválidas, motivo vacío o versión ausente', () => {
  for (const hours of [-1, NaN, Infinity, '2', null, 87601]) {
    assert.throws(() => validateCorrection({ ...correction, tiempoTrabajadoHoras: hours }), { status: 400 });
  }
  for (const patch of [{ motivo: ' ' }, { motivo: 'a'.repeat(501) }, { revision: undefined }, { revision: -1 }, { revision: 0.1 }]) {
    assert.throws(() => validateCorrection({ ...correction, ...patch }), { status: 400 });
  }
  assert.equal(validateCorrection({ ...correction, tiempoTrabajadoHoras: 0 }).hours, 0);
});

test('corrige una sesión y conserva las otras horas, fechas, estado y calificación', async t => {
  const { task, work, log, project, result } = fixture(t);
  const response = await correctWorkSession(ids.task, ids.work, correction, actor);
  assert.equal(work.tiempoTrabajadoHoras, 2.5);
  assert.equal(work.revisionTiempo, 1);
  assert.equal(work.editadaManualmente, true);
  assert.equal(task.tiempoInvertidoHoras, 5.5); // Includes the other 3 hours.
  assert.equal(response.task.porcentajeTiempoInvertido, 275);
  assert.equal(task.estado, 'completada');
  assert.equal(task.fechaRealFin.toISOString(), '2026-12-08T12:00:00.000Z');
  assert.equal(work.fechaFin.toISOString(), '2026-12-08T00:00:00.000Z');
  assert.equal(log.tiempoInvertidoHoras, 5.5);
  assert.equal(log.puntuacionCalidad, 4);
  assert.equal(project.tiempoInvertidoTotalMinutos, 390);
  assert.equal(result.performance['rendimientoHistorico.tareasCompletadas'], 2);
  assert.ok(Math.abs(result.performance['rendimientoHistorico.promedioPorcentaje'] - ((2 / 5.5 * 100 + 200) / 2)) < 1e-10);
  assert.equal(result.audit.usuario, actor._id);
  assert.equal(result.audit.cambios[0].anterior.horasSesion, 215);
  assert.equal(result.audit.cambios[0].nuevo.motivo, correction.motivo);
  assert.ok(result.invalidated);
});

test('permite corregir a cero y elimina el rendimiento anterior sin dividir por cero', async t => {
  const { task, log, result } = fixture(t, { task: { tiempoInvertidoHoras: 215 } });
  t.mock.method(TaskLog, 'find', () => ({ session: async () => [log] }));
  await correctWorkSession(ids.task, ids.work, { ...correction, tiempoTrabajadoHoras: 0 }, actor);
  assert.equal(task.tiempoInvertidoHoras, 0);
  assert.equal(log.estado, 'adelantada');
  assert.equal(result.performance['rendimientoHistorico.promedioPorcentaje'], 0);
  assert.equal(result.performance['rendimientoHistorico.tareasCompletadas'], 0);
});

test('un cronómetro activo y una revisión desactualizada impiden cualquier escritura', async t => {
  for (const overrides of [{ task: { cronometroActivo: true } }, { task: { estado: 'en curso' } }, { work: { revisionTiempo: 1 } }, { work: { estado: 'activa' } }]) {
    await t.test(JSON.stringify(overrides), async sub => {
      const { result } = fixture(sub, overrides);
      await assert.rejects(correctWorkSession(ids.task, ids.work, correction, actor), { status: 409 });
      assert.deepEqual(result.writes, []);
    });
  }
});

test('rechaza otra empresa, otro responsable y sesiones ajenas', async t => {
  for (const overrides of [{ noProject: true }, { task: { desarrolladorAsignado: ids.other } }, { work: { desarrolladorAsignado: ids.other } }]) {
    await t.test(JSON.stringify(overrides), async sub => {
      const { result } = fixture(sub, overrides);
      await assert.rejects(correctWorkSession(ids.task, ids.work, correction, actor), { status: 404 });
      assert.deepEqual(result.writes, []);
    });
  }
});

test('el administrador puede corregir sesiones de otro responsable', async t => {
  const { work } = fixture(t, { work: { desarrolladorAsignado: ids.other } });
  await correctWorkSession(ids.task, ids.work, correction, { ...actor, rol: 'admin' });
  assert.equal(work.tiempoTrabajadoHoras, 2.5);
});

test('la lista identifica las sesiones editables sin exponer datos del usuario', async t => {
  t.mock.method(Task, 'findById', () => ({ session: async () => ({ proyecto: ids.project, desarrolladorAsignado: ids.developer }) }));
  t.mock.method(Project, 'findOne', () => ({ session: async () => ({ _id: ids.project }) }));
  t.mock.method(Session, 'find', () => ({ sort: () => ({ lean: async () => [
    { _id: 'own', desarrolladorAsignado: ids.developer, estado: 'cerrada', fechaFin: new Date() },
    { _id: 'other', desarrolladorAsignado: ids.other, estado: 'cerrada', fechaFin: new Date() },
    { _id: 'active', desarrolladorAsignado: ids.developer, estado: 'activa' },
  ] }) }));
  const sessions = await listWorkSessions(ids.task, actor);
  assert.deepEqual(sessions.map(item => item.editable), [true, false, false]);
  assert.equal(sessions[0].revision, 0);
  assert.equal(sessions[0].desarrolladorAsignado, undefined);
});
