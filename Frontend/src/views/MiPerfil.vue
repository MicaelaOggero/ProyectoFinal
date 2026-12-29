<template>
  <div class="my-profile-page">
    <nav class="profile-breadcrumb" aria-label="Ruta de navegación"><button type="button" @click="$router.go(-1)"><i class="bi bi-arrow-left" aria-hidden="true"></i>Volver</button><span aria-hidden="true">/</span><span>Mi perfil</span></nav>
    <div v-if="loading" class="profile-panel profile-state" role="status"><div class="spinner-border text-primary" aria-hidden="true"></div><p>Cargando tu perfil...</p></div>
    <div v-else-if="error" class="alert alert-danger" role="alert"><h1 class="h5">No pudimos cargar tu perfil</h1><p>{{ error }}</p><button class="btn btn-outline-danger" @click="loadUserProfile">Reintentar</button></div>
    <template v-else-if="user">
      <header class="profile-panel profile-hero">
        <div class="profile-identity"><div class="profile-avatar" aria-hidden="true">{{ userInitials }}</div><div class="profile-identity-text"><span class="profile-eyebrow">MI PERFIL</span><h1>{{ user.nombre }} {{ user.apellido }}</h1><div class="profile-identity-meta"><span class="profile-role"><i class="bi bi-person-badge" aria-hidden="true"></i>{{ roleLabel }}</span><span class="profile-email"><i class="bi bi-envelope" aria-hidden="true"></i>{{ user.email }}</span></div></div></div>
        <button v-if="isDeveloper" type="button" class="profile-edit-button" @click="editProfile"><i class="bi bi-pencil-square" aria-hidden="true"></i>Editar perfil</button>
      </header>

      <section v-if="isDeveloper" class="profile-metrics" aria-label="Resumen profesional">
        <div class="profile-metric"><span class="profile-icon blue"><i class="bi bi-code-slash" aria-hidden="true"></i></span><div><strong>{{ user.habilidades?.length || 0 }}</strong><span>Habilidades técnicas</span></div></div>
        <div class="profile-metric"><span class="profile-icon violet"><i class="bi bi-briefcase" aria-hidden="true"></i></span><div><strong>{{ user.aniosExperiencia ?? '—' }}<small v-if="user.aniosExperiencia != null"> años</small></strong><span>Experiencia</span></div></div>
        <div class="profile-metric"><span class="profile-icon green"><i class="bi bi-currency-dollar" aria-hidden="true"></i></span><div><strong>{{ hourlyCost }}</strong><span>Costo por hora</span></div></div>
        <div class="profile-metric"><span class="profile-icon amber"><i class="bi bi-star" aria-hidden="true"></i></span><div><strong>{{ formatCalificacionPromedio(user.puntuacionPromedioCalidad) }}</strong><span>Calificación de calidad</span><small class="profile-metric-note">{{ user.puntuacionPromedioCalidad?.tareasCalificadas ? user.puntuacionPromedioCalidad.tareasCalificadas + ' tareas calificadas' : 'Sin calificaciones todavía' }}</small></div></div>
      </section>
      <section v-else class="profile-metrics" aria-label="Resumen de proyectos">
        <div class="profile-metric"><span class="profile-icon blue"><i class="bi bi-folder2" aria-hidden="true"></i></span><div><strong>{{ projectStats.totalProyectos }}</strong><span>Proyectos</span></div></div>
        <div class="profile-metric"><span class="profile-icon green"><i class="bi bi-play-circle" aria-hidden="true"></i></span><div><strong>{{ projectStats.proyectosActivos }}</strong><span>En curso</span></div></div>
        <div class="profile-metric"><span class="profile-icon amber"><i class="bi bi-hourglass-split" aria-hidden="true"></i></span><div><strong>{{ projectStats.proyectosPendientes }}</strong><span>Pendientes</span></div></div>
        <div class="profile-metric"><span class="profile-icon violet"><i class="bi bi-check2-circle" aria-hidden="true"></i></span><div><strong>{{ projectStats.proyectosFinalizados }}</strong><span>Finalizados</span></div></div>
      </section>

      <div class="profile-layout">
        <div class="profile-sidebar">
          <section class="profile-panel profile-section" aria-labelledby="my-info-title">
            <div class="profile-section-heading"><span class="profile-icon blue"><i class="bi bi-person-vcard" aria-hidden="true"></i></span><div><h2 id="my-info-title">Información personal</h2><p>Los datos de tu cuenta</p></div></div>
            <dl class="profile-facts"><div><dt>DNI</dt><dd>{{ user.dni || 'No especificado' }}</dd></div><div><dt>Rol</dt><dd>{{ roleLabel }}</dd></div><div><dt>Fecha de registro</dt><dd>{{ formatDate(user.fechaCreacion || user.createdAt) }}</dd></div><div v-if="user.googleId"><dt>Acceso vinculado</dt><dd>Google</dd></div></dl>
          </section>
          <section v-if="isDeveloper" class="profile-panel profile-section" aria-labelledby="my-skills-title">
            <div class="profile-section-heading"><span class="profile-icon violet"><i class="bi bi-code-square" aria-hidden="true"></i></span><div><h2 id="my-skills-title">Habilidades técnicas</h2><p>Conocimientos y nivel</p></div><span class="profile-count">{{ user.habilidades?.length || 0 }}</span></div>
            <div v-if="user.habilidades?.length" class="profile-skills"><div v-for="(skill, index) in user.habilidades" :key="index" class="profile-skill"><div class="profile-skill-heading"><h3>{{ skill.nombre }}</h3><span>{{ getNivelText(skill.nivel) }}</span></div><div class="profile-skill-scale" role="progressbar" :aria-label="'Nivel de ' + skill.nombre" :aria-valuenow="Number(skill.nivel)" aria-valuemin="0" aria-valuemax="5"><span :style="{ width: Math.min(100, Math.max(0, Number(skill.nivel) / 5 * 100)) + '%' }"></span></div><small>Nivel {{ skill.nivel }} de 5</small></div></div>
            <div v-else class="profile-empty"><i class="bi bi-code-slash" aria-hidden="true"></i><p>Agregá tus habilidades para completar tu perfil.</p><button type="button" class="profile-text-button" @click="editProfile">Agregar habilidades <i class="bi bi-arrow-right" aria-hidden="true"></i></button></div>
          </section>
          <section v-if="isDeveloper" class="profile-panel profile-section" aria-labelledby="my-preferences-title">
            <div class="profile-section-heading"><span class="profile-icon green"><i class="bi bi-star" aria-hidden="true"></i></span><div><h2 id="my-preferences-title">Preferencias por habilidad</h2><p>Calculadas según tus calificaciones de tareas</p></div></div>
            <p v-if="false" class="profile-preference-copy">{{ preferenceText }}</p>
            <div v-if="user.preferenciasHabilidad?.length" class="rated-preferences"><div v-for="preference in user.preferenciasHabilidad" :key="preference.habilidad"><span>{{ preference.habilidad }}</span><strong>{{ Number(preference.puntuacionPromedio || 0).toFixed(1) }} / 5</strong></div><small>Según tus calificaciones de tareas.</small></div>
          </section>
        </div>
        <div class="profile-main">
          <section class="profile-panel profile-section" aria-labelledby="my-shortcuts-title">
            <div class="profile-section-heading"><span class="profile-icon blue"><i class="bi bi-grid" aria-hidden="true"></i></span><div><h2 id="my-shortcuts-title">Tu espacio de trabajo</h2><p>Accedé a tu información de un vistazo</p></div></div>
            <div class="profile-shortcuts"><button type="button" @click="goToProjects"><span class="shortcut-icon green"><i class="bi bi-folder2-open" aria-hidden="true"></i></span><span><strong>{{ isDeveloper ? 'Mis proyectos' : 'Proyectos' }}</strong><small>Consultá el avance del equipo</small></span><i class="bi bi-chevron-right shortcut-arrow" aria-hidden="true"></i></button><button type="button" @click="goToTasks"><span class="shortcut-icon blue"><i class="bi bi-list-check" aria-hidden="true"></i></span><span><strong>{{ isDeveloper ? 'Mis tareas' : 'Tareas' }}</strong><small>Organizá las actividades</small></span><i class="bi bi-chevron-right shortcut-arrow" aria-hidden="true"></i></button><button v-if="!isDeveloper" type="button" @click="goToAssignmentSummary"><span class="shortcut-icon violet"><i class="bi bi-diagram-3" aria-hidden="true"></i></span><span><strong>Asignaciones</strong><small>Consultá el resumen</small></span><i class="bi bi-chevron-right shortcut-arrow" aria-hidden="true"></i></button></div>
          </section>
          <section v-if="isDeveloper" class="profile-panel profile-section profile-calendar" aria-labelledby="my-calendar-title">
            <div class="profile-section-heading"><span class="profile-icon blue"><i class="bi bi-calendar3" aria-hidden="true"></i></span><div><h2 id="my-calendar-title">Calendario de disponibilidad</h2><p>Consultá y organizá las horas de cada día</p></div></div>
            <div v-if="calendarLoading" class="profile-state" role="status"><div class="spinner-border spinner-border-sm text-primary" aria-hidden="true"></div><p>Cargando calendario...</p></div>
            <CalendarAvailability v-else ref="calendarAvailability" :user-calendar="userCalendar" :user-id="user._id" :read-only="true" @update-availability="handleUpdateAvailability" @remove-availability="handleRemoveAvailability" @initialize-default-availability="handleInitializeDefaultAvailability" @update-work-days-config="handleUpdateWorkDaysConfig" @load-assigned-tasks="handleLoadAssignedTasks" @update-calendar-data="handleUpdateCalendarData" />
            <p class="profile-calendar-hint"><i class="bi bi-info-circle" aria-hidden="true"></i>Solo un administrador puede modificar tu disponibilidad.</p>
          </section>
        </div>
      </div>
    </template>

    <!-- Modal de Edición -->
    <div class="modal fade" id="editProfileModal" tabindex="-1" aria-labelledby="editProfileModalLabel" aria-hidden="true">
      <div class="modal-dialog modal-xl">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title" id="editProfileModalLabel">Editar Mi Perfil</h5>
            <button type="button" class="btn-close" @click="closeEditModal" aria-label="Close"></button>
          </div>
          <div class="modal-body">
            <form @submit.prevent="saveProfile">
              <!-- Información Personal -->
              <div class="row mb-4">
                <div class="col-12">
                  <h6 class="text-primary mb-3">
                    <i class="bi bi-person me-2"></i>Información Personal
                  </h6>
                </div>
                <div class="col-md-6 mb-3">
                  <label for="editNombre" class="form-label">Nombre *</label>
                  <input type="text" class="form-control" id="editNombre" v-model="editForm.nombre" required>
                </div>
                <div class="col-md-6 mb-3">
                  <label for="editApellido" class="form-label">Apellido *</label>
                  <input type="text" class="form-control" id="editApellido" v-model="editForm.apellido" required>
                </div>
                <div class="col-md-6 mb-3">
                  <label for="editDni" class="form-label">DNI *</label>
                  <input 
                    type="text" 
                    class="form-control" 
                    id="editDni" 
                    v-model="editForm.dni"
                    pattern="[0-9]*"
                    required
                    @input="validateDni"
                  >
                  <div class="form-text">Solo números</div>
                </div>
                <div class="col-md-6 mb-3">
                  <label for="editAniosExperiencia" class="form-label">Años de Experiencia</label>
                  <input 
                    type="number" 
                    class="form-control" 
                    id="editAniosExperiencia" 
                    v-model="editForm.aniosExperiencia"
                    min="0"
                    max="50"
                  >
                </div>
                <div class="col-md-6 mb-3">
                  <label for="editCostoPorHora" class="form-label">Costo por Hora ($)</label>
                  <input 
                    type="number" 
                    class="form-control" 
                    id="editCostoPorHora" 
                    v-model="editForm.costoPorHora"
                    disabled
                    min="0"
                    step="0.01"
                  >
                  <div class="form-text">Este valor lo define un administrador.</div>
                </div>
              </div>

              <!-- Habilidades -->
              <div class="row mb-4">
                <div class="col-12">
                  <h6 class="text-success mb-3">
                    <i class="bi bi-tools me-2"></i>Habilidades Técnicas *
                  </h6>
                  <div v-for="(skill, index) in editForm.habilidades" :key="index" class="row mb-3">
                    <div class="col-md-5">
                      <input 
                        type="text" 
                        class="form-control" 
                        :placeholder="'Nombre de habilidad ' + (index + 1)"
                        v-model="skill.nombre"
                        required
                      >
                    </div>
                    <div class="col-md-4">
                      <select class="form-select" v-model="skill.nivel" required>
                        <option value="">Seleccionar nivel</option>
                        <option value="1">1 - Principiante</option>
                        <option value="2">2 - Básico</option>
                        <option value="3">3 - Intermedio</option>
                        <option value="4">4 - Avanzado</option>
                        <option value="5">5 - Experto</option>
                      </select>
                    </div>
                    <div class="col-md-3 d-flex align-items-center">
                      <button 
                        type="button" 
                        class="btn btn-outline-danger btn-sm me-2"
                        @click="removeSkill(index)"
                        :disabled="editForm.habilidades.length === 1"
                      >
                        <i class="bi bi-trash"></i>
                      </button>
                      <span class="badge bg-secondary">{{ skill.nivel || 'N/A' }}/5</span>
                    </div>
                  </div>
                  <button 
                    type="button" 
                    class="btn btn-outline-success btn-sm"
                    @click="addSkill"
                  >
                    <i class="bi bi-plus-circle me-1"></i>Agregar Habilidad
                  </button>
                </div>
              </div>

              <!-- Preferencias -->
              <div class="row mb-4 d-none">
                <div class="col-12">
                  <h6 class="text-info mb-3">
                    <i class="bi bi-heart me-2"></i>Preferencias de Trabajo
                  </h6>
                  <textarea 
                    class="form-control" 
                    rows="3" 
                    placeholder="Describe tus preferencias de trabajo, tipo de proyectos que te gustan, etc."
                    v-model="editForm.preferencias"
                  ></textarea>
                </div>
              </div>

              <!-- Mensaje de estado -->
              <div v-if="editMessage" class="alert" :class="editMessageClass" role="alert">
                {{ editMessage }}
              </div>
            </form>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" @click="closeEditModal">Cancelar</button>
            <button 
              type="button" 
              class="btn btn-primary" 
              @click="saveProfile"
              :disabled="saving"
            >
              <span v-if="saving" class="spinner-border spinner-border-sm me-2" role="status"></span>
              {{ saving ? 'Guardando...' : 'Guardar Cambios' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { Modal } from 'bootstrap';
import AuthService from '@/services/auth.service.js';
import ProjectService from '@/services/project.service.js';
import UserService from '@/services/user.service.js';
import CalendarAvailability from '@/components/CalendarAvailability.vue';

export default {
  name: 'MiPerfilView',
  components: {
    CalendarAvailability
  },
  data() {
    return {
      user: null,
      loading: true,
      error: null,
      editModalInstance: null,
      editForm: {
        nombre: '',
        apellido: '',
        dni: '',
        aniosExperiencia: null,
        costoPorHora: null,
        habilidades: [],
        preferencias: []
      },
      saving: false,
      editMessage: '',
      editMessageClass: '',
      projectStats: {
        totalProyectos: 0,
        proyectosActivos: 0,
        proyectosPendientes: 0,
        proyectosFinalizados: 0
      },
      userCalendar: [],
      calendarLoading: false
    };
  },
  computed: {
    isDeveloper() { return this.user?.rol === 'user'; },
    roleLabel() { return ({ user: 'Desarrollador', admin: 'Administrador', superadmin: 'Administrador general' })[this.user?.rol] || 'Integrante'; },
    userInitials() {
      return [this.user?.nombre, this.user?.apellido].filter(Boolean).map(name => name.trim()[0] || '').join('').slice(0, 2).toUpperCase() || 'U';
    },
    hourlyCost() {
      const value = this.user?.costoPorHora;
      return value == null || !Number.isFinite(Number(value)) ? 'Sin definir' : '$' + Number(value).toLocaleString('es-AR', { maximumFractionDigits: 2 });
    },
    preferenceText() {
      const value = this.user?.preferencias;
      if (typeof value === 'string') return value.trim();
      if (Array.isArray(value)) return value.filter(item => typeof item === 'string').join(' · ');
      return [...(Array.isArray(value?.tipoTarea) ? value.tipoTarea : []), ...(Array.isArray(value?.tecnologias) ? value.tecnologias : [])].filter(item => typeof item === 'string').join(' · ');
    }
  },
  async mounted() {
    this.editModalInstance = new Modal(document.getElementById('editProfileModal'));
    this.initializeEditForm();
    await this.loadUserProfile();
  },
  methods: {
    initializeEditForm() {
      this.editForm = {
        nombre: '',
        apellido: '',
        dni: '',
        aniosExperiencia: 0,
        costoPorHora: 0,
        habilidades: [],
        preferencias: []
      };
    },
    
    async loadUserProfile() {
      this.loading = true;
      this.error = null;
      
      try {
        // Obtener el usuario actual de la sesión
        const currentUser = await AuthService.checkSession();
        if (currentUser) {
          // Ahora checkSession devuelve todos los campos del usuario
          this.user = currentUser;
          console.log('Usuario cargado completo:', this.user);
          
          // Si es administrador, cargar estadísticas de proyectos
          if (this.user.rol === 'admin') {
            await this.loadProjectStats();
          } else {
            // Si es usuario normal, cargar su calendario de disponibilidad
            await this.loadUserCalendar();
          }
        } else {
          this.error = 'No se pudo cargar tu perfil. Por favor, inicia sesión nuevamente.';
        }
      } catch (error) {
        console.error('Error loading user profile:', error);
        this.error = 'No se pudo cargar tu perfil. Verifica tu conexión e intenta nuevamente.';
      } finally {
        this.loading = false;
      }
    },
    
    async loadProjectStats() {
      try {
        const projectsResponse = await ProjectService.getProjects();
        const projects = projectsResponse.data;
        
        this.projectStats = {
          totalProyectos: projects.length,
          proyectosActivos: projects.filter(p => p.status === 'En Curso').length,
          proyectosPendientes: projects.filter(p => p.status === 'Pendiente').length,
          proyectosFinalizados: projects.filter(p => p.status === 'Finalizado').length
        };
        
        console.log('Estadísticas de proyectos cargadas:', this.projectStats);
      } catch (error) {
        console.error('Error loading project stats:', error);
        // En caso de error, mantener valores por defecto
      }
    },
    formatDate(dateString) {
      if (!dateString) return 'Sin fecha registrada';
      const date = new Date(dateString);
      if (Number.isNaN(date.getTime())) return 'Sin fecha registrada';
      return date.toLocaleDateString('es-AR', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    },
    getRoleClass(role) {
      return role === 'admin' ? 'bg-danger' : 'bg-primary';
    },
    formatCalificacionPromedio(puntuacionPromedioCalidad) {
      const prom = puntuacionPromedioCalidad?.puntuacionPromedio;
      const tareas = puntuacionPromedioCalidad?.tareasCalificadas ?? 0;
      if (tareas === 0 || prom == null) return '—';
      return Number(prom).toFixed(1) + '/5';
    },
    getNivelText(nivel) {
      const niveles = {
        1: 'Principiante',
        2: 'Básico',
        3: 'Intermedio',
        4: 'Avanzado',
        5: 'Experto'
      };
      return niveles[nivel] || 'N/A';
    },
    editProfile() {
      // Solo copiar los campos editables
      this.editForm = {
        nombre: this.user.nombre || '',
        apellido: this.user.apellido || '',
        dni: this.user.dni || '',
        aniosExperiencia: this.user.aniosExperiencia || 0,
        costoPorHora: this.user.costoPorHora || 0,
        habilidades: Array.isArray(this.user.habilidades) ? [...this.user.habilidades] : [],
        preferencias: this.user.preferencias || []
      };
      
      this.editModalInstance.show();
    },
    closeEditModal() {
      this.editModalInstance.hide();
      this.editMessage = ''; // Limpiar mensaje de estado
      this.editMessageClass = ''; // Limpiar clase de mensaje
      this.initializeEditForm(); // Reinicializar formulario
    },
    addSkill() {
      this.editForm.habilidades.push({ nombre: '', nivel: '' });
    },
    
    removeSkill(index) {
      if (this.editForm.habilidades.length > 1) {
        this.editForm.habilidades.splice(index, 1);
      }
    },
    
    validateDni() {
      // Solo permitir números en el DNI
      this.editForm.dni = this.editForm.dni.replace(/\D/g, '');
    },
    async saveProfile() {
      this.saving = true;
      this.editMessage = '';
      this.editMessageClass = '';
      const wasProfileComplete = this.user?.perfilCompleto === true;

      try {
        // Validar campos requeridos
        if (!this.editForm.nombre.trim() || !this.editForm.apellido.trim()) {
          throw new Error('El nombre y el apellido son obligatorios');
        }

        if (!this.editForm.dni) {
          throw new Error('El DNI es obligatorio');
        }

        if (this.editForm.dni.length === 0 || isNaN(this.editForm.dni)) {
          throw new Error('El DNI debe ser numérico');
        }

        if (this.editForm.habilidades.length === 0) {
          throw new Error('Debes agregar al menos una habilidad');
        }

        for (let skill of this.editForm.habilidades) {
          if (!skill.nombre || !skill.nivel) {
            throw new Error('Por favor completa todas las habilidades');
          }
        }

        const updatedUser = await AuthService.updateProfile(this.editForm);
        if (updatedUser) {
          // Recargar el perfil del usuario
          await this.loadUserProfile();
          if (!wasProfileComplete && this.user?.perfilCompleto === true) {
            this.closeEditModal();
            window.alert('Perfil activo. Ya tenés acceso a todas las funciones.');
            this.$router.replace('/dashboard');
            return;
          }
          
          this.editMessage = '¡Perfil actualizado exitosamente!';
          this.editMessageClass = 'alert-success';
          
          // Cerrar modal después de 2 segundos
          setTimeout(() => {
            this.closeEditModal();
          }, 2000);
        } else {
          this.editMessage = 'No se pudieron guardar los cambios. Inténtalo de nuevo.';
          this.editMessageClass = 'alert-danger';
        }
      } catch (error) {
        console.error('Error saving profile:', error);
        this.editMessage = error.message || 'Error al guardar los cambios. Verifica tu conexión e intenta nuevamente.';
        this.editMessageClass = 'alert-danger';
      } finally {
        this.saving = false;
      }
    },
    goToProjects() {
      this.$router.push('/proyectos');
    },
    goToTasks() {
      this.$router.push('/tareas');
    },
    goToAssignmentSummary() {
      this.$router.push('/asignacion-resumen');
    },
    
    async loadUserCalendar() {
      this.calendarLoading = true;
      try {
        console.log('🔍 MiPerfil - Cargando calendario del usuario:', this.user._id);
        const response = await UserService.getUserCalendar(this.user._id);
        this.userCalendar = response.data.calendario || [];
        console.log('🔍 MiPerfil - Calendario cargado:', this.userCalendar);
      } catch (error) {
        console.error('Error loading user calendar:', error);
        this.userCalendar = [];
      } finally {
        this.calendarLoading = false;
      }
    },
    
    async handleUpdateAvailability(availabilityData) {
      try {
        console.log('🔍 MiPerfil - Actualizando disponibilidad:', availabilityData);
        
        // Enviar actualización al backend (el backend espera un array de cambios)
        await UserService.updateUserCalendar(this.user._id, [availabilityData]);
        
        // Actualizar el calendario local después de la actualización exitosa
        const existingIndex = this.userCalendar.findIndex(entry => entry.fecha === availabilityData.fecha);
        
        if (existingIndex >= 0) {
          // Actualizar entrada existente
          this.userCalendar[existingIndex] = availabilityData;
        } else {
          // Agregar nueva entrada
          this.userCalendar.push(availabilityData);
        }
        
        console.log('🔍 MiPerfil - Disponibilidad actualizada correctamente');
      } catch (error) {
        console.error('Error updating availability:', error);
        console.error('Error details:', error.response?.data);
        
        // Mostrar mensaje de error más informativo
        const errorMsg = error.response?.data?.error || error.message || 'Error desconocido';
        
        // Si el error es por tareas asignadas, mostrar mensaje específico
        if (errorMsg.includes('tareas asignadas')) {
          alert(`⚠️ No se puede modificar la disponibilidad\n\n${errorMsg}\n\nLos días con tareas asignadas no pueden ser modificados.`);
        } else {
          alert(`Error al actualizar disponibilidad: ${errorMsg}`);
        }
        
        // Revertir cambios en caso de error
        await this.loadUserCalendar();
        // NO hacer throw error; para evitar que se muestre como error no manejado
      }
    },
    
    async handleRemoveAvailability(date) {
      try {
        console.log('🔍 MiPerfil - Eliminando disponibilidad para:', date);
        
        // Remover del array local
        this.userCalendar = this.userCalendar.filter(entry => entry.fecha !== date);
        
        // Enviar actualización al backend
        await UserService.updateUserCalendar(this.user._id, this.userCalendar);
        
        console.log('🔍 MiPerfil - Disponibilidad eliminada correctamente');
      } catch (error) {
        console.error('Error removing availability:', error);
        console.error('Error details:', error.response?.data);
        
        // Mostrar mensaje de error
        const errorMsg = error.response?.data?.error || error.message || 'Error desconocido';
        alert(`Error al eliminar disponibilidad: ${errorMsg}`);
        
        // Revertir cambios en caso de error
        await this.loadUserCalendar();
        // NO hacer throw error; para evitar que se muestre como error no manejado
      }
    },
    
    // Manejar inicialización de disponibilidad por defecto
    async handleInitializeDefaultAvailability(newAvailabilityEntries) {
      try {
        console.log('🔍 MiPerfil - Inicializando disponibilidad por defecto:', newAvailabilityEntries);
        
        // Enviar solo las nuevas entradas al backend (no todo el calendario)
        await UserService.updateUserCalendar(this.user._id, newAvailabilityEntries);
        
        // Agregar las nuevas entradas al calendario local solo si el backend las aceptó
        this.userCalendar.push(...newAvailabilityEntries);
        
        console.log('🔍 MiPerfil - Disponibilidad por defecto inicializada correctamente');
      } catch (error) {
        console.error('Error initializing default availability:', error);
        
        // Si el error es por tareas asignadas, no mostrar alerta molesta
        if (error.response?.data?.error?.includes('tareas asignadas')) {
          console.log('ℹ️ MiPerfil - Algunos días no se pueden modificar porque tienen tareas asignadas (comportamiento esperado)');
        } else {
          alert('Error al inicializar la disponibilidad por defecto: ' + (error.response?.data?.error || error.message));
        }
      }
    },
    
    // Manejar actualización de configuración de días laborales
    async handleUpdateWorkDaysConfig(config) {
      try {
        console.log('🔍 MiPerfil - Actualizando configuración de días laborales:', config);
        
        // Aquí podrías guardar la configuración en el backend si es necesario
        // Por ahora solo guardamos en localStorage para persistencia local
        localStorage.setItem('workDaysConfig', JSON.stringify(config));
        
        console.log('🔍 MiPerfil - Configuración de días laborales guardada correctamente');
      } catch (error) {
        console.error('Error updating work days config:', error);
        alert('Error al guardar la configuración de días laborales: ' + (error.response?.data?.error || error.message));
      }
    },
    
    // Manejar carga de tareas asignadas (ya no es necesario, el calendario viene actualizado del backend)
    async handleLoadAssignedTasks(userId) {
      try {
        console.log('🔍 MiPerfil - El calendario ya viene actualizado del backend con las horas descontadas');
        // Ya no necesitamos cargar tareas asignadas por separado
        // porque el calendario del backend ya viene con las horas descontadas
        console.log('🔍 MiPerfil - Calendario actualizado desde el backend para usuario:', userId);
      } catch (error) {
        console.error('Error loading calendar for user:', userId, error);
      }
    },
    
    // Manejar actualización de datos del calendario desde múltiples meses
    handleUpdateCalendarData(calendarData) {
      console.log('🔍 MiPerfil - Actualizando datos del calendario desde múltiples meses:', calendarData);
      this.userCalendar = calendarData;
    }
  }
}
</script>

<style scoped src="../styles/my-profile.css"></style>
