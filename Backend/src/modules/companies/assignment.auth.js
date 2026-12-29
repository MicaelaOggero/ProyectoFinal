import Project from '../projects/project.model.js';
import Task from '../task/task.model.js';
import User from '../users/user.model.js';

// Validar todas las referencias antes de modificar calendarios o crear asignaciones.
export async function validarAsignacionesEmpresa(projectId, asignaciones) {
  const project = await Project.findById(projectId).select('_id empresa').lean();
  if (!project) throw new Error(`Proyecto no encontrado: ${projectId || 'sin ID'}`);
  if (!Array.isArray(asignaciones) || asignaciones.length === 0) {
    throw new Error('No se recibieron asignaciones para validar');
  }

  const errores = [];
  for (const [index, item] of asignaciones.entries()) {
    const referencia = `Asignación ${index + 1}`;
    const tarea = item?.tareaId ? await Task.findById(item.tareaId).select('_id proyecto descripcion').lean() : null;
    const desarrollador = item?.desarrolladorId ? await User.findById(item.desarrolladorId).select('_id nombre apellido rol empresa perfilCompleto').lean() : null;

    if (!item?.tareaId) errores.push(`${referencia}: falta tareaId`);
    else if (!tarea) errores.push(`${referencia}: la tarea ${item.tareaId} no existe`);
    else if (String(tarea.proyecto) !== String(project._id)) {
      errores.push(`${referencia}: la tarea "${tarea.descripcion || item.tareaId}" no pertenece al proyecto seleccionado`);
    }

    if (!item?.desarrolladorId) errores.push(`${referencia}: falta desarrolladorId`);
    else if (!desarrollador) errores.push(`${referencia}: el desarrollador ${item.desarrolladorId} no existe`);
    else {
      const nombre = `${desarrollador.nombre || ''} ${desarrollador.apellido || ''}`.trim() || item.desarrolladorId;
      if (desarrollador.rol !== 'user') errores.push(`${referencia}: ${nombre} no tiene rol de desarrollador`);
      if (String(desarrollador.empresa ?? '') !== String(project.empresa ?? '')) {
        errores.push(`${referencia}: ${nombre} pertenece a otra empresa (desarrollador: ${desarrollador.empresa || 'sin empresa'}; proyecto: ${project.empresa || 'sin empresa'})`);
      }
      if (desarrollador.perfilCompleto !== true) errores.push(`${referencia}: el perfil de ${nombre} no está completo`);
    }
  }

  if (errores.length) throw new Error(errores.join(' | '));
}
