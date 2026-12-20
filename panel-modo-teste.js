/* Ambiente de Testes (somente conta administradora; autorização validada no backend).
   Pacientes fictícios vivem em tabelas próprias da API e usam IDs negativos, por isso
   reaproveitam exatamente as telas reais (chat, anamnese, Memed de homologação, encerramento)
   sem aparecer na fila, nos indicadores ou em qualquer automação. */
(function () {
  'use strict';
  if (window.__cjModoTeste) return;
  window.__cjModoTeste = true;

  var lista = [];
  var estado = null;
  var carregando = false;

  function toast(msg, tipo) { try { mostrarToast(msg, tipo || 'info'); } catch (_) {} }
  function esc(v) { try { return escHtml(v); } catch (_) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); } }
  function api(caminho, opts) { return apiFetch('/api/admin/modo-teste' + caminho, opts || {}); }
  function ehAdmin() { try { return isAdminAtual(); } catch (_) { return false; } }

  function estilo() {
    if (document.getElementById('cj-modo-teste-style')) return;
    var s = document.createElement('style');
    s.id = 'cj-modo-teste-style';
    s.textContent = [
      '#modal-modo-teste .modal{max-width:760px;width:calc(100% - 24px);max-height:calc(100vh - 40px);overflow:auto}',
      '.mt-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
      '.mt-grid .full{grid-column:1/-1}',
      '@media(max-width:640px){.mt-grid{grid-template-columns:1fr}}',
      '.mt-form textarea{min-height:70px;resize:vertical}',
      '.mt-linha{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}',
      '.mt-btn{border:1px solid rgba(127,127,127,.28);background:transparent;color:inherit;border-radius:9px;padding:7px 11px;font:inherit;font-size:.78rem;cursor:pointer}',
      '.mt-btn:hover{border-color:rgba(98,197,138,.7)}',
      '.mt-btn.pri{background:linear-gradient(135deg,#b4e05a,#5ee0a0);color:#06140c;border:0;font-weight:700}',
      '.mt-btn.perigo{color:#e5484d;border-color:rgba(229,72,77,.4)}',
      '.mt-btn:disabled{opacity:.5;cursor:default}',
      '.mt-sec{margin-top:18px;font-size:.72rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;opacity:.6}',
      '.mt-item{border:1px solid rgba(127,127,127,.2);border-radius:12px;padding:11px 12px;margin-top:8px}',
      '.mt-item-top{display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap}',
      '.mt-nome{font-weight:700;font-size:.9rem}',
      '.mt-meta{font-size:.74rem;opacity:.65;margin-top:2px}',
      '.mt-status{font-size:.68rem;padding:3px 8px;border-radius:99px;border:1px solid rgba(127,127,127,.3)}',
      '.mt-status.assumido{border-color:rgba(98,197,138,.6);color:#3fb37a}',
      '.mt-status.encerrado{opacity:.6}',
      '.mt-aviso{font-size:.74rem;line-height:1.45;opacity:.72;margin-top:6px}',
      '.atend-tag.cj-teste-tag{opacity:.55;font-size:.62rem;letter-spacing:.04em}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function garantirModal() {
    estilo();
    var m = document.getElementById('modal-modo-teste');
    if (m) return m;
    m = document.createElement('div');
    m.className = 'modal-overlay';
    m.id = 'modal-modo-teste';
    m.addEventListener('click', function (e) { if (e.target === m) fecharModoTeste(); });
    m.innerHTML =
      '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="mt-titulo">' +
        '<div class="modal-title" id="mt-titulo">Ambiente de Testes</div>' +
        '<div class="modal-sub">Pacientes fictícios para demonstrar e testar a plataforma. Ficam fora da fila dos médicos, dos indicadores, das cobranças, das campanhas e das notificações. A Memed abre em homologação (receitas sem validade).</div>' +
        '<div class="mt-linha" style="justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">' +
          '<span class="mt-aviso" style="margin:0">Especialistas V4: simulação isolada. Teste a consulta clínica com pacientes fictícios abaixo.</span>' +
          '<button type="button" class="mt-btn pri" id="mt-proto-esp">Abrir especialistas V4</button>' +
        '</div>' +
        '<div class="mt-form mt-grid">' +
          '<div class="modal-field full"><label for="mt-nome">Nome do paciente fictício</label><input class="modal-input" id="mt-nome" maxlength="160" autocomplete="off"></div>' +
          '<div class="modal-field"><label for="mt-cpf">CPF</label><input class="modal-input" id="mt-cpf" inputmode="numeric" maxlength="14" autocomplete="off"></div>' +
          '<div class="modal-field"><label for="mt-nasc">Nascimento</label><input class="modal-input" id="mt-nasc" type="date"></div>' +
          '<div class="modal-field"><label for="mt-sexo">Sexo</label><select class="modal-input" id="mt-sexo"><option value="">Selecione</option><option>Feminino</option><option>Masculino</option></select></div>' +
          '<div class="modal-field"><label for="mt-tipo">Modalidade</label><select class="modal-input" id="mt-tipo"><option value="chat">Chat</option><option value="video">Vídeo</option></select></div>' +
          '<div class="modal-field full"><label for="mt-queixa">Queixa clínica</label><textarea class="modal-input" id="mt-queixa" maxlength="4000"></textarea></div>' +
          '<div class="modal-field full"><label for="mt-inicio">O paciente começa</label><select class="modal-input" id="mt-inicio"><option value="aguardando">Na sala de espera (triagem já concluída)</option><option value="triagem">Na triagem (responde as perguntas na tela do paciente)</option></select></div>' +
        '</div>' +
        '<div class="mt-linha"><button type="button" class="mt-btn" id="mt-exemplo">Usar paciente exemplo</button><button type="button" class="mt-btn pri" id="mt-criar">Criar paciente fictício</button></div>' +
        '<div class="mt-sec">Atendimentos fictícios</div>' +
        '<div id="mt-lista"><div class="mt-aviso">Carregando…</div></div>' +
        '<div class="mt-aviso">Dica para gravar: use “Abrir como paciente” e “Abrir como médico” em abas ou janelas separadas. A Memed de homologação fica indisponível de 0h às 6h (seg–sex) e nos fins de semana.</div>' +
        '<div class="modal-actions"><button class="btn-cancel" type="button" id="mt-fechar">Fechar</button></div>' +
      '</div>';
    document.body.appendChild(m);
    m.querySelector('#mt-fechar').onclick = fecharModoTeste;
    m.querySelector('#mt-exemplo').onclick = preencherExemplo;
    m.querySelector('#mt-criar').onclick = criar;
    m.querySelector('#mt-proto-esp').onclick = abrirPrototipoEspecialistas;
    var cpf = m.querySelector('#mt-cpf');
    cpf.addEventListener('input', function () {
      var d = cpf.value.replace(/\D/g, '').slice(0, 11);
      cpf.value = d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    });
    m.querySelector('#mt-lista').addEventListener('click', aoClicarLista);
    return m;
  }

  async function abrirPrototipoEspecialistas() {
    if (!ehAdmin()) return toast('Disponível apenas para a conta administradora.', 'error');
    var aba = window.open('', '_blank');
    if (!aba) return toast('Permita abrir uma nova aba para o protótipo.', 'error');
    try {
      aba.opener = null;
      aba.document.title = 'ConsultaJá24h · Especialistas V4';
      aba.document.body.textContent = 'Carregando protótipo privado…';
      var d = await api('/especialistas-v4');
      if (!d || !d.ok || typeof d.html !== 'string') throw new Error('Protótipo indisponível.');
      if (aba.closed) return;
      var frame = aba.document.createElement('iframe');
      frame.title = 'Especialistas V4 — simulação';
      frame.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox');
      frame.setAttribute('referrerpolicy', 'no-referrer');
      frame.style.cssText = 'display:block;width:100%;height:100vh;border:0';
      frame.srcdoc = d.html;
      aba.document.body.style.margin = '0';
      aba.document.body.replaceChildren(frame);
    } catch (_) {
      if (!aba.closed) aba.close();
      toast('Não foi possível abrir o protótipo. Tente novamente.', 'error');
    }
  }

  function preencherExemplo() {
    var ex = estado && estado.paciente_exemplo;
    if (!ex) return toast('Exemplo indisponível.', 'error');
    var c = String(ex.cpf);
    document.getElementById('mt-nome').value = ex.nome;
    document.getElementById('mt-cpf').value = c.slice(0, 3) + '.' + c.slice(3, 6) + '.' + c.slice(6, 9) + '-' + c.slice(9);
    document.getElementById('mt-nasc').value = ex.data_nascimento;
    document.getElementById('mt-sexo').value = ex.sexo;
    document.getElementById('mt-queixa').value = ex.queixa;
  }

  async function criar() {
    var btn = document.getElementById('mt-criar');
    var payload = {
      nome: document.getElementById('mt-nome').value,
      cpf: document.getElementById('mt-cpf').value,
      data_nascimento: document.getElementById('mt-nasc').value,
      sexo: document.getElementById('mt-sexo').value,
      tipo: document.getElementById('mt-tipo').value,
      queixa: document.getElementById('mt-queixa').value,
      inicio: document.getElementById('mt-inicio').value
    };
    btn.disabled = true;
    try {
      var d = await api('/atendimentos', { method: 'POST', json: payload });
      if (!d || !d.ok) return toast((d && d.error) || 'Não foi possível criar o paciente fictício.', 'error');
      toast('Paciente fictício criado.', 'success');
      await carregarLista();
    } catch (_) { toast('Erro de conexão.', 'error'); }
    finally { btn.disabled = false; }
  }

  var NOMES_STATUS = { triagem: 'Na triagem', aguardando: 'Aguardando médico', assumido: 'Em atendimento', encerrado: 'Encerrado' };

  function renderLista() {
    var box = document.getElementById('mt-lista');
    if (!box) return;
    if (!lista.length) { box.innerHTML = '<div class="mt-aviso">Nenhum atendimento fictício ainda. Crie um acima.</div>'; return; }
    box.innerHTML = lista.map(function (a) {
      var quando = '';
      try { quando = new Date(a.criado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (_) {}
      return '<div class="mt-item" data-id="' + esc(a.id) + '">' +
        '<div class="mt-item-top"><div><div class="mt-nome">' + esc(a.nome) + '</div>' +
        '<div class="mt-meta">Teste nº ' + esc(Math.abs(Number(a.id))) + ' · ' + (a.tipo === 'video' ? 'Vídeo' : 'Chat') + ' · ' + esc(quando) + ' · ' + esc(a.total_mensagens || 0) + ' mensagens</div></div>' +
        '<span class="mt-status ' + esc(a.status) + '">' + esc(NOMES_STATUS[a.status] || a.status) + '</span></div>' +
        '<div class="mt-linha">' +
          '<button type="button" class="mt-btn pri" data-acao="atender">' + (a.status === 'assumido' ? 'Abrir atendimento' : 'Atender aqui') + '</button>' +
          '<button type="button" class="mt-btn" data-acao="aba-medico">Abrir como médico (nova aba)</button>' +
          '<button type="button" class="mt-btn" data-acao="aba-paciente">Abrir como paciente (nova aba)</button>' +
          '<button type="button" class="mt-btn" data-acao="copiar">Copiar link do paciente</button>' +
          '<button type="button" class="mt-btn" data-acao="video-med">Consulta com vídeo (médico)</button>' +
          '<button type="button" class="mt-btn" data-acao="video-pac">Copiar link de vídeo do paciente</button>' +
          '<button type="button" class="mt-btn" data-acao="reiniciar">Reiniciar</button>' +
          '<button type="button" class="mt-btn perigo" data-acao="excluir">Excluir</button>' +
        '</div></div>';
    }).join('');
  }

  async function carregarLista() {
    if (carregando) return;
    carregando = true;
    try {
      var d = await api('/atendimentos');
      if (!d || !d.ok) {
        var box = document.getElementById('mt-lista');
        if (box) box.innerHTML = '<div class="mt-aviso">' + esc((d && d.error) || 'Acesso não autorizado.') + '</div>';
        return;
      }
      lista = d.atendimentos || [];
      renderLista();
    } catch (_) { toast('Erro ao carregar o Ambiente de Testes.', 'error'); }
    finally { carregando = false; }
  }

  function porId(id) { return lista.find(function (a) { return String(a.id) === String(id); }); }

  async function aoClicarLista(e) {
    var btn = e.target.closest('button[data-acao]');
    if (!btn) return;
    var item = btn.closest('.mt-item');
    var id = item && item.getAttribute('data-id');
    var a = porId(id);
    if (!a) return;
    var acao = btn.getAttribute('data-acao');
    if (acao === 'video-med') { window.open('/consulta-teste.html#id=' + encodeURIComponent(a.id), '_blank', 'noopener'); return; }
    if (acao === 'video-pac') {
      var k = String(a.link_paciente || '').split('#k=')[1] || '';
      var lv = location.origin + '/video-teste.html#id=' + encodeURIComponent(a.id) + '&k=' + k;
      try { await navigator.clipboard.writeText(lv); toast('Link de vídeo do paciente fictício copiado. Abra no iPhone ou em outra janela.', 'success'); }
      catch (_) { window.prompt('Link de vídeo do paciente fictício:', lv); }
      return;
    }
    if (acao === 'aba-paciente') { window.open(a.link_paciente, '_blank', 'noopener'); return; }
    if (acao === 'aba-medico') { window.open('/?cj_teste=' + encodeURIComponent(a.id), '_blank'); return; }
    if (acao === 'copiar') {
      try { await navigator.clipboard.writeText(a.link_paciente); toast('Link do paciente fictício copiado.', 'success'); }
      catch (_) { window.prompt('Link do paciente fictício:', a.link_paciente); }
      return;
    }
    btn.disabled = true;
    try {
      if (acao === 'atender') { fecharModoTeste(); await atenderTeste(a.id); return; }
      if (acao === 'reiniciar') {
        if (!window.confirm('Reiniciar este atendimento fictício? Mensagens, anamnese e prescrições de teste serão apagadas.')) return;
        fecharSlotTeste(a.id);
        var r = await api('/atendimentos/' + encodeURIComponent(a.id) + '/reiniciar', { method: 'POST' });
        toast(r && r.ok ? 'Atendimento fictício reiniciado.' : ((r && r.error) || 'Falha ao reiniciar.'), r && r.ok ? 'success' : 'error');
      }
      if (acao === 'excluir') {
        if (!window.confirm('Excluir definitivamente este atendimento fictício?')) return;
        fecharSlotTeste(a.id);
        var x = await api('/atendimentos/' + encodeURIComponent(a.id), { method: 'DELETE' });
        toast(x && x.ok ? 'Atendimento fictício excluído.' : ((x && x.error) || 'Falha ao excluir.'), x && x.ok ? 'success' : 'error');
      }
      await carregarLista();
    } finally { btn.disabled = false; }
  }

  // Fecha o slot de um atendimento fictício aberto nesta aba (antes de reiniciar/excluir).
  function fecharSlotTeste(id) {
    try {
      var i = slots.findIndex(function (s) { return s && s.atendimento && String(s.atendimento.id) === String(id); });
      if (i < 0) return;
      pararPollingSlot(i);
      slots[i] = null;
      var c = msgsContainer(i); if (c) c.innerHTML = '';
      try { var salvo = JSON.parse(sessionStorage.getItem('atendimentoAtual') || 'null'); if (salvo && String(salvo.id) === String(id)) sessionStorage.removeItem('atendimentoAtual'); } catch (_) {}
      var outro = slots.findIndex(function (s) { return s !== null; });
      slotAtivo = outro >= 0 ? outro : 0;
      sincronizarVisibilidadeSlots();
      if (outro >= 0) renderPainelAtendimento();
      renderSlotTabs(); renderEstado();
    } catch (_) {}
  }

  // Abre o atendimento fictício num slot, exatamente como um atendimento real assumido.
  async function atenderTeste(id) {
    if (Number(id) >= 0) return;
    var existente = slots.findIndex(function (s) { return s && s.atendimento && String(s.atendimento.id) === String(id); });
    if (existente >= 0) { ativarSlot(existente); return; }
    var d = await api('/atendimentos/' + encodeURIComponent(id) + '/assumir', { method: 'POST' });
    if (!d || !d.ok || !d.atendimento) { toast((d && d.error) || 'Não foi possível abrir o atendimento fictício.', 'error'); return; }
    var at = d.atendimento;
    delete at.link_paciente;
    var livre = encontrarSlotLivre(true);
    if (slotAtivo !== livre) pararPollingSlot(slotAtivo);
    slots[livre] = criarSlot(at);
    slotAtivo = livre;
    sincronizarVisibilidadeSlots();
    if (slotAtivo === 0) sessionStorage.setItem('atendimentoAtual', JSON.stringify(at));
    modoHistorico = false;
    timerSegundos = 0; iniciarTimer();
    renderSlotTabs();
    renderPainelAtendimento(); renderEstado();
    toast('Atendimento fictício aberto.', 'success');
  }

  window.abrirModoTeste = async function () {
    if (!ehAdmin()) return toast('Disponível apenas para a conta administradora.', 'error');
    var m = garantirModal();
    m.classList.add('open');
    try {
      var d = await api('/estado');
      if (!d || !d.ok) {
        document.getElementById('mt-lista').innerHTML = '<div class="mt-aviso">' + esc((d && d.error) || 'Acesso não autorizado.') + '</div>';
        return;
      }
      estado = d;
    } catch (_) {}
    await carregarLista();
  };
  window.fecharModoTeste = function () { var m = document.getElementById('modal-modo-teste'); if (m) m.classList.remove('open'); };
  window.cjAtenderTeste = atenderTeste;

  // Identificação discreta no cabeçalho do atendimento (não aparece para o paciente).
  function instalarSelo() {
    if (typeof window.renderPainelAtendimento !== 'function' || window.renderPainelAtendimento.__cjTeste) return !!(window.renderPainelAtendimento && window.renderPainelAtendimento.__cjTeste);
    var original = window.renderPainelAtendimento;
    var envolvido = function () {
      var r = original.apply(this, arguments);
      try {
        estilo();
        var teste = !!(window.atendimentoAtual && Number(window.atendimentoAtual.id) < 0);
        var tag = document.getElementById('atend-teste-tag');
        if (teste && !tag) {
          var ref = document.getElementById('atend-tipo-tag');
          if (ref && ref.parentNode) {
            tag = document.createElement('span');
            tag.id = 'atend-teste-tag';
            tag.className = 'atend-tag cj-teste-tag';
            tag.title = 'Atendimento fictício do Ambiente de Testes';
            tag.textContent = 'teste';
            ref.parentNode.insertBefore(tag, ref.nextSibling);
          }
        }
        if (tag) tag.style.display = teste ? '' : 'none';
      } catch (_) {}
      return r;
    };
    envolvido.__cjTeste = true;
    window.renderPainelAtendimento = envolvido;
    return true;
  }

  // Abertura direta via /?cj_teste=-ID (botão "Abrir como médico (nova aba)").
  function abrirPelaUrl() {
    var q = new URLSearchParams(location.search);
    var id = q.get('cj_teste');
    var abrirEspecialistas = q.get('cj_especialistas_teste') === '1';
    if (!abrirEspecialistas && (!id || !/^-\d+$/.test(id))) return;
    q.delete('cj_teste');
    q.delete('cj_especialistas_teste');
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
    var tentativas = 0;
    var t = setInterval(function () {
      tentativas += 1;
      var pronto = document.body.classList.contains('app-autenticado');
      if (pronto) {
        clearInterval(t);
        if (!ehAdmin()) { toast('Ambiente de Testes disponível apenas para a conta administradora.', 'error'); return; }
        setTimeout(function () { if (abrirEspecialistas) window.abrirModoTeste(); else atenderTeste(id); }, 600);
      } else if (tentativas > 600) clearInterval(t);
    }, 500);
  }

  var tSelo = 0;
  var timerSelo = setInterval(function () { tSelo += 1; if (instalarSelo() || tSelo > 120) clearInterval(timerSelo); }, 250);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', abrirPelaUrl);
  else abrirPelaUrl();
})();
