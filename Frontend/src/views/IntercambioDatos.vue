<template>
  <main class="container py-4">
    <h1>Intercambio de datos</h1>
    <p class="text-muted">Descargá información de tu empresa para consultarla en una hoja de cálculo.</p>
    <div class="card"><div class="card-body">
      <h2 class="h5">Exportar datos</h2>
      <p class="text-muted">Elegí qué información descargar en formato CSV.</p>
      <div class="d-flex gap-2 flex-wrap">
        <button v-for="option in options" :key="option.type" type="button" class="btn btn-outline-primary" :disabled="!!loading" @click="download(option.type)">
          <i class="bi bi-download me-1"></i>{{ loading === option.type ? 'Preparando...' : option.label }}
        </button>
      </div>
      <div v-if="error" class="alert alert-danger mt-3 mb-0" role="alert">{{ error }}</div>
    </div></div>
    <div class="card mt-3"><div class="card-body">
      <h2 class="h5">Importar datos</h2>
      <p class="text-muted">Podés cargar proyectos, tareas y habilidades mediante CSV, o invitar desarrolladores por correo. Los registros existentes no se reemplazan.</p>
      <p v-if="importType === 'tasks'" class="small text-muted">Las tareas se importan pendientes y sin desarrollador; luego podés asignarlas desde el sistema.</p>
      <p v-if="importType === 'developers'" class="small text-muted">Al confirmar se envía una invitación a cada correo. Cada persona crea su cuenta y completa sus habilidades. Máximo 30 correos.</p>
      <p v-if="importType === 'skills'" class="small text-muted">Las habilidades se incorporan al catálogo compartido de la plataforma.</p>
      <div class="row g-3 align-items-end">
        <div class="col-md-3"><label for="import-type" class="form-label">Tipo de datos</label><select id="import-type" v-model="importType" class="form-select" :disabled="importBusy" @change="clearImport"><option value="projects">Proyectos</option><option value="tasks">Tareas</option><option value="developers">Invitar desarrolladores</option><option value="skills">Habilidades</option></select></div>
        <div class="col-md-5"><label for="import-file" class="form-label">Archivo CSV</label><input id="import-file" type="file" class="form-control" accept=".csv,text/csv" :disabled="importBusy" @change="readFile"></div>
        <div class="col-md-4 d-flex gap-2"><button type="button" class="btn btn-outline-secondary" @click="downloadTemplate">Descargar plantilla</button><button type="button" class="btn btn-primary" :disabled="!importRows.length || importBusy" @click="preview">Revisar archivo</button></div>
      </div>
      <p class="small text-muted mt-2">Usá fechas AAAA-MM-DD. Separá las habilidades con |. Máximo 300 filas y 60 KB.</p>
      <div v-if="importError" class="alert alert-danger" role="alert">{{ importError }}</div>
      <div v-if="importResults.length" class="mt-3">
        <h3 class="h6">{{ importCommitted ? 'Resultado de la importación' : 'Revisión del archivo' }}</h3>
        <div class="table-responsive"><table class="table table-sm"><thead><tr><th>Fila</th><th>Estado</th><th>Detalle</th></tr></thead><tbody><tr v-for="result in importResults" :key="result.fila"><td>{{ result.fila }}</td><td>{{ result.estado }}</td><td>{{ result.mensaje || '—' }}</td></tr></tbody></table></div>
        <button v-if="!importCommitted" type="button" class="btn btn-success" :disabled="importBusy || importResults.some(r => r.estado !== 'lista')" @click="confirmImport">{{ importBusy ? 'Procesando...' : (importType === 'developers' ? 'Enviar invitaciones' : 'Confirmar importación') }}</button>
      </div>
    </div></div>
  </main>
