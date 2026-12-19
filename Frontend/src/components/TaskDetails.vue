<template>
  <div class="task-detail">
    <section class="task-summary" aria-labelledby="task-description-title">
      <div class="task-label">DETALLE DE TAREA</div>
      <h2 id="task-description-title">{{ task.descripcion }}</h2>
      <div class="task-indicators">
        <span class="task-status" :class="statusTone"><span class="status-dot" aria-hidden="true"></span>{{ statusText }}</span>
        <span class="task-indicator" :class="{ 'priority-high': task.prioridad === 'alta' }"><i class="bi bi-flag" aria-hidden="true"></i>Prioridad {{ task.prioridad || 'sin definir' }}</span>
        <span class="task-indicator"><i class="bi bi-bar-chart" aria-hidden="true"></i>Dificultad {{ task.nivelDificultad || '—' }}/5</span>
        <span v-if="task.categoria" class="task-indicator category">{{ task.categoria }}</span>
      </div>
      <div class="task-skills">
        <span class="skills-label">Habilidades requeridas</span>
        <div v-if="task.habilidadesRequeridas?.length" class="skill-list"><span v-for="skill in task.habilidadesRequeridas" :key="skill" class="skill-chip">{{ skill }}</span></div>
        <span v-else class="detail-muted">Sin habilidades especificadas</span>
      </div>
    </section>

    <div class="task-context">
      <section class="context-item"><span class="context-icon"><i class="bi bi-folder2" aria-hidden="true"></i></span><div><h3>Proyecto</h3><p>{{ projectName }}</p></div></section>
      <section class="context-item"><span class="context-icon green"><i class="bi bi-person" aria-hidden="true"></i></span><div><h3>Responsable</h3><p>{{ task.desarrolladorAsignado ? developerName : 'Sin asignar' }}</p><small v-if="task.desarrolladorAsignado?.email">{{ task.desarrolladorAsignado.email }}</small></div></section>
    </div>

    <div class="task-information">
      <section class="detail-panel" aria-labelledby="task-time-title">
        <h3 id="task-time-title"><i class="bi bi-clock" aria-hidden="true"></i>Tiempo de trabajo</h3>
        <div class="time-metrics"><div><span>Estimado</span><strong>{{ duration(task.tiempoEstimadoHoras, true) }}</strong></div><div><span>Registrado</span><strong>{{ duration(task.tiempoInvertidoHoras) }}</strong></div></div>
        <template v-if="estimated > 0">
          <div class="time-ratio"><span>Tiempo registrado / estimado</span><strong>{{ ratio }}%</strong></div>
          <div class="time-track" role="progressbar" aria-label="Tiempo registrado respecto del estimado" :aria-valuenow="Math.min(ratio, 100)" aria-valuemin="0" aria-valuemax="100" :aria-valuetext="ratio + '% del tiempo estimado'"><span :class="{ overtime: ratio > 100 }" :style="{ width: Math.min(ratio, 100) + '%' }"></span></div>
          <p v-if="ratio > 100" class="time-warning">El tiempo registrado supera la estimación.</p>
        </template>
        <p v-if="task.estado === 'en curso'" class="time-note"><i class="bi bi-info-circle" aria-hidden="true"></i>La sesión en curso se registra al pausar o completar la tarea.</p>
        <TaskTimeCorrection v-if="canEditTime" :key="task._id" :task-id="task._id" :active="!!(task.cronometroActivo || task.sesionActiva || task.estado === 'en curso')" @time-updated="$emit('time-updated', $event)" />
      </section>

      <section class="detail-panel" aria-labelledby="task-dates-title">
        <h3 id="task-dates-title"><i class="bi bi-calendar3" aria-hidden="true"></i>Planificación</h3>
        <dl class="task-dates"><div><dt>Inicio estimado</dt><dd>{{ date(task.fechaEstimadaInicio) }}</dd></div><div><dt>Fin estimado</dt><dd>{{ date(task.fechaEstimadaFin) }}</dd></div><div v-if="task.fechaRealInicio"><dt>Inicio real</dt><dd>{{ date(task.fechaRealInicio) }}</dd></div><div v-if="task.fechaRealFin"><dt>Fin real</dt><dd>{{ date(task.fechaRealFin) }}</dd></div><div v-if="task.fechaCreacion"><dt>Fecha de creación</dt><dd>{{ date(task.fechaCreacion) }}</dd></div></dl>
      </section>
    </div>

    <details v-if="task.historial?.length" class="task-disclosure">
      <summary><i class="bi bi-clock-history" aria-hidden="true"></i>Historial de cambios <span>{{ task.historial.length }}</span></summary>
      <div class="history-scroll"><table class="history-table"><thead><tr><th scope="col">Campo</th><th scope="col">Anterior</th><th scope="col">Nuevo</th><th scope="col">Fecha</th></tr></thead><tbody><tr v-for="(entry, index) in task.historial" :key="index"><td>{{ entry.campo }}</td><td>{{ value(entry.valorAnterior) }}</td><td>{{ value(entry.valorNuevo) }}</td><td>{{ date(entry.fechaCambio) }}</td></tr></tbody></table></div>
    </details>
    <details v-if="task.comentarios?.length" class="task-disclosure">
      <summary><i class="bi bi-chat-left-text" aria-hidden="true"></i>Comentarios <span>{{ task.comentarios.length }}</span></summary>
      <article v-for="(comment, index) in task.comentarios" :key="index" class="task-comment"><header><strong>{{ comment.usuario?.nombre || comment.usuario?.email || 'Integrante del equipo' }} {{ comment.usuario?.apellido || '' }}</strong><time>{{ date(comment.fecha) }}</time></header><p>{{ comment.mensaje }}</p></article>
    </details>
  </div>
