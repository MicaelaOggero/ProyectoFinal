import AuditEvent from './audit.model.js';

const camposPermitidos = new Set(['nombre', 'descripcion', 'estado', 'prioridad', 'nivelDificultad', 'desarrolladorAsignado', 'nuevoDevId', 'fechaEstimadaInicio', 'fechaEstimadaFin', 'fechaInicioEstimada', 'fechaFinEstimada', 'tiempoEstimadoHoras', 'habilidadesRequeridas', 'categoria']);
const resources = { project: 'Proyecto', task: 'Tarea', assignment: 'Asignación', user: 'Persona' };
const methods = { POST: 'Creación o acción', PATCH: 'Modificación', PUT: 'Modificación', DELETE: 'Eliminación' };

export function auditarCambios(req, res, next) {
  const path = req.originalUrl.split('?')[0];
  const resource = /^\/api\/(project|task|assignment|user)(?:\/|$)/.exec(path);
  if (!resource || !methods[req.method] || /\/(?:preview|task-description-ai)(?:\/|$)/.test(path)) return next();
  res.on('finish', () => {
    if (res.statusCode < 200 || res.statusCode >= 300 || !req.user?._id || req.auditRegistrada) return;
    const campos = req.body && !Array.isArray(req.body) ? Object.keys(req.body).filter(key => camposPermitidos.has(key)) : [];
    AuditEvent.create({
      empresa: req.user.empresa ?? null, usuario: req.user._id,
      accion: methods[req.method], recurso: resources[resource[1]], ruta: path, campos, cambios: req.auditCambios || []
    }).catch(error => console.error('No se pudo registrar la auditoría:', error.message));
  });
  return next();
}
