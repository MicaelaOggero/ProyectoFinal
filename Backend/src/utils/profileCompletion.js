const hasText = value => typeof value === 'string' && value.trim().length > 0;

export function getProfileCompletion(user) {
  const habilidades = Array.isArray(user?.habilidades) ? user.habilidades : [];
  const calendario = Array.isArray(user?.calendario) ? user.calendario : [];
  const experienciaValida = Number.isFinite(Number(user?.aniosExperiencia)) && Number(user.aniosExperiencia) >= 0;
  const costoValido = Number.isFinite(Number(user?.costoPorHora)) && Number(user.costoPorHora) > 0;
  const habilidadesValidas = habilidades.length > 0 && habilidades.every(habilidad =>
    hasText(habilidad?.nombre) && Number.isFinite(Number(habilidad?.nivel)) && Number(habilidad.nivel) >= 1 && Number(habilidad.nivel) <= 5
  );

  const faltantes = [];
  if (!hasText(user?.nombre)) faltantes.push('nombre');
  if (!hasText(user?.apellido)) faltantes.push('apellido');
  if (!costoValido) faltantes.push('costoPorHora');
  if (!hasText(user?.email)) faltantes.push('email');
  if (!hasText(user?.dni)) faltantes.push('dni');
  if (!habilidadesValidas) faltantes.push('habilidades');
  if (!experienciaValida) faltantes.push('aniosExperiencia');
  if (calendario.length === 0) faltantes.push('calendario');

  return { perfilCompleto: faltantes.length === 0, faltantes };
}
