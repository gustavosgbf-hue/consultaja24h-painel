
'use strict';
const API='https://triagem-api.onrender.com',D=86400000,MIN=60000,TZ='America/Fortaleza';
const admin=new URLSearchParams(location.search).get('admin')==='1';
const token=()=>localStorage.getItem(admin?'token':'esp_token')||'';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const app=document.getElementById('app'),S={tab:admin?'operacao':'atend',preview:false,previewTab:'atend',mode:'simples',day:dayKey(Date.now()),p:null,slots:[],blocked:[],notify:null,sandboxMode:'chat',sandbox:{slots:[],videoSlots:[],blocked:[],notify:null,agendaReady:false,agendaError:'',notifyError:''},consultas:[],pedidos:[],opcoes:[],medicos:[],ofertas:[],sols:[],ags:[],ganhos:[],err:'',busy:false,selected:null,assist:false};
const nav=[['atend','Atendimento','contact'],['agenda','Agenda','calendar'],['ganhos','Ganhos','wallet'],['perfil','Perfil','user']];
const admTabs=[['operacao','Operação'],['cred','Credenciamento'],['agenda','Agendamentos'],['fin','Financeiro'],['regras','Regras'],['log','Registro']];
const names={psiquiatria:'Psiquiatria',endocrinologia:'Endocrinologia',ginecologia:'Ginecologia',cardiologia:'Cardiologia',gastroenterologia:'Gastroenterologia',ortopedia:'Ortopedia'};
const sp=v=>names[String(v||'').toLowerCase()]||String(v||'Especialista');
const pref=v=>({manha:'Manhã',tarde:'Tarde',noite:'Noite',qualquer:'Qualquer período'}[v]||'Qualquer período');
const sts=v=>({pendente:'Pendente',confirmado:'Confirmada',confirmada:'Confirmada',agendada:'Agendada',em_andamento:'Em atendimento',encerrada:'Realizada',encerrado:'Realizada',finalizada:'Realizada',cancelada:'Cancelada',cancelado:'Cancelada',ofertada:'Horário oferecido',aguardando_pagamento:'Aguardando pagamento',expirada:'Oferta expirada',reconciliar:'Em conferência',em_contato:'Em contato'}[v]||v||'—');
const money=c=>Number.isFinite(Number(c))&&c!==null?Number(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'—';
const fmt=t=>new Date(t).toLocaleString('pt-BR',{timeZone:TZ,dateStyle:'short',timeStyle:'short'});
// Datas do jeito que o médico pensa: "Hoje, 13:30", "Amanhã, 09:00", "qua 30/12, 14:00".
const hora=t=>new Date(t).toLocaleTimeString('pt-BR',{timeZone:TZ,hour:'2-digit',minute:'2-digit'});
const diaRel=t=>{const k=new Date(t).toLocaleDateString('en-CA',{timeZone:TZ}),h=new Date().toLocaleDateString('en-CA',{timeZone:TZ}),d=Math.round((Date.parse(k)-Date.parse(h))/864e5);if(d===0)return 'Hoje';if(d===1)return 'Amanhã';if(d===-1)return 'Ontem';const w=new Date(t).toLocaleDateString('pt-BR',{timeZone:TZ,weekday:'short'}).replace('.','');return w+' '+new Date(t).toLocaleDateString('pt-BR',{timeZone:TZ,day:'2-digit',month:'2-digit'})};
const quando=t=>diaRel(t)+', '+hora(t);
// Movimento: transição de estado com View Transitions quando o navegador suporta; sem efeito com movimento reduzido.
const semMovimento=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const transicao=fn=>{if(document.startViewTransition&&!semMovimento())return document.startViewTransition(fn);fn()};
// Contagem regressiva da oferta, sempre a partir da validade real que veio do servidor.
const restante=t=>{const ms=Math.max(0,new Date(t)-Date.now()),m=Math.floor(ms/6e4),sg=Math.floor(ms%6e4/1e3);return m+':'+String(sg).padStart(2,'0')};
setInterval(()=>{const els=document.querySelectorAll('.rf-relogio[data-expira]');let venceu=false;els.forEach(el=>{const t=el.dataset.expira;el.textContent=restante(t);const ms=new Date(t)-Date.now();el.classList.toggle('rf-relogio-fim',ms<120000);if(ms<=0)venceu=true});if(venceu&&!S.selected&&!S.busy)refresh()},1000);
const tocar=()=>{try{navigator.vibrate&&navigator.vibrate(8)}catch{}};
const ha=t=>{const m=Math.max(0,Math.round((Date.now()-new Date(t))/6e4));if(m<2)return 'agora';if(m<60)return 'há '+m+' min';const h=Math.round(m/60);if(h<24)return 'há '+h+' h';const d=Math.round(h/24);return d===1?'ontem':'há '+d+' dias'};
const hm=t=>new Date(t).toLocaleTimeString('pt-BR',{timeZone:TZ,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function dayKey(t){return new Date(+new Date(t)-3*3600000).toISOString().slice(0,10)}
const dayTs=d=>Date.parse(d+'T00:00:00-03:00'),shift=(d,n)=>dayKey(dayTs(d)+n*D),shortDay=d=>new Date(dayTs(d)+12*3600000).toLocaleDateString('pt-BR',{timeZone:TZ,weekday:'short'}),dayLabel=d=>new Date(dayTs(d)+12*3600000).toLocaleDateString('pt-BR',{timeZone:TZ,weekday:'long',day:'2-digit',month:'long'});
const parseSlot=x=>+new Date(typeof x==='string'?x:x?.iso||x?.data||x?.datetime);
const slotSet=xs=>[...new Set((xs||[]).slice(0,2000).map(parseSlot).filter(Number.isFinite))].sort((a,b)=>a-b);
const current=()=>admin&&S.preview?{nome_exibicao:'Especialista de teste',especialidade:'Ambiente isolado',crm:'—',rqe:'—',v4_credenciado:true}:S.p||{};
const inPreview=()=>admin&&S.preview;
const THEME_KEY='cj_v4_professional_theme';
function themeChoice(){try{return localStorage.getItem(THEME_KEY)}catch{return null}}
function darkTheme(){const chosen=themeChoice();return chosen==='dark'||chosen!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches;}
function applyTheme(){
 const dark=(!admin||S.preview)&&darkTheme();document.documentElement.dataset.v4Theme=dark?'dark':'light';
 document.querySelectorAll('[data-a="theme"]').forEach(el=>{el.setAttribute('aria-checked',String(dark));el.title=dark?'Ativar modo claro':'Ativar modo escuro';el.classList.toggle('is-dark',dark);el.innerHTML='<span class="v4-theme-track" aria-hidden="true"><span class="v4-theme-sun">'+icon('sun')+'</span><span class="v4-theme-moon">'+icon('moon')+'</span><span class="v4-theme-thumb"></span></span><span class="sr-only">'+ (dark?'Modo escuro ativo':'Modo claro ativo')+'</span>';})
}
function themeButton(){return '<button type="button" class="v4-theme-toggle v4-theme-switch" data-a="theme" role="switch" aria-label="Modo escuro" aria-checked="false"></button>'}
function toggleTheme(){const next=document.documentElement.dataset.v4Theme==='dark'?'light':'dark';try{localStorage.setItem(THEME_KEY,next)}catch{}const go=()=>applyTheme();(document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches)?document.startViewTransition(go):go()}
const SANDBOX_BASE='/api/admin/especialistas/v4/sandbox';
function agendaState(){return inPreview()?S.sandbox:S}
function agendaEditable(){return !admin||inPreview()&&S.sandbox.agendaReady&&!S.sandbox.agendaError}
function noticeState(){return inPreview()?S.sandbox:S}
function isBlocked(d){return agendaState().blocked.includes(d)}
function readAgenda(data,target=S){
 if(target!==S&&(!Array.isArray(data?.disponibilidade)||!Array.isArray(data?.disponibilidade_video)||!Array.isArray(data?.dias_bloqueados)))throw Error('A agenda de teste retornou um formato inválido.');
 if(Array.isArray(data?.disponibilidade))target.slots=slotSet(data.disponibilidade);if(target!==S){target.videoSlots=slotSet(data.disponibilidade_video);target.imediato=data.imediato&&typeof data.imediato==='object'?data.imediato:{};}if(Array.isArray(data?.dias_bloqueados))target.blocked=[...new Set(data.dias_bloqueados.filter(d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)))].slice(0,100);
}
function readNotices(data,target){
 if(!data?.preferencias||!data?.disponiveis)throw Error('Não foi possível carregar as preferências.');
 const keys=['email','whatsapp','push'];if(keys.some(k=>typeof data.preferencias[k]!=='boolean'||typeof data.disponiveis[k]!=='boolean'))throw Error('As preferências retornaram um formato inválido.');
 target.notify={preferencias:Object.fromEntries(keys.map(k=>[k,data.preferencias[k]])),disponiveis:Object.fromEntries(keys.map(k=>[k,target===S?data.disponiveis[k]:false]))};
}
async function loadSandbox(){
 const state=S.sandbox;state.agendaReady=false;state.agendaError='';state.notifyError='';state.notify=null;
 const [a,n]=await Promise.allSettled([api(SANDBOX_BASE+'/agenda',{},true),api(SANDBOX_BASE+'/notificacoes',{},true)]);
 try{if(a.status!=='fulfilled')throw a.reason;readAgenda(a.value,state);state.agendaReady=true;}catch(e){state.agendaError=e?.message||'Não foi possível carregar a agenda de teste.';state.slots=[];state.videoSlots=[];state.blocked=[];}
 try{if(n.status!=='fulfilled')throw n.reason;readNotices(n.value,state);}catch(e){state.notifyError=e?.message||'Não foi possível carregar preferências de teste.';}
}
function sandboxAgendaError(){return inPreview()&&!agendaEditable()?'<div class="v4-error" role="alert">'+esc(S.sandbox.agendaError||'Carregando a agenda de teste…')+' '+btn('Atualizar','refresh','','btn sm')+'</div>':''}


function urlSafe(s){try{const u=new URL(s);return u.protocol==='https:'?u.href:''}catch{return''}}
function av(p,c='lg'){const name=p.nome_exibicao||p.nome||'Especialista',foto=urlSafe(p.foto_url);return `<div class="av ${c}">${foto?`<img src="${esc(foto)}" alt="" referrerpolicy="no-referrer">`:esc(name.replace(/^Dr(a)?\.?\s*/i,'').split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase())}</div>`}
function btn(label,a,v='',cls='btn sm',disabled=false){return `<button type="button" class="${cls}" data-a="${a}" data-v="${esc(v)}" ${disabled?'disabled':''}>${label}</button>`}
function empty(head,sub,ico='calendar'){return `<div class="empty-state">${icon(ico)}<b>${esc(head)}</b><p>${esc(sub)}</p></div>`}
function banner(msg){return `<div class="banner gray">${esc(msg)}</div>`}
function toast(text){const e=document.getElementById('toast-host');e.innerHTML=`<div class="v4-toast">${esc(text)}</div>`;clearTimeout(window.__v4toast);window.__v4toast=setTimeout(()=>e.replaceChildren(),3500)}
async function api(path,opt={},isAdmin=admin){
 const auth=localStorage.getItem(isAdmin?'token':'esp_token');if(!auth)throw Error('Entre pelo painel médico.');
 const headers={Authorization:'Bearer '+auth,...opt.headers};let body=opt.body;
 if(opt.json!==undefined){headers['Content-Type']='application/json';body=JSON.stringify(opt.json)}
 const r=await fetch(API+path,{method:opt.method||'GET',headers,body,cache:'no-store',signal:AbortSignal.timeout(15000)});
 const d=await r.json().catch(()=>({}));if(!r.ok||d.ok===false)throw Error(d.error||'Não foi possível concluir.');return d;
}
async function loadDoctor(){
 const p=await api('/api/especialista/me',{},false);
 if(!p.especialista?.v4_credenciado){location.replace('/panel-v4-specialist-view.html?v=3');return false}
 S.p=p.especialista;S.slots=slotSet(p.especialista.disponibilidade);
 const [c,r,g,a,n]=await Promise.allSettled([api('/api/especialista/consultas',{},false),api('/api/especialista/v4/solicitacoes',{},false),api('/api/especialista/v4/ganhos',{},false),api('/api/especialista/v4/agenda',{},false),api('/api/especialista/v4/notificacoes',{},false)]);if(a.status==='fulfilled')readAgenda(a.value);if(n.status==='fulfilled'&&n.value.preferencias&&n.value.disponiveis)S.notify=n.value;else S.notify=null;
 if(c.status==='fulfilled')S.consultas=c.value.consultas||[];else S.err='Não foi possível atualizar as consultas.';
 if(r.status==='fulfilled'){S.pedidos=r.value.solicitacoes||[];S.opcoes=r.value.slots||[];S.ofertas=r.value.ofertas||[];}else S.err='Não foi possível consultar solicitações.';
 if(g.status==='fulfilled')S.ganhos=g.value.ganhos||[];else S.ganhos=null;
 return true;
}
async function loadAdmin(){
 const r=await api('/api/admin/especialistas/v4-onboarding');if(!r.liberado)throw Error('V4 ainda indisponível.');
 const [m,s,o,g]=await Promise.all([api('/api/admin/especialistas'),api('/api/admin/especialistas/solicitacoes'),api('/api/admin/especialistas/v4/ofertas'),api('/api/admin/especialistas/agendamentos')]);
 S.medicos=m.especialistas||[];S.sols=s.solicitacoes||[];S.ofertas=o.ofertas||[];S.ags=g.agendamentos||[];
}
function future(){return inPreview()?[]:S.consultas.filter(c=>!['encerrada','encerrado','finalizada','cancelada','cancelado'].includes(c.status)&&(c.status==='em_andamento'||+new Date(c.horario_agendado)>=Date.now()-D)).sort((a,b)=>+new Date(a.horario_agendado)-+new Date(b.horario_agendado));}
function booked(){return inPreview()?[]:S.consultas.filter(c=>!['cancelada','cancelado'].includes(c.status))}
function activeConsults(){return future().filter(c=>c.status==='em_andamento')}
function modeLabel(mode){return mode==='video'?'Vídeo (teste)':'Chat'}
function currentMode(){return inPreview()&&S.sandboxMode==='video'?'video':'chat'}
function slotsByMode(mode){const state=agendaState();return !agendaEditable()?[]:mode==='video'?(inPreview()?state.videoSlots||[]:[]):state.slots||[]}
function rawSlotsForMode(d,mode){return slotsByMode(mode).filter(t=>dayKey(t)===d&&t>Date.now())}
function rawSlotsFor(d){return [...new Set([...rawSlotsForMode(d,'chat'),...rawSlotsForMode(d,'video')])].sort((a,b)=>a-b)}
function slotsForMode(d,mode){return isBlocked(d)?[]:rawSlotsForMode(d,mode)}
function slotsFor(d){return isBlocked(d)?[]:rawSlotsFor(d)}
function slotModalities(t){return ['chat','video'].filter(m=>slotsByMode(m).includes(t))}
function slotPayload(acao,horarios){return {acao,horarios,...(inPreview()?{modalidade:currentMode()}:{})}}
function modeSelector(){return inPreview()?`<div class="sandbox-mode-panel" aria-label="Modalidade para editar"><div><b>Modalidade para editar</b><small>Escolha antes de tocar em um horário. As duas modalidades podem coexistir.</small></div><div class="sandbox-mode-tabs" role="group" aria-label="Modalidade do horário">${['chat','video'].map(m=>`<button type="button" class="${currentMode()===m?'on':''} ${m}" data-a="sandbox-mode" data-v="${m}" aria-pressed="${currentMode()===m}">${icon(m==='video'?'camera':'message')} ${modeLabel(m)}</button>`).join('')}</div></div>`:''}
function slotPill(mode){return `<span class="v4-modality-pill ${mode}">${icon(mode==='video'?'camera':'message')}${modeLabel(mode)}</span>`}

function bookedFor(d){return booked().filter(c=>dayKey(c.horario_agendado)===d)}
function consultationRow(c){const andamento=c.status==='em_andamento';return `<button type="button" class="rf-cons ${andamento?'ao-vivo':''}" data-a="consulta" data-v="${esc(c.id)}"><span class="rf-cons-hora">${esc(andamento?'Agora':quando(c.horario_agendado))}</span><span class="rf-cons-quem"><b>${esc(c.paciente_nome||'Consulta')}</b><span class="rf-mut">${c.modalidade==='video'?'Vídeo e chat':'Chat'}${andamento?', em andamento':''}</span></span><span class="rf-cons-ir">${andamento?'Retomar':'Abrir'} ${icon('chevron')}</span></button>`}
function proAtend(){
 const q=inPreview()?[]:S.pedidos,of=inPreview()?[]:(S.ofertas||[]),prox=future().slice(0,4),hoje=slotsFor(dayKey(Date.now())).filter(x=>x>Date.now()),opc=(S.opcoes||[]).slice(0,40);
 S.escolha=S.escolha||{};S.confirmar=S.confirmar||{};
 const status=hoje.length?`<span class="rf-dot on"></span><span><b>${hoje.length} ${hoje.length===1?'horário aberto':'horários abertos'} hoje</b><span class="rf-mut">, o próximo às ${esc(hora(hoje[0]))}</span></span>`:`<span class="rf-dot"></span><span><b>Nenhum horário aberto hoje</b><span class="rf-mut">, abra horários para receber pacientes</span></span>`;
 const linha=(r,idx)=>{const esc1=S.escolha[r.id]&&opc.includes(S.escolha[r.id])?S.escolha[r.id]:opc[0];S.escolha[r.id]=esc1;const conf=S.confirmar[r.id]===esc1;
  let dia='';const chips=opc.slice(0,6).map(t=>{const d=diaRel(t),cab=d!==dia?`<span class="rf-dia">${esc(d)}</span>`:'';dia=d;return cab+`<button type="button" class="rf-chip ${t===esc1?'on':''}" data-a="escolher" data-v="${esc(r.id)}|${esc(t)}" aria-pressed="${t===esc1}" aria-label="${esc(quando(t))}">${esc(hora(t))}</button>`}).join('');
  const mais=opc.length>6?`<select class="rf-mais" data-mais="${esc(r.id)}" aria-label="Outros horários"><option value="">Outro horário</option>${opc.slice(6).map(t=>`<option value="${esc(t)}" ${t===esc1?'selected':''}>${esc(quando(t))}</option>`).join('')}</select>`:'';
  const rot=`${esc(diaRel(esc1).toLowerCase())}, ${esc(hora(esc1))}`;
  const acao=`<div class="rf-acao">${conf?`<button type="button" class="rf-btn rf-btn-conf" data-a="ofertar" data-v="${esc(r.id)}">Confirmar ${rot}</button><button type="button" class="rf-cancela" data-a="ofertar-cancelar" data-v="${esc(r.id)}">Cancelar</button>`:`<button type="button" class="rf-btn ${idx?'rf-btn-sec':''}" data-a="ofertar" data-v="${esc(r.id)}">Oferecer ${rot}</button>`}</div>`;
  return `<article class="rf-pedido" style="view-transition-name:rf-${esc(r.id)}"><div class="rf-pedido-quem"><div class="rf-pedido-tit"><b>${esc(sp(r.especialidade||current().especialidade||'Consulta'))} por chat</b><span class="rf-tag">${esc(pref(r.preferencia))}</span></div><span class="rf-mut">Pediu ${esc(ha(r.created_at))}</span></div>${opc.length?`<div class="rf-horas-wrap"><div class="rf-horas" role="group" aria-label="Escolha um horário">${chips}${mais}</div></div>${acao}`:`<div class="rf-sem">Abra um horário na agenda para oferecer a esta paciente. ${btn('Abrir horários','tab','agenda','rf-link')}</div>`}</article>`};
 const ofertada=o=>`<article class="rf-pedido rf-ofertado" style="view-transition-name:rf-${esc(o.solicitacao_id)}"><div class="rf-of-ic" aria-hidden="true"><span></span></div><div class="rf-of-txt"><b>Oferecido ${esc(diaRel(o.horario).toLowerCase())}, ${esc(hora(o.horario))}</b><span class="rf-mut">Aguardando o pagamento da paciente</span></div><span class="rf-relogio" data-expira="${esc(o.expira_em)}" aria-label="Tempo restante da oferta">${esc(restante(o.expira_em))}</span></article>`;
 const total=q.length;
 return `<div class="rf-atend">${sandboxAgendaError()}<div class="rf-status">${status}<div class="rf-status-acoes">${btn(inPreview()?'Atualizar teste':'Atualizar','refresh','','rf-link')}${btn('Agenda '+icon('chevron'),'tab','agenda','rf-link')}</div></div>
 <div class="rf-grid"><section class="rf-fila" aria-labelledby="rf-fila-t"><header class="rf-fila-head"><h2 id="rf-fila-t">${total?`<span class="rf-num" data-num="${total}">${total}</span> ${total===1?'paciente esperando':'pacientes esperando'}`:(of.length?'Ofertas enviadas':'Nenhum paciente esperando')}</h2>${total?'<p class="rf-mut">Escolha um horário e ofereça. A consulta é confirmada quando a paciente paga.</p>':(of.length?'<p class="rf-mut">Quando a paciente pagar, a consulta aparece em Próximas consultas.</p>':`<p class="rf-mut">${inPreview()?'O ambiente de teste não recebe pacientes reais.':'Quando alguém pedir uma consulta, aparece aqui.'}</p>`)}</header>${q.map(linha).join('')}${of.map(ofertada).join('')}${total?'<p class="rf-rodape">Nome e contato da paciente aparecem depois do pagamento.</p>':''}</section>
 <aside class="rf-prox" aria-labelledby="rf-prox-t"><header><h3 id="rf-prox-t">Próximas consultas</h3></header>${prox.length?prox.map(consultationRow).join(''):`<p class="rf-vazio">Nenhuma consulta marcada.<br><span class="rf-mut">As confirmadas aparecem aqui.</span></p>`}</aside></div>
 <div class="rf-assist">${assistToggle()}${assistCard()}</div></div>`
}
function weekDays(){const t=dayTs(S.day),w=new Date(t+12*3600000).getUTCDay(),ini=shift(S.day,-((w+6)%7));return Array.from({length:7},(_,i)=>shift(ini,i))}
function rangeOpts(current,end=false){return Array.from({length:end?49:48},(_,i)=>{const h=String(Math.floor(i/2)).padStart(2,'0')+':'+(i%2?'30':'00');return `<option ${current===h?'selected':''}>${h}</option>`}).join('')}
function dayItem(t){
 const modes=slotModalities(t),selected=currentMode(),has=modes.includes(selected);
 return `<div class="day-item"><div class="day-time">${hm(t)}</div><div><strong>Horário aberto</strong>${inPreview()?'<div class="v4-modality-pills">'+modes.map(slotPill).join('')+'</div>':'<span>Disponível para agendar</span>'}</div>${inPreview()?btn(has?'Remover '+modeLabel(selected):'Abrir '+modeLabel(selected),has?'remove':'cell',new Date(t).toISOString(),'btn sm ghost',!agendaEditable()):btn('Remover','remove',new Date(t).toISOString(),'btn sm ghost',!agendaEditable())}</div>`
}
function quickAdd(){return isBlocked(S.day)?`<div class="quick-add v4-blocked-note"><h3>${icon('shield')} Dia bloqueado</h3><p>Nenhum novo horário disponível. ${rawSlotsFor(S.day).length} horário(s) preservado(s).${inPreview()?' Chat e vídeo permanecem salvos.':''} Reabra o dia para disponibilizá-los novamente.</p></div>`:`<div class="quick-add"><h3>Abrir horários para agendamento${inPreview()?' · '+modeLabel(currentMode()):''}</h3><div class="quick-fields"><label>Das<select id="range-ini">${rangeOpts('14:00')}</select></label><label>Até<select id="range-fim">${rangeOpts('16:00',true)}</select></label>${btn('Abrir horários '+icon('check'),'range','','btn primary',!agendaEditable()||isBlocked(S.day)||S.day<dayKey(Date.now()))}</div><p>Intervalos de 30 minutos; reservas já confirmadas são preservadas.</p></div>`}
function simpleCal(days){const list=slotsFor(S.day),book=bookedFor(S.day);return `<div class="simple-cal"><div class="simple-days">${days.map(d=>`<button data-a="day" data-v="${d}" class="${d===S.day?'on':''} ${isBlocked(d)?'is-blocked':''}"><small>${shortDay(d)}</small><b>${Number(d.slice(-2))}</b><span>${isBlocked(d)?'Bloqueado':slotsFor(d).length?slotsFor(d).length+' horários':'—'}</span>${inPreview()&&!isBlocked(d)?'<span class="v4-day-modalities">'+(slotsForMode(d,'chat').length?'<i class="chat"></i>':'')+(slotsForMode(d,'video').length?'<i class="video"></i>':'')+'</span>':''}</button>`).join('')}</div><div class="simple-date"><label>Data <input type="date" id="dia" value="${S.day}" min="${dayKey(Date.now())}" max="${shift(dayKey(Date.now()),90)}"></label><span>${esc(dayLabel(S.day))}</span></div>${quickAdd()}<div class="simple-list"><h3>Horários do dia</h3>${book.map(c=>`<div class="day-item"><div class="day-time">${hm(c.horario_agendado)}</div><div><strong>${esc(c.paciente_nome)}</strong><span>Consulta confirmada</span></div><span class="tag">Confirmado</span></div>`).join('')}${list.map(dayItem).join('')}${!list.length&&!book.length?'<p class="muted small">Nenhum horário aberto neste dia.</p>':''}</div></div>`}
function weekCal(days){let rows='';const allChat=new Set(slotsByMode('chat')),allVideo=new Set(slotsByMode('video'));for(let m=0;m<1440;m+=30){const hour=String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');rows+=`<div class="time ${m%60?'half':''}">${m%60?'':hour}</div>${days.map(d=>{
 const t=dayTs(d)+m*MIN,o=bookedFor(d).find(c=>+new Date(c.horario_agendado)===t),chat=allChat.has(t),video=allVideo.has(t),past=t<=Date.now(),blocked=isBlocked(d),open=chat||video,modes=chat&&video?'both':video?'video':'chat';
 const label=o?'Confirmado':blocked?(m===0?'Bloqueado':''):open?(inPreview()?(chat&&video?'Chat + vídeo':video?'Vídeo':'Chat'):'Agendável'):'';
 const aria=d+' '+hour+' '+label+(inPreview()&&!o&&!blocked?' · '+((currentMode()==='chat'?chat:video)?'Remover ':'Abrir ')+modeLabel(currentMode()):'');
 return `<button type="button" class="cal-cell ${o?'res':blocked?'aus':open?'slot v4-week-'+modes:'blank'} ${past?'past':''}" data-a="cell" data-v="${new Date(t).toISOString()}" aria-label="${esc(aria)}" ${o||past||blocked||!agendaEditable()?'disabled':''}>${label?'<span>'+esc(label)+'</span>':''}</button>`
 }).join('')}`}return `<div class="week-scroll v4-week"><div class="weekgrid"><div class="time dayhead">Hora</div>${days.map(d=>`<button class="dayhead ${d===S.day?'selected':''} ${d===dayKey(Date.now())?'today':''} ${isBlocked(d)?'is-blocked':''}" data-a="day" data-v="${d}"><span>${shortDay(d)}${isBlocked(d)?' · Bloq.':''}</span><b>${Number(d.slice(-2))}</b></button>`).join('')}${rows}</div></div>`}
function monthCal(){const first=S.day.slice(0,7)+'-01',start=shift(first,-((new Date(dayTs(first)+12*3600000).getUTCDay()+6)%7));return `<div class="month">${['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(d=>`<div class="month-label">${d}</div>`).join('')}${Array.from({length:42},(_,i)=>shift(start,i)).map(d=>`<button class="monthday ${d.slice(0,7)!==S.day.slice(0,7)?'outside':''} ${d===dayKey(Date.now())?'today':''} ${isBlocked(d)?'is-blocked':''}" data-a="day" data-v="${d}"><b>${Number(d.slice(-2))}</b><span class="month-events">${bookedFor(d).length?'<i class="s"></i> '+bookedFor(d).length+' marcada(s)':''}${isBlocked(d)?'<span class="v4-block-label">Bloqueado</span>':inPreview()?(slotsForMode(d,'chat').length?'<span class="v4-month-chat"><i class="o"></i> '+slotsForMode(d,'chat').length+' chat</span>':'')+(slotsForMode(d,'video').length?'<span class="v4-month-video"><i class="v"></i> '+slotsForMode(d,'video').length+' vídeo</span>':''):slotsFor(d).length?'<span><i class="o"></i> '+slotsFor(d).length+' horários</span>':''}</span></button>`).join('')}</div>`}

function normalizeCommand(text){return String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();}
function unsupportedSandboxCommand(text){
 const f=normalizeCommand(text);
 return /\b(?:nao|sem|fechar|bloquear|cancelar|remover|excluir|repetir|todos|todas|semanal|recorrente|sempre|paciente|cpf|cid|diagnostico|telefone|nome|consulta com)\b/.test(f)||/@|\d{11}/.test(f);
}
function unsupportedCommand(text){
 const f=normalizeCommand(text);
 if(/\b(?:nao|sem|fechar|bloquear|cancelar|remover|excluir|repetir|todos|todas|semanal|video|videochamada|depois|ou|paciente|cpf|cid|diagnostico|telefone|nome|consulta com)\b/.test(f)||/@|\d{11}/.test(f))return true;
 const dates=[...f.matchAll(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/g)],days=[...f.matchAll(/\bdia\s+(\d{1,2})\b(?!\/)/g)],weekdays=['domingo','segunda','terca','quarta','quinta','sexta','sabado'].filter(name=>new RegExp('\\b'+name+'(?:-feira)?\\b').test(f));
 return dates.length+days.length+weekdays.length+Number(/\bhoje\b/.test(f))+Number(/\bamanha\b/.test(f))>1;
}
function parseAssistant(text){
 const f=normalizeCommand(text);
 // This bounded text parser opens a single day/range only. Reject requests for
 // cancellation, recurrence, video or multiple days rather than guessing.
 if(unsupportedCommand(f))return null;
 const hmRx=/\b(?:(?:das?|de)\s+)?(\d{1,2})(?:[:h](\d{2}))?\s*(?:h|horas?)?\s*(?:as|ate|a)\s*(\d{1,2})(?:[:h](\d{2}))?\s*(?:h|horas?)?\b/g;
 const intervals=[...f.matchAll(hmRx)];if(intervals.length!==1)return null;const m=intervals[0];
 const h0=Number(m[1]),m0=Number(m[2]||0),h1=Number(m[3]),m1=Number(m[4]||0);
 if(h0>23||h1>24||m0>=60||m1>=60||h1===24&&m1!==0||m0%30||m1%30||h0*60+m0>=h1*60+m1)return null;
 const today=dayKey(Date.now()),dates=[...f.matchAll(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/g)],days=[...f.matchAll(/\bdia\s+(\d{1,2})\b(?!\/)/g)],weekdays=['domingo','segunda','terca','quarta','quinta','sexta','sabado'].map((name,i)=>new RegExp('\\b'+name+'(?:-feira)?\\b').test(f)?i:-1).filter(i=>i>=0),isToday=/\bhoje\b/.test(f),isTomorrow=/\bamanha\b/.test(f);
 if(dates.length+days.length+weekdays.length+Number(isToday)+Number(isTomorrow)>1)return null;
 let d=S.day;
 if(isTomorrow)d=shift(today,1);else if(isToday)d=today;
 else if(dates.length){const date=dates[0],year=date[3]||today.slice(0,4);d=year+'-'+date[2].padStart(2,'0')+'-'+date[1].padStart(2,'0');if(d<today&&!date[3])d=String(Number(year)+1)+d.slice(4);}
 else if(days.length){const n=Number(days[0][1]);if(n<1||n>31)return null;d=today.slice(0,8)+String(n).padStart(2,'0');if(d<today){const nextMonth=dayKey(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7)),1,12));d=nextMonth.slice(0,8)+String(n).padStart(2,'0');}}
 else if(weekdays.length){d=today;for(let i=0;i<7;i++,d=shift(d,1))if(new Date(dayTs(d)+12*3600000).getUTCDay()===weekdays[0])break;}
 if(!Number.isFinite(dayTs(d))||dayKey(dayTs(d))!==d||d<today||d>shift(today,90)||isBlocked(d))return null;
 const start=dayTs(d)+(h0*60+m0)*MIN,end=dayTs(d)+(h1*60+m1)*MIN,hs=[];for(let t=start;t<end&&hs.length<48;t+=30*MIN)if(t>Date.now()&&!agendaState().slots.includes(t))hs.push(new Date(t).toISOString());
 return hs.length?{day:d,horarios:hs}:null;
}
let assistantRequest=0;
function validatedAssistant(data){
 const day=data?.day,today=dayKey(Date.now());if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(dayTs(day))||dayKey(dayTs(day))!==day||day<today||day>shift(today,90)||isBlocked(day)||!Array.isArray(data.horarios)||!data.horarios.length||data.horarios.length>48)return null;
 const slots=[];for(const iso of data.horarios){if(typeof iso!=='string')return null;const t=+new Date(iso);if(!Number.isFinite(t)||t<=Date.now()||dayKey(t)!==day||t%(30*MIN)!==0)return null;if(!agendaState().slots.includes(t))slots.push(t)}
 const horarios=[...new Set(slots)].sort((a,b)=>a-b).map(t=>new Date(t).toISOString());
 return horarios.length?{day,horarios,origem:data.origem==='ia'?'ia':'servidor'}:null;
}
function validatedSandboxPlan(data,rec=false){
 if(!Array.isArray(data?.grupos)||data.grupos.length<1||data.grupos.length>14)return null;
 const today=dayKey(Date.now()),days=new Set(),groups={chat:new Set(),video:new Set()};let total=0;
 for(const g of data.grupos){
  if(!['chat','video'].includes(g?.modalidade)||!Array.isArray(g.horarios)||!g.horarios.length)return null;
  total+=g.horarios.length;if(total>(rec?2000:336))return null;
  for(const iso of g.horarios){
   if(typeof iso!=='string')return null;const t=+new Date(iso);if(!Number.isFinite(t)||t<=Date.now()||t%(30*MIN)!==0)return null;
   const day=dayKey(t);if(day<today||day>shift(today,90)||isBlocked(day))return null;
   days.add(day);if(days.size>(rec?91:7))return null;
   if(!slotsByMode(g.modalidade).includes(t))groups[g.modalidade].add(t);
  }
 }
 const grupos=['chat','video'].map(modalidade=>({modalidade,horarios:[...groups[modalidade]].sort((a,b)=>a-b).map(t=>new Date(t).toISOString())})).filter(g=>g.horarios.length);
 if(!grupos.length)return null;
 const horarios=grupos.flatMap(g=>g.horarios).sort(),previewDays=[...new Set(horarios.map(dayKey))].sort();
 return {day:previewDays[0],days:previewDays,horarios,grupos,origem:data.origem==='ia'?'ia':'regra'};
}
function sandboxPreviewMarkup(plan,rec=false){
 const rows=plan.days.map(day=>`<div class="v4-assist-day"><b>${esc(dayLabel(day))} · ${esc(day.split('-').reverse().join('/'))}</b>${plan.grupos.map(g=>{const hs=g.horarios.filter(t=>dayKey(t)===day);return hs.length?`<div class="v4-assist-group">${slotPill(g.modalidade)}<span>${hs.length} horário(s): ${hs.map(hm).join(', ')}</span></div>`:''}).join('')}</div>`).join('');
 return `<div class="ia-it v4-sandbox-plan"><h3>${plan.horarios.length} horários de teste · ${plan.days.length} dia(s)</h3><p>Confira as datas e modalidades. ${rec?'Repetição finita, sem novas criações automáticas.':'Não se repetem automaticamente.'} Não aparecem no site/app.</p>${rec?'<div class="v4-rec-scroll">'+rows+'</div>':rows}${btn('Aplicar horários',rec?'ia-extra-apply':'ia-apply','','btn primary')}</div>`
}
async function previewAssistant(button){
 if(!agendaEditable())return;
 const input=document.getElementById('v4-ia-text'),result=document.getElementById('v4-ia-result'),value=input?.value.trim()||'';
 if(!result||!input)return;
 const seq=++assistantRequest,valid=()=>seq===assistantRequest&&result.isConnected&&input.value.trim()===value&&S.assist;
 S.assistPreview=null;clearExtraDraft();const sandbox=inPreview(),guide=sandbox?'Escreva horários de chat ou vídeo para datas específicas. Ex.: terça a quinta vídeo das 8 às 11, sexta chat das 13 às 16.':'Escreva um único intervalo futuro livre para chat. Ex.: “amanhã 14h às 16h”, “dia 27 das 9 às 12” ou “25/12 das 14 às 16”.';
 if(!value||(sandbox?unsupportedSandboxCommand(value):unsupportedCommand(value))){result.textContent=guide+' Não inclua dados de pacientes.';return;}
 let plan=sandbox&&(document.getElementById('v4-week-scope')?.checked||/\b(domingo|segunda|terca|quarta|quinta|sexta|sabado)\b/.test(normalizeCommand(value)))?null:parseAssistant(value);if(sandbox&&plan)plan=validatedSandboxPlan({grupos:[{modalidade:'chat',horarios:plan.horarios}],origem:'regra'});
 if(!plan){
  if(!/\b(?:hoje|amanha|dia|horas?|domingo|segunda|terca|quarta|quinta|sexta|sabado|chat|video)\b|\d{1,2}[:h/]\d{1,2}/.test(normalizeCommand(value))){result.textContent=guide;return;}
  result.innerHTML=assistantLoading('Interpretando horários');assistantBusy(true);button.disabled=true;
  try{const data=await api(inPreview()?SANDBOX_BASE+'/assistente':'/api/especialista/v4/agenda/assistente',{method:'POST',json:{texto:value,data:S.day,...(sandbox?{escopo:document.getElementById('v4-week-scope')?.checked?'semana':'proximos'}:{})}},inPreview());if(!valid())return;plan=sandbox?validatedSandboxPlan(data):validatedAssistant(data);if(!plan){result.textContent='Não foi possível interpretar um horário válido. '+guide;return;}}
  catch(e){if(valid())result.textContent=e.message+' '+guide;return;}
  finally{if(button.isConnected&&seq===assistantRequest){button.disabled=false;assistantBusy(false);}}
 }
 if(!valid())return;S.assistPreview=plan;
 if(sandbox){result.innerHTML=sandboxPreviewMarkup(plan);return;}
 result.innerHTML='<div class="ia-it"><b>'+esc(dayLabel(plan.day))+'</b><p>'+plan.horarios.length+' horários para chat: '+plan.horarios.map(hm).join(', ')+'</p><small>'+(plan.origem==='ia'?'Prévia interpretada pelo assistente. ':'')+'Confira antes de confirmar.</small>'+btn('Aplicar horários','ia-apply','','btn primary')+'</div>';
}
function assistToggle(){return `<button type="button" class="btn ai-toggle v4-assistant-toggle ${S.assist?'active':''}" data-a="assist" aria-expanded="${S.assist}" aria-controls="v4-assistant-region"><span class="v4-assist-glyph">${icon('spark')}</span><span class="v4-assist-copy"><b>Assistente de agenda</b><small>Organize seus horários</small></span>${icon('down','v4-assist-chevron')}</button>`}
function assistantLoading(label){return `<div class="v4-ai-loading" role="status"><span class="v4-ai-pulse">${icon('spark')}</span><div><b>${esc(label)}</b><div class="v4-ai-progress" aria-hidden="true"><i></i></div></div></div>`}
function assistantBusy(on){document.getElementById('v4-assistant-region')?.setAttribute('aria-busy',String(on));app.querySelector('.v4-assistant-toggle')?.classList.toggle('thinking',on);}
function clearExtraDraft(){S.extraPreview=null;app.querySelectorAll('[data-a="ia-preview"],[data-a="ia-extra-preview"]').forEach(b=>b.disabled=!agendaEditable());for(const id of ['v4-rec-result','v4-now-result'])document.getElementById(id)?.replaceChildren();assistantBusy(false);}
function immediateStatus(){const active=Object.entries(S.sandbox.imediato||{}).filter(([m,t])=>['chat','video'].includes(m)&&+new Date(t)>Date.now());return active.map(([m,t])=>`<div class="v4-now-status">${slotPill(m)}<span>Disponível até ${esc(fmt(t))}</span>${btn('Encerrar','ia-now-stop',m,'btn sm')}</div>`).join('')||'<small class="muted">Nenhuma disponibilidade imediata ativa.</small>';}
function assistCard(){const sandbox=inPreview(),days=weekDays();return `<div class="v4-assistant-region ${S.assist?'is-open':''}" id="v4-assistant-region" aria-hidden="${!S.assist}" ${S.assist?'':'inert'}><div class="v4-assist-inner"><div class="ia"><div class="row between"><span class="ia-t">${icon('spark')} Assistente de agenda</span>${btn('Fechar','assist','','btn ghost')}</div><p class="small muted">${sandbox?'Planeje seus atendimentos no ambiente de teste. Revise antes de aplicar.':'Escreva uma data e um intervalo para abrir horários de chat. Confira a prévia antes de aplicar.'} Não inclua informações de pacientes.</p>
 <div class="v4-ai-section">${sandbox?`<label for="v4-ia-text" class="v4-ai-label">1. Planejar horários</label><label class="v4-scope"><input id="v4-week-scope" type="checkbox"> Usar semana selecionada · ${esc(days[0].split('-').reverse().join('/'))} a ${esc(days[6].split('-').reverse().join('/'))}</label>`:''}<div class="ia-in"><input id="v4-ia-text" type="text" aria-label="Comando de agenda" placeholder="${sandbox?'Ex.: vídeo das 8 às 12, terça e quinta':'Ex.: amanhã das 14 às 16'}" maxlength="160" ${!agendaEditable()?'disabled':''}>${btn('Revisar','ia-preview','','btn primary',!agendaEditable())}</div><div id="v4-ia-result" aria-live="polite"></div></div>
 ${sandbox?`<div class="v4-ai-section"><label for="v4-rec-text" class="v4-ai-label">2. Repetir semana</label><p class="small muted">Use os horários já aplicados na semana selecionada. Até 90 dias, sempre com data final.</p><div class="ia-in"><input id="v4-rec-text" type="text" maxlength="160" placeholder="Ex.: a cada 15 dias por três meses" ${!agendaEditable()?'disabled':''}>${btn('Revisar','ia-extra-preview','rec','btn primary',!agendaEditable())}</div><div id="v4-rec-result" aria-live="polite"></div></div>
 <div class="v4-ai-section"><label for="v4-now-text" class="v4-ai-label">3. Disponibilidade imediata</label><p class="small muted">Ative chat ou vídeo por tempo definido. Apenas simulação.</p><div class="ia-in"><input id="v4-now-text" type="text" maxlength="160" placeholder="Ex.: chat agora por duas horas" ${!agendaEditable()?'disabled':''}>${btn('Revisar','ia-extra-preview','now','btn primary',!agendaEditable())}</div><div class="v4-now-list">${immediateStatus()}</div><div id="v4-now-result" aria-live="polite"></div></div>`:''}</div></div></div>`}
