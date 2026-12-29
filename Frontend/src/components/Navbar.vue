<template>
  <nav class="navbar navbar-expand-lg navbar-dark custom-navbar sticky-top">
    <div class="custom-navbar-gradient" aria-hidden="true"></div>
    <div class="container-fluid custom-navbar-inner">
      <!-- Iconos de navegaci?n -->
      <div class="navbar-left-section">
        <button v-if="isAuthenticated" ref="menuButton" type="button" class="menu-trigger" aria-label="Abrir menú de navegación" aria-controls="navigation-drawer" :aria-expanded="menuOpen" @click="openMenu">
          <i class="bi bi-list" aria-hidden="true"></i>
        </button>
        <router-link to="/dashboard" class="nav-link-icon" @click="handleHomeClick">
          <i class="bi bi-house-door-fill home-icon me-3" title="Inicio"></i>
        </router-link>
        <span v-if="isAuthenticated" class="notification-wrapper me-3" role="button" tabindex="0" @click="openNotifications" @keydown.enter="openNotifications" @keydown.space.prevent="openNotifications">
          <i class="bi bi-bell notification-icon" title="Notificaciones"></i>
          <span class="notification-badge" :class="{ 'notification-badge-zero': notificationCount === 0 }">{{ notificationCount > 99 ? '99+' : notificationCount }}</span>
        </span>
      </div>

      <!-- T?tulo centrado -->
      <div class="navbar-brand-container">
        <img :src="logoBrandUrl" alt="Smart Assistant" class="navbar-logo" />
      </div>

      <!-- Informaci?n del usuario y acciones -->
      <div class="navbar-right-section">
        <div v-if="currentUser" class="user-info">
          <router-link to="/mi-perfil" class="user-profile-link">
            <span class="user-name">
              {{ currentUser.nombre }} {{ currentUser.apellido }}
              <span class="role-badge">{{ currentUser.rol }}</span>
            </span>
          </router-link>
        </div>
        <div class="logout-section">
          <a v-if="currentUser" class="nav-link logout-link" href="#" @click.prevent="handleLogout">
            <i class="bi bi-box-arrow-right me-1"></i>
            Cerrar Sesión
          </a>
          <router-link v-else class="nav-link" to="/login">Iniciar Sesión</router-link>
        </div>
      </div>
    </div>
    <div v-if="profileAccessMessage" class="profile-access-alert alert alert-info alert-dismissible fade show" role="alert">
      <i class="bi bi-info-circle me-2" aria-hidden="true"></i>{{ profileAccessMessage }}
      <button type="button" class="btn-close" aria-label="Cerrar" @click="profileAccessMessage = ''"></button>
    </div>
    <Teleport to="body">
      <div v-if="menuOpen" class="drawer-layer" @keydown.esc.stop="closeMenu" @keydown.tab="trapMenuFocus">
        <div class="drawer-backdrop" @click="closeMenu"></div>
        <aside id="navigation-drawer" ref="drawer" class="navigation-drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
          <div class="drawer-header"><div><span class="drawer-kicker">SMART ASSISTANT</span><h2 id="drawer-title">Navegación</h2></div><button ref="drawerClose" type="button" class="drawer-close" aria-label="Cerrar menú" @click="closeMenu"><i class="bi bi-x-lg" aria-hidden="true"></i></button></div>
          <nav class="drawer-links" aria-label="Menú principal">
            <router-link to="/dashboard" @click="closeMenu"><i class="bi bi-house-door" aria-hidden="true"></i><span>Inicio</span><i class="bi bi-chevron-right drawer-arrow" aria-hidden="true"></i></router-link>
            <template v-if="isUserAdmin">
              <span class="drawer-section">GESTIÓN</span>
              <router-link to="/reportes" @click="closeMenu"><i class="bi bi-bar-chart-line" aria-hidden="true"></i><span>Reportes</span><i class="bi bi-chevron-right drawer-arrow" aria-hidden="true"></i></router-link>
              <router-link to="/auditoria" @click="closeMenu"><i class="bi bi-clock-history" aria-hidden="true"></i><span>Auditoría</span><i class="bi bi-chevron-right drawer-arrow" aria-hidden="true"></i></router-link>
              <router-link to="/intercambio" @click="closeMenu"><i class="bi bi-arrow-down-up" aria-hidden="true"></i><span>Datos</span><i class="bi bi-chevron-right drawer-arrow" aria-hidden="true"></i></router-link>
            </template>
          </nav>
        </aside>
      </div>
    </Teleport>
    <AdminNotifications ref="adminNotifications" @closed="loadNotificationCount" @read="loadNotificationCount" />
  </nav>