</template>

<script>
import TaskTimeCorrection from './TaskTimeCorrection.vue';
export default {
  name: 'TaskDetails',
  components: { TaskTimeCorrection },
  emits: ['time-updated'],
  props: { task: { type: Object, required: true }, projectName: { type: String, default: 'Sin proyecto' }, developerName: { type: String, default: 'Sin asignar' }, canEditTime: Boolean },
  computed: {
    estimated() { return Math.max(0, Number(this.task.tiempoEstimadoHoras) || 0); },
    ratio() { return this.estimated ? Math.round(Math.max(0, Number(this.task.tiempoInvertidoHoras) || 0) / this.estimated * 100) : 0; },
    statusText() { return ({ pendiente: 'Pendiente', 'en curso': 'En curso', pausada: 'Pausada', completada: 'Completada', retrasada: 'Retrasada', cancelada: 'Cancelada' })[this.task.estado] || this.task.estado || 'Sin estado'; },
    statusTone() { return ({ 'en curso': 'tone-blue', completada: 'tone-green', retrasada: 'tone-red', pausada: 'tone-amber' })[this.task.estado] || 'tone-neutral'; }
  },
  methods: {
    duration(value, optional = false) {
      if (value == null || value === '') return optional ? 'Sin estimación' : '0 h';
      const hours = Number(value);
      if (!Number.isFinite(hours) || hours < 0) return '—';
      const seconds = Math.round(hours * 3600);
      if (!seconds) return '0 h';
      if (seconds < 60) return `${seconds} s`;
      const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60);
      return [h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ');
    },
    date(value) {
      if (!value) return 'Sin definir';
      const d = new Date(value);
      return Number.isNaN(d.getTime()) ? 'Sin definir' : d.toLocaleDateString('es-AR', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' });
    },
    value(item) { return item == null || item === '' ? '—' : (typeof item === 'object' ? JSON.stringify(item) : String(item)); }
  }
};
</script>

<style scoped>
.task-detail { color: #24394f; }
.task-summary { padding: 22px 24px; border: 1px solid #e0e8f1; background: #fff; border-radius: 14px; }
.task-label { color: #647e99; font-size: .66rem; letter-spacing: .13em; font-weight: 700; }
.task-summary h2 { margin: 10px 0 16px; font-size: 1.4rem; font-weight: 650; line-height: 1.45; color: #152e46; white-space: pre-line; overflow-wrap: anywhere; }
.task-indicators { display: flex; flex-wrap: wrap; gap: 8px; }
.task-status, .task-indicator { display: inline-flex; align-items: center; gap: 7px; padding: 6px 10px; border-radius: 7px; font-size: .76rem; font-weight: 600; }
.task-indicator { background: #f2f5f8; color: #52677d; }
.priority-high { background: #fff0ef; color: #a84840; }
.category { text-transform: capitalize; }
.tone-blue { background: #eaf3ff; color: #175eba; }.tone-green { background: #e7f5ee; color: #23754f; }.tone-red { background: #fff0ef; color: #a84840; }.tone-amber { background: #fff5df; color: #886518; }.tone-neutral { background: #edf1f5; color: #52677d; }
.status-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.task-skills { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 20px; padding-top: 16px; border-top: 1px solid #edf1f5; }
.skills-label, .detail-muted { font-size: .76rem; color: #6b7e90; }
.skill-list { display: flex; flex-wrap: wrap; gap: 6px; }
.skill-chip { padding: 4px 10px; color: #31638c; background: #edf5fb; border: 1px solid #deebf5; border-radius: 6px; font-size: .76rem; overflow-wrap: anywhere; }
.task-context { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; padding: 20px 6px; }
.context-item { display: flex; gap: 11px; min-width: 0; align-items: flex-start; }
.context-icon { display: flex; align-items: center; justify-content: center; flex: 0 0 36px; height: 36px; background: #e9f1fc; border-radius: 10px; color: #3979be; }.context-icon.green { background: #e7f4ee; color: #2b805c; }
.context-item h3 { margin: 0 0 5px; font-size: .72rem; font-weight: 500; color: #718499; }.context-item p { margin: 0; font-size: .85rem; font-weight: 600; overflow-wrap: anywhere; }.context-item small { font-size: .74rem; color: #718499; overflow-wrap: anywhere; }
.task-information { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.detail-panel { border: 1px solid #e0e8f1; border-radius: 12px; padding: 20px; background: #fff; min-width: 0; }
.detail-panel h3 { display: flex; align-items: center; gap: 9px; margin: 0 0 20px; font-size: .86rem; font-weight: 650; }.detail-panel h3 i { color: #66829b; }
.time-metrics { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }.time-metrics span { display: block; font-size: .73rem; color: #72869b; }.time-metrics strong { display: block; font-size: 1.4rem; font-weight: 650; margin-top: 5px; }
.time-ratio { display: flex; justify-content: space-between; gap: 10px; margin: 22px 0 8px; font-size: .72rem; color: #72869b; }.time-ratio strong { color: #365b7a; }
.time-track { height: 7px; border-radius: 8px; background: #edf2f7; overflow: hidden; }.time-track span { display: block; height: 100%; background: #4b87cb; border-radius: inherit; }.time-track .overtime { background: #c26b53; }
.time-note, .time-warning { margin: 12px 0 0; font-size: .72rem; color: #718499; line-height: 1.6; }.time-note i { margin-right: 4px; }.time-warning { color: #a4573e; }
.task-dates { margin: 0; display: grid; gap: 12px; }.task-dates div { display: flex; justify-content: space-between; gap: 16px; }.task-dates dt { font-size: .76rem; color: #718499; font-weight: 400; }.task-dates dd { margin: 0; font-size: .76rem; font-weight: 600; text-align: right; }
.task-disclosure { margin-top: 16px; border: 1px solid #e0e8f1; border-radius: 10px; background: #fff; }.task-disclosure summary { cursor: pointer; padding: 14px 18px; font-size: .8rem; font-weight: 600; }.task-disclosure summary i { margin: 0 8px; color: #6e879f; }.task-disclosure summary span { margin-left: 6px; padding: 2px 7px; border-radius: 5px; background: #eef3f8; color: #718499; font-size: .7rem; }.task-disclosure summary:focus-visible { outline: 2px solid #679cda; outline-offset: 2px; }
.history-scroll { overflow-x: auto; padding: 0 16px 12px; }.history-table { width: 100%; border-collapse: collapse; font-size: .74rem; }.history-table th { text-align: left; font-weight: 600; color: #718499; }.history-table th, .history-table td { padding: 10px 8px; border-bottom: 1px solid #edf1f5; overflow-wrap: anywhere; max-width: 240px; }.history-table td:last-child { white-space: nowrap; }
.task-comment { padding: 14px 18px; border-top: 1px solid #edf1f5; }.task-comment header { display: flex; justify-content: space-between; gap: 12px; font-size: .75rem; }.task-comment time { color: #718499; }.task-comment p { margin: 8px 0 0; font-size: .82rem; white-space: pre-line; overflow-wrap: anywhere; }
@media (max-width: 640px) { .task-summary { padding: 18px; }.task-summary h2 { font-size: 1.15rem; }.task-context, .task-information { grid-template-columns: 1fr; }.task-context { gap: 16px; }.detail-panel { padding: 18px; }.time-metrics strong { font-size: 1.25rem; } }
</style>