async function previewExtra(button,kind){
 if(!inPreview()||!agendaEditable()||!['rec','now'].includes(kind))return;
 const input=document.getElementById('v4-'+kind+'-text'),result=document.getElementById('v4-'+kind+'-result'),value=input?.value.trim()||'';
 if(!result||!value)return toast('Descreva o que deseja configurar.');
 const seq=++assistantRequest,valid=()=>seq===assistantRequest&&result.isConnected&&S.assist&&input.value.trim()===value;
 S.assistPreview=null;document.getElementById('v4-ia-result')?.replaceChildren();clearExtraDraft();
 result.innerHTML=assistantLoading(kind==='rec'?'Preparando repetição':'Preparando disponibilidade');assistantBusy(true);button.disabled=true;
 try{
  const data=await api(SANDBOX_BASE+(kind==='rec'?'/recorrencia':'/imediato'),{method:'POST',json:kind==='rec'?{texto:value,data:S.day}:{texto:value}},true);
  if(!valid())return;
  if(kind==='rec'){const plan=validatedSandboxPlan(data,true);if(!plan)throw Error('Prévia inválida.');S.extraPreview={kind,plan};result.innerHTML=`<p class="small muted">Repete a cada ${Number(data.passo_dias)} dias, por até ${Number(data.duracao_dias)} dias.${data.limite90?' Limite de 90 dias a partir de hoje: datas posteriores não serão criadas.':''}</p>`+sandboxPreviewMarkup(plan,true);}
  else{const t=+new Date(data.ate);if(!['chat','video'].includes(data.modalidade)||!Number.isFinite(t)||t<=Date.now()||t>Date.now()+12*3600000)throw Error('Prévia inválida.');S.extraPreview={kind,modalidade:data.modalidade,ate:data.ate};result.innerHTML=`<div class="ia-it"><b>${slotPill(data.modalidade)} Disponível por ${Number(data.minutos)} minutos</b><p>Até ${esc(fmt(data.ate))}. Não publica disponibilidade real.</p>${btn('Ativar teste','ia-extra-apply','','btn primary')}</div>`;}
 }catch(e){if(valid())result.textContent=e.message;}
 finally{if(button.isConnected&&seq===assistantRequest){button.disabled=false;assistantBusy(false);}}
}
function toggleAssist(){
 S.assist=!S.assist;assistantRequest++;if(!S.assist){S.assistPreview=null;clearExtraDraft();const b=app.querySelector('[data-a="ia-preview"]');if(b&&agendaEditable())b.disabled=false;document.getElementById('v4-ia-result')?.replaceChildren();}const region=document.getElementById('v4-assistant-region');
 if(!region)return render();
 region.classList.toggle('is-open',S.assist);region.inert=!S.assist;region.setAttribute('aria-hidden',String(!S.assist));
 const toggle=app.querySelector('.v4-assistant-toggle');if(toggle){toggle.classList.toggle('active',S.assist);toggle.setAttribute('aria-expanded',String(S.assist));if(!S.assist)toggle.focus();}
}