</template>

<script>
import AuthService from '@/services/auth.service.js';
import NotificationService from '@/services/notification.service.js';
import AdminNotifications from '@/components/AdminNotifications.vue';
import logoBrandUrl from '@/assets/Group 1.png';

export default {
  name: 'NavbarComponent',
  components: {
    AdminNotifications
  },
  data() {
    return {
      logoBrandUrl,
      currentUser: null,
      notificationCount: 0,
      menuOpen: false,
      profileAccessMessage: ''
    };
  },
  computed: {
    isAuthenticated() {
      return !!this.currentUser;
    },
    isUserAdmin() {
      return AuthService.isAdmin(this.currentUser);
    },
    profileIncomplete() {
      return this.currentUser?.rol === 'user' && this.currentUser?.perfilCompleto !== true;
    }
  },
  async mounted() {
    // En p?ginas de autenticaci?n, no hacer nada
    if (this.isAuthPage()) {
      console.log('Navbar: P?gina de autenticaci?n, no verificando sesi?n');
      return;
    }
    
    // Solo verificar sesi?n si no estamos en p?ginas de autenticaci?n
    await this.checkUserSession();
  },
  watch: {
    // Observar cambios en la ruta para actualizar la sesi?n
    '$route'() {
      if (this.isAuthPage()) {
        // En p?ginas de autenticaci?n, limpiar el usuario
        this.currentUser = null;
      } else {
        // Solo verificar sesi?n si no estamos en p?ginas de autenticaci?n
        this.checkUserSession();
      }
    }
  },
  methods: {
    openMenu() {
      if (this.profileIncomplete) {
        this.showProfileAccessMessage();
        return;
      }
      this.menuOpen = true;
      this.$nextTick(() => this.$refs.drawerClose?.focus());
    },
    handleHomeClick(event) {
      if (this.profileIncomplete) {
        event.preventDefault();
        this.showProfileAccessMessage();
      }
    },
    showProfileAccessMessage() {
      this.profileAccessMessage = 'Vas a tener acceso a estas opciones cuando termines de completar tu perfil.';
    },
    closeMenu() {
      this.menuOpen = false;
      this.$nextTick(() => this.$refs.menuButton?.focus());
    },
    trapMenuFocus(event) {
      const controls = this.$refs.drawer?.querySelectorAll('a[href], button:not([disabled])');
      if (!controls?.length) return;
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    },
    isAuthPage() {
      // P?ginas donde no necesitamos verificar la sesi?n
      const authRoutes = ['/login', '/google-callback'];
      // Verificar que la ruta est? disponible
      return this.$route && this.$route.path && authRoutes.includes(this.$route.path);
    },
    async checkUserSession() {
      console.log('Navbar: Verificando sesi?n para ruta:', this.$route.path);
      
      try {
        const user = await AuthService.getCurrentUser();
        this.currentUser = user;
        if (user) this.loadNotificationCount();
        console.log('Usuario actual en navbar:', user);
      } catch (error) {
        console.error('Error verificando sesi?n:', error);
        this.currentUser = null;
        this.notificationCount = 0;
      }
    },
    async loadNotificationCount() {
      if (!this.currentUser) return;
      try {
        const list = await NotificationService.getMisNotificaciones();
        const todas = Array.isArray(list) ? list : [];
        if (AuthService.isAdmin(this.currentUser)) {
          this.notificationCount = todas.filter(
            n => !n.leida && !n.resuelta && (
              n.tipo === 'CALIFICAR_TAREA' ||
              n.tipo === 'CALIFICAR_PROYECTO_LOTE' ||
              n.tipo === 'RETRASO_TAREA'
            )
          ).length;
        } else {
          this.notificationCount = todas.filter(
            n => !n.leida && (
              n.tipo === 'CALIFICACION_RECIBIDA' ||
              n.tipo === 'TAREA_CALIFICADA' ||
              n.tipo === 'PROYECTO_CALIFICADO' ||
              n.tipo === 'RETRASO_TAREA' ||
              n.tipo === 'RECORDATORIO_TAREA' ||
              n.tipo === 'TAREA_ASIGNADA' ||
              n.tipo === 'ASIGNACION_RETIRADA')
          ).length;
          const pending = await NotificationService.tareasPendientesPreferencias().catch(() => []);
          this.notificationCount += pending.length;
        }
      } catch (error) {
        console.error('Error cargando cantidad de notificaciones:', error);
        this.notificationCount = 0;
      }
    },
    openNotifications() {
      if (this.profileIncomplete) {
        this.showProfileAccessMessage();
        return;
      }
      if (this.$refs.adminNotifications) {
        this.$refs.adminNotifications.show();
      }
    },
    async handleLogout() {
      try {
        await AuthService.logout();
        this.currentUser = null;
        this.$router.push('/login');
      } catch (error) {
        console.error('Error al cerrar sesión:', error);
        // Limpiar sesi?n local y redirigir de todas formas
        this.currentUser = null;
        this.$router.push('/login');
      }
    }
  }
}
</script>

