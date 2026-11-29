import { Router } from 'express';
import { authAdmin } from '../../middlewares/auth.js';
import Project from '../projects/project.model.js';
import Task from '../task/task.model.js';
import User from '../users/user.model.js';
import Skill from '../skills/skills.model.js';

const router = Router();
const cell = value => {
  let text = value == null ? '' : String(value);
  if (/^[\s\u0000-\u001f]*[=+@\-]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};
const date = value => value ? new Date(value).toISOString().slice(0, 10) : '';
router.get('/:type', authAdmin, async (req, res, next) => {
  try {
    const actor = req.user;
    const projectFilter = actor.empresa ? { empresa: actor.empresa } : { empresa: null, administrador: actor._id };
    const projects = await Project.find(projectFilter).select('_id nombre descripcion fechaInicioEstimada fechaFinEstimada nivelDificultad prioridad estado').lean();
    let columns, rows;
    if (req.params.type === 'projects') {
      columns = ['nombre', 'descripcion', 'fechaInicioEstimada', 'fechaFinEstimada', 'nivelDificultad', 'prioridad', 'estado'];
      rows = projects.map(p => [p.nombre, p.descripcion, date(p.fechaInicioEstimada), date(p.fechaFinEstimada), p.nivelDificultad, p.prioridad, p.estado]);
    } else if (req.params.type === 'tasks') {
      const tasks = await Task.find({ proyecto: { $in: projects.map(p => p._id) } }).populate('desarrolladorAsignado', 'email').lean();
      const projectNames = new Map(projects.map(p => [String(p._id), p.nombre]));
      columns = ['proyectoNombre', 'descripcion', 'habilidadesRequeridas', 'categoria', 'nivelDificultad', 'prioridad', 'tiempoEstimadoHoras', 'fechaEstimadaInicio', 'fechaEstimadaFin', 'desarrolladorEmail', 'estado'];
      rows = tasks.map(t => [projectNames.get(String(t.proyecto)), t.descripcion, (t.habilidadesRequeridas || []).join('|'), t.categoria, t.nivelDificultad, t.prioridad, t.tiempoEstimadoHoras, date(t.fechaEstimadaInicio), date(t.fechaEstimadaFin), t.desarrolladorAsignado?.email, t.estado]);
    } else if (req.params.type === 'developers') {
      if (!actor.empresa) return res.status(400).json({ error: 'La cuenta debe pertenecer a una empresa para exportar personas.' });
      const users = await User.find({ rol: 'user', empresa: actor.empresa }).select('nombre apellido email habilidades').lean();
      columns = ['nombre', 'apellido', 'email', 'habilidades'];
      rows = users.map(u => [u.nombre, u.apellido, u.email, (u.habilidades || []).map(h => `${h.nombre}:${h.nivel}`).join('|')]);
    } else if (req.params.type === 'skills') {
      const skills = await Skill.find().select('nombre').sort({ nombre: 1 }).lean();
      columns = ['nombre'];
      rows = skills.map(skill => [skill.nombre]);
    } else return res.status(404).json({ error: 'Tipo de exportación no disponible.' });
    const csv = '\ufeff' + [columns, ...rows].map(row => row.map(cell).join(',')).join('\r\n');
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', `attachment; filename="${req.params.type}.csv"`);
    return res.send(csv);
  } catch (error) { return next(error); }
});
export default router;