function proAgenda(){const days=weekDays();return `<div class="card cal">${sandboxAgendaError()}<div class="cal-head"><div><h2>Minha agenda</h2><p class="small muted">Selecione um horário para abrir ou fechar agendamentos.</p></div>${assistToggle()}</div>${assistCard()}<div class="cal-toolbar"><div class="row">${btn('‹','shift',-7)}${btn('Hoje','today')}${btn('›','shift',7)}<b>${esc(dayLabel(days[0]))} – ${esc(dayLabel(days[6]))}</b></div><div class="view-switch">${[['simples','Simples'],['semana','Semana'],['mes','Mês']].map(([k,l])=>`<button data-a="mode" data-v="${k}" class="${S.mode===k?'on':''}">${l}</button>`).join('')}</div></div>${modeSelector()}<div class="leg small muted"><span><i class="o"></i>${inPreview()?'Chat':'Agendável'}</span>${inPreview()?'<span><i class="v"></i>Vídeo (teste)</span><span><i class="v4-legend-both"></i>Chat + vídeo</span>':''}<span><i class="s"></i>Confirmado</span><span><i class="x"></i>Bloqueado</span></div><div class="cal-footer day-actions"><b>${esc(dayLabel(S.day))}</b><div class="row">${isBlocked(S.day)?btn('Desbloquear dia','unblock-day',S.day,'btn sm primary',!agendaEditable()):btn('Bloquear dia','close-day',S.day,'btn sm',!agendaEditable()||S.day<dayKey(Date.now()))}${btn('Repetir próxima semana','repeat',S.day,'btn sm',!agendaEditable()||isBlocked(S.day)||!slotsFor(S.day).length)}</div></div><div id="cal-grid">${S.mode==='semana'?weekCal(days):S.mode==='mes'?monthCal():simpleCal(days)}</div></div>`}
function proGanhos(){const g=inPreview()?[]:S.ganhos;if(g===null)return `<div class="card">Ganhos indisponíveis. ${btn('Atualizar','refresh')}</div>`;const today=dayKey(Date.now()),ini=today.slice(0,8)+(Number(today.slice(-2))<=15?'01':'16'),q=g.filter(x=>dayKey(x.horario_agendado)>=ini),known=q.filter(x=>x.repasse_centavos!=null),total=known.reduce((a,x)=>a+Number(x.repasse_centavos),0);return `<div class="gan"><div class="gan-h"><div class="gan-ic">${icon('wallet')}</div><div><h3>Ganhos</h3><p>Estimativa com base nos atendimentos realizados e repasses registrados.</p></div></div><div class="gan-q">Quinzena atual · valor registrado</div><div class="gan-v">${money(total)}</div><div class="gan-rep"><span>Consultas realizadas</span><b>${q.length}</b></div><div class="small muted" style="margin-top:10px">Consultas por chat: R$ 119,90; repasse contratual V4 de 70%. ${q.length!==known.length?'Há atendimentos sem valor de repasse registrado.':''}</div>${q.map(x=>`<div class="row between" style="padding:10px 0;border-bottom:1px solid var(--line)"><span>${esc(fmt(x.horario_agendado))} · ${x.modalidade==='video'?'Vídeo + chat':'Chat'}</span><b>${money(x.repasse_centavos)}</b></div>`).join('')}</div>`}
function notificationCard(){
 const p=noticeState().notify;const options=[['email','E-mail','Receber confirmações e avisos de novas solicitações.','mail'],['whatsapp','WhatsApp','Receber avisos pela Julie.','message'],['push','Push (no dispositivo)','Receber alertas no celular ou computador.','bell']];
 return `<section class="v4-notification-card" id="v4-notification-card"><div class="v4-notification-heading">${icon('bell')}<div><h3>Como quer receber os avisos?</h3><p>O sininho do painel permanece disponível. Escolha também seus canais externos.</p></div></div>${inPreview()?'<div class="v4-notice-sandbox">Preferências apenas para simulação. Nenhum e-mail, WhatsApp ou push será enviado aqui.</div>':''}${!p?'<div class="v4-error" role="alert">'+esc(inPreview()?(S.sandbox.notifyError||'Carregando preferências de teste…'):'Preferências indisponíveis no momento.')+'</div>'+btn('Atualizar','refresh','','btn sm'):options.map(([key,label,sub,ic])=>`<label class="v4-notification-option">${icon(ic)}<span><b>${label}</b><small>${sub}</small><small class="${p.disponiveis[key]?'v4-notice-available':'v4-upcoming'}">${inPreview()?'Apenas simulação · sem envio':p.disponiveis[key]?'Disponível nesta conta':'Entrega ainda não disponível · salve sua preferência'}</small></span><input type="checkbox" data-notice-pref="${key}" ${p.preferencias[key]?'checked':''}><span class="v4-pref-switch" aria-hidden="true"></span></label>`).join('')+'<div class="v4-notification-actions">'+btn(inPreview()?'Salvar simulação':'Salvar preferências','save-notices','','btn primary')+'</div>'}</section>`
}
function notificationBell(){
 const n=inPreview()?0:S.pedidos.length;
 return `<div class="v4-notification-pop"><button type="button" class="v4-theme-toggle v4-bell-toggle" data-a="notices" aria-label="Notificações do painel${n?', '+n+' solicitações pendentes':''}" aria-expanded="false" aria-controls="v4-bell-menu">${icon('bell')}${n?'<i class="v4-bell-count">'+Math.min(n,99)+'</i>':''}</button><div class="v4-bell-menu" id="v4-bell-menu" hidden><b>Notificações</b><p>${n?esc(n+' solicitação(ões) aguardando um horário.'):'Nenhuma nova solicitação neste momento.'}</p>${btn('Ver solicitações','tab','atend','btn sm')}${btn('Preferências','tab','perfil','btn sm ghost')}</div></div>`
}
function installedPanel(){try{return window.parent.cjV4Installed?.()||matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}catch{return false}}
function installCard(){const installed=installedPanel();return `<section class="v4-install-card"><div>${icon('phone')}<div><h3>Seu painel na tela inicial</h3><p>${installed?'Painel aberto como aplicativo.':'Instale o mesmo painel para acessar rapidamente no celular.'}</p></div></div>${installed?'':btn('Adicionar à tela inicial','install-pwa','','btn sm',inPreview())}<div id="v4-install-help" aria-live="polite"></div></section>`}
async function installPanel(){
 if(inPreview())return;
 let result='manual';try{result=await window.parent.cjV4RequestInstall?.()||'manual'}catch{}
 const help=document.getElementById('v4-install-help');if(!help)return;
 if(result==='installed'){help.textContent='O painel já está aberto como aplicativo.';return;}
 if(result==='accepted'){help.textContent='Solicitação de instalação aceita pelo navegador.';return;}
 if(result==='dismissed'){help.textContent='Você pode instalar quando preferir.';return;}
 const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
 help.textContent=ios?'No Safari, toque em Compartilhar e depois em Adicionar à Tela de Início.':'No navegador, abra o menu e procure Instalar aplicativo ou Adicionar à tela inicial. Se a opção não aparecer, continue usando o painel normalmente.';
}
function proPerfil(){const p=current(),bio=p.bio||'';return `<div class="profile-workspace"><div class="card profile-editor"><div class="section-label"><h2>Perfil profissional</h2></div><div class="profile-photo">${av(p,'xl')}<div><h3>${esc(p.nome_exibicao||p.nome)}</h3><div class="muted small">CRM ${esc(p.crm)}-${esc(p.uf||'')} · RQE ${esc(p.rqe)}</div><label class="btn sm photo-upload">${icon('image')} Adicionar foto<input type="file" id="foto" accept="image/jpeg,image/png,image/webp" ${inPreview()?'disabled':''} hidden></label></div></div><label class="bio-label" for="bio-pro">Currículo / bio profissional</label><p class="field-help">Conte sua formação, experiência clínica e áreas de atuação.</p><textarea id="bio-pro" maxlength="900" rows="7" placeholder="Formação e experiência profissional" ${inPreview()?'readonly':''}>${esc(bio)}</textarea><div class="bio-bottom"><span id="bio-count">${bio.length}/900</span>${btn('Salvar perfil '+icon('check'),'save-profile','','btn primary',inPreview())}</div><div class="profile-credentials"><h3>Dados de credenciamento</h3><div><span>Especialidade</span><strong>${esc(sp(p.especialidade))}</strong></div><div><span>RQE</span><strong>${esc(p.rqe||'—')}</strong></div><div><span>Consulta por chat</span><strong>R$ 119,90</strong></div><div><span>Repasse</span><strong>70% · R$ 83,93</strong></div><p class="small muted">Dados oficiais e publicação são gerenciados pela administração.</p></div><div id="v4-upgrade-pref"></div>${notificationCard()}${installCard()}</div><aside class="public-preview"><div class="section-label"><h3>Como o paciente vê</h3><span>Prévia</span></div><div class="preview-inner">${av(p,'xl')}<h3>${esc(p.nome_exibicao||p.nome)}</h3><p>${esc(sp(p.especialidade))}</p><small>CRM ${esc(p.crm)} · RQE ${esc(p.rqe)}</small><hr><h4>Sobre o profissional</h4><p id="bio-preview">${esc(bio||'Sua apresentação aparecerá aqui.')}</p></div></aside></div>`}
function renderPro(){
 const p=current(),t=inPreview()?S.previewTab:S.tab,body={atend:proAtend,agenda:proAgenda,ganhos:proGanhos,perfil:proPerfil}[t]||proAtend;
 return `${inPreview()?`<div class="v4-preview-panel row between"><span>Ambiente de teste · horários não aparecem no site/app</span><div class="v4-sandbox-actions">${btn(icon('calendar')+' Atualizar','refresh','','btn sm')}${btn('Limpar agenda de teste','sandbox-reset','','btn sm',!agendaEditable())}${btn('Voltar à administração','preview-off','','btn sm')}</div></div>`:''}<div class="pro-layout"><aside class="side"><div class="who"><div class="row" style="gap:10px;margin-bottom:10px">${av(p)}<div><b>${esc(p.nome_exibicao||p.nome)}</b><div class="small muted">${esc(sp(p.especialidade))}</div></div></div><div class="small muted">Especialista · CRM ${esc(p.crm||'—')}</div></div><nav class="nav">${nav.map(([k,l,ic])=>`<button data-a="tab" data-v="${k}" class="${t===k?'on':''}"><span class="ni">${icon(ic)}</span><span class="nl">${l}</span>${k==='atend'&&!inPreview()&&S.pedidos.length?`<span class="count">${S.pedidos.length}</span>`:''}</button>`).join('')}</nav></aside><main><div class="pagehead"><div><h1>${nav.find(n=>n[0]===t)?.[1]||'Atendimento'}</h1></div><div class="v4-professional-tools"><span class="profile-state"><span class="dot on"></span>Especialista</span>${notificationBell()}${themeButton()}</div></div>${activeConsults().length?`<div class="active-consultations" aria-label="Consultas em andamento">${activeConsults().map(c=>`<button class="active-consultation" data-a="consulta" data-v="${c.id}"><span class="active-consult-icon">${icon('message')}</span><span><small>Consulta em andamento</small><strong>${esc(c.paciente_nome)}</strong></span><span class="active-return">Retomar ${icon('chevron')}</span></button>`).join('')}</div>`:''}${body()}</main></div>`
}
function admOperacao(){const grouped=S.sols.filter(r=>r.status!=='encerrada');return `<div class="grid2"><div class="card"><h3>Especialistas credenciados no V4</h3>${S.medicos.filter(m=>m.v4_rqe_verificado_em).map(m=>`<div class="row between" style="padding:10px 0;border-bottom:1px solid var(--line)"><div><b>${esc(m.nome_exibicao||m.nome)}</b><div class="small muted">${esc(sp(m.especialidade))}</div></div><span class="tag ${m.credencial_criada?'':'amber'}">${m.credencial_criada?'Acesso criado':'Convite pendente'}</span></div>`).join('')||empty('Nenhum credenciado','Envie um convite na aba Credenciamento.')}</div><div class="card"><h3>Solicitações de consulta</h3>${grouped.length?grouped.map(r=>{const o=S.ofertas.find(x=>x.solicitacao_id===r.id),selected=r.especialista_id!=null?S.medicos.find(m=>Number(m.id)===Number(r.especialista_id)):null;return `<div style="padding:12px 0;border-bottom:1px solid var(--line)"><div class="row between"><b>${esc(sp(r.especialidade))} · ${esc(pref(r.preferencia))}</b><span class="tag amber">${esc(sts(o?.estado||r.status))}</span></div><div class="small muted">${esc(r.nome)} · ${esc(r.contato)}</div>${r.especialista_id!=null?'<div class="small muted">Profissional escolhido: '+esc(selected?.nome_exibicao||selected?.nome||'Profissional selecionado')+'</div>':''}${o?.horario?`<div class="small muted">${esc(fmt(o.horario))} · ${esc(o.especialista)}</div>`:''}${o?.link?btn('Copiar link de pagamento','copy',r.id,'btn sm primary'):''}</div>`}).join(''):empty('Nenhuma solicitação','Pedidos chegam aqui automaticamente.','message')}</div></div>`}
function admCred(){const field=(id,l,kind='text')=>`<label class="v4-field">${l}<input id="${id}" type="${kind}" autocomplete="off"></label>`;return `<div class="card"><h3>Credenciar especialista</h3><p class="small muted">Após conferir CRM/RQE no CFM e contrato assinado, envie convite para o médico criar sua própria senha.</p><div class="v4-form-grid">${field('ne-nome','Nome completo')}<label class="v4-field">Tratamento<select id="ne-trat"><option value="dr">Dr.</option><option value="dra">Dra.</option></select></label>${field('ne-exib','Nome de exibição (como o paciente vê)')}${field('ne-mail','E-mail confirmado','email')}<label class="v4-field">Especialidade<select id="ne-esp"><option value="psiquiatria">Psiquiatria</option><option value="endocrinologia">Endocrinologia</option><option value="ginecologia">Ginecologia</option></select></label>${field('ne-crm','CRM')}${field('ne-uf','UF')}${field('ne-rqe','RQE')}</div><div class="v4-actions row"><label class="chk"><input type="checkbox" id="ne-cfm"> CRM/RQE e contrato conferidos</label>${btn('Convidar para o painel','invite','','btn primary')}</div></div><div class="card"><div class="tbl"><table><thead><tr><th>Profissional</th><th>Especialidade</th><th>RQE</th><th>Acesso</th><th>V4</th><th>No site</th></tr></thead><tbody>${S.medicos.map(m=>`<tr><td><b>${esc(m.nome_exibicao||m.nome)}</b><div class="small muted">CRM ${esc(m.crm)}-${esc(m.uf)}</div></td><td>${esc(sp(m.especialidade))}</td><td>${esc(m.rqe||'—')}</td><td><span class="tag ${m.credencial_criada?'':'gray'}">${m.credencial_criada?'Conta criada':m.v4_convite_criado_em?'Convite emitido':'Sem convite'}</span></td><td><span class="tag ${m.v4_rqe_verificado_em?'':'gray'}">${m.v4_rqe_verificado_em?'Credenciado':'Legado'}</span></td><td>${m.v4_rqe_verificado_em&&m.ativo?`<label class="rf-site"><input type="checkbox" role="switch" data-site="${esc(m.id)}" ${m.visivel?'checked':''} aria-label="Mostrar ${esc(m.nome_exibicao||m.nome)} no site"><span>${m.visivel?'Aparece':'Oculto'}</span></label>${m.visivel&&!m.credencial?'<div class="small muted">Aparece depois que criar a senha</div>':''}`:'<span class="small muted">Não disponível</span>'}</td></tr>`).join('')}</tbody></table></div></div>`}
function admAgenda(){return `<div class="card"><div class="tbl"><table><thead><tr><th>Horário</th><th>Paciente</th><th>Especialista</th><th>Status</th><th>Pagamento</th></tr></thead><tbody>${S.ags.map(a=>`<tr><td>${esc(fmt(a.horario_agendado))}</td><td>${esc(a.paciente_nome)}</td><td>${esc(a.especialista_nome)}</td><td>${esc(sts(a.status))}</td><td>${esc(sts(a.pagamento_status))}</td></tr>`).join('')||'<tr><td colspan="5">Nenhum agendamento</td></tr>'}</tbody></table></div></div>`}
function admFin(){const p=S.ags.filter(a=>a.pagamento_status==='confirmado'),v=p.reduce((s,a)=>s+Number(a.total_pago_centavos||0),0),rep=p.filter(a=>a.v4_repasse_centavos!=null).reduce((s,a)=>s+Number(a.v4_repasse_centavos),0);return `<div class="kpis"><div class="kpi"><div class="l">Últimos pagamentos confirmados</div><div class="v">${money(v)}</div></div><div class="kpi"><div class="l">Repasse V4 registrado</div><div class="v">${money(rep)}</div></div><div class="kpi"><div class="l">Consultas pagas</div><div class="v">${p.length}</div></div></div><p class="small muted">Valores dos últimos 200 agendamentos; não equivalem a um fechamento financeiro completo.</p>`}
function admRegras(){return `<div class="card"><h3>Preço e repasse</h3><div class="cfg"><label>Consulta por chat<strong>R$ 119,90</strong></label><label>Repasse contratual<strong>70% · R$ 83,93</strong></label><label>Vídeo + chat<strong>R$ 199,90 · desativado</strong></label></div><hr><h3>Regras operacionais</h3><div class="cfg"><label>Oferta de horário<strong>Até 15 minutos</strong></label><label>Agenda<strong>Até 90 dias</strong></label><label>Pagamento<strong>Cartão</strong></label></div><p class="small muted">Configuração vigente. Novas modalidades são liberadas após homologação.</p></div>`}
function admLog(){return `<div class="card"><h3>Solicitações registradas</h3>${S.sols.map(r=>`<div class="notif">${esc(sp(r.especialidade))} · ${esc(sts(r.status))}<div class="c">${esc(fmt(r.created_at))}</div></div>`).join('')||empty('Nenhuma solicitação','Os registros aparecerão aqui.')}</div>`}
function renderAdmin(){const f={operacao:admOperacao,cred:admCred,agenda:admAgenda,fin:admFin,regras:admRegras,log:admLog}[S.tab]||admOperacao;return `<div class="pagehead"><div><div class="small muted">Especialistas</div><h1>Administração</h1></div><div class="row">${btn('Visão do especialista','preview','','btn') }${btn('Atualizar','refresh','','btn sm')}</div></div><div class="admin-summary"><div><span>Credenciados V4</span><strong>${S.medicos.filter(m=>m.v4_rqe_verificado_em).length}</strong></div><div><span>Acesso criado</span><strong>${S.medicos.filter(m=>m.v4_rqe_verificado_em&&m.credencial_criada).length}</strong></div><div><span>Solicitações</span><strong>${S.sols.length}</strong></div><div><span>Consultas pagas</span><strong>${S.ags.filter(a=>a.pagamento_status==='confirmado').length}</strong></div></div><div class="atabs">${admTabs.map(([k,l])=>`<button data-a="adm" data-v="${k}" class="${S.tab===k?'on':''}">${l}</button>`).join('')}</div>${f()}`}
function render(){if(S.selected)return;assistantRequest++;S.assistPreview=null;S.extraPreview=null;app.innerHTML=(S.err?`<div class="v4-error">${esc(S.err)}</div>`:'')+(admin&&!S.preview?renderAdmin():renderPro());applyTheme();animarNumeros();}
// Contador da fila: anima só quando o número muda de verdade.
let ultimoNum=null;function animarNumeros(){const el=app.querySelector('.rf-num');if(!el)return;const para=Number(el.dataset.num),de=ultimoNum;ultimoNum=para;if(de===null||de===para||semMovimento())return;el.classList.remove('rf-num-muda');void el.offsetWidth;el.classList.add('rf-num-muda')}
async function refresh(){if(S.busy||S.selected)return;S.busy=true;try{S.err='';if(inPreview())await loadSandbox();else if(admin)await loadAdmin();else if(!await loadDoctor())return;render();}catch(e){S.err=e.message;app.innerHTML=`<div class="card"><h3>Não foi possível carregar o painel</h3><p>${esc(e.message)}</p>${btn('Tentar novamente','refresh','','btn')}</div>`}finally{S.busy=false}}
async function changeAgenda(json){
 if(S.busy||!agendaEditable()||!inPreview()&&(json.acao==='adicionar_lote'||json.modalidade==='video'))return;
 const sandbox=inPreview(),target=agendaState();S.busy=true;
 try{
  const r=await api(sandbox?SANDBOX_BASE+'/agenda':'/api/especialista/v4/agenda',{method:'PATCH',json},sandbox);
  readAgenda(r,target);
  if(!sandbox){const pedidos=await api('/api/especialista/v4/solicitacoes',{},false).catch(()=>null);if(pedidos){S.pedidos=pedidos.solicitacoes||[];S.opcoes=pedidos.slots||[]}}
  toast(sandbox?'Agenda de teste atualizada.':'Agenda atualizada.');render();
 }catch(e){toast(e.message);if(sandbox){target.agendaError=e.message;target.agendaReady=false;render();}}finally{S.busy=false}
}