</template>
<script>
import axios from 'axios';
const API_URL = process.env.VUE_APP_API_URL || 'http://localhost:8080/api';
const headers = {
  projects: ['nombre', 'descripcion', 'fechaInicioEstimada', 'fechaFinEstimada', 'nivelDificultad', 'prioridad', 'estado'],
  tasks: ['proyectoNombre', 'descripcion', 'habilidadesRequeridas', 'categoria', 'nivelDificultad', 'prioridad', 'tiempoEstimadoHoras', 'fechaEstimadaInicio', 'fechaEstimadaFin', 'desarrolladorEmail', 'estado'],
  developers: ['email'],
  skills: ['nombre']
};
function parseCsv(input) {
  const rows = []; let row = []; let field = ''; let quoted = false; let closed = false;
  const text = input.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (char === '"') { quoted = false; closed = true; }
      else field += char;
    } else if (char === '"' && !field && !closed) quoted = true;
    else if (char === ',' || char === '\n' || char === '\r') {
      row.push(field); field = ''; closed = false;
      if (char !== ',') { if (char === '\r' && text[i + 1] === '\n') i++; if (row.some(value => value.trim())) rows.push(row); row = []; }
    } else if (closed || char === '"') throw new Error('El archivo contiene comillas mal ubicadas.');
    else field += char;
  }
  if (quoted) throw new Error('El archivo contiene una celda entre comillas sin cerrar.');
  row.push(field); if (row.some(value => value.trim())) rows.push(row);
  return rows;
}
export default {
  name: 'IntercambioDatosView',
  data: () => ({ loading: '', error: '', options: [{ type: 'projects', label: 'Proyectos' }, { type: 'tasks', label: 'Tareas' }, { type: 'developers', label: 'Desarrolladores' }, { type: 'skills', label: 'Habilidades' }], importType: 'projects', importRows: [], importResults: [], importError: '', importBusy: false, importCommitted: false }),
  methods: {
    clearImport() { this.importRows = []; this.importResults = []; this.importError = ''; this.importCommitted = false; const file = document.getElementById('import-file'); if (file) file.value = ''; },
    async readFile(event) {
      this.importRows = []; this.importResults = []; this.importError = ''; this.importCommitted = false;
      const file = event.target.files?.[0];
      if (!file) return;
      try {
        if (file.size > 60 * 1024) throw new Error('El archivo supera el máximo de 60 KB.');
        const parsed = parseCsv(await file.text());
        const columns = (parsed.shift() || []).map(value => value.trim());
        if (new Set(columns).size !== columns.length || headers[this.importType].some(name => !columns.includes(name))) throw new Error('Las columnas no coinciden con la plantilla seleccionada.');
        const limit = this.importType === 'developers' ? 30 : 300;
        if (!parsed.length || parsed.length > limit) throw new Error(`El archivo debe tener entre 1 y ${limit} filas.`);
        if (parsed.some(row => row.length !== columns.length)) throw new Error('Una o más filas tienen una cantidad incorrecta de columnas.');
        this.importRows = parsed.map(row => Object.fromEntries(columns.map((key, i) => [key, row[i]])));
      } catch (error) { this.importError = error.message; }
    },
    downloadTemplate() {
      const blob = new Blob(['\uFEFF' + headers[this.importType].join(',') + '\r\n'], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `plantilla-${this.importType}.csv`; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    async sendImport(action) {
      this.importBusy = true; this.importError = '';
      try { this.importResults = (await axios.post(`${API_URL}/import/csv/${this.importType}/${action}`, { filas: this.importRows }, { withCredentials: true })).data.resultados; if (action === 'confirm') this.importCommitted = true; }
      catch (error) { this.importError = error.response?.data?.error || 'No se pudo procesar el archivo.'; }
      finally { this.importBusy = false; }
    },
    preview() { this.sendImport('preview'); },
    confirmImport() { this.sendImport('confirm'); },
    async download(type) {
      this.loading = type;
      this.error = '';
      try {
        const response = await axios.get(`${API_URL}/export/${type}`, { responseType: 'blob', withCredentials: true });
        const url = URL.createObjectURL(response.data);
        const link = document.createElement('a');
        link.href = url; link.download = `${type}.csv`; document.body.appendChild(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch { this.error = 'No se pudo descargar el archivo. Revisá tu sesión e intentá nuevamente.'; }
      finally { this.loading = ''; }
    }
  }
};
</script>
