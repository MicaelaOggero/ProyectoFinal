<template>
  <div class="container py-4">
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
      <h1 class="m-0">Reportes</h1>
      <button class="btn btn-outline-secondary" :disabled="!hasPrintableContent" @click="downloadPdf">
        <i class="bi bi-file-earmark-pdf me-1"></i>
        Descargar PDF
      </button>
    </div>

    <div class="card mb-3">
      <div class="card-body">
        <div class="row g-3 align-items-end">
          <div class="col-md-4">
            <label class="form-label">Proyecto</label>
            <select v-model="selectedProjectId" class="form-select">
              <option disabled value="">Seleccionar proyecto</option>
              <option v-for="project in projects" :key="project._id" :value="project._id">
                {{ project.name }}
              </option>
            </select>
          </div>
        </div>
      </div>
    </div>

    <div class="card mb-3">
      <div class="card-header"><strong>Reporte Semanal</strong></div>
      <div class="card-body">
        <div class="row g-3 align-items-end mb-2">
          <div class="col-md-3">
            <label class="form-label">Semana desde</label>
            <input v-model="weekStart" type="date" class="form-control" />
          </div>
          <div class="col-md-3">
            <label class="form-label">Semana hasta</label>
            <input v-model="weekEnd" type="date" class="form-control" />
          </div>
          <div class="col-md-2 d-grid">
            <button class="btn btn-primary" :disabled="loadingWeekly || !canLoadWeekly" @click="loadWeeklyReports">
              {{ loadingWeekly ? 'Cargando...' : 'Consultar semanal' }}
            </button>
          </div>
        </div>
        <small class="text-muted">Se incluyen sesiones cerradas y tareas completadas entre las fechas elegidas. Las tareas pendientes y en curso muestran su estado actual.</small>
        <div v-if="weeklyErrorMessage" class="alert alert-danger mb-0">{{ weeklyErrorMessage }}</div>
      </div>
    </div>

    <div class="card mb-3">
      <div class="card-header"><strong>Reporte Final</strong></div>
      <div class="card-body">
        <div class="row g-3 align-items-end mb-2">
          <div class="col-md-2 d-grid">
            <button class="btn btn-secondary" :disabled="loadingFinal || !canLoadFinal" @click="loadFinalReport">
              {{ loadingFinal ? 'Cargando...' : 'Consultar final' }}
            </button>
          </div>
        </div>
        <div v-if="finalErrorMessage" class="alert alert-danger mb-0">{{ finalErrorMessage }}</div>
        <div v-if="finalNotice" class="alert alert-info mb-0">{{ finalNotice }}</div>
      </div>
    </div>

    <div id="report-print-area" v-if="hasPrintableContent">
      <div class="card mb-3" v-if="weeklyProject">
        <div class="card-header"><strong>Resumen semanal del proyecto</strong></div>
        <div class="card-body">
          <div v-if="weeklyProject.sesionesCerradas === 0 && weeklyProject.registrosCompletados === 0" class="alert alert-info">No hay sesiones de trabajo cerradas ni tareas completadas en este período. Las horas y los costos registrados aparecerán al pausar o completar tareas.</div>
          <div class="row g-3">
            <div class="col-md-3" v-for="item in weeklyProjectKpis" :key="item.label">
              <div class="kpi-box">
                <small>{{ item.label }}</small>
                <div class="kpi-value">{{ item.value }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="card mb-3" v-if="weeklyDevelopers.length">
        <div class="card-header"><strong>Resumen semanal por desarrollador</strong></div>
        <div class="card-body table-responsive">
          <table class="table table-sm table-hover align-middle">
            <thead>
              <tr>
                <th>Desarrollador</th>
                <th>Horas</th>
                <th>Costo</th>
                <th>T. Completadas</th>
                <th>T. En progreso</th>
                <th>T. Retrasadas</th>
                <th>Calidad</th>
                <th>Rendimiento</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="dev in weeklyDevelopers" :key="dev.desarrolladorId">
                <td>{{ fullName(dev) }}</td>
                <td>{{ formatDurationHours(dev.horasTrabajadas) }}</td>
                <td>${{ toNumber(dev.costoTotal) }}</td>
                <td>{{ dev.tareasCompletadas }}</td>
                <td>{{ dev.tareasEnProgreso }}</td>
                <td>{{ dev.tareasRetrasadas }}</td>
                <td>{{ formatQuality(dev.promedioCalidad) }}</td>
                <td>
                  <div class="progress" style="height: 10px;">
                    <div class="progress-bar" :style="{ width: barWidth(dev.promedioRendimiento) + '%' }"></div>
                  </div>
                  <small>{{ toNumber(dev.promedioRendimiento) }}%</small>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="card mb-3" v-if="weeklyTasks.length">
        <div class="card-header"><strong>Detalle semanal de tareas</strong></div>
        <div class="card-body table-responsive">
          <table class="table table-sm table-hover align-middle">
            <thead>
              <tr>
                <th>Tarea</th>
                <th>Desarrollador</th>
                <th>Estado</th>
                <th>Horas estimadas</th>
                <th>Tiempo invertido</th>
                <th>Calidad</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="task in weeklyTasks" :key="task.tareaId">
                <td>{{ task.descripcion }}</td>
                <td>{{ task.desarrollador }}</td>
                <td>{{ task.estado }}</td>
                <td>{{ task.horasEstimadas }}</td>
                <td>{{ task.horasInvertidas }}</td>
                <td>{{ task.calidad }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="card mb-3" v-if="finalReport">
        <div class="card-header"><strong>Reporte final global</strong></div>
        <div class="card-body">
          <div class="row g-3 mb-3">
            <div class="col-md-3" v-for="item in finalKpis" :key="item.label">
              <div class="kpi-box">
                <small>{{ item.label }}</small>
                <div class="kpi-value">{{ item.value }}</div>
              </div>
            </div>
          </div>

          <h6>Desarrolladores (final)</h6>
          <div class="table-responsive mb-3">
            <table class="table table-sm">
              <thead>
                <tr>
                  <th>Desarrollador</th>
                  <th>Horas esperadas</th>
                  <th>Horas reales</th>
                  <th>Costo esperado</th>
                  <th>Costo real</th>
                  <th>Calidad</th>
                  <th>Rendimiento</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="dev in finalDevelopers" :key="dev.desarrolladorId">
                  <td>{{ fullName(dev) }}</td>
                  <td>{{ formatTime(dev.expectedHours) }}</td>
                  <td>{{ formatTime(dev.realHours) }}</td>
                  <td>${{ toNumber(dev.expectedCost) }}</td>
                  <td>${{ toNumber(dev.realCost) }}</td>
                  <td>{{ formatQuality(dev.calidadTareas ?? dev.promedioCalidad) }}</td>
                  <td>{{ toNumber(dev.promedioRendimiento) }}%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import AuthService from '@/services/auth.service.js';
import ProjectService from '@/services/project.service.js';
import ReportService from '@/services/report.service.js';

export default {
  name: 'ReportesView',
  data() {
    return {
      projects: [],
      selectedProjectId: '',
      weekStart: '',
      weekEnd: '',
      loadingWeekly: false,
      loadingFinal: false,
      weeklyErrorMessage: '',
      finalErrorMessage: '',
      finalNotice: '',
      weeklyProject: null,
      weeklyDevelopers: [],
      weeklyTasks: [],
      finalReport: null,
    };
  },
  computed: {
    canLoadWeekly() {
      return !!this.selectedProjectId && !!this.weekStart && !!this.weekEnd;
    },
    canLoadFinal() {
      return !!this.selectedProjectId;
    },
    hasPrintableContent() {
      return !!this.weeklyProject || this.weeklyTasks.length > 0 || !!this.finalReport;
    },
    weeklyProjectKpis() {
      if (!this.weeklyProject) return [];
      return [
        { label: 'Tiempo trabajado', value: this.formatDurationHours(this.weeklyProject.horasTrabajadas) },
        { label: 'Costo total', value: `$${this.toNumber(this.weeklyProject.costoTotal)}` },
        { label: 'Tareas completadas', value: this.weeklyProject.tareasCompletadas || 0 },
        { label: 'Pendientes (actual)', value: this.weeklyProject.tareasPendientes || 0 },
        { label: 'En curso (actual)', value: this.weeklyProject.tareasEnProgreso || 0 },
        { label: 'Tareas retrasadas', value: this.weeklyProject.tareasRetrasadas || 0 },
        { label: 'Calidad promedio', value: this.formatQuality(this.weeklyProject.promedioCalidad) },
        { label: 'Rendimiento promedio', value: this.weeklyProject.registrosConRendimiento ? `${this.toNumber(this.weeklyProject.promedioRendimiento)}%` : 'Sin datos' },
      ];
    },
    finalKpis() {
      if (!this.finalReport) return [];
      return [
        { label: 'Tareas totales', value: this.finalReport?.tareas?.total || 0 },
        { label: 'Completadas', value: this.finalReport?.tareas?.completadas || 0 },
        { label: 'Retrasadas', value: this.finalReport?.tareas?.retrasadas || 0 },
        { label: 'Canceladas', value: this.finalReport?.tareas?.canceladas || 0 },
        { label: 'Costo simulado', value: `$${this.toNumber(this.finalReport?.expected?.costoTotalSimulado)}` },
        { label: 'Costo real', value: `$${this.toNumber(this.finalReport?.real?.costoTotalReal)}` },
      ];
    },
    finalDevelopers() {
      return this.finalReport?.desarrolladores || [];
    },
  },
  watch: {
    selectedProjectId() {
      this.weeklyProject = null; this.weeklyDevelopers = []; this.weeklyTasks = [];
      this.finalReport = null; this.weeklyErrorMessage = ''; this.finalErrorMessage = ''; this.finalNotice = '';
    },
    weekStart() { this.weeklyProject = null; this.weeklyDevelopers = []; this.weeklyTasks = []; },
    weekEnd() { this.weeklyProject = null; this.weeklyDevelopers = []; this.weeklyTasks = []; },
  },
  async mounted() {
    const user = await AuthService.checkSession();
    if (!AuthService.isAdmin(user)) {
      this.$router.push('/dashboard');
      return;
    }
    await this.loadProjects();
    this.setCurrentWeek();
  },
  methods: {
    async loadProjects() {
      try {
        const response = await ProjectService.getProjects();
        this.projects = response.data || [];
      } catch (error) {
        this.weeklyErrorMessage = 'No se pudieron cargar los proyectos.';
        this.finalErrorMessage = 'No se pudieron cargar los proyectos.';
      }
    },
    setCurrentWeek() {
      const now = new Date();
      const day = now.getDay();
      const diffToMonday = day === 0 ? -6 : 1 - day;
      const monday = new Date(now);
      monday.setDate(now.getDate() + diffToMonday);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      this.weekStart = this.toDateInput(monday);
      this.weekEnd = this.toDateInput(sunday);
    },
    toDateInput(date) {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    },
    toIsoStart(dateText) {
      return new Date(`${dateText}T00:00:00`).toISOString();
    },
    toIsoEnd(dateText) {
      const nextDay = new Date(`${dateText}T00:00:00`);
      nextDay.setDate(nextDay.getDate() + 1);
      return nextDay.toISOString();
    },
    async loadWeeklyReports() {
      if (this.weekEnd < this.weekStart) { this.weeklyErrorMessage = 'La fecha final debe ser igual o posterior a la inicial.'; return; }
      const requestedProject = this.selectedProjectId;
      const requestedStart = this.weekStart;
      const requestedEnd = this.weekEnd;
      this.loadingWeekly = true;
      this.weeklyErrorMessage = '';
      this.weeklyProject = null; this.weeklyDevelopers = []; this.weeklyTasks = [];
      try {
        const weekStart = this.toIsoStart(this.weekStart);
        const weekEnd = this.toIsoEnd(this.weekEnd);

        const [weeklyProjectResult, weeklyDevelopersResult, weeklyTasksResult] = await Promise.allSettled([
          ReportService.getWeeklyProjectReport(this.selectedProjectId, weekStart, weekEnd),
          ReportService.getWeeklyDevelopersReport(this.selectedProjectId, weekStart, weekEnd),
          ReportService.getWeeklyTasksReport(this.selectedProjectId, weekStart, weekEnd),
        ]);

        if (this.selectedProjectId !== requestedProject || this.weekStart !== requestedStart || this.weekEnd !== requestedEnd) return;

        if (weeklyProjectResult.status === 'fulfilled') {
          this.weeklyProject = weeklyProjectResult.value;
        } else {
          throw weeklyProjectResult.reason;
        }

        if (weeklyDevelopersResult.status === 'fulfilled') {
          this.weeklyDevelopers = weeklyDevelopersResult.value?.metrics || [];
        } else {
          this.weeklyDevelopers = [];
          this.weeklyErrorMessage = 'No se pudo cargar el detalle por desarrollador.';
        }

        if (weeklyTasksResult.status === 'fulfilled') {
          this.weeklyTasks = this.normalizeWeeklyTasks(weeklyTasksResult.value);
        } else {
          this.weeklyTasks = [];
          this.weeklyErrorMessage = 'No se pudo cargar el detalle de tareas.';
        }
      } catch (error) {
        this.weeklyErrorMessage = error?.response?.data?.error || 'No se pudo cargar el reporte semanal.';
      } finally {
        this.loadingWeekly = false;
      }
    },
    async loadFinalReport() {
      const projectId = this.selectedProjectId;
      this.loadingFinal = true;
      this.finalErrorMessage = '';
      this.finalNotice = '';
      this.finalReport = null;
      try {
        let report;
        try {
          report = await ReportService.getFinalProjectReport(projectId);
        } catch (error) {
          if (error.response?.status !== 404) throw error;
          const project = this.projects.find(item => item._id === projectId);
          if (project?.status !== 'Finalizado') {
            if (this.selectedProjectId === projectId) this.finalNotice = 'El reporte final estará disponible cuando el proyecto se finalice y se completen las calificaciones.';
            return;
          }
          report = await ReportService.createFinalProjectReport(projectId);
        }
        if (this.selectedProjectId === projectId) this.finalReport = report;
      } catch (error) {
        if (this.selectedProjectId === projectId) this.finalErrorMessage = error?.response?.data?.error || 'No se pudo cargar el reporte final.';
      } finally {
        this.loadingFinal = false;
      }
    },
    fullName(dev) {
      return `${dev?.nombre || ''} ${dev?.apellido || ''}`.trim() || 'Sin nombre';
    },
    toNumber(value) {
      const n = Number(value || 0);
      return Number.isFinite(n) ? n.toFixed(2) : '0.00';
    },
    formatTime(value) {
      if (value && typeof value === 'object') return `${this.toNumber(value.valor)} ${value.unidad || 'horas'}`;
      return `${this.toNumber(value)} horas`;
    },
    timeValueInHours(value) {
      if (!value || typeof value !== 'object') return Number(value) || 0;
      const amount = Number(value.valor) || 0;
      if (value.unidad === 'segundos') return amount / 3600;
      if (value.unidad === 'minutos') return amount / 60;
      return amount;
    },
    formatDurationHours(value) {
      const hours = Number(value) || 0;
      if (hours === 0) return '0 horas';
      if (hours < 1 / 60) return `${Math.max(1, Math.round(hours * 3600))} segundos`;
      if (hours < 1) return `${this.toNumber(hours * 60)} minutos`;
      return `${this.toNumber(hours)} horas`;
    },
    formatQuality(value) {
      return Number(value) > 0 ? this.toNumber(value) : 'Sin calificar';
    },
    barWidth(value) {
      const n = Number(value || 0);
      if (!Number.isFinite(n)) return 0;
      return Math.max(0, Math.min(100, Math.round(n)));
    },
    normalizeWeeklyTasks(rawResponse) {
      const source =
        (Array.isArray(rawResponse) && rawResponse) ||
        (Array.isArray(rawResponse?.tareasCompletadas) && [...rawResponse.tareasCompletadas, ...(rawResponse.tareasEnProgreso || [])]) ||
        rawResponse?.tasks ||
        rawResponse?.tareas ||
        rawResponse?.data ||
        [];

      if (!Array.isArray(source)) return [];

      return source.map((task, index) => {
        const tareaId = task?._id || task?.tareaId || task?.id || `weekly-task-${index}`;
        const descripcion =
          task?.descripcion ||
          task?.nombre ||
          task?.titulo ||
          task?.taskName ||
          `Tarea ${index + 1}`;
        const desarrollador =
          task?.desarrolladorAsignadoNombre ||
          task?.desarrolladorNombre ||
          task?.desarrollador ||
          task?.developerName ||
          'Sin asignar';
        const estado = task?.estado || task?.real?.estado || task?.status || '-';

        const horasEstimadasRaw =
          task?.duracionEstimadaHoras ??
          task?.horasEstimadas ??
          task?.horasEsperadas ??
          task?.expected?.horasTotales ??
          task?.estimatedHours;
        const horasInvertidasRaw =
          task?.tiempoInvertidoHoras ??
          task?.horasInvertidas ??
          (task?.real?.tiempoInvertido ? this.timeValueInHours(task.real.tiempoInvertido) : null) ??
          task?.realHours;
        const calidadRaw =
          task?.puntuacionCalidad ??
          task?.calidad ??
          task?.real?.calidadTareaReal ??
          task?.qualityScore;

        return {
          tareaId,
          descripcion,
          desarrollador,
          estado,
          horasEstimadas: this.toNumber(horasEstimadasRaw),
          horasInvertidas: this.formatDurationHours(horasInvertidasRaw),
          calidad: this.formatQuality(calidadRaw),
        };
      });
    },
    downloadPdf() {
      const content = document.getElementById('report-print-area');
      if (!content) return;
      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        window.alert('Permití las ventanas emergentes para descargar el reporte.');
        return;
      }

      printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="es">
          <head>
            <meta charset="UTF-8">
            <title>Smart Assistant - Reporte</title>
            <style>
              @page { size: A4 landscape; margin: 14mm; }
              * { box-sizing: border-box; }
              body { margin: 0; color: #18304a; font: 11px/1.45 Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
              .report-page { max-width: 1100px; margin: 0 auto; }
              .report-header { display: flex; justify-content: space-between; gap: 24px; align-items: flex-start; border-bottom: 3px solid #16845f; padding-bottom: 16px; margin-bottom: 20px; }
              .brand { color: #16845f; font-size: 11px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; }
              h1 { color: #102a43; font-size: 24px; line-height: 1.2; margin: 8px 0 5px; }
              .project-name { color: #48627c; font-size: 14px; margin: 0; }
              .report-meta { text-align: right; color: #526b80; font-size: 10px; line-height: 1.7; }
              .report-meta strong { display: block; color: #173a50; font-size: 11px; }
              .card { border: 1px solid #dce6ed; border-radius: 8px; margin-bottom: 15px; }
              .card-header { background: #edf4f6; color: #153b4a; padding: 10px 14px; font-size: 13px; border-bottom: 1px solid #dce6ed; break-after: avoid; }
              .card-body { padding: 13px 14px; }
              .row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px; }
              .kpi-box { background: #f5f9fa; border: 1px solid #e1ebed; border-radius: 6px; padding: 10px; min-height: 57px; break-inside: avoid; }
              .kpi-box small { display: block; color: #5c7180; font-size: 10px; }
              .kpi-value { color: #123b46; font-size: 16px; font-weight: 700; margin-top: 3px; overflow-wrap: anywhere; }
              h6 { color: #24475b; font-size: 12px; margin: 18px 0 8px; break-after: avoid; }
              table { width: 100%; border-collapse: collapse; table-layout: fixed; }
              thead { display: table-header-group; }
              tr { break-inside: avoid; }
              th, td { padding: 8px 6px; text-align: left; vertical-align: top; border-bottom: 1px solid #e2eaf0; overflow-wrap: anywhere; }
              th { background: #edf4f6; color: #365568; font-size: 10px; }
              tbody tr:nth-child(even) { background: #f8fafb; }
              .alert { background: #edf7fa; border-left: 3px solid #55aabe; color: #315967; padding: 10px 12px; margin-bottom: 12px; }
              .progress { background: #e3ebed; border-radius: 5px; overflow: hidden; margin-bottom: 3px; }
              .progress-bar { background: #16845f; height: 100%; }
              .report-footer { border-top: 1px solid #dce6ed; color: #748997; font-size: 10px; padding-top: 10px; margin-top: 20px; }
              @media screen { body { background: #e8eef1; padding: 25px; } .report-page { background: white; padding: 35px; box-shadow: 0 4px 18px #1b344322; } }
            </style>
          </head>
          <body>
            <main class="report-page">
              <header class="report-header">
                <div><div class="brand">Smart Assistant</div><h1>Reporte del proyecto</h1><p class="project-name" id="project-name"></p></div>
                <div class="report-meta"><strong id="report-type"></strong><div id="report-period"></div><div id="report-date"></div></div>
              </header>
              <div id="report-content"></div>
              <footer class="report-footer">Smart Assistant · Gestión de proyectos</footer>
            </main>
          </body>
        </html>
      `);
      printWindow.document.close();
      const project = this.projects.find(item => item._id === this.selectedProjectId);
      const hasWeekly = !!this.weeklyProject || this.weeklyTasks.length > 0;
      const formatDate = date => date.split('-').reverse().join('/');
      printWindow.document.getElementById('project-name').textContent = project?.name || 'Proyecto';
      printWindow.document.getElementById('report-type').textContent = hasWeekly && this.finalReport
        ? 'Reporte semanal y final' : (hasWeekly ? 'Reporte semanal' : 'Reporte final');
      if (hasWeekly && this.weekStart && this.weekEnd) {
        printWindow.document.getElementById('report-period').textContent = `Período semanal: ${formatDate(this.weekStart)} al ${formatDate(this.weekEnd)}`;
      }
      printWindow.document.getElementById('report-date').textContent = `Generado: ${new Date().toLocaleString('es-AR')}`;
      printWindow.document.getElementById('report-content').appendChild(content.cloneNode(true));
      printWindow.focus();
      printWindow.print();
    },
  },
};
</script>

<style scoped>
.kpi-box {
  border: 1px solid #e9ecef;
  border-radius: 8px;
  padding: 12px;
  background: #f8f9fa;
}
.kpi-value {
  font-size: 1.2rem;
  font-weight: 700;
}
</style>
