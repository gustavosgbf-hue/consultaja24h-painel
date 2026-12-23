/* ConsultaJá24h — Preferências de notificações do médico.
 * Web Push por dispositivo e canais de novas consultas por conta.
 * Nunca exibe relato clínico em canais externos.
 * A demo ativa data-cj-theme-storage=off e nunca pede permissão nem registra SW.
 */
(function () {
  'use strict';
  if (window.__cjDoctorNotify) return;
  window.__cjDoctorNotify = true;
  const byId = id => document.getElementById(id);
  const DEMO = document.documentElement.getAttribute('data-cj-theme-storage') === 'off';
  const state = { enabled: false, busy: false, sub: null, loaded: false };
  let trigger, popup, status, master, dot;
  // Estado de conta separado da inscrição Web Push deste dispositivo.
  // Uma resposta antiga nunca se aplica a outra sessão do navegador.
  const channels = { epoch: 0, busy: false, value: null, codeSent: false };
  let channelsUi;
  function channelsMessage(message, error, success) {
    if (!channelsUi) return;
    channelsUi.status.textContent = message;
    channelsUi.status.classList.toggle('is-error', !!error);
    channelsUi.status.classList.toggle('is-success', !!success);
  }
  function channelsReady(data) {
    return !!(data?.ok && typeof data.email === 'boolean' && typeof data.whatsapp === 'boolean'
      && typeof data.whatsapp_disponivel === 'boolean' && typeof data.whatsapp_verificado === 'boolean'
      && typeof data.preferencias_disponiveis === 'boolean');
  }
  function channelsApply() {
    if (!channelsUi) return;
    const { email, whatsapp, hint, retry } = channelsUi;
    const value = channels.value;
    email.checked = !!value?.email;
    whatsapp.checked = !!value?.whatsapp;
    email.disabled = channels.busy || !value?.preferencias_disponiveis;
    // Even if the provider or verification stops working, allow opt-out.
    whatsapp.disabled = channels.busy || !value?.preferencias_disponiveis || (!value.whatsapp &&
      (!value.whatsapp_disponivel || !value.whatsapp_verificado));
    retry.hidden = channels.busy || !!value;
    channelsUi.verifyWrap.hidden = DEMO || !value?.preferencias_disponiveis || !value?.whatsapp_verificacao_disponivel || !!value?.whatsapp_verificado;
    channelsUi.verifySend.disabled = channels.busy;
    channelsUi.verifySend.textContent = channels.codeSent ? 'Reenviar código' : 'Verificar número';
    channelsUi.codeWrap.hidden = !channels.codeSent;
    channelsUi.codeInput.disabled = channels.busy;
    channelsUi.codeConfirm.disabled = channels.busy || !/^\d{6}$/.test(channelsUi.codeInput.value);
    if (DEMO) {
      hint.textContent = 'Disponível apenas no painel autenticado.';
    } else if (!value) {
      hint.textContent = channels.busy ? 'Verificando disponibilidade…' : 'Disponibilidade não confirmada.';
    } else if (!value.preferencias_disponiveis) {
      hint.textContent = 'Preferências deste canal ainda indisponíveis.';
    } else if (!value.whatsapp_disponivel) {
      hint.textContent = 'Canal indisponível no momento. Você pode desativar o aviso, se já estiver ativo.';
    } else if (!value.whatsapp_verificado) {
      hint.textContent = 'É necessário ter um número verificado no cadastro.';
    } else {
      const mask = typeof value.telefone_mascarado === 'string' ? value.telefone_mascarado.slice(0, 48) : '';
      hint.textContent = mask ? 'Avisos no número ' + mask + '.' : 'Receba avisos no número verificado.';
    }
  }
  function channelsReset() {
    ++channels.epoch;
    channels.busy = false;
    channels.value = null;
    channels.codeSent = false;
    if (channelsUi) channelsUi.codeInput.value = '';
    channelsApply();
    channelsMessage('');
  }
  function channelsApi(data) {
    if (DEMO || typeof window.cjMedicoNotificationChannelsApi !== 'function')
      return Promise.reject(new Error('inactive'));
    return window.cjMedicoNotificationChannelsApi(data);
  }
  async function channelsLoad() {
    if (!channelsUi || channels.busy) return;
    const epoch = ++channels.epoch;
    if (DEMO) { channelsApply(); channelsMessage('Entre no painel para alterar esses avisos.'); channelsUi.retry.hidden = true; return; }
    channels.busy = true;
    channels.value = null;
    channelsApply();
    channelsMessage('Carregando preferências…');
    try {
      const result = await channelsApi();
      if (epoch !== channels.epoch) return;
      if (!channelsReady(result)) throw new Error('unavailable');
      channels.value = result;
      if (result.whatsapp_verificado) {
        channels.codeSent = false;
        channelsUi.codeInput.value = '';
      }
      channelsMessage(result.preferencias_disponiveis ? '' : 'Preferências de e-mail e WhatsApp ainda indisponíveis.');
    } catch (_) {
      if (epoch !== channels.epoch) return;
      channelsMessage('Não foi possível carregar as preferências. Os avisos anteriores não foram alterados.', true);
    } finally {
      if (epoch === channels.epoch) { channels.busy = false; channelsApply(); }
    }
  }
  async function channelsSave(channel, enabled) {
    if (!channelsUi || !channels.value?.preferencias_disponiveis || channels.busy) { channelsApply(); return; }
    const previous = channels.value;
    if (channel === 'whatsapp' && enabled &&
        (!previous.whatsapp_disponivel || !previous.whatsapp_verificado)) { channelsApply(); return; }
    if (enabled === previous[channel]) { channelsApply(); return; }
    const data = { email: previous.email, whatsapp: previous.whatsapp, [channel]: enabled };
    if (channel === 'whatsapp' && enabled) data.whatsapp_consentimento = true;
    const epoch = ++channels.epoch;
    channels.busy = true;
    // Keep last confirmed server values visible until the save is acknowledged.
    channelsApply();
    channelsMessage('Salvando…');
    try {
      const result = await channelsApi(data);
      if (epoch !== channels.epoch) return;
      if (!channelsReady(result)) throw new Error('save failed');
      channels.value = result;
      channelsMessage('Preferências salvas.', false, true);
    } catch (_) {
      if (epoch !== channels.epoch) return;
      // A timeout may happen after the server wrote the preferences.
      // Re-read before allowing more changes; never claim a failed save succeeded.
      channels.value = null;
      channelsMessage('Não foi possível confirmar a alteração. Consulte as preferências novamente.', true);
    } finally {
      if (epoch === channels.epoch) { channels.busy = false; channelsApply(); }
    }
  }
  async function channelsVerify(action) {
    if (!channelsUi || channels.busy || !channels.value?.preferencias_disponiveis ||
        !channels.value.whatsapp_verificacao_disponivel || channels.value.whatsapp_verificado ||
        typeof window.cjMedicoNotificationVerificationApi !== 'function') return;
    const sending = action === 'verificar';
    const code = channelsUi.codeInput.value;
    if (!sending && (!channels.codeSent || !/^\d{6}$/.test(code))) return;
    const epoch = ++channels.epoch;
    channels.busy = true;
    channelsApply();
    channelsMessage(sending ? 'Solicitando código…' : 'Verificando código…');
    try {
      const result = await window.cjMedicoNotificationVerificationApi(action,
        sending ? { consentimento: true } : { codigo: code });
      if (epoch !== channels.epoch) return;
      if (sending) {
        if (!result?.ok) throw new Error('send failed');
        channels.codeSent = true;
        channelsUi.codeInput.value = '';
        const mask = typeof result.telefone_mascarado === 'string' ? result.telefone_mascarado.slice(0, 48) : '';
        channelsMessage(mask ? 'Código solicitado para ' + mask + '.' : 'Código solicitado ao WhatsApp cadastrado.', false, true);
      } else {
        if (!channelsReady(result) || !result.whatsapp_verificado) throw new Error('confirmation failed');
        channels.value = result;
        channels.codeSent = false;
        channelsUi.codeInput.value = '';
        channelsMessage('Número verificado. Ative o WhatsApp se desejar receber avisos.', false, true);
      }
    } catch (_) {
      if (epoch !== channels.epoch) return;
      channelsMessage(sending
        ? 'Não foi possível confirmar o envio do código. Aguarde antes de solicitar outro.'
        : 'Não foi possível confirmar o código. Confira os dígitos ou solicite outro código.', true);
      if (!sending) channelsUi.codeInput.value = '';
    } finally {
      if (epoch === channels.epoch) { channels.busy = false; channelsApply(); }
    }
  }
  function channelsInit() {
    const section = byId('cj-notify-channels');
    if (!section) return; // Existing demo markup remains compatible.
    const ui = { email: byId('cj-notify-email'), whatsapp: byId('cj-notify-whatsapp'),
      hint: byId('cj-notify-whatsapp-hint'), status: byId('cj-notify-channels-status'),
      retry: byId('cj-notify-channels-retry'), verifyWrap: byId('cj-notify-verify-wrap'),
      verifySend: byId('cj-notify-verify-send'), codeWrap: byId('cj-notify-verify-code-wrap'),
      codeInput: byId('cj-notify-verify-code'), codeConfirm: byId('cj-notify-verify-confirm') };
    if (Object.values(ui).some(x => !x)) return;
    channelsUi = ui;
    channelsApply();
    ui.email.addEventListener('change', () => channelsSave('email', ui.email.checked));
    ui.whatsapp.addEventListener('change', () => channelsSave('whatsapp', ui.whatsapp.checked));
    ui.retry.addEventListener('click', channelsLoad);
    ui.verifySend.addEventListener('click', () => channelsVerify('verificar'));
    ui.codeConfirm.addEventListener('click', () => channelsVerify('confirmar'));
    ui.codeInput.addEventListener('input', () => {
      ui.codeInput.value = ui.codeInput.value.replace(/[^0-9]/g, '').slice(0, 6);
      channelsApply();
    });
    ui.codeInput.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); channelsVerify('confirmar'); }
    });
  }
  function api(path, body) {
    if (DEMO) return Promise.resolve({ ok: true, ativo: !!body?.mensagens, mensagens: !!body?.mensagens });
    if (typeof window.cjMedicoPushApi !== 'function') return Promise.reject(new Error('API não carregada'));
    return window.cjMedicoPushApi(path, body || {});
  }
  function mensagem(texto, erro, sucesso) {
    status.textContent = texto;
    status.classList.toggle('is-error', !!erro);
    status.classList.toggle('is-success', !!sucesso);
  }
  function aplicar() {
    master.checked = state.enabled;
    master.disabled = state.busy;
    dot.hidden = !state.enabled;
    if (!state.busy && !status.classList.contains('is-error')) {
      if (state.enabled) mensagem('Ativadas neste dispositivo.', false, true);
      else mensagem('Notificações desativadas.', false, false);
    }
  }
  function suportado() {
    return !!(window.isSecureContext && 'serviceWorker' in navigator &&
      'PushManager' in window && 'Notification' in window);
  }
  function iphoneSemPwa() {
    const ios = /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone = !!(window.navigator.standalone ||
      window.matchMedia?.('(display-mode: standalone)').matches);
    return ios && !standalone;
  }
  function keyBytes(key) {
    const value = (key + '='.repeat((4 - key.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/');
    const raw = atob(value), out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  async function subscription(existingOnly) {
    const reg = existingOnly
      ? await navigator.serviceWorker.getRegistration('/')
      : await navigator.serviceWorker.register('/push-sw.js', { scope: '/', updateViaCache: 'none' });
    if (!reg) return null;
    const active = existingOnly ? reg : await navigator.serviceWorker.ready;
    let sub = await active.pushManager.getSubscription();
    if (!sub && !existingOnly) {
      const key = await (typeof window.cjMedicoPushPublicKey === 'function'
        ? window.cjMedicoPushPublicKey() : Promise.resolve(null));
      if (!key?.ok || !key.publicKey) throw new Error('Serviço de notificações indisponível no servidor.');
      sub = await active.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key.publicKey) });
    }
    return sub;
  }
  async function estadoInicial() {
    if (state.loaded || DEMO || !suportado() || Notification.permission !== 'granted') return;
    state.loaded = true;
    try {
      const sub = await subscription(true);
      if (!sub) return;
      state.sub = sub;
      const r = await api('/api/web-push/medico/estado', { endpoint: sub.endpoint });
      if (r.ok) {
        state.enabled = !!r.mensagens;
        if (!state.enabled) {
          // Aparelho compartilhado: inscrição antiga pode pertencer a outro médico.
          // Ela não pode continuar recebendo mensagens após a troca de conta.
          await sub.unsubscribe().catch(() => {});
          state.sub = null;
        }
        aplicar();
      }
    } catch (_) { state.loaded = false; }
  }
  async function salvar() {
    if (!state.sub) throw new Error('Dispositivo ainda não registrado.');
    const r = await api('/api/web-push/medico/preferencias', {
      subscription: state.sub.toJSON(), mensagens: state.enabled
    });
    if (!r?.ok) throw new Error(r?.error || 'Não foi possível salvar as preferências.');
  }
  async function ativar() {
    if (DEMO) { state.enabled = true; aplicar(); return; }
    if (iphoneSemPwa()) throw new Error('No iPhone, abra este painel pelo ícone da Tela de Início: Safari → Compartilhar → Adicionar à Tela de Início.');
    if (!suportado()) throw new Error('Este navegador não oferece notificações web. Use Chrome no Android ou instale o painel na Tela de Início do iPhone.');
    if (Notification.permission === 'denied') throw new Error('Permissão bloqueada. Ative as notificações deste site nas configurações do dispositivo.');
    // O pedido de permissão é iniciado diretamente no clique do usuário (regra do iOS).
    const permissaoPendente = Notification.permission === 'default'
      ? Notification.requestPermission() : Promise.resolve(Notification.permission);
    const permissao = await permissaoPendente;
    if (permissao !== 'granted') throw new Error('Permissão não concedida. As notificações permanecem desativadas.');
    state.sub = await subscription(false);
    if (!state.sub) throw new Error('Não foi possível registrar este dispositivo.');
    state.enabled = true;
    await salvar();
  }
  async function alterarMaster(on) {
    if (state.busy) return;
    const before = { enabled: state.enabled };
    state.busy = true; aplicar(); mensagem(on ? 'Ativando…' : 'Desativando…');
    try {
      if (on) await ativar();
      else {
        state.enabled = false;
        if (!DEMO && !state.sub && suportado() && Notification.permission === 'granted')
          state.sub = await subscription(true);
        if (!DEMO && state.sub) await salvar();
      }
      mensagem(on ? 'Notificações ativadas neste dispositivo.' : 'Notificações desativadas.', false, on);
    } catch (e) {
      Object.assign(state, before);
      mensagem(e?.message || 'Não foi possível alterar as notificações.', true);
    } finally {
      state.busy = false; aplicar();
    }
  }
  function fechar() {
    popup.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
  }
  function abrir() {
    window.cjFecharMenuStatus?.(false);
    popup.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    if (DEMO) mensagem('Notificações desativadas.');
    else if (iphoneSemPwa()) mensagem('iPhone: adicione o painel à Tela de Início e abra pelo ícone para ativar os avisos.');
    else if (!suportado()) mensagem('Notificações indisponíveis neste navegador.', true);
    else if (Notification.permission === 'denied') mensagem('Notificações bloqueadas nas configurações do navegador.', true);
    estadoInicial();
    channelsLoad();
  }
  // Restaura o indicador verde após login, sem pedir permissão ou enviar push.
  window.cjMedicoPushRestore = function () {
    state.loaded = false;
    channelsReset();
    if (trigger) estadoInicial();
  };
  // Ao sair da conta, revoga a permissão de entrega daquele endpoint local;
  // sem mexer em outros dispositivos do mesmo profissional.
  window.cjMedicoPushOnLogout = function (sessaoExpirada) {
    if (!sessaoExpirada && !DEMO && state.sub && typeof window.cjMedicoPushApi === 'function') {
      // Inicia enquanto o JWT ainda existe (logout limpa localStorage em seguida).
      window.cjMedicoPushApi('/api/web-push/medico/preferencias', {
        subscription: state.sub.toJSON(), mensagens: false
      }).catch(function () {});
    }
    if (!DEMO && 'serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration('/').then(function (reg) {
        return reg?.pushManager?.getSubscription();
      }).then(function (sub) { if (sub) sub.unsubscribe(); }).catch(function () {});
    }
    state.enabled = false; state.sub = null; state.loaded = false; state.busy = false;
    channelsReset(); // Account preferences survive logout; local cache does not.
    if (trigger && popup) { popup.hidden = true; trigger.setAttribute('aria-expanded', 'false'); aplicar(); }
  };
  function iniciar() {
    trigger = byId('cj-notify-trigger'); popup = byId('cj-notify-pop');
    status = byId('cj-notify-status'); master = byId('cj-notify-enabled');
    dot = byId('cj-notify-live-dot');
    if (!trigger || !popup || !status || !master || !dot) return;
    aplicar();
    channelsInit();
    trigger.addEventListener('click', e => {
      e.stopPropagation(); if (popup.hidden) abrir(); else fechar();
    });
    byId('cj-notify-close').addEventListener('click', () => { fechar(); trigger.focus(); });
    document.addEventListener('click', e => { if (!popup.hidden && !byId('cj-notify-wrap').contains(e.target)) fechar(); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !popup.hidden) { fechar(); trigger.focus(); }
    });
    master.addEventListener('change', () => alterarMaster(master.checked));
    // Se outro médico entrou neste navegador, releia o vínculo do dispositivo.
    window.addEventListener('pageshow', () => { state.loaded = false; });
    // A restauração da sessão pode ocorrer antes do nosso script defer;
    // ler apenas a inscrição previamente concedida não solicita permissão.
    if (document.body.classList.contains('app-autenticado')) estadoInicial();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar, { once: true });
  else iniciar();
})();
