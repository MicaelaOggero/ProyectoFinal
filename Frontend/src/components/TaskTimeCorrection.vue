<template>
  <div class="time-correction">
    <button v-if="!opened" type="button" class="correction-toggle" :disabled="active" @click="open">
      <i class="bi bi-pencil-square" aria-hidden="true"></i>Corregir tiempo registrado
    </button>
    <p v-if="active" class="correction-help">Pausá o completá la tarea para corregir su tiempo.</p>
    <p v-if="success" class="correction-success" role="status">{{ success }}</p>
    <div v-if="opened" class="correction-editor">
      <h4>Corregir una sesión</h4>
      <p class="correction-help">Si el cronómetro quedó encendido, indicá cuánto trabajaste realmente. El ajuste actualizará el total y los reportes.</p>
      <p v-if="loading" role="status">Cargando sesiones…</p>
      <p v-if="error" class="correction-error" role="alert">{{ error }}</p>
      <form v-if="!loading && editableSessions.length" @submit.prevent="save">
        <fieldset :disabled="saving">
          <label :for="id + '-session'">Sesión de trabajo</label>
          <select :id="id + '-session'" v-model="selectedId" @change="selectSession">
            <option v-for="session in editableSessions" :key="session._id" :value="session._id">
              {{ sessionLabel(session) }}
            </option>
          </select>
          <p v-if="selectedSession?.editadaManualmente" class="correction-help">Última corrección: {{ selectedSession.motivoEdicion }}</p>
          <div class="correction-duration">
            <div><label :for="id + '-hours'">Horas reales</label><input :id="id + '-hours'" v-model.number="hours" type="number" min="0" max="87600" step="1" required></div>
            <div><label :for="id + '-minutes'">Minutos</label><input :id="id + '-minutes'" v-model.number="minutes" type="number" min="0" max="59" step="1" required></div>
          </div>
          <label :for="id + '-reason'">Motivo de la corrección</label>
          <textarea :id="id + '-reason'" v-model="reason" rows="2" minlength="5" maxlength="500" required placeholder="Por ejemplo: olvidé detener el cronómetro al terminar."></textarea>
          <p class="correction-help">Se conservarán las fechas originales. Quedarán registrados el tiempo anterior, el motivo y quién hizo el cambio.</p>
          <div class="correction-actions">
            <button type="button" class="correction-cancel" @click="opened = false">Cancelar</button>
            <button type="submit" class="correction-save">{{ saving ? 'Guardando…' : 'Guardar corrección' }}</button>
          </div>
        </fieldset>
      </form>
      <template v-else-if="!loading">
        <p v-if="!error" class="correction-help">No hay sesiones cerradas que puedas corregir.</p>
        <div class="correction-actions"><button v-if="error" type="button" class="correction-toggle" @click="open">Volver a cargar</button><button type="button" class="correction-cancel" @click="opened = false">Cerrar</button></div>
      </template>
    </div>
  </div>
</template>

<script>
import TaskService from '../services/task.service.js';

export default {
  name: 'TaskTimeCorrection',
  props: { taskId: { type: String, required: true }, active: Boolean },
  emits: ['time-updated'],
  data() {
    return { opened: false, loading: false, saving: false, sessions: [], selectedId: '', hours: 0, minutes: 0, reason: '', error: '', success: '' };
  },
  computed: {
    id() { return `time-${this.taskId}`; },
    editableSessions() { return this.sessions.filter(item => item.editable); },
    selectedSession() { return this.editableSessions.find(item => item._id === this.selectedId); }
  },
  methods: {
    async open() {
      this.opened = true;
      this.loading = true;
      this.error = '';
      this.success = '';
      this.sessions = [];
      try {
        this.sessions = await TaskService.getWorkSessions(this.taskId);
        this.selectedId = this.editableSessions[0]?._id || '';
        this.selectSession();
      } catch (error) { this.error = error.response?.data?.error || 'No se pudieron cargar las sesiones.'; }
      finally { this.loading = false; }
    },
    selectSession() {
      const totalMinutes = Math.floor((this.selectedSession?.tiempoTrabajadoHoras || 0) * 60 + 1e-8);
      this.hours = Math.floor(totalMinutes / 60);
      this.minutes = totalMinutes % 60;
      this.reason = '';
      this.error = '';
    },
    sessionLabel(session) {
      const date = new Date(session.fechaInicio).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
      const totalMinutes = Math.floor((session.tiempoTrabajadoHoras || 0) * 60);
      return `${date} · ${Math.floor(totalMinutes / 60)} h ${totalMinutes % 60} min`;
    },
    async save() {
      if (this.saving) return;
      this.error = '';
      if (!this.selectedSession || !Number.isInteger(this.hours) || this.hours < 0 || !Number.isInteger(this.minutes) || this.minutes < 0 || this.minutes > 59 || this.hours + this.minutes / 60 > 87600 || this.reason.trim().length < 5) {
        this.error = 'Revisá las horas, los minutos y el motivo de la corrección.';
        return;
      }
      this.saving = true;
      try {
        const result = await TaskService.correctWorkSession(this.taskId, this.selectedId, {
          tiempoTrabajadoHoras: this.hours + this.minutes / 60,
          revision: this.selectedSession.revision, motivo: this.reason.trim()
        });
        this.$emit('time-updated', result.task);
        this.opened = false;
        this.success = 'Tiempo corregido. Los totales y reportes se actualizaron.';
      } catch (error) {
        this.error = error.response?.data?.error || 'No se pudo guardar la corrección.';
        if (error.response?.status === 409) this.sessions = [];
      } finally { this.saving = false; }
    }
  }
};
</script>

<style scoped>
.time-correction { margin-top: 16px; }
.correction-toggle, .correction-save, .correction-cancel { width: auto; display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 8px 12px; border-radius: 8px; font: inherit; font-size: .76rem; cursor: pointer; }
.correction-toggle { color: #246698; background: #edf5fc; border: 1px solid #dce9f5; }
.correction-toggle:hover { background: #e0eefb; }.correction-toggle:disabled { opacity: .55; cursor: default; }
.correction-editor { padding-top: 16px; border-top: 1px solid #e5ecf4; }
.correction-editor h4 { margin: 0 0 8px; font-size: .86rem; font-weight: 650; }
.correction-help { font-size: .73rem; color: #647b90; line-height: 1.6; margin: 8px 0 12px; }
.correction-editor fieldset { padding: 0; margin: 0; border: 0; min-width: 0; }
.correction-editor label { display: block; font-size: .74rem; font-weight: 600; margin: 12px 0 6px; }
.correction-editor input, .correction-editor select, .correction-editor textarea { display: block; width: 100%; min-width: 0; box-sizing: border-box; padding: 9px 10px; border: 1px solid #d7e1ec; border-radius: 7px; color: #24394f; background: #fff; font: inherit; font-size: .78rem; }
.correction-editor textarea { resize: vertical; }.correction-duration { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.correction-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
.correction-cancel { border: 1px solid #dce4ee; background: #fff; color: #526c83; }.correction-save { border: 1px solid #23689b; background: #23689b; color: #fff; }
.correction-error, .correction-success { padding: 10px; border-radius: 7px; font-size: .76rem; line-height: 1.5; margin: 12px 0 0; }.correction-error { color: #a23e34; background: #fff0ef; }.correction-success { color: #226f50; background: #e7f5ee; }
button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible { outline: 2px solid #397fbb; outline-offset: 2px; }
fieldset:disabled { opacity: .65; }
</style>
