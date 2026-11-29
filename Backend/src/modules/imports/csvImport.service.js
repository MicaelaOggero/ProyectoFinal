import Project from '../projects/project.model.js';
import Task from '../task/task.model.js';
import AuditEvent from '../audit/audit.model.js';
import Skill from '../skills/skills.model.js';
import User from '../users/user.model.js';
import Invitation from '../companies/invitation.model.js';
import { crearInvitacion } from '../companies/company.service.js';
import { isMailConfigured } from '../../utils/mailer.js';
import { normalizarHabilidad } from '../../utils/asignacionBasica/normalizarHabilidad.js';

const categories = ['frontend', 'backend', 'testing', 'documentacion', 'machine learning'];
const priorities = ['alta', 'media', 'baja'];
const requiredText = (value, label) => {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Falta ${label}.`);
  return value.trim();
};
function dateValue(value, label) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`${label} debe tener formato AAAA-MM-DD.`);
  const result = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(result.getTime()) || result.toISOString().slice(0, 10) !== value) throw new Error(`${label} no es una fecha válida.`);
  return result;
}
function difficulty(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 5) throw new Error('El nivel de dificultad debe ser un entero de 1 a 5.');
  return n;
}
function projectFilter(user) {
  return user.empresa ? { empresa: user.empresa } : { empresa: null, administrador: user._id };
}
async function validateRow(type, data, user, seen) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('La fila no es válida.');
  if (type === 'skills') {
    const nombre = normalizarHabilidad(requiredText(data.nombre, 'el nombre de la habilidad'));
    if (!nombre || nombre.length > 100) throw new Error('El nombre de la habilidad no es válido.');
    if (seen.has(nombre)) throw new Error('La habilidad está repetida en el archivo.');
    seen.add(nombre);
    if (await Skill.exists({ nombre })) throw new Error('La habilidad ya existe en el catálogo.');
    return { model: Skill, payload: { nombre, fuente: 'importacion' } };
  }
  if (type === 'developers') {
    if (!user.empresa) throw new Error('La cuenta debe pertenecer a una empresa.');
    if (!isMailConfigured()) throw new Error('Configurá el envío de correo antes de invitar desarrolladores.');
    const email = requiredText(data.email, 'el correo').toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('El correo no es válido.');
    if (seen.has(email)) throw new Error('El correo está repetido en el archivo.');
    seen.add(email);
    if (await User.exists({ email })) throw new Error('Ya existe una cuenta con ese correo.');
    if (await Invitation.exists({ empresa: user.empresa, email, aceptadaEn: null, venceEn: { $gt: new Date() } })) throw new Error('Ya hay una invitación vigente para ese correo.');
    return { email };
  }
  const start = dateValue(data[type === 'projects' ? 'fechaInicioEstimada' : 'fechaEstimadaInicio'], 'La fecha de inicio');
  const end = dateValue(data[type === 'projects' ? 'fechaFinEstimada' : 'fechaEstimadaFin'], 'La fecha de fin');
  if (end < start) throw new Error('La fecha de fin debe ser posterior o igual a la de inicio.');
  const prioridad = requiredText(data.prioridad || 'media', 'la prioridad').toLowerCase();
  if (!priorities.includes(prioridad)) throw new Error('La prioridad debe ser alta, media o baja.');
  if (data.estado && data.estado.toLowerCase() !== 'pendiente') throw new Error('Solo se pueden importar registros en estado pendiente.');
  if (type === 'projects') {
    const nombre = requiredText(data.nombre, 'el nombre');
    const key = nombre.toLocaleLowerCase('es');
    if (seen.has(key)) throw new Error('El nombre está repetido en el archivo.');
    seen.add(key);
    if (await Project.exists({ ...projectFilter(user), nombre })) throw new Error('Ya existe un proyecto con ese nombre.');
    return { model: Project, payload: { nombre, descripcion: String(data.descripcion || '').trim(), fechaInicioEstimada: start, fechaFinEstimada: end, nivelDificultad: difficulty(data.nivelDificultad), prioridad, estado: 'pendiente', empresa: user.empresa ?? null, administrador: user._id } };
  }
  const nombre = requiredText(data.proyectoNombre, 'el nombre del proyecto');
  const projects = await Project.find({ ...projectFilter(user), nombre }).limit(2).lean();
  if (projects.length !== 1) throw new Error(projects.length ? 'Hay más de un proyecto con ese nombre.' : 'No existe el proyecto indicado en tu empresa.');
  const project = projects[0];
  const descripcion = requiredText(data.descripcion, 'la descripción');
  const key = `${project._id}:${descripcion.toLocaleLowerCase('es')}`;
  if (seen.has(key)) throw new Error('La tarea está repetida en el archivo.');
  seen.add(key);
  if (await Task.exists({ proyecto: project._id, descripcion })) throw new Error('Ya existe una tarea con esa descripción en el proyecto.');
  if (start < project.fechaInicioEstimada || end > project.fechaFinEstimada) throw new Error('Las fechas deben estar dentro del plazo estimado del proyecto.');
  if ([0, 6].includes(start.getUTCDay()) || [0, 6].includes(end.getUTCDay())) throw new Error('Las fechas de inicio y fin no pueden caer en fin de semana.');
  if (data.desarrolladorEmail?.trim()) throw new Error('Importá la tarea sin desarrollador y asignalo desde el sistema para planificar su disponibilidad.');
  const habilidades = requiredText(data.habilidadesRequeridas, 'las habilidades').split('|').map(s => s.trim()).filter(Boolean);
  const categoria = requiredText(data.categoria, 'la categoría').toLowerCase();
  if (!categories.includes(categoria)) throw new Error('La categoría no es válida.');
  const horas = Number(data.tiempoEstimadoHoras);
  if (!Number.isFinite(horas) || horas <= 0) throw new Error('Las horas estimadas deben ser mayores que cero.');
  return { model: Task, payload: { proyecto: project._id, descripcion, habilidadesRequeridas: habilidades, categoria, nivelDificultad: difficulty(data.nivelDificultad), prioridad, tiempoEstimadoHoras: horas, fechaEstimadaInicio: start, fechaEstimadaFin: end, estado: 'pendiente' } };
}
export async function processCsvRows(type, rows, user, commit = false) {
  if (!['projects', 'tasks', 'skills', 'developers'].includes(type)) throw new Error('Tipo de importación no admitido.');
  const limit = type === 'developers' ? 30 : 300;
  if (!Array.isArray(rows) || !rows.length || rows.length > limit) throw new Error(`El archivo debe tener entre 1 y ${limit} filas.`);
  const seen = new Set();
  const result = [];
  for (const [index, row] of rows.entries()) {
    try {
      const { model, payload, email } = await validateRow(type, row, user, seen);
      const doc = model ? new model(payload) : null;
      if (doc) await doc.validate();
      if (commit) {
        if (email) await crearInvitacion({ empresaId: user.empresa, email, rol: 'user', actorId: user._id });
        else await doc.save();
        try { await AuditEvent.create({ empresa: user.empresa ?? null, usuario: user._id, accion: 'Importación', recurso: ({ projects: 'Proyecto', tasks: 'Tarea', developers: 'Persona', skills: 'Habilidad' })[type], ruta: `/api/import/csv/${type}`, campos: [], cambios: [] }); }
        catch (error) { console.error('No se pudo auditar la importación:', error.message); }
      }
      result.push({ fila: index + 2, estado: commit ? (email ? 'invitación enviada' : 'importada') : 'lista', mensaje: '' });
    } catch (error) { result.push({ fila: index + 2, estado: 'error', mensaje: error.message }); }
  }
  return result;
}
