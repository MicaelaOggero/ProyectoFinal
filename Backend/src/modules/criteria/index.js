import { validarDisponibilidadConfirmacion } from '../../utils/asignacionBasica/validarDisponibilidadConfirmacion.js';
import { validarAsignacionesEmpresa } from '../companies/assignment.auth.js';
import OpenAI from "openai";
import Project from "../projects/project.model.js";
import Task from "../task/task.model.js";
import User from "../users/user.model.js";
import { obtenerDisponibilidadEnRango } from "../../utils/asignacionBasica/diasDisponible.js";
import dotenv from "dotenv";
import Asignacion from "../assignment/assignment.model.js";
import { verificarYActualizarCalendario } from "../users/user.service.js";
import { tieneHabilidadesSuficientes } from "../../utils/asignacionBasica/filtroHabilidades.js";
import { ordenarTareas } from "../../utils/asignacionBasica/ordenarTareas.js";
import { tieneDisponibilidad } from "../../utils/asignacionBasica/filtroDisponibilidad.js";
import { calcularDatosGlobalesSimulacion } from "../simulationAssignment/simulationAssignment.service.js";
import { upsertSimulacionAsignacion } from "../assignment/assignment.service.js";
import { crearNotificacionTareaAsignada } from "../notifications/notification.service.js";

dotenv.config()

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

