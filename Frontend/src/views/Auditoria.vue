<template>
  <main class="container py-4">
    <h1>Auditoría</h1>
    <p class="text-muted">Consultá las operaciones registradas en proyectos, tareas, asignaciones y personas de tu empresa.</p>
    <div class="card mb-3"><div class="card-body">
      <form class="row g-3 align-items-end" @submit.prevent="load">
        <div class="col-md-3"><label for="audit-type" class="form-label">Recurso</label><select id="audit-type" v-model="filters.recurso" class="form-select"><option value="">Todos</option><option>Proyecto</option><option>Tarea</option><option>Asignación</option><option>Persona</option></select></div>
        <div class="col-md-3"><label for="audit-from" class="form-label">Desde</label><input id="audit-from" v-model="filters.desde" type="date" class="form-control"></div>
        <div class="col-md-3"><label for="audit-to" class="form-label">Hasta</label><input id="audit-to" v-model="filters.hasta" type="date" class="form-control"></div>
        <div class="col-md-3"><button class="btn btn-primary" :disabled="loading">{{ loading ? 'Consultando...' : 'Consultar' }}</button></div>
      </form>
    </div></div>
    <div v-if="error" class="alert alert-danger" role="alert">{{ error }}</div>
    <div class="card"><div class="card-body">
      <p class="small text-muted">Se muestran hasta 200 registros recientes. El historial comienza a registrarse desde que se habilita esta función.</p>
      <p v-if="!loading && !events.length">No hay operaciones para mostrar.</p>
      <div v-else class="table-responsive"><table class="table align-middle">
        <thead><tr><th>Fecha</th><th>Usuario</th><th>Recurso</th><th>Acción</th><th>Campos enviados</th><th>Referencia</th></tr></thead>
        <tbody><tr v-for="event in events" :key="event._id">
          <td>{{ new Date(event.fecha).toLocaleString('es-AR') }}</td>
          <td>{{ event.usuario ? [event.usuario.nombre, event.usuario.apellido].filter(Boolean).join(' ') || event.usuario.email : 'Usuario no disponible' }}</td>
          <td>{{ event.recurso }}</td><td>{{ event.accion }}</td><td><template v-if="event.cambios?.length"><div v-for="change in event.cambios" :key="change.campo"><strong>{{ change.campo }}:</strong> {{ displayValue(change.anterior) }} → {{ displayValue(change.nuevo) }}</div></template><template v-else>{{ event.campos.join(', ') || '—' }}</template></td><td><small>{{ event.ruta }}</small></td>
        </tr></tbody>
      </table></div>
    </div></div>
  </main>
</template>
<script>
import axios from 'axios';
const API_URL = process.env.VUE_APP_API_URL || 'http://localhost:8080/api';
export default {
  name: 'AuditoriaView',
  data: () => ({ filters: { recurso: '', desde: '', hasta: '' }, events: [], error: '', loading: false }),
  mounted() { this.load(); },
  methods: {
    displayValue(value) { return value == null || value === '' ? '—' : (typeof value === 'object' ? JSON.stringify(value) : String(value)); },
    async load() {
      this.error = '';
      this.loading = true;
      try { this.events = (await axios.get(`${API_URL}/audit`, { params: this.filters, withCredentials: true })).data.eventos; }
      catch (error) { this.error = error.response?.data?.error || 'No se pudo consultar la auditoría.'; }
      finally { this.loading = false; }
    }
  }
};
</script>
