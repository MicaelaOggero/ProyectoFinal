<template>
  <form class="invite-card" :aria-busy="busy" aria-labelledby="invite-developer-title" @submit.prevent="invite">
    <div class="invite-layout">
      <div class="invite-intro">
        <span class="invite-icon" aria-hidden="true"><i class="bi bi-person-plus"></i></span>
        <div>
          <h2 id="invite-developer-title">Sumá una persona al equipo</h2>
          <p>Invitá a un desarrollador a formar parte de tu empresa.</p>
        </div>
      </div>
      <div class="invite-controls">
        <div class="invite-email">
          <label for="invite-developer-email">Correo del desarrollador</label>
          <div class="invite-input-wrap">
            <i class="bi bi-envelope" aria-hidden="true"></i>
            <input id="invite-developer-email" v-model.trim="email" type="email" autocomplete="email" placeholder="nombre@empresa.com" :disabled="busy" required>
          </div>
        </div>
        <button type="submit" class="invite-submit" :disabled="busy">
          <span v-if="busy" class="spinner-border spinner-border-sm" aria-hidden="true"></span>
          <i v-else class="bi bi-send" aria-hidden="true"></i>
          {{ busy ? 'Enviando…' : 'Enviar invitación' }}
        </button>
      </div>
    </div>
    <p v-if="error" class="invite-feedback feedback-error" role="alert"><i class="bi bi-exclamation-circle" aria-hidden="true"></i>{{ error }}</p>
    <p v-if="sent" class="invite-feedback feedback-success" role="status"><i class="bi bi-check-circle" aria-hidden="true"></i>Invitación enviada. La persona recibirá un correo para unirse al equipo.</p>
    <div v-if="inviteLink" class="invite-link-panel" role="status">
      <p><i class="bi bi-link-45deg" aria-hidden="true"></i>Compartí este enlace con la persona invitada. Vence en 48 horas.</p>
      <label for="developer-invite-link" class="visually-hidden">Enlace de invitación</label>
      <input id="developer-invite-link" :value="inviteLink" readonly @focus="$event.target.select()">
    </div>
  </form>
</template>

<script>
import CompanyService from '@/services/company.service.js';
export default {
  name: 'InvitarDesarrollador',
  data: () => ({ email: '', error: '', sent: false, inviteLink: '', busy: false }),
  methods: {
    async invite() {
      if (this.busy) return;
      this.busy = true; this.error = ''; this.sent = false; this.inviteLink = '';
      try { const result = await CompanyService.inviteDeveloper(this.email); this.email = ''; this.sent = result.metodo === 'correo'; this.inviteLink = result.enlace || ''; }
      catch (error) { this.error = error.response?.data?.error || 'No se pudo enviar la invitación.'; }
      finally { this.busy = false; }
    }
  }
};
</script>

<style scoped>
.invite-card { margin: 0 0 24px; padding: 24px; background: #fff; border: 1px solid #dfe7f0; border-radius: 16px; box-shadow: 0 3px 12px rgba(24, 48, 75, .025); }
.invite-layout { display: grid; grid-template-columns: minmax(280px, 1fr) minmax(420px, 1.2fr); align-items: center; gap: 28px; }
.invite-intro { display: flex; align-items: center; gap: 14px; min-width: 0; }
.invite-icon { display: flex; align-items: center; justify-content: center; flex: 0 0 48px; height: 48px; border-radius: 14px; background: #eaf3ff; color: #367ac0; font-size: 1.45rem; }
.invite-intro h2 { margin: 0 0 6px; color: #1d354d; font-size: 1rem; font-weight: 650; line-height: 1.4; }
.invite-intro p { margin: 0; color: #6b7f93; font-size: .81rem; line-height: 1.6; }
.invite-controls { display: flex; gap: 10px; align-items: flex-end; min-width: 0; }
.invite-email { flex: 1; min-width: 0; }
.invite-email label { display: block; margin-bottom: 7px; color: #536b81; font-size: .74rem; font-weight: 600; }
.invite-input-wrap { position: relative; }
.invite-input-wrap > i { position: absolute; top: 50%; left: 13px; transform: translateY(-50%); color: #8294a6; pointer-events: none; }
.invite-input-wrap input, .invite-link-panel input { width: 100%; box-sizing: border-box; height: 44px; padding: 10px 12px 10px 39px; border: 1px solid #dce5ef; border-radius: 9px; background: #fbfcfe; color: #243b52; font: inherit; font-size: .83rem; transition: border-color .15s, box-shadow .15s; }
.invite-input-wrap input::placeholder { color: #8999a9; }
.invite-input-wrap input:focus, .invite-link-panel input:focus { outline: none; border-color: #76a8db; box-shadow: 0 0 0 3px #eaf2fc; background: #fff; }
.invite-submit { display: inline-flex; align-items: center; justify-content: center; gap: 9px; flex: 0 0 auto; width: auto; min-height: 44px; margin: 0; padding: 10px 17px; border: 1px solid #236caa; border-radius: 9px; background: #236caa; color: #fff; font: inherit; font-size: .81rem; font-weight: 600; line-height: 1.4; white-space: nowrap; cursor: pointer; transition: background .15s; }
.invite-submit:hover:not(:disabled) { background: #195b93; border-color: #195b93; }
.invite-submit:focus-visible { outline: 3px solid #9fc6ed; outline-offset: 3px; }
.invite-submit:disabled { opacity: .65; cursor: wait; }.invite-email input:disabled { opacity: .7; }
.invite-feedback { display: flex; align-items: flex-start; gap: 9px; padding: 12px 14px; margin: 18px 0 0; border-radius: 9px; font-size: .8rem; line-height: 1.6; overflow-wrap: anywhere; }
.feedback-error { color: #a7473d; background: #fff1ef; }.feedback-success { color: #267455; background: #eaf6ef; }
.invite-link-panel { margin-top: 18px; padding: 14px; border: 1px solid #dce9f5; border-radius: 10px; background: #f4f8fd; }.invite-link-panel p { margin: 0 0 10px; font-size: .8rem; color: #4f6e8b; line-height: 1.6; }.invite-link-panel p i { margin-right: 6px; }.invite-link-panel input { padding-left: 12px; background: #fff; }
@media (max-width: 1000px) { .invite-layout { grid-template-columns: 1fr; gap: 20px; } }
@media (max-width: 540px) { .invite-card { padding: 18px; border-radius: 12px; }.invite-controls { flex-direction: column; align-items: stretch; gap: 12px; }.invite-submit { width: 100%; }.invite-icon { flex-basis: 42px; height: 42px; border-radius: 12px; }.invite-intro { align-items: flex-start; gap: 12px; } }
</style>