export const previsualizarAsignacionBasica = async (projectId) => {

  const project = await Project.findById(projectId);
  if (!project) throw new Error("Proyecto no encontrado");

  // 🔹 Obtener tareas pendientes y sin asignar
  let tareas = await Task.find({
    proyecto: projectId,
    estado: "pendiente",
    asignada: false
  }).populate("proyecto");

  if (!tareas.length)
    throw new Error("No hay tareas sin asignar para este proyecto");

  // Ordenar tareas por prioridad y dificultad
  tareas = ordenarTareas(tareas);

  // 🔹 Obtener desarrolladores
  let desarrolladores = await User.find({ rol: "user", empresa: project.empresa ?? null, perfilCompleto: true });

  const candidatosPorTarea = {};
  const devsDataPorTarea = {};

  for (const tarea of tareas) {

    // --- PRIMER FILTRO: habilidades mínimas 50% ---
    const candidatosPorHabilidad = desarrolladores.filter(dev =>
      tieneHabilidadesSuficientes(dev, tarea.habilidadesRequeridas, 0.5)
    );

    // --- SEGUNDO FILTRO: disponibilidad suficiente en el rango de la tarea ---
    const candidatosConDisponibilidad = candidatosPorHabilidad.filter(dev =>
      tieneDisponibilidad(
        dev,
        tarea.fechaEstimadaInicio,
        tarea.fechaEstimadaFin,
        tarea.tiempoEstimadoHoras // horas necesarias para la tarea
      )
    );

    // Guardar info de la tarea y sus candidatos
    const tareaKey = String(tarea._id);

    const tareaInfo = {
      id: tarea._id,
      nombre: tarea.nombre,
      descripcion: tarea.descripcion,
      fechaEstimadaInicio: tarea.fechaEstimadaInicio,
      fechaEstimadaFin: tarea.fechaEstimadaFin,
      habilidadesRequeridas: tarea.habilidadesRequeridas,
      prioridad: tarea.prioridad,
      estimacionHoras: tarea.tiempoEstimadoHoras
    };

    const desarrolladoresCandidatos = await Promise.all(
      (candidatosConDisponibilidad ?? []).map(async (dev) => {
        const diasDisponibles = obtenerDisponibilidadEnRango(
          dev,
          tarea.fechaEstimadaInicio,
          tarea.fechaEstimadaFin
        );

        return {
          id: dev._id,
          nombre: dev.nombre,
          apellido: dev.apellido,

          aniosExperiencia: dev.aniosExperiencia,
          habilidades: dev.habilidades?.map(h => ({
            nombre: h.nombre,
            nivel: h.nivel
          })) ?? [],

          preferenciasHabilidad: dev.preferenciasHabilidad ?? [],
          costoPorHora: dev.costoPorHora,

          rendimientoHistorico: dev.rendimientoHistorico,
          puntuacionPromedioCalidad: dev.puntuacionPromedioCalidad,
          feedbackHistorico: dev.feedbackHistorico,

          diasDisponibles // [{fecha, horasDisponibles}]
        };
      })
    );

    devsDataPorTarea[tareaKey] = {
      tarea: tareaInfo,
      desarrolladoresCandidatos,
      sinCandidatos: desarrolladoresCandidatos.length === 0
    };

    if (desarrolladoresCandidatos.length === 0) {
      console.warn(`⚠️  La tarea "${tarea.descripcion}" no tiene candidatos disponibles.`);
      continue;
    }

    // Guardar lista de candidatos por tarea
    candidatosPorTarea[tareaKey] = desarrolladoresCandidatos;

  }

  // Retornar data completa para todas las tareas (devsDataPorTarea)
  console.log("Data completa para asignación básica IA de todas las tareas:");
  console.log(JSON.stringify(devsDataPorTarea, null, 2));

  const payloadIA = {
    projectId,
    devsDataPorTarea: devsDataPorTarea
  };
  // 🧠 Prompt IA
  const prompt = `
Eres un asistente experto en planificación de proyectos y asignación óptima de recursos humanos.

Objetivo:
Teniendo en cuenta que desarrolladoresCandidatos guarda para cada tarea una lista de desarrolladores que pasan los filtros obligatorios, asignar cada tarea a uno de los desarrolladores que esta dentro de cada lista (desarrolladoresCandidatos) según las siguientes reglas de asignación y considerando SOLAMENTE los siguientes factores:
- Disponibilidad de horas por día (diasDisponibles)
- Tiempo estimado de la tarea (estimacionHoras)
- Habilidades requeridas de la tarea (habilidadesRequeridas)
- Habilidades del desarrollador (habilidades)
- Años de experiencia (aniosExperiencia)
- Preferencias de habilidades (preferenciasHabilidad)

Reglas de asignación:

1) PRIMER FILTRO (OBLIGATORIO)
- Dentro cada lista de desarrolladoresCandidatos (mientras no esté vacía) para cada tarea, seleccionar a los que tengan la mayor cantidad de habilidades requeridas para la tarea. (NO SELECCIONAR UN DESARROLLADOR QUE NO ESTE EN LA LISTA desarrolladoresCandidatos DE LA TAREA). Si desarrolladoresCandidatos es vacía, no asignar la tarea.

2) SEGUNDO FILTRO - MUY IMPORTANTE
Solamente entre los desarrolladores que pasaron el primer filtro para cada tarea:
- Elegir el desarrolador que cuente con mas disponibilidad en el rango de fechas estimadas de la tarea, para no sobrecargar a los desarrolladores. En caso de empate, elegir teniendo en cuenta la mejor puntuación promedio en las habilidades requeridas por la tarea, los años de experiencia (aniosExperiencia) y las preferencias de habilidades (preferenciasHabilidad) del desarrollador, priorizando la disponibilidad.

3) MUY IMPORTANTE: solo se deben tener en cuenta para la selección los factores mencionados al principio. NO considerar ninguno de los otros factores como costo por hora, rendimiento histórico, calidad o feedback histórico para la selección del desarrollador. Es muy importante distribuir las horas de forma uniforme entre los días disponibles.

Devuelve un JSON **válido** con esta estructura (Nada más que el JSON):
{
  (Si o si tienen que estar todos los campos según cada caso)
  projectId: "ID del proyecto",
  "asignaciones": [
  (si la tarea tuvo desarrolladoresCandidatos)
    {
      "tareaId": "ID de la tarea",
      "descripcion": "Descripción de la tarea",
      "desarrolladorId": "ID del desarrollador elegido",
      "nombre": "Nombre del desarrollador elegido",
      "apellido": "Apellido del desarrollador elegido",
      "dias": [
        { "fecha": "YYYY-MM-DDT00:00:00.000Z", "horasAsignadas": 4 }
      ], si o si debe estar lleno con la distribución de horas asignadas por día si la tarea fue asignada
      "horasTotales": numero,
      "tipoAsignacion": "basica",
      "razon": "Explicación detallada de por qué fue asignado o no",
      "costoTotal": "costo total de la tarea según horas y costo por hora del dev seleccionado",
      "rendimientoHistorico": {
        "promedioPorcentaje": numero,
        "tareasCompletadas": numero
      }, (del dev elegido) si no hay rendimientoHistorico, poner { promedioPorcentaje: 0, tareasCompletadas: 0 }
      "horasEstimadasSegunRendimiento": "resultado del calculo = horasTotales * (100 / rendimientoHistorico.promedioPorcentaje), redondeado a 2 decimales || horasTotales si no hay rendimientoHistorico",
      "calidadTarea": "puntuacionPromedioCalidad.puntuacionPromedio (del dev elegido)",
      "feedbackHistorico": "feedbackHistorico.puntuacionPromedio (del dev elegido)" 
    },
  (si la tarea NO tuvo desarrolladoresCandidatos)
    {
      tareaId: tarea._id,
      nombre: tarea.nombre,
      descripcion: tarea.descripcion,
      fechaEstimadaInicio: tarea.fechaEstimadaInicio,
      fechaEstimadaFin: tarea.fechaEstimadaFin,
      habilidadesRequeridas: tarea.habilidadesRequeridas,
      prioridad: tarea.prioridad,
      estimacionHoras: tarea.horasTotales,
      sinCandidatos: true
    }
  ]
}

Datos:
${JSON.stringify(payloadIA, null, 2)}
`;
  const completion = await client.responses.create({
    model: "gpt-4o-mini",
    temperature: 0.4,
    input: prompt,
  });

  let texto = completion.output_text.trim();
  texto = texto.replace(/```json|```/g, "").trim();

  try {

    const resultadoIA = JSON.parse(texto);
    resultadoIA.asignaciones = resultadoIA.asignaciones.map((a) => ({
      ...a,
      candidatosDisponibles: candidatosPorTarea[String(a.tareaId)] ?? []
    }));
    return resultadoIA;

  } catch (err) {
    console.error("Error parseando JSON de IA:", err, "Texto devuelto:", texto);
    throw new Error("La respuesta de la IA no fue JSON válido");
  }
};


