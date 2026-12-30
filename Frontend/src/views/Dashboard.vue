<template>
  <div class="dashboard-container">
    <!-- Loading State -->
    <div v-if="isLoading" class="loading-container">
      <div class="spinner-border" role="status">
        <span class="visually-hidden">Cargando...</span>
      </div>
      <p class="mt-2">Cargando dashboard...</p>
    </div>

    <!-- Admin Dashboard -->
    <div v-else-if="isUserAdmin" class="main-content">
      <!-- Welcome Message -->
      <div class="welcome-section">
        <h1 class="welcome-title">¡BIENVENIDO A LA GESTIÓN DE TU PROCESO!</h1>
      </div>

      <!-- Content Cards -->
      <div class="cards-container">
        <!-- Projects Card -->
        <div class="content-card projects-card" @click="navigateToProjects">
          <div class="card-label">TUS PROYECTOS:</div>
          <div class="card-icon">
            <i class="bi bi-folder2"></i>
          </div>
          <div class="card-info">
            <span class="project-count">{{ projectCount }}</span>
            <span class="info-text">proyectos activos</span>
          </div>
        </div>

        <!-- Developers Card -->
        <div class="content-card developers-card" @click="navigateToPersonas">
          <div class="card-label">TUS DESARROLLADORES:</div>
          <div class="card-icon">
            <i class="bi bi-people"></i>
          </div>
          <div class="card-info">
            <span class="developer-count">{{ developerCount }}</span>
            <span class="info-text">en el equipo</span>
          </div>
        </div>
      </div>

      <!-- Quick Stats -->
      <div class="quick-stats">
        <div class="stat-card">
          <i class="bi bi-clock-history"></i>
          <div class="stat-content">
            <h4>{{ formattedHoursWorked }}</h4>
            <p>Horas Trabajadas</p>
          </div>
        </div>
        <div class="stat-card">
          <i class="bi bi-check-circle"></i>
          <div class="stat-content">
            <h4>{{ completedTasks }}</h4>
            <p>Tareas Completadas</p>
          </div>
        </div>
        <div class="stat-card">
          <i class="bi bi-graph-up"></i>
          <div class="stat-content">
            <h4>{{ activeProjects }}</h4>
            <p>Proyectos Activos</p>
          </div>
        </div>
      </div>

      <!-- Action Buttons -->
      <div class="action-buttons">
        <button class="action-btn proyecto-btn" @click="navigateToProjects">
          <i class="bi bi-plus-circle"></i>
          +Proyecto
        </button>
        <button class="action-btn desarrollador-btn" @click="navigateToPersonas">
          <i class="bi bi-plus-circle"></i>
          +Desarrollador
        </button>
      </div>
    </div>

    <!-- Developer Dashboard -->
    <div v-else-if="currentUser" class="developer-dashboard">
      <div class="developer-hero">
        <div>
          <span class="developer-eyebrow">ESPACIO DE TRABAJO</span>
          <h1>Hola, {{ currentUser?.nombre }} <span>👋</span></h1>
          <p>Gestioná tus proyectos, tareas, plazos y disponibilidad.</p>
        </div>
        <button class="profile-link" @click="navigateToProfile"><i class="bi bi-person-circle"></i> Ver mi perfil <i class="bi bi-arrow-up-right"></i></button>
      </div>

      <div class="deadline-card">
        <div class="deadline-title"><i class="bi bi-bell"></i> Próximos vencimientos</div>
        <div v-if="upcomingDeadlines.length === 0" class="deadline-empty">No tenés vencimientos próximos</div>
        <div v-for="deadline in upcomingDeadlines.slice(0, 2)" :key="deadline._id" class="deadline-row">
          <span class="deadline-dot" :class="`priority-${deadline.prioridad}`"></span><span class="deadline-name">{{ deadline.descripcion }}</span><strong>{{ formatShortDate(deadline.fechaEstimadaFin) }}</strong>
        </div>
      </div>

      <div class="developer-grid">
        <section class="developer-panel projects-panel">
          <div class="developer-panel-heading"><h2><i class="bi bi-folder2-open"></i> Mis Proyectos</h2></div>
          <div v-if="myProjects.length === 0" class="developer-empty">No tenés proyectos asignados aún.</div>
          <div v-for="project in myProjects" :key="project._id" class="developer-project" @click="viewProject(project._id)">
            <div class="project-icon"><i class="bi bi-folder2"></i></div><div class="project-body"><div class="project-title-row"><h3>{{ project.name }}</h3><span class="project-status-dot"></span></div><p>{{ project.description || 'Proyecto asignado' }}</p><div class="project-progress"><span :style="{ width: `${project.progreso || 0}%` }"></span></div></div><strong class="project-percent">{{ project.progreso || 0 }}%</strong>
          </div>
        </section>

        <section class="developer-panel tasks-panel">
          <div class="developer-panel-heading"><h2><i class="bi bi-list-task"></i> Mis Tareas</h2></div>
          <div class="task-tabs"><button :class="{ active: selectedTaskTab === 'pendientes' }" @click="selectedTaskTab = 'pendientes'">Pendientes ({{ pendingTasks.length }})</button><button :class="{ active: selectedTaskTab === 'enProgreso' }" @click="selectedTaskTab = 'enProgreso'">En progreso ({{ inProgressTasks.length }})</button><button :class="{ active: selectedTaskTab === 'completadas' }" @click="selectedTaskTab = 'completadas'">Completadas ({{ completedTasksCount }})</button></div>
          <div v-if="visibleDeveloperTasks.length === 0" class="developer-empty">No hay tareas en esta categoría.</div>
          <div
            v-for="task in visibleDeveloperTasks.slice(0, 6)"
            :key="task._id"
            class="developer-task developer-task-clickable"
            role="button"
            tabindex="0"
            @click="openTaskDetail(task)"
            @keydown.enter="openTaskDetail(task)"
          >
            <span class="task-check"><i v-if="task.estado === 'completada'" class="bi bi-check"></i></span>
            <div class="developer-task-main"><h3>{{ task.descripcion }}</h3><span>{{ getProjectName(task.proyecto) }}</span></div>
            <span class="task-date"><i class="bi bi-calendar3"></i> {{ formatShortDate(task.fechaEstimadaFin) }}</span>
            <span class="task-priority" :class="`priority-${task.prioridad}`">{{ getTaskPriorityText(task.prioridad) }}</span>
          </div>
        </section>

        <section class="developer-panel calendar-panel">
          <div class="calendar-heading"><h2><i class="bi bi-calendar3"></i> Calendario</h2><div><button @click="changeCalendarMonth(-1)"><i class="bi bi-chevron-left"></i></button><strong>{{ calendarMonthLabel }}</strong><button @click="changeCalendarMonth(1)"><i class="bi bi-chevron-right"></i></button></div></div>
          <div class="calendar-weekdays"><span v-for="day in weekDays" :key="day">{{ day }}</span></div>
          <div class="developer-calendar-grid"><div v-for="day in developerCalendarDays" :key="day.date" class="calendar-day calendar-day-clickable" :class="{ 'other-month': !day.isCurrentMonth, 'selected-day': day.isToday, weekend: day.isWeekend }" role="button" tabindex="0" @click="openCalendarDay(day)" @keydown.enter="openCalendarDay(day)"><strong>{{ day.dayNumber }}</strong><span v-for="task in day.tasks.slice(0, 1)" :key="task.tarea" class="calendar-task">⚑ {{ task.descripcion }}</span><span v-if="day.hoursAvailable > 0" class="calendar-hours">{{ day.hoursAvailable }}h</span></div></div>
        </section>
      </div>
      <div class="developer-legend"><strong>Leyenda</strong><span><i class="bi bi-folder2"></i> Proyecto</span><span class="legend-task">⚑</span><span>Tarea (con plazo)</span><span class="legend-hours">8h</span><span>Horas disponibles</span><span class="legend-unavailable"></span><span>Día sin disponibilidad</span><span class="legend-selected"></span><span>Día seleccionado</span></div>
    </div>

    <div v-if="selectedDashboardTask" class="dashboard-modal-backdrop" @click.self="closeTaskDetail">
      <section class="dashboard-modal" role="dialog" aria-modal="true" aria-labelledby="task-detail-title">
        <div class="dashboard-modal-header">
          <h2 id="task-detail-title">Detalle de la tarea</h2>
          <button type="button" class="dashboard-modal-close" aria-label="Cerrar" @click="closeTaskDetail"><i class="bi bi-x-lg"></i></button>
        </div>
        <div class="dashboard-modal-body">
          <div class="dashboard-task-actions">
            <button v-if="['pendiente', 'pausada'].includes(selectedDashboardTask.estado)" type="button" class="dashboard-task-action start" :disabled="taskActionBusy" @click="startDashboardTask">
              <i class="bi bi-play-fill"></i>{{ selectedDashboardTask.estado === 'pausada' ? 'Reanudar' : 'Iniciar' }} tarea
            </button>
            <button v-if="selectedDashboardTask.estado === 'en curso'" type="button" class="dashboard-task-action pause" :disabled="taskActionBusy" @click="pauseDashboardTask">
              <i class="bi bi-pause-fill"></i>Pausar tarea
            </button>
            <button v-if="selectedDashboardTask.estado === 'en curso'" type="button" class="dashboard-task-action complete" :disabled="taskActionBusy" @click="completeDashboardTask">
              <i class="bi bi-check-circle"></i>Completar tarea
            </button>
            <span v-if="taskActionBusy" class="dashboard-task-action-status">Guardando...</span>
          </div>
          <p v-if="taskActionError" class="dashboard-task-action-error" role="alert">{{ taskActionError }}</p>
          <TaskDetails
            :task="selectedDashboardTask"
            :project-name="getProjectName(selectedDashboardTask.proyecto)"
            :developer-name="currentUser?.nombre || 'Vos'"
            :can-edit-time="true"
            @time-updated="handleTaskTimeUpdated"
          />
        </div>
      </section>
    </div>

    <div v-if="selectedCalendarDay" class="dashboard-modal-backdrop" @click.self="closeCalendarDay">
      <section class="dashboard-modal" role="dialog" aria-modal="true" aria-labelledby="calendar-day-title">
        <div class="dashboard-modal-header">
          <h2 id="calendar-day-title">{{ formatDate(selectedCalendarDay.date) }}</h2>
          <button type="button" class="dashboard-modal-close" aria-label="Cerrar" @click="closeCalendarDay"><i class="bi bi-x-lg"></i></button>
        </div>
        <div class="dashboard-modal-body">
          <div class="calendar-day-summary"><strong>{{ selectedCalendarDay.tasks.length }}</strong><span>{{ selectedCalendarDay.tasks.length === 1 ? 'tarea asignada' : 'tareas asignadas' }}</span><strong>{{ selectedCalendarDay.tasks.reduce((total, task) => total + (Number(task.horasAsignadas) || 0), 0) }}h</strong><span>horas asignadas</span></div>
          <div v-if="selectedCalendarDay.tasks.length === 0" class="developer-empty">No hay tareas asignadas para este día.</div>
          <div v-else class="calendar-day-task-list">
            <button v-for="task in selectedCalendarDay.tasks" :key="`${task.tarea}-${task.fecha}`" type="button" class="calendar-day-task-row" @click="openTaskDetailById(task.tarea)">
              <span><strong>{{ task.descripcion }}</strong><small>{{ getProjectName(task.proyecto) }}</small></span>
              <b>{{ Number(task.horasAsignadas) || 0 }}h</b>
            </button>
          </div>
        </div>
      </section>
    </div>

    <!-- Legacy developer layout kept unreachable while the new dashboard is active -->
    <div v-else-if="false" class="user-dashboard">
      <!-- Welcome Message -->
      <div class="welcome-section dashboard-hero">
        <div>
          <span class="dashboard-eyebrow">ESPACIO DE TRABAJO</span>
          <h1 class="welcome-title">Hola, {{ currentUser?.nombre }} <span>👋</span></h1>
          <p class="welcome-subtitle">Este es tu resumen de actividad y próximos compromisos.</p>
        </div>
        <button class="dashboard-profile-link" @click="navigateToProfile">
          <i class="bi bi-person-circle"></i> Ver mi perfil <i class="bi bi-arrow-up-right"></i>
        </button>
      </div>

      <div class="dashboard-workspace">
      <!-- User Stats -->
      <div class="user-stats">
        <div class="stat-card">
          <i class="bi bi-folder2-open"></i>
          <div class="stat-content">
            <h4>{{ myProjects.length }}</h4>
            <p>Proyectos Asignados</p>
          </div>
        </div>
        <div class="stat-card">
          <i class="bi bi-list-task"></i>
          <div class="stat-content">
            <h4>{{ myTasks.length }}</h4>
            <p>Tareas Pendientes</p>
          </div>
        </div>
        <div class="stat-card">
          <i class="bi bi-check-circle-fill"></i>
          <div class="stat-content">
            <h4>{{ completedTasksCount }}</h4>
            <p>Tareas Completadas</p>
          </div>
        </div>
        <div class="stat-card calendar-card" @click="navigateToProfile">
          <div class="calendar-mini-container">
            <div class="mini-calendar-header">
              <i class="bi bi-calendar3 me-2"></i>
              <span class="mini-calendar-title">Calendario de disponibilidad</span>
              <span class="calendar-link">Ver calendario <i class="bi bi-arrow-up-right"></i></span>
            </div>
            <div v-if="calendarLoading" class="mini-calendar-loading">
              <div class="spinner-border spinner-border-sm" role="status">
                <span class="visually-hidden">Cargando...</span>
              </div>
            </div>
            <div v-else class="mini-calendar-content">
              <!-- Header rojo con el mes -->
              <div class="mini-calendar-month-header">
                {{ getCurrentMonthYear() }}
              </div>
              
              <!-- Días de la semana -->
              <div class="mini-calendar-weekdays">
                <div class="mini-weekday">LU</div>
                <div class="mini-weekday">MA</div>
                <div class="mini-weekday">MI</div>
                <div class="mini-weekday">JU</div>
                <div class="mini-weekday">VI</div>
                <div class="mini-weekday">SA</div>
                <div class="mini-weekday">DO</div>
              </div>
              
              <!-- Grid de días -->
              <div class="mini-calendar-grid">
                <!-- Debug: Mostrar información sobre los días -->
                <div v-if="miniCalendarDays.length === 0" style="grid-column: 1 / -1; padding: 1rem; text-align: center; color: #6c757d;">
                  Cargando días del calendario...
                </div>
                <div 
                  v-for="day in miniCalendarDays" 
                  :key="day.date"
                  class="mini-calendar-day"
                  :class="{
                    'other-month': !day.isCurrentMonth,
                    'today': day.isToday,
                    'has-assigned-tasks': day.hoursAvailable < 8 && day.isCurrentMonth
                  }"
                  :title="day.formattedDate + ' - ' + day.hoursAvailable + 'h disponibles'"
                >
                  <span class="mini-day-number">{{ day.dayNumber }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- My Projects Section -->
      <div class="user-content-grid">
      <div class="section section-projects">
        <div class="section-header">
          <h2><i class="bi bi-folder2-open me-2"></i>Mis Proyectos</h2>
          <button class="btn btn-outline-primary" @click="navigateToProjects">
            Ver Todos
          </button>
        </div>
        <div v-if="myProjects.length === 0" class="empty-state">
          <i class="bi bi-folder-x"></i>
          <p>No tienes proyectos asignados aún</p>
        </div>
        <div v-else class="projects-grid">
          <div v-for="project in myProjects.slice(0, 3)" :key="project._id" class="project-card" @click="viewProject(project._id)">
            <div class="project-header">
              <h3>{{ project.name }}</h3>
              <span class="badge" :class="getProjectStatusClass(project.status)">
                {{ project.status }}
              </span>
            </div>
            <p class="project-description">{{ project.description || 'Sin descripción' }}</p>
            <div class="project-meta">
              <span><i class="bi bi-calendar"></i> {{ formatDate(project.startDate) }} - {{ formatDate(project.endDate) }}</span>
              <span><i class="bi bi-flag"></i> {{ project.priority }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- My Tasks Section -->
      <div class="section section-tasks">
        <div class="section-header">
          <h2><i class="bi bi-list-task me-2"></i>Mis Tareas</h2>
          <button class="btn btn-outline-primary" @click="navigateToTasks">
            Ver Todas
          </button>
        </div>
        <div v-if="myTasks.length === 0" class="empty-state">
          <i class="bi bi-list-check"></i>
          <p>No tienes tareas asignadas</p>
        </div>
        <div v-else class="tasks-list">
          <div v-for="task in myTasks.slice(0, 5)" :key="task._id" class="task-item">
            <div class="task-info">
              <h4>{{ task.descripcion }}</h4>
              <p class="task-project">{{ getProjectName(task.proyecto) }}</p>
            </div>
            <div class="task-meta">
              <span class="badge" :class="getTaskStatusClass(task.estado)">
                {{ getTaskStatusText(task.estado) }}
              </span>
              <span class="badge" :class="getTaskPriorityClass(task.prioridad)">
                {{ getTaskPriorityText(task.prioridad) }}
              </span>
              <span class="difficulty-badge">{{ task.nivelDificultad || 3 }}/5</span>
            </div>
          </div>
        </div>
      </div>
      </div>

    </div>


    </div>

    <!-- No User State -->
    <div v-if="!isLoading && !currentUser" class="no-user-container">
      <div class="no-user-content">
        <i class="bi bi-person-x"></i>
        <h2>No estás autenticado</h2>
        <p>Por favor, inicia sesión para acceder al dashboard</p>
        <button class="btn btn-primary" @click="navigateToLogin">
          Iniciar Sesión
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import ProjectService from '@/services/project.service.js';
import UserService from '@/services/user.service.js';
import AuthService from '@/services/auth.service.js';
import SessionService from '@/services/session.service.js';
import StatsService from '@/services/stats.service.js';
import TaskService from '@/services/task.service.js';
import TaskDetails from '@/components/TaskDetails.vue';

export default {
  name: 'DashboardView',
  components: { TaskDetails },
  data() {
    return {
      // Admin data
      projectCount: 0,
      developerCount: 0,
      userCount: 0,
      totalHours: 0,
      completedTasks: 0,
      activeProjects: 0,
      totalHoursWorked: 0,    // Horas realmente trabajadas
      
      // User data
      myProjects: [],
      myTasks: [],
      completedTasksCount: 0,
      upcomingDeadlines: [],
      calendarTasks: [],
      calendarMonth: '',
      selectedTaskTab: 'pendientes',
      selectedDashboardTask: null,
      selectedCalendarDay: null,
      taskActionBusy: false,
      taskActionError: '',
      weekDays: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
      
      // Calendar data
      userCalendar: [],
      calendarLoading: true,
      
      // Common
      currentUser: null,
      allProjects: [],
      allUsers: [],
      isLoading: true
    };
  },
  computed: {
    isUserAdmin() {
      return AuthService.isAdmin(this.currentUser);
    },
    /** Formato "Xh Ym" para el tiempo invertido (horas trabajadas) */
    formattedHoursWorked() {
      const h = Number(this.totalHoursWorked);
      if (!Number.isFinite(h) || h < 0) return '0h 0m';
      const horas = Math.floor(h);
      const minutos = Math.round((h - horas) * 60);
      if (minutos >= 60) return `${horas + 1}h 0m`;
      return `${horas}h ${minutos}m`;
    },
    pendingTasks() {
      return this.myTasks.filter(task => task.estado === 'pendiente');
    },
    inProgressTasks() {
      return this.myTasks.filter(task => task.estado === 'en curso');
    },
    visibleDeveloperTasks() {
      return this.myTasks.filter(task => {
        if (this.selectedTaskTab === 'pendientes') return task.estado === 'pendiente';
        if (this.selectedTaskTab === 'enProgreso') return task.estado === 'en curso';
        return task.estado === 'completada';
      });
    },
    calendarMonthLabel() {
      if (!this.calendarMonth) return '';
      const [year, month] = this.calendarMonth.split('-').map(Number);
      return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    },
    developerCalendarDays() {
      if (!this.calendarMonth) return [];
      const [year, month] = this.calendarMonth.split('-').map(Number);
      const first = new Date(Date.UTC(year, month - 1, 1));
      const last = new Date(Date.UTC(year, month, 0));
      const start = new Date(first);
      start.setUTCDate(start.getUTCDate() - start.getUTCDay());
      const end = new Date(last);
      end.setUTCDate(end.getUTCDate() + (6 - end.getUTCDay()));
      const days = [];
      for (let date = new Date(start); date <= end; date.setUTCDate(date.getUTCDate() + 1)) {
        const dateStr = date.toISOString().slice(0, 10);
        const availability = this.userCalendar.find(entry => this.normalizeBackendDate(entry.fecha) === dateStr);
        const tasks = this.calendarTasks.filter(entry => this.normalizeBackendDate(entry.fecha) === dateStr).map(entry => ({ ...entry, descripcion: this.getTaskDescription(entry.tarea) }));
        days.push({ date: dateStr, dayNumber: date.getUTCDate(), isCurrentMonth: date.getUTCMonth() === month - 1, isToday: dateStr === new Date().toISOString().slice(0, 10), isWeekend: [0, 6].includes(date.getUTCDay()), hoursAvailable: availability?.horasDisponibles || 0, tasks });
      }
      return days;
    },
    miniCalendarDays() {
      console.log('🔍 Dashboard - miniCalendarDays computed:', {
        userCalendar: this.userCalendar,
        userCalendarLength: this.userCalendar?.length
      });
      
      // Generar días del calendario independientemente de si hay datos del backend
      // Si no hay datos del backend, mostrar días con 0 horas disponibles
      
      const currentDate = new Date();
      // Usar UTC para coincidir con el backend
      const year = currentDate.getUTCFullYear();
      const month = currentDate.getUTCMonth();
      
      // Primer día del mes
      const firstDay = new Date(year, month, 1);
      const lastDay = new Date(year, month + 1, 0);
      
      // Días del mes anterior para completar la semana
      const startDate = new Date(firstDay);
      startDate.setDate(startDate.getDate() - firstDay.getDay());
      
      // Días del mes siguiente para completar la semana
      const endDate = new Date(lastDay);
      endDate.setDate(endDate.getDate() + (6 - lastDay.getDay()));
      
      const days = [];
      const today = new Date();
      
      for (let date = new Date(startDate); date <= endDate; date.setDate(date.getDate() + 1)) {
        const dateStr = this.formatDateForAPI(date);
        // Buscar en los datos del backend si están disponibles
        let calendarEntry = null;
        let hoursAvailable = 0;
        
        if (this.userCalendar && this.userCalendar.length > 0) {
          calendarEntry = this.userCalendar.find(entry => {
            const normalizedBackendDate = this.normalizeBackendDate(entry.fecha);
            return normalizedBackendDate === dateStr;
          });
          hoursAvailable = calendarEntry ? calendarEntry.horasDisponibles : 0;
        } else {
          // Si no hay datos del backend, usar valores por defecto
          const dayOfWeek = date.getDay();
          // Lunes a viernes = 8 horas, sábados y domingos = 0 horas
          hoursAvailable = (dayOfWeek >= 1 && dayOfWeek <= 5) ? 8 : 0;
        }
        
        days.push({
          date: dateStr,
          dayNumber: date.getDate(),
          isCurrentMonth: date.getMonth() === month,
          isToday: date.toDateString() === today.toDateString(),
          hoursAvailable: hoursAvailable,
          formattedDate: date.toLocaleDateString('es-ES', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })
        });
      }
      
      console.log('🔍 Dashboard - miniCalendarDays generados:', days.length, 'días');
      return days;
    }
  },
  async mounted() {
    try {
      await this.checkUserSession();
      if (this.currentUser) {
        await this.loadDashboardData();
      }
    } catch (error) {
      console.error('Error inicializando dashboard:', error);
    } finally {
      this.isLoading = false;
    }
  },
  methods: {
    async checkUserSession() {
      try {
        this.currentUser = await AuthService.checkSession();
        console.log('🔍 Dashboard - Usuario actual:', this.currentUser);
        console.log('🔍 Dashboard - Es admin?', this.isUserAdmin);
      } catch (error) {
        console.error('Error verificando sesión:', error);
        this.currentUser = null;
      }
    },
    async loadDashboardData() {
      try {
        if (this.isUserAdmin) {
          await this.loadAdminData();
        } else {
          await this.loadUserData();
        }
      } catch (error) {
        console.error('Error loading dashboard data:', error);
      }
    },
    async loadAdminData() {
      try {
        // Cargar proyectos
        const projectsResponse = await ProjectService.getProjects();
        const projects = projectsResponse.data;
        this.projectCount = projects.length;
        // Proyectos activos = En Curso o Pausado (no Pendiente ni Finalizado)
        this.activeProjects = projects.filter(p => ['En Curso', 'Pausado'].includes(p.status)).length;

        // Cargar usuarios
        const usersResponse = await UserService.getUsers();
        const users = usersResponse.data;
        this.developerCount = users.length;
        this.userCount = users.filter(u => u.rol === 'user').length;

        // Calcular horas totales disponibles (capacidad semanal de todos los usuarios)

        // Cargar estadísticas reales de tareas y horas
        await this.loadRealStats();
      } catch (error) {
        console.error('Error loading admin data:', error);
      }
    },
    async loadRealStats() {
      try {
        const stats = await StatsService.getDashboardStats();
        
        // Actualizar estadísticas de tareas
        this.completedTasks = stats.tasks.completed;
        
        // Actualizar estadísticas de horas trabajadas
        this.totalHoursWorked = stats.hours.totalHoursWorked;
        
        // Mostrar las horas trabajadas en la tarjeta principal
        this.totalHours = this.totalHoursWorked;
        
        console.log('🔍 Dashboard - Estadísticas reales cargadas:', {
          tareasCompletadas: this.completedTasks,
          horasTrabajadas: this.totalHoursWorked,
          stats
        });
      } catch (error) {
        console.error('Error cargando estadísticas reales:', error);
        // En caso de error, mantener valores por defecto
        this.completedTasks = 0;
        this.totalHoursWorked = 0;
        this.totalHours = 0;
      }
    },
    async loadUserData() {
      try {
        const currentDate = new Date();
        const month = `${currentDate.getUTCFullYear()}-${String(currentDate.getUTCMonth() + 1).padStart(2, '0')}`;
        await this.loadDeveloperDashboard(month);
      } catch (error) {
        console.error('Error loading user data:', error);
      }
    },
    async loadDeveloperDashboard(month) {
      const response = await SessionService.getDeveloperDashboard(month);
      const dashboard = response.data.payload;
      this.myTasks = dashboard.tareas?.todas || [];
      this.completedTasksCount = dashboard.resumen?.tareasCompletadas || 0;
      this.totalHoursWorked = dashboard.resumen?.horasTrabajadas || 0;
      this.upcomingDeadlines = dashboard.proximosVencimientos || [];
      this.calendarMonth = dashboard.calendario?.mes || month;
      this.calendarTasks = dashboard.calendario?.tareas || [];
      this.myProjects = (dashboard.proyectos || []).map(project => ({
        _id: project._id,
        name: project.nombre,
        description: project.descripcion,
        startDate: project.fechaInicioEstimada?.split('T')[0] || '',
        endDate: project.fechaFinEstimada?.split('T')[0] || '',
        priority: project.prioridad,
        status: project.estado,
        progreso: project.progreso
      }));
      this.userCalendar = dashboard.calendario?.disponibilidad || [];
      this.calendarLoading = false;
    },
    // Navigation methods
    navigateToProjects() {
      this.$router.push({ name: 'Proyectos' });
    },
    navigateToPersonas() {
      this.$router.push({ name: 'Personas' });
    },
    navigateToTasks() {
      this.$router.push({ name: 'Tareas' });
    },
    viewProject(projectId) {
      this.$router.push({ name: 'ProyectoDetalle', params: { id: projectId } });
    },
    navigateToLogin() {
      this.$router.push({ name: 'Login' });
    },
    navigateToProfile() {
      this.$router.push({ name: 'MiPerfil' });
    },
    async changeCalendarMonth(offset) {
      const [year, month] = this.calendarMonth.split('-').map(Number);
      const next = new Date(Date.UTC(year, month - 1 + offset, 1));
      const monthValue = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}`;
      try {
        this.calendarLoading = true;
        await this.loadDeveloperDashboard(monthValue);
      } catch (error) {
        console.error('Error cambiando el mes del calendario:', error);
      } finally {
        this.calendarLoading = false;
      }
    },
    // Calendar methods
    async loadUserCalendar() {
      if (!this.currentUser?._id) {
        return;
      }
      
      try {
        this.calendarLoading = true;
        const currentDate = new Date();
        // Usar UTC para coincidir con el backend
        const monthStr = `${currentDate.getUTCFullYear()}-${String(currentDate.getUTCMonth() + 1).padStart(2, '0')}`;
        
        const response = await UserService.getUserCalendar(this.currentUser._id, monthStr);
        this.userCalendar = response.data.calendario || [];
      } catch (error) {
        console.error('Error loading user calendar:', error);
        this.userCalendar = [];
      } finally {
        this.calendarLoading = false;
      }
    },
    handleUpdateCalendarData(calendarData) {
      console.log('🔍 Dashboard - handleUpdateCalendarData llamado con:', calendarData);
      this.userCalendar = calendarData;
    },
    formatDateForAPI(date) {
      return date.toISOString().split('T')[0];
    },
    normalizeBackendDate(backendDate) {
      if (backendDate.includes('T')) {
        return backendDate.split('T')[0];
      }
      return backendDate;
    },
    getCurrentMonthYear() {
      const currentDate = new Date();
      return currentDate.toLocaleDateString('es-ES', { 
        year: 'numeric', 
        month: 'long' 
      }).toUpperCase();
    },
    // Utility methods
    formatDate(dateString) {
      if (!dateString) return 'N/A';
      const datePart = String(dateString).split('T')[0];
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
      if (!match) return 'N/A';
      return `${match[3]}/${match[2]}/${match[1]}`;
    },
    formatShortDate(dateString) {
      if (!dateString) return 'Sin fecha';
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return 'Sin fecha';
      return date.toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');
    },
    getTaskDescription(taskId) {
      const task = this.myTasks.find(item => String(item._id) === String(taskId?._id || taskId));
      return task?.descripcion || 'Tarea asignada';
    },
    openTaskDetail(task) {
      this.selectedDashboardTask = task;
      this.taskActionError = '';
    },
    closeTaskDetail() {
      this.selectedDashboardTask = null;
      this.taskActionError = '';
    },
    openCalendarDay(day) {
      this.selectedCalendarDay = day;
    },
    closeCalendarDay() {
      this.selectedCalendarDay = null;
    },
    openTaskDetailById(taskId) {
      const task = this.myTasks.find(item => String(item._id) === String(taskId?._id || taskId));
      if (task) {
        this.selectedCalendarDay = null;
        this.openTaskDetail(task);
      }
    },
    async refreshSelectedDashboardTask() {
      const taskId = this.selectedDashboardTask?._id;
      await this.loadDeveloperDashboard(this.calendarMonth);
      this.selectedDashboardTask = this.myTasks.find(task => String(task._id) === String(taskId)) || null;
    },
    async runDashboardTaskAction(action) {
      if (!this.selectedDashboardTask?._id || this.taskActionBusy) return;
      this.taskActionBusy = true;
      this.taskActionError = '';
      try {
        const taskId = this.selectedDashboardTask._id;
        if (action === 'iniciar') {
          await TaskService.iniciarTarea(taskId);
        } else if (action === 'pausar') {
          await TaskService.pausarTarea(taskId, this.currentUser._id);
        } else {
          await TaskService.completarTarea(taskId, this.currentUser._id);
        }
        await this.refreshSelectedDashboardTask();
      } catch (error) {
        this.taskActionError = error.response?.data?.error || error.message || 'No se pudo actualizar la tarea.';
      } finally {
        this.taskActionBusy = false;
      }
    },
    startDashboardTask() {
      return this.runDashboardTaskAction('iniciar');
    },
    pauseDashboardTask() {
      return this.runDashboardTaskAction('pausar');
    },
    completeDashboardTask() {
      return this.runDashboardTaskAction('completar');
    },
    handleTaskTimeUpdated() {
      return this.refreshSelectedDashboardTask();
    },
    getProjectName(projectId) {
      console.log('🔍 Dashboard - getProjectName llamado con:', projectId, 'Tipo:', typeof projectId);
      
      if (!projectId) {
        console.log('🔍 Dashboard - getProjectName: projectId es null/undefined');
        return 'Sin proyecto';
      }
      
      // Si projectId es un objeto (proyecto populado), usar directamente
      if (typeof projectId === 'object' && projectId._id) {
        console.log('🔍 Dashboard - getProjectName: proyecto populado encontrado:', projectId);
        console.log('🔍 Dashboard - Campos del proyecto populado:', Object.keys(projectId));
        // El backend envía el campo como 'nombre', no 'name'
        const projectName = projectId.nombre || projectId.name || 'Proyecto sin nombre';
        console.log('🔍 Dashboard - Nombre del proyecto populado:', projectName);
        return projectName;
      }
      
      // Si projectId es un string (ID), buscar en la lista de proyectos
      const project = this.myProjects.find(p => p._id === projectId);
      console.log('🔍 Dashboard - getProjectName - búsqueda en myProjects:', {
        projectId,
        myProjectsCount: this.myProjects.length,
        projectFound: !!project,
        projectName: project?.name || project?.nombre
      });
      
      if (project) {
        const projectName = project.name || project.nombre || 'Proyecto sin nombre';
        console.log('🔍 Dashboard - Nombre del proyecto encontrado:', projectName);
        return projectName;
      }
      
      // Si no se encuentra, buscar en allProjects (para admins)
      const allProject = this.allProjects.find(p => p._id === projectId);
      if (allProject) {
        const projectName = allProject.name || allProject.nombre || 'Proyecto sin nombre';
        console.log('🔍 Dashboard - Proyecto encontrado en allProjects:', projectName);
        return projectName;
      }
      
      // Si no se encuentra el proyecto, mostrar el ID como fallback
      console.log('🔍 Dashboard - Proyecto no encontrado, usando fallback');
      return `Proyecto (${projectId.substring(0, 8)}...)`;
    },
    getProjectStatusClass(status) {
      if (status === 'Activo') return 'bg-success';
      if (status === 'Pausado') return 'bg-warning text-dark';
      if (status === 'Finalizado') return 'bg-secondary';
      return 'bg-light';
    },
    getTaskStatusClass(status) {
      if (status === 'completada') return 'bg-success';
      if (status === 'en_progreso') return 'bg-primary';
      if (status === 'pendiente') return 'bg-warning text-dark';
      return 'bg-light';
    },
    getTaskStatusText(status) {
      const statusMap = {
        'completada': 'Completada',
        'en_progreso': 'En Progreso',
        'pendiente': 'Pendiente'
      };
      return statusMap[status] || status;
    },
    getTaskPriorityClass(priority) {
      if (priority === 'alta') return 'bg-danger';
      if (priority === 'media') return 'bg-warning text-dark';
      if (priority === 'baja') return 'bg-success';
      return 'bg-light';
    },
    getTaskPriorityText(priority) {
      const priorityMap = {
        'alta': 'Alta',
        'media': 'Media',
        'baja': 'Baja'
      };
      return priorityMap[priority] || priority;
    },
  }
}
</script>

<style scoped>
.dashboard-container {
  min-height: 100vh;
  background: var(--background);
  color: var(--foreground);
  padding: 2rem 0;
}

.loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 50vh;
  text-align: center;
}

.loading-container p {
  color: var(--muted-foreground);
  font-size: 1.1rem;
  margin-top: 1rem;
}

.no-user-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 50vh;
}

.no-user-content {
  text-align: center;
  padding: 2rem;
  background: var(--card);
  color: var(--card-foreground);
  border-radius: 1rem;
  border: 1px solid var(--border);
  box-shadow: 0 1px 3px oklch(0 0 0 / 0.06);
  max-width: 400px;
}

.no-user-content i {
  font-size: 4rem;
  color: var(--muted-foreground);
  margin-bottom: 1rem;
  opacity: 0.7;
}

.no-user-content h2 {
  color: var(--card-foreground);
  margin-bottom: 1rem;
  font-weight: 600;
}

.no-user-content p {
  color: var(--muted-foreground);
  margin-bottom: 2rem;
  line-height: 1.5;
}

/* Main Content Area */
.main-content {
  padding: 0 2rem;
  max-width: 1200px;
  margin: 0 auto;
}

.welcome-section {
  margin-bottom: 2rem;
}

.main-content .welcome-section {
  text-align: center;
}

.user-dashboard .welcome-section {
  text-align: left;
}

.welcome-title {
  color: var(--foreground);
  font-size: 1.875rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.2;
  text-wrap: balance;
}

/* Content Cards */
.cards-container {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
  gap: 2rem;
  margin-bottom: 3rem;
}

.content-card {
  background: var(--card);
  color: var(--card-foreground);
  border: 1px solid var(--border);
  border-radius: 1rem;
  padding: 2rem;
  text-align: center;
  cursor: pointer;
  transition: box-shadow 0.2s ease, transform 0.2s ease;
  box-shadow: 0 1px 3px oklch(0 0 0 / 0.06);
  position: relative;
  overflow: hidden;
}

.content-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px oklch(0 0 0 / 0.08);
}

.content-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: linear-gradient(90deg, var(--primary), oklch(0.55 0.15 145));
}

.card-label {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--muted-foreground);
  margin-bottom: 1.5rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.card-icon {
  margin-bottom: 1.5rem;
}

.card-icon i {
  font-size: 4rem;
  color: var(--primary);
}

.projects-card .card-icon i {
  color: oklch(0.55 0.15 145);
}

.developers-card .card-icon i {
  color: var(--chart-4);
}

.card-info {
  margin-bottom: 1.5rem;
}

.project-count, .developer-count {
  display: block;
  font-size: 3rem;
  font-weight: 700;
  color: var(--primary);
  line-height: 1;
  letter-spacing: -0.02em;
}

.projects-card .project-count {
  color: oklch(0.55 0.15 145);
}

.developers-card .developer-count {
  color: var(--chart-4);
}

.info-text {
  color: var(--muted-foreground);
  font-size: 1rem;
}

.card-stats {
  display: flex;
  justify-content: space-around;
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid #e9ecef;
}

.stat-item {
  text-align: center;
}

.stat-number {
  display: block;
  font-size: 1.5rem;
  font-weight: 600;
  color: #007bff;
}

.stat-label {
  font-size: 0.9rem;
  color: #6c757d;
  text-transform: uppercase;
}

/* Quick Stats */
.quick-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 1.5rem;
  margin-bottom: 3rem;
}

.stat-card {
  background: var(--card);
  color: var(--card-foreground);
  border: 1px solid var(--border);
  border-radius: 1rem;
  padding: 1.25rem;
  display: flex;
  align-items: center;
  gap: 1rem;
  box-shadow: 0 1px 3px oklch(0 0 0 / 0.06);
  transition: box-shadow 0.2s ease, transform 0.2s ease;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px oklch(0 0 0 / 0.08);
}

.stat-card i {
  font-size: 1.5rem;
  color: var(--primary);
  background: color-mix(in oklch, var(--primary) 10%, transparent);
  padding: 0.75rem;
  border-radius: 0.75rem;
}

.stat-content h4 {
  margin: 0;
  font-size: 1.75rem;
  font-weight: 700;
  color: var(--card-foreground);
  letter-spacing: -0.02em;
}

.stat-content p {
  margin: 0;
  color: var(--muted-foreground);
  font-size: 0.875rem;
  text-transform: none;
  letter-spacing: 0;
}

/* Action Buttons */
.action-buttons {
  display: flex;
  justify-content: center;
  gap: 2rem;
  margin-top: 2rem;
}

.action-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 1rem 2rem;
  border: none;
  border-radius: 2rem;
  font-weight: 600;
  font-size: 1.1rem;
  cursor: pointer;
  transition: all 0.3s;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.15);
}

.proyecto-btn {
  background: var(--primary);
  color: var(--primary-foreground);
  border-radius: 0.75rem;
}

.proyecto-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px oklch(0 0 0 / 0.12);
  filter: brightness(1.05);
}

.desarrollador-btn {
  background: color-mix(in oklch, var(--chart-4) 85%, var(--foreground));
  color: oklch(0.99 0 0);
  border-radius: 0.75rem;
}

.desarrollador-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px oklch(0.55 0.15 50 / 0.35);
  filter: brightness(1.05);
}

/* User Dashboard Styles */
.user-dashboard {
  padding: 0 2rem;
  max-width: 1200px;
  margin: 0 auto;
}

.welcome-subtitle {
  color: var(--muted-foreground);
  font-size: 1rem;
  margin-top: 0.35rem;
}

.user-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1.5rem;
  margin-bottom: 3rem;
}

.section {
  background: var(--card);
  color: var(--card-foreground);
  border: 1px solid var(--border);
  border-radius: 1rem;
  padding: 2rem;
  margin-bottom: 2rem;
  box-shadow: 0 1px 3px oklch(0 0 0 / 0.06);
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.5rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--border);
}

.section-header h2 {
  margin: 0;
  color: var(--card-foreground);
  font-size: 1.125rem;
  font-weight: 600;
}

.projects-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 1.5rem;
}

.project-card {
  background: color-mix(in oklch, var(--muted) 45%, var(--card));
  border-radius: 0.75rem;
  padding: 1.5rem;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
  border: 1px solid var(--border);
}

.project-card:hover {
  transform: translateY(-2px);
  border-color: color-mix(in oklch, var(--primary) 35%, var(--border));
  box-shadow: 0 4px 15px oklch(0 0 0 / 0.08);
}

.project-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 1rem;
}

.project-header h3 {
  margin: 0;
  color: var(--card-foreground);
  font-size: 1.2rem;
  font-weight: 600;
}

.project-description {
  color: var(--muted-foreground);
  margin-bottom: 1rem;
  line-height: 1.5;
}

.project-meta {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  font-size: 0.9rem;
  color: var(--muted-foreground);
}

.project-meta span {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.tasks-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.task-item {
  background: color-mix(in oklch, var(--muted) 45%, var(--card));
  border-radius: 0.75rem;
  padding: 1.5rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  transition: background 0.2s ease, transform 0.2s ease;
  border: 1px solid var(--border);
}

.task-item:hover {
  background: var(--muted);
  transform: translateX(4px);
}

.task-info h4 {
  margin: 0 0 0.5rem 0;
  color: var(--card-foreground);
  font-size: 1.1rem;
  font-weight: 600;
}

.task-project {
  margin: 0;
  color: var(--muted-foreground);
  font-size: 0.9rem;
}

.task-meta {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}

.difficulty-badge {
  background: var(--muted);
  color: var(--muted-foreground);
  padding: 0.25rem 0.5rem;
  border-radius: 0.375rem;
  font-size: 0.8rem;
  font-weight: 600;
  border: 1px solid var(--border);
}

.assignment-results {
  background: #f8f9fa;
  border-radius: 0.75rem;
  padding: 1.5rem;
  margin-top: 1rem;
}

.assignment-results h4 {
  margin: 0 0 1rem 0;
  color: #495057;
}

.assignment-item {
  background: white;
  border-radius: 0.5rem;
  padding: 1rem;
  margin-bottom: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.05);
}

.assignment-info {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.assignment-info strong {
  color: #495057;
}

.assignment-score .badge {
  font-size: 0.9rem;
}

.empty-state {
  text-align: center;
  padding: 3rem 1rem;
  color: var(--muted-foreground);
}

.empty-state i {
  font-size: 3rem;
  margin-bottom: 1rem;
  opacity: 0.5;
}

.empty-state p {
  margin: 0;
  font-size: 1.1rem;
}

/* Mini Calendar Styles */
.calendar-card {
  cursor: pointer;
  transition: all 0.3s;
  padding: 0 !important;
  min-height: 250px;
  background: white;
  border-radius: 0.5rem;
  overflow: hidden;
}

.calendar-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);
}

.calendar-mini-container {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.mini-calendar-header {
  display: none; /* Ocultar el header original con el icono */
}

.mini-calendar-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 200px;
  color: #6c757d;
}

.mini-calendar-content {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
}

/* Header rojo con el mes */
.mini-calendar-month-header {
  background: #dc3545;
  color: white;
  text-align: center;
  padding: 0.5rem;
  font-weight: bold;
  font-size: 0.8rem;
  letter-spacing: 0.5px;
}

/* Días de la semana */
.mini-calendar-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  background: var(--card);
  border-bottom: 1px solid var(--border);
}

.mini-weekday {
  text-align: center;
  padding: 0.3rem 0.2rem;
  font-size: 0.65rem;
  font-weight: 600;
  color: var(--muted-foreground);
  border-right: 1px solid var(--border);
}

.mini-weekday:last-child {
  border-right: none;
}

/* Grid de días */
.mini-calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  flex: 1;
  background: var(--card);
}

.mini-calendar-day {
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--card);
  font-size: 0.7rem;
  cursor: pointer;
  transition: background 0.2s ease;
  border-right: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  position: relative;
}

.mini-calendar-day:nth-child(7n) {
  border-right: none;
}

.mini-calendar-day:hover {
  background: var(--muted);
}

.mini-calendar-day.other-month {
  color: var(--muted-foreground);
  background: color-mix(in oklch, var(--muted) 60%, var(--card));
}

.mini-calendar-day.today {
  background: color-mix(in oklch, var(--primary) 12%, var(--card));
  color: var(--primary);
  font-weight: 600;
}

.mini-calendar-day.has-assigned-tasks {
  background: color-mix(in oklch, var(--chart-4) 18%, var(--card));
  color: var(--foreground);
}

.mini-calendar-day.has-assigned-tasks::before {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  right: 2px;
  height: 2px;
  background: var(--chart-4);
  border-radius: 1px;
}

.mini-day-number {
  font-weight: 600;
  line-height: 1;
}

.spinning {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* Dashboard de trabajo para usuarios */
.dashboard-container:has(.user-dashboard) { background: linear-gradient(180deg, #f4f7fb 0%, #eef2f7 100%); padding-top: 1.5rem; }
.user-dashboard { max-width: 1240px; padding: 0 2rem 3rem; }
.dashboard-hero { display: flex; align-items: flex-end; justify-content: space-between; gap: 1.5rem; padding: 1.75rem 0 1.5rem; margin-bottom: 1.25rem; }
.dashboard-eyebrow { color: #0d6efd; font-size: 0.68rem; letter-spacing: 0.13em; font-weight: 700; }
.dashboard-hero .welcome-title { margin: 0.35rem 0 0; font-size: clamp(1.8rem, 3vw, 2.45rem); letter-spacing: -0.045em; }
.dashboard-hero .welcome-title span { font-size: 1.5rem; letter-spacing: 0; }
.dashboard-hero .welcome-subtitle { margin: 0.5rem 0 0; color: #64748b; }
.dashboard-profile-link { display: inline-flex; align-items: center; gap: 0.45rem; padding: 0.65rem 0.85rem; color: #0d6efd; background: #fff; border: 1px solid #dce6f3; border-radius: 0.5rem; font-size: 0.8rem; font-weight: 600; white-space: nowrap; }
.dashboard-profile-link:hover { background: #edf4ff; border-color: #a9c9f7; }
.user-stats { grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(220px, 0.9fr); gap: 1rem; margin-bottom: 1.5rem; }
.user-stats > .stat-card { min-height: 128px; padding: 1.25rem; border-radius: 0.75rem; border-color: #e1e8f1; background: #fff; box-shadow: 0 2px 8px rgba(15, 23, 42, 0.035); }
.user-stats > .stat-card > i { color: #0d6efd; background: #eaf2ff; font-size: 1.25rem; }
.user-stats > .stat-card:nth-child(2) > i { color: #946500; background: #fff4d9; }
.user-stats > .stat-card:nth-child(3) > i { color: #198754; background: #e7f5ee; }
.user-stats .stat-content h4 { font-size: 1.6rem; }
.user-stats .stat-content p { font-size: 0.78rem; }
.calendar-card { min-height: 128px !important; cursor: pointer; border-radius: 0.75rem !important; }
.mini-calendar-header { display: flex; align-items: center; padding: 0.65rem 0.85rem; color: #52647d; border-bottom: 1px solid #edf2f7; font-size: 0.8rem; }
.mini-calendar-header i { color: #0d6efd; }
.mini-calendar-month-header { background: #0d6efd; padding: 0.4rem; font-size: 0.72rem; }
.mini-calendar-day { font-size: 0.68rem; }
.user-content-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1.25rem; align-items: start; }
.user-content-grid .section { margin-bottom: 0; padding: 1.35rem; border-radius: 0.75rem; border-color: #e1e8f1; box-shadow: 0 2px 8px rgba(15, 23, 42, 0.035); }
.user-content-grid .section-header { margin-bottom: 1rem; padding-bottom: 0.85rem; }
.user-content-grid .section-header h2 { font-size: 1rem; }
.user-content-grid .section-header h2 i { color: #0d6efd; }
.user-content-grid .section-header .btn { padding: 0.4rem 0.7rem; border-radius: 0.45rem; font-size: 0.75rem; }
.projects-grid { grid-template-columns: 1fr; gap: 0.75rem; }
.project-card { padding: 1rem; border-radius: 0.6rem; background: #fbfcfe; border-color: #e5eaf1; }
.project-card:hover { transform: translateY(-1px); }
.project-header { margin-bottom: 0.55rem; align-items: center; }
.project-header h3 { font-size: 0.95rem; }
.project-description { margin-bottom: 0.75rem; font-size: 0.78rem; }
.project-meta { gap: 0.35rem; font-size: 0.72rem; }
.task-item { padding: 0.95rem 1rem; border-radius: 0.6rem; background: #fbfcfe; border-color: #e5eaf1; }
.task-info h4 { font-size: 0.88rem; margin-bottom: 0.25rem; }
.task-project { font-size: 0.75rem; }
.task-meta { gap: 0.35rem; flex-wrap: wrap; justify-content: flex-end; }
.task-meta .badge, .task-meta .difficulty-badge { font-size: 0.68rem; }
.dashboard-workspace { display: grid; grid-template-columns: 235px minmax(0, 1fr); column-gap: 1.25rem; row-gap: 0.6rem; align-items: start; }
.dashboard-workspace .user-stats { display: flex; flex-direction: column; align-self: start; grid-column: 1; grid-row: 1; gap: 0.6rem; margin: 0; }
.dashboard-workspace .user-stats > .stat-card { min-height: 0; padding: 0.9rem; gap: 0.7rem; box-shadow: 0 1px 5px rgba(15, 23, 42, 0.035); }
.dashboard-workspace .user-stats > .stat-card:nth-child(-n+3) { grid-column: 1; }
.dashboard-workspace .user-stats > .stat-card > i { padding: 0.6rem; font-size: 1rem; }
.dashboard-workspace .user-stats .stat-content h4 { font-size: 1.35rem; }
.dashboard-workspace .user-stats .stat-content p { font-size: 0.72rem; }
.dashboard-workspace .calendar-card { grid-column: 1 / -1; grid-row: 4; min-height: 0 !important; padding: 0 !important; cursor: pointer; }
.dashboard-workspace .calendar-card { display: none !important; }
.dashboard-workspace .mini-calendar-header { display: flex; align-items: center; padding: 0.85rem 1rem; }
.dashboard-workspace .mini-calendar-title { font-weight: 650; }
.dashboard-workspace .calendar-link { margin-left: auto; color: #0d6efd; font-size: 0.72rem; font-weight: 600; }
.dashboard-workspace .mini-calendar-month-header { font-size: 0.75rem; padding: 0.55rem; }
.dashboard-workspace .mini-calendar-day { font-size: 0.72rem; aspect-ratio: auto; min-height: 38px; }
.dashboard-workspace .user-content-grid { grid-column: 2; grid-row: 1; min-width: 0; }

/* Responsive Design */
@media (max-width: 768px) {
  .main-content, .user-dashboard {
    padding: 0 1rem;
  }
  
  .welcome-title {
    font-size: 2rem;
  }
  
  .cards-container {
    grid-template-columns: 1fr;
    gap: 1.5rem;
  }
  
  .content-card {
    padding: 1.5rem;
  }
  
  .quick-stats, .user-stats {
    grid-template-columns: 1fr;
  }
  
  .action-buttons {
    flex-direction: column;
    align-items: center;
    gap: 1rem;
  }
  
  .action-btn {
    width: 100%;
    max-width: 300px;
    justify-content: center;
  }
  
  .section-header {
    flex-direction: column;
    gap: 1rem;
    align-items: flex-start;
  }
  
  .projects-grid {
    grid-template-columns: 1fr;
  }
  
  .task-item {
    flex-direction: column;
    align-items: flex-start;
    gap: 1rem;
  }
  
  .assignment-item {
    flex-direction: column;
    align-items: flex-start;
    gap: 1rem;
  }

  .dashboard-hero { align-items: flex-start; flex-direction: column; padding-top: 0.5rem; }
  .dashboard-profile-link { align-self: stretch; justify-content: center; }
  .user-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .calendar-card { grid-column: 1 / -1; }
  .user-content-grid { grid-template-columns: 1fr; }
  .dashboard-workspace { display: flex; flex-direction: column; }
  .dashboard-workspace .user-stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); width: 100%; }
  .dashboard-workspace .user-content-grid { order: 2; width: 100%; }
  .dashboard-workspace .calendar-card { display: none !important; }
}
.developer-dashboard {
  --dev-blue: #0d6efd;
  max-width: 1660px;
  margin: 0 auto;
  padding: 1.5rem 2.25rem 2rem;
  background: linear-gradient(180deg, #f4f7ff 0%, #edf3fc 100%);
  min-height: calc(100vh - 2rem);
  color: #101828;
}
.developer-hero { display: flex; justify-content: space-between; align-items: flex-start; min-height: 205px; padding: 1.5rem 1rem 0; }
.developer-eyebrow { color: var(--dev-blue); font-weight: 800; font-size: .78rem; letter-spacing: .08em; }
.developer-hero h1 { margin: 1rem 0 .4rem; font-size: clamp(2.2rem, 3.2vw, 3rem); letter-spacing: -.05em; }
.developer-hero h1 span { font-size: 2rem; letter-spacing: 0; }
.developer-hero p { margin: 0; color: #60708d; font-size: 1.05rem; }
.profile-link { display: inline-flex; align-items: center; gap: .45rem; border: 1px solid #dce6f3; background: #fff; color: var(--dev-blue); border-radius: .75rem; padding: .7rem 1rem; font-weight: 700; box-shadow: 0 2px 8px rgba(30, 64, 175, .05); }
.deadline-card { width: min(480px, 38%); margin: -155px 1rem 85px auto; border: 1px solid #dce4f4; border-radius: 1rem; overflow: hidden; background: #fff; box-shadow: 0 4px 14px rgba(37, 64, 120, .1); }
.deadline-title { padding: .8rem 1.25rem; font-size: 1.05rem; font-weight: 800; background: #f3f5ff; border-bottom: 1px solid #e6eaf5; }.deadline-title i { color: var(--dev-blue); margin-right: .5rem; }.deadline-empty { padding: 1rem 1.25rem; color: #64748b; font-size: .85rem; }.deadline-row { display: flex; align-items: center; gap: .7rem; padding: .45rem 1.25rem; border-bottom: 1px solid #edf0f6; }.deadline-row:last-child { border-bottom: 0; }.deadline-name { flex: 1; font-weight: 600; }.deadline-row strong { color: #ef3030; font-size: .85rem; white-space: nowrap; }.deadline-dot { width: 11px; height: 11px; border-radius: 50%; background: #f59e0b; }.deadline-dot.priority-alta { background: #fa4a56; }
.developer-grid { display: grid; grid-template-columns: minmax(300px, .72fr) minmax(380px, .82fr) minmax(620px, 1.55fr); gap: 1rem; align-items: stretch; }
.developer-panel { background: rgba(255,255,255,.86); border: 1px solid #dfe6f2; border-radius: 1rem; box-shadow: 0 3px 12px rgba(30, 64, 120, .06); overflow: hidden; }.developer-panel-heading { padding: 1.25rem 1.25rem .95rem; border-bottom: 1px solid #e4e9f2; }.developer-panel-heading h2 { margin: 0; font-size: 1.15rem; }.developer-panel-heading i, .calendar-heading i { color: var(--dev-blue); margin-right: .5rem; }
.developer-project { display: flex; align-items: center; gap: .75rem; margin: .75rem; padding: .85rem .75rem; border: 1px solid #e3e9f4; border-radius: .85rem; cursor: pointer; background: #fbfdff; }.developer-project:first-of-type { background: #e8f2ff; border-left: 3px solid var(--dev-blue); }.project-icon { width: 38px; height: 38px; flex: 0 0 38px; display: grid; place-items: center; border-radius: 50%; color: var(--dev-blue); background: #edf5ff; font-size: 1.2rem; }.project-body { min-width: 0; flex: 1; }.project-title-row { display: flex; align-items: center; gap: .4rem; }.project-title-row h3 { margin: 0; font-size: .95rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }.project-status-dot { width: 10px; height: 10px; border-radius: 50%; background: #10b981; flex: 0 0 auto; }.project-body p { margin: .15rem 0 .55rem; color: #65738a; font-size: .76rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }.project-progress { height: 9px; background: #dfe7f3; border-radius: 20px; overflow: hidden; }.project-progress span { display: block; height: 100%; border-radius: inherit; background: #1677ee; }.project-percent { color: #52627d; font-size: .82rem; }
.developer-empty { padding: 2rem 1rem; color: #64748b; text-align: center; font-size: .85rem; }.task-tabs { display: flex; gap: .35rem; padding: .65rem .75rem .45rem; border-bottom: 1px solid #e4e9f2; }.task-tabs button { border: 0; background: transparent; color: #36445c; padding: .55rem .7rem; font-weight: 700; font-size: .75rem; border-radius: 1rem; white-space: nowrap; }.task-tabs button.active { background: #087bf5; color: #fff; }.developer-task { display: flex; align-items: center; gap: .65rem; margin: .45rem .75rem; padding: .65rem .65rem; border: 1px solid #e3e9f4; border-left: 3px solid #fa4a56; border-radius: .75rem; background: #fff; }.developer-task:nth-of-type(2n) { border-left-color: #f59e0b; }.task-check { width: 20px; height: 20px; border: 2px solid #9aabc2; border-radius: .25rem; display: grid; place-items: center; flex: 0 0 auto; color: #fff; }.task-check:has(i) { background: #16a34a; border-color: #16a34a; }.developer-task-main { min-width: 0; flex: 1; }.developer-task-main h3 { margin: 0; font-size: .86rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }.developer-task-main span { display: block; color: #087bf5; font-size: .7rem; font-weight: 700; margin-top: .2rem; }.task-date { color: #475569; font-size: .72rem; white-space: nowrap; }.task-priority { padding: .3rem .55rem; border-radius: 1rem; font-size: .7rem; font-weight: 800; }.task-priority.priority-alta { color: #e53935; background: #ffe0e2; }.task-priority.priority-media { color: #a36300; background: #ffedc7; }.task-priority.priority-baja { color: #16824b; background: #d9f5e5; }
.calendar-panel { padding: 1rem; }.calendar-heading { display: flex; justify-content: space-between; align-items: center; gap: 1rem; }.calendar-heading h2 { margin: 0; font-size: 1.1rem; }.calendar-heading div { display: flex; align-items: center; gap: 1rem; }.calendar-heading button { width: 38px; height: 38px; border: 1px solid #9eacc2; border-radius: .65rem; background: #fff; color: #66758e; }.calendar-heading strong { text-transform: capitalize; white-space: nowrap; }.calendar-tabs { display: flex; gap: .25rem; margin: .75rem 0 1rem; }.calendar-tabs span { padding: .65rem 1.2rem; border-radius: 1.2rem; color: #5d6a81; cursor: pointer; font-size: .85rem; }.calendar-tabs span.active { color: var(--dev-blue); background: #e6f0ff; font-weight: 800; }.calendar-weekdays, .developer-calendar-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); }.calendar-weekdays span { text-align: center; padding: .55rem; color: #4b5870; font-weight: 800; font-size: .78rem; border: 1px solid #dfe5ef; }.calendar-day { min-height: 83px; padding: .45rem; border: 1px solid #dfe5ef; background: #fff; position: relative; }.calendar-day.weekend { background: #fff9df; }.calendar-day.other-month { background: #f7f8fb; color: #aab3c1; }.calendar-day.selected-day { outline: 2px solid var(--dev-blue); outline-offset: -2px; background: #eef6ff; }.calendar-day > strong { display: block; font-size: .85rem; }.calendar-task { display: block; margin-top: .45rem; padding: .27rem .35rem; border-radius: .35rem; color: #7a3800; background: #ffe0c2; font-size: .62rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }.calendar-hours { position: absolute; bottom: .35rem; left: 50%; transform: translateX(-50%); padding: .2rem .55rem; border-radius: 1rem; background: #65c94b; color: #fff; font-weight: 800; font-size: .68rem; }.developer-legend { display: flex; flex-wrap: wrap; gap: .8rem 1.2rem; align-items: center; margin-top: 1rem; padding: 1rem 1.4rem; background: rgba(255,255,255,.8); border: 1px solid #dfe6f2; border-radius: 1rem; color: #4d5c75; font-size: .76rem; }.developer-legend strong { color: #111827; font-size: .95rem; }.developer-legend i { color: var(--dev-blue); }.legend-task { color: #ef3030; font-size: 1.1rem; }.legend-hours { color: #fff; background: #65c94b; padding: .25rem .55rem; border-radius: 1rem; font-weight: 800; }.legend-unavailable, .legend-selected { width: 31px; height: 20px; border-radius: .35rem; background: #ffe1e5; }.legend-selected { background: #e3f0ff; border: 2px solid var(--dev-blue); }
@media (max-width: 1200px) { .developer-grid { grid-template-columns: 1fr 1fr; }.calendar-panel { grid-column: 1 / -1; }.deadline-card { margin-bottom: 1rem; } }
@media (max-width: 720px) { .developer-dashboard { padding: 1rem; }.developer-hero { min-height: auto; flex-direction: column; gap: 1rem; padding: .5rem 0 1rem; }.profile-link { align-self: stretch; justify-content: center; }.deadline-card { width: 100%; margin: 0 0 1rem; }.developer-grid { grid-template-columns: 1fr; }.calendar-panel { grid-column: auto; overflow-x: auto; }.calendar-heading { min-width: 620px; }.calendar-tabs, .developer-calendar-grid, .calendar-weekdays { min-width: 620px; }.developer-legend { gap: .5rem; }.task-date { display: none; } }

/* Ajustes de separacion y jerarquia del encabezado del calendario */
.developer-hero { min-height: 205px; }
.profile-link { position: relative; z-index: 2; }
.deadline-card { margin-top: -100px; position: relative; z-index: 1; }
.calendar-heading { margin-bottom: 1.25rem; }

.developer-task-clickable, .calendar-day-clickable { cursor: pointer; }
.developer-task-clickable:hover { border-color: #8dbbfa; box-shadow: 0 3px 10px rgba(13, 110, 253, .12); transform: translateY(-1px); }
.developer-task-clickable:focus-visible, .calendar-day-clickable:focus-visible, .calendar-day-task-row:focus-visible { outline: 3px solid #84b8ff; outline-offset: 2px; }
.dashboard-modal-backdrop { position: fixed; inset: 0; z-index: 1100; display: flex; align-items: center; justify-content: center; padding: 1rem; background: rgba(15, 23, 42, .52); }
.dashboard-modal { width: min(100%, 620px); max-height: min(90vh, 720px); overflow-y: auto; background: #fff; border: 1px solid #dfe6f2; border-radius: 1rem; box-shadow: 0 18px 55px rgba(15, 23, 42, .25); }
.dashboard-modal-header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1.1rem 1.35rem; border-bottom: 1px solid #e5eaf2; }
.dashboard-modal-header h2 { margin: 0; font-size: 1.1rem; color: #172033; }
.dashboard-modal-close { width: 2.1rem; height: 2.1rem; border: 0; border-radius: .5rem; background: #f1f5f9; color: #52647d; }
.dashboard-modal-close:hover { background: #e2e8f0; }
.dashboard-modal-body { padding: 1.35rem; }
.dashboard-task-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .55rem; margin-bottom: 1rem; }
.dashboard-task-action { display: inline-flex; align-items: center; gap: .35rem; padding: .55rem .75rem; border: 1px solid transparent; border-radius: .5rem; font-size: .78rem; font-weight: 700; cursor: pointer; }
.dashboard-task-action:disabled { opacity: .6; cursor: wait; }
.dashboard-task-action.start { color: #176b42; background: #e6f6ed; border-color: #b9e5ca; }
.dashboard-task-action.pause { color: #8a5a00; background: #fff4d9; border-color: #f4d58d; }
.dashboard-task-action.complete { color: #176b42; background: #d9f5e5; border-color: #a8e0bd; }
.dashboard-task-action-status { color: #64748b; font-size: .75rem; }
.dashboard-task-action-error { margin: 0 0 1rem; padding: .65rem .8rem; border-radius: .5rem; background: #fff0ef; color: #a23e34; font-size: .78rem; }
.dashboard-modal-body h3 { margin: 0 0 .45rem; color: #172033; font-size: 1.2rem; }
.dashboard-modal-project { margin: 0 0 1.2rem; color: #087bf5; font-size: .82rem; font-weight: 700; }
.dashboard-task-detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .7rem; }
.dashboard-task-detail-grid > div { padding: .75rem; border: 1px solid #e5eaf2; border-radius: .6rem; background: #f8fafc; }
.dashboard-task-detail-grid span, .dashboard-task-skills > span { display: block; color: #64748b; font-size: .72rem; font-weight: 700; }
.dashboard-task-detail-grid strong { display: block; margin-top: .25rem; color: #172033; font-size: .84rem; }
.dashboard-task-skills { margin-top: 1rem; }
.dashboard-task-skills > div { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .45rem; }
.dashboard-skill { padding: .3rem .55rem; border-radius: 1rem; background: #e6f0ff; color: #087bf5; font-size: .72rem; font-weight: 700; }
.calendar-day-summary { display: grid; grid-template-columns: auto 1fr auto 1fr; align-items: center; gap: .35rem .65rem; margin-bottom: 1rem; padding: .85rem; border-radius: .65rem; background: #eef6ff; color: #52647d; font-size: .78rem; }
.calendar-day-summary strong { color: #087bf5; font-size: 1.15rem; }
.calendar-day-task-list { display: grid; gap: .6rem; }
.calendar-day-task-row { display: flex; align-items: center; justify-content: space-between; gap: 1rem; width: 100%; padding: .8rem; border: 1px solid #e3e9f4; border-radius: .65rem; background: #fff; text-align: left; }
.calendar-day-task-row:hover { border-color: #8dbbfa; background: #f8fbff; }
.calendar-day-task-row span { min-width: 0; }
.calendar-day-task-row strong, .calendar-day-task-row small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.calendar-day-task-row strong { color: #172033; font-size: .83rem; }
.calendar-day-task-row small { margin-top: .2rem; color: #087bf5; font-size: .72rem; }
.calendar-day-task-row b { flex: 0 0 auto; padding: .3rem .55rem; border-radius: 1rem; background: #65c94b; color: #fff; font-size: .75rem; }
@media (max-width: 720px) { .developer-hero { min-height: auto; } .deadline-card { margin: 0 0 1rem; } }
</style>
