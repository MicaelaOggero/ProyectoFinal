const allowed = ['nombre', 'apellido', 'descripcion', 'estado', 'prioridad', 'nivelDificultad', 'desarrolladorAsignado', 'desarrollador', 'fechaEstimadaInicio', 'fechaEstimadaFin', 'fechaInicioEstimada', 'fechaFinEstimada', 'tiempoEstimadoHoras', 'habilidadesRequeridas', 'habilidades', 'categoria'];

export function auditChanges(previous, current, fields) {
  if (!previous || !current) return [];
  return allowed.filter(field => Object.hasOwn(fields, field)).flatMap(field => {
    const anterior = previous[field] == null ? null : JSON.parse(JSON.stringify(previous[field]));
    const nuevo = current[field] == null ? null : JSON.parse(JSON.stringify(current[field]));
    return JSON.stringify(anterior) === JSON.stringify(nuevo) ? [] : [{ campo: field, anterior, nuevo }];
  });
}