/**
 * resultadoIA: el JSON que te devuelve la IA, del estilo:
 * { asignaciones: [ ... ] }
 *
 * asignarTareaManualFn: función que vos implementás,
 * que recibe una asignación "sinCandidatos"
 * y devuelve un objeto con los datos del dev y la planificación manual.
 */
export async function completarAsignacionesManuales(resultadoIA) {
  const nuevasAsignaciones = [];

  for (const asignacion of resultadoIA.asignaciones) {
    // Si ya tiene desarrollador asignado por la IA, la dejamos como está
    if (!asignacion.sinCandidatos) {
      nuevasAsignaciones.push(asignacion);
      continue;
    }

    //aca por cada tarea sinCandidatos se deberia mostrar un formulario para que el usuario elija el desarrollador manualmente y deberia actualizar la asiganacion agregandole el campo asignacion.desarrolladorId

    //aca en el se deberia llamar a la ruta asignar-manual por cada tarea sinCandidatos pasandole la asignacion con el desarrolladorId elegido por el usuario, asignacion-manual devuelve la asignacion completa como lo hace la IA

    // Si el usuario no asignó nadie (null/undefined), la dejamos tal cual
    if (!asignacionManual) {
      nuevasAsignaciones.push(asignacion);
      continue;
    }

    // Armamos la nueva asignación, copiando los datos de la tarea
    // y completando con la info del dev elegido manualmente
    const asignacionCompletada = {
      tareaId: asignacionManual.tareaId,
      descripcion: asignacionManual.descripcion,
      nombre: asignacionManual.nombre,
      apellido: asignacionManual.apellido,              // tareaId, descripcion, etc.
      tipoAsignacion: asignacionManual.tipoAsignacion,     // marcamos que fue manual

      desarrolladorId: asignacionManual.desarrolladorId,
      nombre: asignacionManual.nombre,
      apellido: asignacionManual.apellido,

      rendimientoHistorico: asignacionManual.rendimientoHistorico,
      dias: asignacionManual.dias,                  // [{ fecha, horasAsignadas }]
      horasTotales: asignacionManual.horasTotales,
      costoTotal: asignacionManual.costoTotal,
      porcentajeRendimiento: asignacionManual.porcentajeRendimiento,
      horasEstimadasSegunRendimiento: asignacionManual.horasEstimadasSegunRendimiento,
      calidadTarea: asignacionManual.calidadTarea,
      feedbackHistorico: asignacionManual.feedbackHistorico,

      razon: `${asignacionManual.razon} `
    };

    nuevasAsignaciones.push(asignacionCompletada);
  }


  // 🔹 AQUÍ devolvemos un JSON COMPLETO y FINAL
  const resultadoFinal = {
    projectId: resultadoIA.projectId,
    asignaciones: nuevasAsignaciones
  };

  const resultadoFinalConDatosGlobales = {
    ...resultadoFinal,
    ...calcularDatosGlobalesSimulacion(resultadoFinal)
  };

  return resultadoFinalConDatosGlobales;

}

