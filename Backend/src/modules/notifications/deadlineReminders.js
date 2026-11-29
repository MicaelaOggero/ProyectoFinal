import Task from '../task/task.model.js';
import Notification from './notification.model.js';

// Las fechas estimadas representan días; el vencimiento es al terminar el día en Argentina (UTC-3).
export async function generarRecordatoriosDeTareas(now = new Date()) {
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const tasks = await Task.find({
    estado: { $in: ['pendiente', 'en curso', 'pausada', 'retrasada'] },
    desarrolladorAsignado: { $ne: null },
    fechaEstimadaFin: { $ne: null, $lte: tomorrow }
  }).populate('proyecto', 'administrador estado').lean();

  for (const task of tasks) {
    if (!task.proyecto || task.proyecto.estado === 'finalizado') continue;
    const fecha = new Date(task.fechaEstimadaFin);
    if (Number.isNaN(fecha.getTime())) continue;
    const limite = new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate() + 1, 3));
    if (limite > tomorrow) continue;
    const vencida = now >= limite;
    const tipo = vencida ? 'RETRASO_TAREA' : 'RECORDATORIO_TAREA';
    const destinatarios = vencida
      ? [task.desarrolladorAsignado, task.proyecto.administrador]
      : [task.desarrolladorAsignado];
    for (const recipient of new Set(destinatarios.filter(Boolean).map(String))) {
      const claveUnica = `fecha:${task._id}:${fecha.toISOString().slice(0, 10)}:${tipo}:${recipient}`;
      try {
        await Notification.updateOne({ claveUnica }, { $setOnInsert: {
          claveUnica, receptor: recipient, tipo, proyecto: task.proyecto._id, tarea: task._id,
          titulo: vencida ? 'Tarea vencida' : 'La tarea vence pronto',
          mensaje: vencida ? `La tarea "${task.descripcion}" superó su fecha estimada de fin.` : `La tarea "${task.descripcion}" vence dentro de las próximas 24 horas.`
        } }, { upsert: true });
      } catch (error) {
        if (error.code !== 11000) throw error;
      }
    }
  }
}

export function iniciarRecordatoriosDeTareas() {
  const run = () => generarRecordatoriosDeTareas().catch(error => console.error('Error al generar recordatorios:', error.message));
  const first = setTimeout(run, 30000);
  const interval = setInterval(run, 15 * 60 * 1000);
  first.unref();
  interval.unref();
}