let clinical=null,chatMsgs=[],lastChat=0,noteDraft='',chatDraft='',clinicalBusy=false,memedView=false;
window.cjV4CanLeave=()=>!clinicalBusy&&!noteDraft.trim()&&!chatDraft.trim()&&!memedView&&!window.cjV4Clinico?.emChamada();
function clinicalPath(suffix=''){return '/api/especialista/consulta/'+encodeURIComponent(S.selected)+suffix}
function renderClinical(){
 if(!clinical)return;const c=clinical,open=c.status==='em_andamento',now=Date.now(),allowed=now>=+new Date(c.horario_agendado)-15*MIN&&now<=+new Date(c.horario_agendado)+120*MIN,X=window.cjV4Clinico;
 const pront=`<div class="cx-pront">${c.prontuario_texto?`<pre class="cx-pront-salvo">${esc(c.prontuario_texto)}</pre>`:''}${open?`<label for="v4-note">Nova evolução</label><textarea id="v4-note" class="v4-note" rows="8" placeholder="Queixa, exame, hipóteses e conduta">${esc(noteDraft)}</textarea><div class="row" style="margin-top:10px">${btn('Salvar evolução','save-note','','btn primary')}</div>`:(c.prontuario_texto?'':'<p class="small muted">O prontuário abre quando a consulta começa.</p>')}</div>`;
 app.innerHTML=`<div class="cx-head"><button type="button" class="cx-back" data-a="close-clinical" aria-label="Voltar ao portal" title="Voltar ao portal"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button><div class="cx-quem"><h1>${esc(c.paciente_nome)}</h1><small>${c.modalidade==='video'?'Vídeo e chat':'Chat'}, ${esc(diaRel(c.horario_agendado).toLowerCase())} às ${esc(hora(c.horario_agendado))}, ${esc(sts(c.status).toLowerCase())}</small></div><div class="cx-acts">${themeButton()}${!open?btn('Iniciar consulta','start','','btn primary',!allowed):btn('<span class="cx-longo">Encerrar consulta</span><span class="cx-curto">Encerrar</span>','end','','btn dark')}</div></div>${!allowed&&!open?banner('O atendimento fica disponível no horário confirmado.'):''}<div id="cx-upgrade"></div><div class="chat clinical-chat cx-chat"><div class="msgs" id="v4-msgs" role="log" aria-label="Mensagens da consulta"></div><div class="chat-in"><button type="button" class="chat-clip" data-a="attach-chat" title="Anexar documento" aria-label="Anexar documento" ${!open?'disabled':''}>${icon('clip')}</button><input type="file" id="v4-anexo" accept="application/pdf,image/png,image/jpeg,image/gif" hidden ${!open?'disabled':''}><input type="text" id="v4-message" maxlength="4000" aria-label="Mensagem" placeholder="${open?'Escreva sua mensagem':'O chat abre quando a consulta começa'}" value="${esc(chatDraft)}" ${!open?'disabled':''}><button type="button" class="chat-send" data-a="send-chat" title="Enviar mensagem" aria-label="Enviar mensagem" ${!open?'disabled':''}>${icon('send')}</button></div></div>${X?X.dock(c)+X.janelaNotas(pront):'<div class="card">'+pront+'</div>'}`;
 applyTheme();renderChat();X?.montar(c);
}
function renderChat(){
 const el=document.getElementById('v4-msgs');if(!el)return;
 const near=el.scrollHeight-el.scrollTop-el.clientHeight<100,primeira=!el.dataset.vistos;const vistos=new Set((el.dataset.vistos||'').split(',').filter(Boolean));el.innerHTML=chatMsgs.length?chatMsgs.map(m=>{const u=urlSafe(m.arquivo_url),mine=['especialista','medico'].includes(m.autor),novo=!primeira&&!vistos.has(String(m.id));return `<div class="msg v4-msg ${mine?'me':''} ${novo?'rf-chega':''}">${u?`<a class="v4-secure-link" style="color:inherit" href="${esc(u)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${icon('file')} ${esc(m.texto||'Documento')}</a>`:esc(m.texto||'')}<span class="v4-chat-time">${m.criado_em?esc(hm(m.criado_em)):''}</span></div>`}).join(''):empty('Nenhuma mensagem','O chat começa quando o atendimento estiver disponível.','message');
 el.dataset.vistos=chatMsgs.map(m=>m.id).join(',')||'-';
 if(near||chatMsgs.length===1)el.scrollTo({top:el.scrollHeight,behavior:primeira?'auto':'smooth'});
}
async function loadChat(reset=false){if(!S.selected||memedView)return;const id=S.selected;try{const r=await api('/api/especialista/chat/'+encodeURIComponent(id)+(reset?'':'?desde='+lastChat),{},false);if(S.selected!==id||memedView)return;if(reset){chatMsgs=[];lastChat=0;}const seen=new Set(chatMsgs.map(m=>m.id));let added=false;for(const m of r.mensagens||[]){if(!seen.has(m.id)){chatMsgs.push(m);seen.add(m.id);added=true;}lastChat=Math.max(lastChat,Number(m.id)||0);}if(reset||added)renderChat()}catch(e){if(reset)toast(e.message)}}
async function openClinical(id){if(inPreview()||!future().some(c=>Number(c.id)===Number(id)))return;S.selected=Number(id);clinicalBusy=true;chatMsgs=[];lastChat=0;noteDraft='';chatDraft='';memedView=false;try{const r=await api(clinicalPath(),{},false);clinical=r.consulta;renderClinical();await loadChat(true)}catch(e){S.selected=null;clinical=null;toast(e.message);render()}finally{clinicalBusy=false}}
async function reloadClinical(){const r=await api(clinicalPath(),{},false);clinical=r.consulta;renderClinical();}
async function saveNote(){const txt=noteDraft.trim();if(!txt)return true;await api(clinicalPath('/prontuario'),{method:'PUT',json:{prontuario:txt,append:true}},false);noteDraft='';return true}
async function clinicalAction(a){
 if(clinicalBusy||!S.selected)return;clinicalBusy=true;
 try{
  if(a==='close-clinical'){
   if((noteDraft.trim()||chatDraft.trim())&&!confirm('Há uma evolução ou mensagem ainda não salva/enviada. Deseja voltar?'))return;
   window.cjV4Clinico?.sair();S.selected=null;clinical=null;chatMsgs=[];lastChat=0;noteDraft='';chatDraft='';memedView=false;return refresh();
  }
  if(a==='start'){if(!confirm('Iniciar este atendimento?'))return;await api(clinicalPath('/iniciar'),{method:'PUT'},false);await reloadClinical();return;}
  if(a==='save-note'){if(!noteDraft.trim())return toast('Escreva uma evolução.');await saveNote();await reloadClinical();toast('Evolução salva.');return;}
  if(a==='end'){if(!confirm(chatDraft.trim()?'Encerrar sem enviar a mensagem que está em edição?':'Encerrar esta consulta?'))return;await saveNote();await window.cjV4Clinico?.encerrarVideo();await api(clinicalPath('/encerrar'),{method:'PUT',json:{}},false);window.cjV4Clinico?.sair();S.selected=null;clinical=null;chatMsgs=[];lastChat=0;chatDraft='';return refresh();}
  if(a==='send-chat'){
   const input=document.getElementById('v4-message'),txt=input?.value.trim();if(!txt)return;
   await api('/api/especialista/chat/'+S.selected,{method:'POST',json:{texto:txt}},false);if(input.value.trim()===txt){input.value='';chatDraft='';}await loadChat();return;
  }
  if(a==='memed'){if(noteDraft.trim()){await saveNote();}memedView=true;app.innerHTML=`<div class="pagehead"><h1>Prescrição e prontuário assistido</h1>${btn('Voltar à consulta','memed-back','','btn')}</div><iframe class="v4-clinical-frame" title="Prescrição Memed" src="/panel-v4-specialist-view.html?v=4&clinical=${encodeURIComponent(S.selected)}"></iframe>`;return;}
  if(a==='memed-back'){memedView=false;await reloadClinical();await loadChat(true);return;}
 }catch(e){toast(e.message)}finally{clinicalBusy=false}
}
setInterval(()=>{if(S.selected&&!memedView&&!document.hidden&&!clinicalBusy)loadChat()},5000);

function selectDay(d){if(d<shift(dayKey(Date.now()),-7)||d>shift(dayKey(Date.now()),90)){toast('Agenda limitada aos próximos 90 dias.');return}S.day=d;S.assistPreview=null;render()}
app.addEventListener('click',async e=>{
 const b=e.target.closest('[data-a]');if(!b||b.disabled)return;const a=b.dataset.a,v=b.dataset.v;
 // Administrative POV only supports the isolated sandbox and its own view navigation.
 if(inPreview()&&!['theme','notices','refresh','tab','preview-off','day','today','shift','mode','assist','ia-preview','ia-apply','range','remove','cell','close-day','unblock-day','repeat','sandbox-reset','save-notices','sandbox-mode','ia-extra-preview','ia-extra-apply','ia-now-stop'].includes(a))return;
 if(inPreview()&&S.busy&&!['theme','notices'].includes(a))return;
 if(a==='theme')return toggleTheme();if(a==='install-pwa')return installPanel();if(a==='notices'){const menu=document.getElementById('v4-bell-menu');if(menu){menu.hidden=!menu.hidden;b.setAttribute('aria-expanded',String(!menu.hidden));}return;}if(a==='attach-chat'){document.getElementById('v4-anexo')?.click();return;}if(a==='refresh'){return refresh()}if(a==='tab'){if(inPreview())S.previewTab=v;else S.tab=v;S.assist=false;return render()}if(a==='adm'){S.tab=v;return render()}if(a==='preview'){if(!admin||S.busy)return;S.preview=true;S.previewTab='atend';S.assist=false;S.mode='simples';S.sandboxMode='chat';S.day=dayKey(Date.now());S.sandbox={slots:[],videoSlots:[],blocked:[],notify:null,agendaReady:false,agendaError:'',notifyError:''};render();return refresh()}if(a==='preview-off'){S.preview=false;S.assist=false;S.err='';return render()}
 if(a==='day')return selectDay(v);if(a==='today')return selectDay(dayKey(Date.now()));if(a==='shift')return selectDay(shift(S.day,Number(v)));if(a==='mode'){S.mode=v;return render()}if(a==='sandbox-mode'){if(inPreview()&&['chat','video'].includes(v)){S.sandboxMode=v;return render()}return;}if(a==='assist')return toggleAssist()
 if(['close-clinical','start','save-note','end','send-chat','memed','memed-back'].includes(a))return clinicalAction(a);if(a==='consulta')return openClinical(v);
 if(a==='copy'){const o=S.ofertas.find(x=>x.solicitacao_id===v),u=urlSafe(o?.link);if(u&&u.startsWith('https://consultaja24h.com.br/especialistas/confirmar/#'))try{await navigator.clipboard.writeText(u);toast('Link copiado.')}catch{prompt('Copiar link de pagamento',u)}return;}
 if(a==='sandbox-reset'){if(inPreview()&&agendaEditable()&&confirm('Limpar todos os horários e bloqueios exclusivamente da agenda de teste?'))return changeAgenda({acao:'resetar'});return;}
 if(a==='ia-preview')return previewAssistant(b);
 if(a==='ia-extra-preview')return previewExtra(b,v);
 if(a==='ia-extra-apply'&&inPreview()&&agendaEditable()){const r=S.extraPreview;if(!r)return;if(r.kind==='rec'&&confirm('Aplicar '+r.plan.horarios.length+' horários de teste em '+r.plan.days.length+' dias?'))return changeAgenda({acao:'adicionar_recorrencia',grupos:r.plan.grupos});if(r.kind==='now'&&confirm('Ativar disponibilidade somente no teste até '+fmt(r.ate)+'?'))return changeAgenda({acao:'imediato',modalidade:r.modalidade,ate:r.ate});return;}
 if(a==='ia-now-stop'&&inPreview()&&agendaEditable()&&['chat','video'].includes(v))return changeAgenda({acao:'encerrar_imediato',modalidade:v});

 if(a==='ia-apply'){if(!agendaEditable())return;const r=S.assistPreview;if(!r)return;const sandbox=inPreview();if(sandbox&&!r.grupos)return;if(confirm(sandbox?'Aplicar '+r.horarios.length+' horários de teste em '+r.days.length+' dia(s) específicos, conforme a prévia?':'Aplicar '+r.horarios.length+' horários desta prévia?')){S.assistPreview=null;S.day=r.day;return changeAgenda(sandbox?{acao:'adicionar_lote',grupos:r.grupos}:{acao:'adicionar',horarios:r.horarios});}return;}
 if(a==='range'){if(isBlocked(S.day))return toast('Desbloqueie o dia antes de abrir horários.');const card=b.closest('.quick-add'),ini=card?.querySelector('#range-ini')?.value||'14:00',fim=card?.querySelector('#range-fim')?.value||'16:00',start=Date.parse(S.day+'T'+ini+':00-03:00'),end=fim==='24:00'?dayTs(S.day)+D:Date.parse(S.day+'T'+fim+':00-03:00');const hs=[];for(let t=start;t<end&&hs.length<48;t+=30*MIN)if(t>Date.now())hs.push(new Date(t).toISOString());if(!hs.length)return toast('Escolha um intervalo futuro válido.');if(confirm('Abrir '+hs.length+' horário(s) '+(inPreview()?'de '+modeLabel(currentMode())+' ':'')+'neste dia?'))return changeAgenda(slotPayload('adicionar',hs));return;}
 if(a==='remove')return changeAgenda(slotPayload('remover',[v]));if(a==='cell'){if(isBlocked(dayKey(v)))return;const open=slotsByMode(currentMode()).includes(+new Date(v));return changeAgenda(slotPayload(open?'remover':'adicionar',[v]))}
 if(a==='close-day'){if(confirm('Bloquear novos agendamentos deste dia? Horários e consultas confirmadas serão preservados.'))return changeAgenda({acao:'bloquear_dia',data:v});return}
 if(a==='unblock-day'){if(confirm('Desbloquear este dia e restaurar seus horários disponíveis?'))return changeAgenda({acao:'desbloquear_dia',data:v});return}
 if(a==='repeat'){if(isBlocked(S.day))return;if(confirm('Copiar apenas os horários deste dia para a próxima semana? Horários existentes e modalidades serão preservados.'))return changeAgenda({acao:'repetir_dia',data:v});return}
 if(S.busy)return;
 if(a==='escolher'){const [rid,t]=v.split('|');S.escolha[rid]=t;delete S.confirmar[rid];tocar();return render()}
 if(a==='ofertar-cancelar'){delete S.confirmar[v];return render()}
 if(a==='ofertar'){const horario=S.escolha?.[v];if(!horario)return;
  if(S.confirmar[v]!==horario){S.confirmar={[v]:horario};tocar();clearTimeout(window.__rfConf);window.__rfConf=setTimeout(()=>{if(S.confirmar[v]){delete S.confirmar[v];if(!S.selected)render()}},6000);return render()}
  S.busy=true;b.disabled=true;b.classList.add('rf-enviando');b.textContent='Enviando';
  try{await api('/api/especialista/v4/solicitacoes/'+encodeURIComponent(v)+'/aceitar',{method:'POST',json:{horario}},false);delete S.confirmar[v];tocar();
   const r=await api('/api/especialista/v4/solicitacoes',{},false).catch(()=>null);
   transicao(()=>{if(r){S.pedidos=r.solicitacoes||[];S.opcoes=r.slots||[];S.ofertas=r.ofertas||[]}render()});toast('Horário oferecido. Avisamos quando ela pagar.')}
  catch(err){delete S.confirmar[v];toast(err.message);render()}finally{S.busy=false}return}
 if(a==='invite'&&admin){const val=id=>document.getElementById(id)?.value.trim()||'',nome=val('ne-nome'),tratamento=val('ne-trat')==='dra'?'dra':'dr',nome_exibicao=val('ne-exib')||((tratamento==='dra'?'Dra. ':'Dr. ')+nome.split(/\s+/).slice(0,2).join(' ')),email=val('ne-mail'),especialidade=val('ne-esp'),crm=val('ne-crm'),uf=val('ne-uf').toUpperCase(),rqe=val('ne-rqe');if(!nome||!email||!crm||!rqe||!/^[A-Z]{2}$/.test(uf)||!document.getElementById('ne-cfm')?.checked)return toast('Preencha e confirme os dados oficiais e o contrato.');if(!confirm('Enviar o convite para '+email+'?\nO e-mail vai chamar de: '+nome_exibicao))return;S.busy=true;b.disabled=true;try{const d=await api('/api/admin/especialistas/v4-convidar',{method:'POST',json:{nome,nome_exibicao,tratamento,email,especialidade,crm,uf,rqe,confirmado_cfm:true,contrato_assinado:true}});toast(d.convite==='enviado'?'Convite enviado.':'Cadastro preparado, mas o e-mail falhou.')}catch(err){toast(err.message)}finally{S.busy=false;refresh()}return}
 if(a==='save-notices'&&noticeState().notify){
 S.busy=true;b.disabled=true;try{const json=Object.fromEntries([...app.querySelectorAll('[data-notice-pref]')].map(el=>[el.dataset.noticePref,el.checked]));const sandbox=inPreview(),target=noticeState();const data=await api(sandbox?SANDBOX_BASE+'/notificacoes':'/api/especialista/v4/notificacoes',{method:'PATCH',json},sandbox);readNotices(data,target);const card=document.getElementById('v4-notification-card');if(card)card.outerHTML=notificationCard();toast(inPreview()?'Preferências de teste salvas. Nenhum aviso enviado.':'Preferências salvas.');}catch(err){toast(err.message)}finally{S.busy=false;b.disabled=false}return;
 }
 if(a==='save-profile'){S.busy=true;b.disabled=true;try{await api('/api/especialista/perfil',{method:'PATCH',json:{bio:document.getElementById('bio-pro').value}},false);toast('Perfil salvo.')}catch(err){toast(err.message)}finally{S.busy=false;refresh()}return}
});
app.addEventListener('change',async e=>{if(e.target.dataset.site&&admin){const t=e.target,id=t.dataset.site,v=t.checked;t.disabled=true;try{const d=await api('/api/admin/especialistas/'+encodeURIComponent(id)+'/visivel',{method:'PATCH',json:{visivel:v}});const m=S.medicos.find(x=>String(x.id)===String(id));if(m){m.visivel=d.visivel}toast(v?(d.credencial?'Especialista visível no site.':'Fica visível no site assim que criar a senha.'):'Especialista oculto no site.');render()}catch(err){t.checked=!v;toast(err.message)}finally{t.disabled=false}return}if(e.target.id==='ne-trat'||e.target.id==='ne-nome'){const ex=document.getElementById('ne-exib'),n=document.getElementById('ne-nome')?.value.trim()||'';if(ex&&(!ex.value||ex.dataset.auto==='1')&&n){ex.value=(document.getElementById('ne-trat').value==='dra'?'Dra. ':'Dr. ')+n.split(/\s+/).slice(0,2).join(' ');ex.dataset.auto='1'}}if(e.target.id==='ne-exib')e.target.dataset.auto='0';if(e.target.dataset.mais&&e.target.value){S.escolha[e.target.dataset.mais]=e.target.value;return render()}if(e.target.id==='v4-anexo'&&S.selected&&!clinicalBusy&&e.target.files?.[0]){const file=e.target.files[0];if(file.size>10*1024*1024)return toast('Documento excede 10 MB.');clinicalBusy=true;try{const fd=new FormData();fd.append('arquivo',file);await api('/api/especialista/chat/'+S.selected+'/upload',{method:'POST',body:fd},false);await loadChat();toast('Documento enviado.')}catch(err){toast(err.message)}finally{clinicalBusy=false;e.target.value='';}return;}if(e.target.id==='dia')selectDay(e.target.value);if(e.target.id==='foto'&&!inPreview()&&!S.busy&&e.target.files?.[0]){const file=e.target.files[0];if(file.size>5*1024*1024)return toast('Foto excede 5 MB.');S.busy=true;try{const fd=new FormData();fd.append('foto',file);await api('/api/especialista/foto',{method:'POST',body:fd},false);toast('Foto salva.')}catch(err){toast(err.message)}finally{S.busy=false;refresh()}}});
app.addEventListener('input',e=>{if(e.target.id==='v4-note')noteDraft=e.target.value;if(e.target.id==='v4-message')chatDraft=e.target.value;if(['v4-ia-text','v4-rec-text','v4-now-text','v4-week-scope'].includes(e.target.id)){assistantRequest++;clearExtraDraft();app.querySelectorAll('[data-a="ia-extra-preview"]').forEach(b=>b.disabled=!agendaEditable());const b=app.querySelector('[data-a="ia-preview"]');if(b&&agendaEditable())b.disabled=false;S.assistPreview=null;document.getElementById('v4-ia-result')?.replaceChildren();}if(e.target.id==='bio-pro'){const n=document.getElementById('bio-count'),p=document.getElementById('bio-preview');if(n)n.textContent=e.target.value.length+'/900';if(p)p.textContent=e.target.value||'Sua apresentação aparecerá aqui.'}});
app.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.target.id==='v4-message'){e.preventDefault();clinicalAction('send-chat');}if(e.key==='Enter'&&!e.isComposing&&e.target.id==='v4-ia-text'){e.preventDefault();app.querySelector('[data-a="ia-preview"]')?.click();}if(e.key==='Enter'&&!e.isComposing&&['v4-rec-text','v4-now-text'].includes(e.target.id)){e.preventDefault();app.querySelector('[data-a="ia-extra-preview"][data-v="'+(e.target.id==='v4-rec-text'?'rec':'now')+'"]')?.click();}});
setInterval(()=>{if(!inPreview()||!S.assist)return;const list=app.querySelector('.v4-now-list');if(list)list.innerHTML=immediateStatus();},30000);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(!themeChoice())applyTheme();});
refresh();
// Only update pending requests in foreground, never overwrite calendar/profile edits.
setInterval(async()=>{if(document.hidden||S.busy||S.selected||inPreview()||admin||S.tab!=='atend'||S.assist||document.activeElement?.tagName==='SELECT')return;try{const r=await api('/api/especialista/v4/solicitacoes',{},false);if(JSON.stringify(r.solicitacoes)!==JSON.stringify(S.pedidos)||JSON.stringify(r.slots)!==JSON.stringify(S.opcoes)){S.pedidos=r.solicitacoes||[];S.opcoes=r.slots||[];render()}}catch{}},20000);