<style scoped>
.menu-trigger { display: inline-flex; align-items: center; justify-content: center; width: 42px; height: 42px; margin-right: 0.75rem; border: 1px solid rgba(255,255,255,.24); border-radius: 10px; background: rgba(255,255,255,.08); color: #fff; font-size: 1.6rem; line-height: 1; }
.menu-trigger:hover { background: rgba(255,255,255,.16); }
.menu-trigger:focus-visible, .drawer-close:focus-visible, .drawer-links a:focus-visible { outline: 3px solid #78aaff; outline-offset: 2px; }
.drawer-layer { position: fixed; inset: 0; z-index: 1100; }
.drawer-backdrop { position: absolute; inset: 0; background: rgba(7, 19, 33, .58); }
.navigation-drawer { position: absolute; inset: 0 auto 0 0; width: min(340px, 88vw); padding: 28px 20px; background: #fff; box-shadow: 10px 0 35px rgba(8, 25, 45, .2); overflow-y: auto; }
.drawer-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; padding: 4px 8px 26px; border-bottom: 1px solid #e5edf4; }
.drawer-kicker { color: #11835e; font-size: .7rem; font-weight: 800; letter-spacing: .12em; }
.drawer-header h2 { margin: 7px 0 0; color: #142b43; font-size: 1.35rem; font-weight: 700; }
.drawer-close { width: 36px; height: 36px; border: 0; border-radius: 9px; background: #f0f5f8; color: #425a70; }
.drawer-close:hover { background: #e5edf4; }
.drawer-links { display: flex; flex-direction: column; gap: 5px; padding-top: 18px; }
.drawer-links a { display: flex; align-items: center; gap: 13px; padding: 12px; border-radius: 9px; color: #304b65; text-decoration: none; font-weight: 600; }
.drawer-links a > i:first-child { color: #177cbd; font-size: 1.1rem; }
.drawer-links a:hover, .drawer-links a.router-link-active { color: #075fc7; background: #edf5ff; }
.drawer-arrow { margin-left: auto; color: #91a5b5; font-size: .8rem; }
.drawer-section { margin: 18px 12px 6px; color: #8494a4; font-size: .68rem; font-weight: 800; letter-spacing: .11em; }
/* Misma base que el panel izquierdo del login (var(--primary) + velos de color) */
.custom-navbar {
  position: relative;
  overflow: hidden;
  background: var(--primary);
  padding: 1rem 2rem;
  box-shadow: 0 1px 3px oklch(0 0 0 / 0.12);
  border-bottom: 1px solid color-mix(in oklch, var(--foreground) 12%, transparent);
}

.custom-navbar-gradient {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 30% 50%, oklch(0.55 0.18 255 / 0.35), transparent 70%),
    radial-gradient(circle at 70% 80%, oklch(0.62 0.2 160 / 0.28), transparent 60%);
  pointer-events: none;
}

.custom-navbar-inner {
  position: relative;
  z-index: 1;
}

.navbar-left-section {
  display: flex;
  align-items: center;
  flex: 1;
}

.navbar-brand-container {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 2;
}

.navbar-brand-text {
  color: white;
  font-size: 1.5rem;
  font-weight: 700;
  text-decoration: none;
}

.navbar-right-section {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex: 1;
  gap: 1rem;
}

.nav-link-icon {
  text-decoration: none;
  color: inherit;
  display: flex;
  align-items: center;
}

.nav-link-icon:hover {
  text-decoration: none;
  color: inherit;
}

.reports-link {
  color: white;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  padding: 0.45rem 0.8rem;
  border-radius: 0.5rem;
  border: 1px solid rgba(255, 255, 255, 0.28);
  background: rgba(255, 255, 255, 0.08);
  font-weight: 600;
  font-size: 0.9rem;
  transition: background-color 0.2s ease, transform 0.2s ease;
}

.reports-link:hover {
  color: white;
  text-decoration: none;
  background: rgba(255, 255, 255, 0.16);
  transform: translateY(-1px);
}

.notification-wrapper {
  position: relative;
  display: inline-flex;
  align-items: center;
  cursor: pointer;
}

.notification-badge {
  position: absolute;
  top: -2px;
  right: -6px;
  min-width: 1.1rem;
  height: 1.1rem;
  padding: 0 0.25rem;
  font-size: 0.65rem;
  font-weight: 700;
  line-height: 1.1rem;
  color: white;
  background: #dc3545;
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.notification-badge-zero {
  background: rgba(255, 255, 255, 0.35);
  border-color: rgba(255, 255, 255, 0.5);
}

.home-icon, .notification-icon {
  color: white;
  font-size: 1.3rem;
  cursor: pointer;
  padding: 0.5rem;
  border-radius: 0.5rem;
  transition: background-color 0.3s;
}

.home-icon:hover, .notification-icon:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

.notification-wrapper:hover .notification-icon {
  background-color: rgba(255, 255, 255, 0.1);
}

.user-info {
  display: flex;
  align-items: center;
}

.user-profile-link {
  text-decoration: none;
  color: inherit;
  transition: all 0.3s ease;
}

.user-profile-link:hover {
  text-decoration: none;
  color: inherit;
  transform: translateY(-1px);
}

.user-name {
  color: white;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
  padding: 0.5rem;
  border-radius: 0.5rem;
  transition: background-color 0.3s;
}

.user-name:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

.role-badge {
  background: linear-gradient(135deg, #17a2b8 0%, #138496 100%);
  color: white;
  padding: 0.25rem 0.75rem;
  border-radius: 1rem;
  font-size: 0.8rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.logout-section {
  display: flex;
  align-items: center;
}

.logout-link {
  display: flex;
  align-items: center;
  background: rgba(220, 53, 69, 0.1);
  border: 1px solid rgba(220, 53, 69, 0.3);
  color: #ff6b6b !important;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  text-decoration: none;
  transition: all 0.3s ease;
}

.logout-link:hover {
  background: rgba(220, 53, 69, 0.2) !important;
  border-color: rgba(220, 53, 69, 0.5);
  color: #ff8787 !important;
  transform: translateY(-1px);
  text-decoration: none;
}

.btn-link {
  text-decoration: none;
  padding: 0.5rem;
  border-radius: 0.5rem;
  transition: background-color 0.3s;
}

.btn-link:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

/* Responsive adjustments */
@media (max-width: 991.98px) {
  .custom-navbar {
    padding: 1rem;
  }
  
  .navbar-brand-text {
    font-size: 1.3rem;
  }
  
  .navbar-left-section {
    flex: 0.8;
  }
  
  .navbar-brand-container {
    flex: 1.5;
  }
  
  .navbar-right-section {
    flex: 0.8;
  }
}

@media (max-width: 767.98px) {
  .navbar-left-section {
    flex-direction: row;
    align-items: center;
    gap: 0;
  }
  
  .navbar-brand-container {
    margin-bottom: 0;
  }
  
  .navbar-brand-text {
    font-size: 1.1rem;
  }
  
  .navbar-right-section {
    flex-direction: column;
    align-items: flex-end;
    gap: 0.5rem;
  }
  
  .user-info {
    margin-bottom: 0.5rem;
  }
  
  .user-name {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.25rem;
  }
  .navbar-logo { height: 52px; max-width: 30vw; }
  .home-icon { margin-right: 0 !important; }
  .menu-trigger { margin-right: .2rem; }
}
.navbar-logo {
  height: 80px;
  width: auto;
  max-width: min(90vw, 320px);
  object-fit: contain;
  display: block;
}
.profile-access-alert {
  position: fixed;
  top: 92px;
  left: 50%;
  z-index: 1200;
  width: min(560px, calc(100vw - 2rem));
  margin: 0;
  transform: translateX(-50%);
  box-shadow: 0 8px 24px rgba(20, 43, 67, .18);
}
@media (max-width: 767.98px) {
  .navbar-logo { height: 52px; max-width: 30vw; }
}
</style>