export async function confirmarAsignacionBasica(projectId, sugerencias) {
  const resultados = [];
  const idsAsignacionesCreadas = [];

  // 0) Validar que haya projectId
  if (!projectId) {
    throw new Error("Falta projectId para confirmar la asignación.");
  }

  // 1) Validar estructura básica de sugerencias
  if (!sugerencias || !Array.isArray(sugerencias.asignaciones)) {
    throw new Error(
      "Formato de sugerencias inválido. Se esperaba un objeto con la propiedad 'asignaciones' (array)."
    );
  }

  const asignaciones = sugerencias.asignaciones.map((asignacion) => {
    if (!asignacion || !asignacion.desarrolladorId || asignacion.rendimientoHistorico != null) {
      return asignacion;
    }
    return { ...asignacion, rendimientoHistorico: { promedioPorcentaje: 0, tareasCompletadas: 0 } };
  });

  const {
    costoTotalSimulado,
    tiempoTotalEstimado,
    tiempoTotalSimulado,
    calidadPromedioTareas,
    calidadPromedioSimulado,
    criterio
  } = sugerencias;

  // 2) PRE-VALIDACIÓN GLOBAL (antes de tocar la BD)
  const errores = [];

  // 2.1) Validar que haya al menos una asignación
  if (!asignaciones.length) {
    errores.push("No hay asignaciones para confirmar.");
  }

  // 2.2) Validar que los agregados globales estén presentes y sean números
  const camposGlobales = [
    { nombre: "costoTotalSimulado", valor: costoTotalSimulado },
    { nombre: "tiempoTotalEstimado", valor: tiempoTotalEstimado },
    { nombre: "tiempoTotalSimulado", valor: tiempoTotalSimulado },
    { nombre: "calidadPromedioTareas", valor: calidadPromedioTareas },
    { nombre: "calidadPromedioSimulado", valor: calidadPromedioSimulado },
  ];

  for (const campo of camposGlobales) {
    if (campo.valor == null || Number.isNaN(Number(campo.valor))) {
      errores.push(`El dato global "${campo.nombre}" es requerido y debe ser numérico.`);
    }
  }

  // 2.3) Validar cada asignación
  for (const [index, asignacion] of asignaciones.entries()) {
    const path = `asignaciones[${index}]`;
    if (!asignacion || !asignacion.desarrolladorId) {
      const tarea = asignacion?.descripcion || asignacion?.nombre || asignacion?.tareaId || `numero ${index + 1}`;
      errores.push(`La tarea "${tarea}" no tiene desarrollador asignado. Seleccione uno antes de confirmar.`);
      continue;
    }

    if (!asignacion.tareaId) {
      errores.push(`${path}: falta "tareaId".`);
    }

    if (!asignacion.desarrolladorId) {
      errores.push(`${path}: falta "desarrolladorId".`);
    }

    if (!Array.isArray(asignacion.dias) || asignacion.dias.length === 0) {
      errores.push(`${path}: "dias" debe ser un array con al menos un elemento.`);
    }

    if (asignacion.horasTotales == null || Number.isNaN(Number(asignacion.horasTotales))) {
      errores.push(`${path}: "horasTotales" es requerido y debe ser numérico.`);
    }

    if (asignacion.costoTotal == null || Number.isNaN(Number(asignacion.costoTotal))) {
      errores.push(`${path}: "costoTotal" es requerido y debe ser numérico.`);
    }

    if (asignacion.rendimientoHistorico?.promedioPorcentaje == null ||
      Number.isNaN(Number(asignacion.rendimientoHistorico?.promedioPorcentaje))
    ) {
      errores.push(
        `${path}: "rendimientoHistorico.promedioPorcentaje" es requerido y debe ser numérico.`
      );
    }


    if (asignacion.horasEstimadasSegunRendimiento == null ||
      Number.isNaN(Number(asignacion.horasEstimadasSegunRendimiento))) {
      errores.push(`${path}: "horasEstimadasSegunRendimiento" es requerido y debe ser numérico.`);
    }
  }

  // 2.4) Si hubo errores → NO confirmamos nada
  if (errores.length > 0) {
    // Podés devolver el array de errores para mostrarlos en front
    throw new Error(
      "No se puede confirmar la simulación porque faltan datos o hay datos inválidos:\n" +
      errores.join("\n")
    );
  }

  // 🔻🔻🔻 A PARTIR DE ACÁ recién tocamos la BD 🔻🔻🔻

  // Revisar las horas diarias antes de guardar cambios.
  await validarAsignacionesEmpresa(projectId, asignaciones);
  await validarDisponibilidadConfirmacion(asignaciones);

  for (const asignacion of asignaciones) {
    const {
      tareaId,
      desarrolladorId,
      dias,
      horasTotales,
      razon,
      rendimientoHistorico,
      horasEstimadasSegunRendimiento,
      calidadTarea,
      feedbackHistorico,
      costoTotal
    } = asignacion;

    // ❌ NO PROCESAR ASIGNACIÓN SIN DÍAS
    if (!dias || dias.length === 0) {
      resultados.push({
        tarea: tareaId,
        estado: "omitida",
        mensaje:
          "No se creó la asignación porque no hay días asignados (sin disponibilidad)."
      });
      continue;
    }

    const tareaDB = await Task.findById(tareaId);
    const dev = await User.findById(desarrolladorId);
    const proyecto = await Project.findById(projectId);

    if (!tareaDB || !dev || !proyecto) {
      resultados.push({
        tarea: tareaId,
        estado: "error",
        mensaje: "Tarea, desarrollador o proyecto no encontrado"
      });
      continue;
    }

    // ✅ Evitar duplicar asignaciones
    const existeAsignacion = await Asignacion.findOne({ tarea: tareaId });
    if (existeAsignacion) {
      resultados.push({
        tarea: tareaDB.descripcion,
        estado: "omitida",
        mensaje: `La tarea "${tareaDB.descripcion}" ya está asignada.`
      });
      continue;
    }


    // ✅ Actualizar calendario del dev
    for (const dia of dias) {
      const diaISO = new Date(dia.fecha).toISOString().split("T")[0];
      const registro = dev.calendario.find(
        (c) => c.fecha.toISOString().split("T")[0] === diaISO
      );

      if (registro) {
        registro.horasDisponibles -= dia.horasAsignadas;
        if (registro.horasDisponibles < 0) registro.horasDisponibles = 0;
      }
    }

    await verificarYActualizarCalendario(dev);
    await dev.save();

    // 🧠 Normalizar feedbackHistorico
    let feedbackHistoricoNormalizado = null;
    if (typeof feedbackHistorico === "number") {
      feedbackHistoricoNormalizado = feedbackHistorico;
    } else if (
      feedbackHistorico &&
      typeof feedbackHistorico.puntuacionPromedio === "number"
    ) {
      feedbackHistoricoNormalizado = feedbackHistorico.puntuacionPromedio;
    }

    const costoTotalNumber = Number(costoTotal) || 0;
    const horasEstimadasReales =
      horasEstimadasSegunRendimiento != null
        ? Number(horasEstimadasSegunRendimiento)
        : null;

    const nuevaAsignacion = await Asignacion.create({
      tarea: tareaDB._id,
      desarrollador: dev._id,
      dias,
      horasTotales,
      proyecto: proyecto._id,
      tipoAsignacion: "basica",
      razon,
      costoPorHora: dev.costoPorHora,
      costoTotal: costoTotalNumber,
      porcentajeRendimiento: rendimientoHistorico.promedioPorcentaje,
      horasEstimadasReales,
      puntuacionCalidad: calidadTarea,
      feedbackHistorico: feedbackHistoricoNormalizado
    });

    idsAsignacionesCreadas.push(nuevaAsignacion._id);

    // ✅ solo append (NO recalcula)
    await upsertSimulacionAsignacion({
      projectId,
      criterio: "basica",
      modo: "append",
      nuevaAsignacionId: nuevaAsignacion._id,
    });

    if (asignacion.fechaFinPropuesta) tareaDB.fechaEstimadaFin = new Date(asignacion.fechaFinPropuesta);
    tareaDB.desarrolladorAsignado = dev._id;
    tareaDB.asignada = true;
    await tareaDB.save();

    // crear/enviar la notificación a los desarrolladores asignados para que vean su nueva tarea asignada
    await crearNotificacionTareaAsignada({
      tareaId: tareaDB._id,
      proyectoId: projectId,
      desarrolladorId: dev._id,
      emisorId: proyecto.administrador // o el id del admin / usuario que confirma
    });

    resultados.push({
      tarea: tareaDB.descripcion,
      desarrollador: `${dev.nombre} ${dev.apellido}`,
      horasTotales,
      costoTotal: costoTotalNumber,
      estado: "ok"
    });
  }

  if (costoTotalSimulado != null) {
    await Project.findByIdAndUpdate(projectId, {
      costoTotal: costoTotalSimulado
    });
  }

  await upsertSimulacionAsignacion({
    projectId,
    criterio: "basica",
    modo: "recalc",
  });

  return {
    message: "Asignaciones confirmadas y simulación guardada (criterio básica).",
    resultados
  };
}
