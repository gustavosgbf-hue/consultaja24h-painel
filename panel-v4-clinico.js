// Tela da consulta do especialista: janelas flutuantes (Vídeo, Receita, Prontuário),
// vídeo que continua flutuando fora da consulta e pedido de upgrade do paciente.
// Usa as funções globais do panel-v4-real.js (api, toast, esc, icon, S, clinical, inPreview).
(function(){
'use strict';
const $=id=>document.getElementById(id);
const mob=matchMedia('(max-width: 720px)');
const DAILY_SRC='https://unpkg.com/@daily-co/daily-js@0.96.0/dist/daily-iframe.js';
const ICON={
  video:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="14" height="14" rx="3"/><path d="m17 9 4-2v10l-4-2"/></svg>',
  receita:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/></svg>',
  notas:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/></svg>',
  min:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 12h12"/></svg>',
  max:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 15v5h-5M15 4h5v5M9 20H4v-5"/></svg>'
};
const TITULO={video:'Vídeo',receita:'Receita',notas:'Prontuário'};

/* ── janelas flutuantes ─────────────────────────── */
const topoMin=()=>{const h=document.querySelector('.cx-head');return Math.max(8,(h?h.getBoundingClientRect().bottom:64)+8)};
const PADRAO={
  video:()=>mob.matches?{w:Math.min(250,innerWidth-24),h:180,x:innerWidth-Math.min(250,innerWidth-24)-12,y:topoMin()}:{w:400,h:270,x:innerWidth-424,y:86},
  receita:()=>mob.matches?{w:innerWidth-16,h:Math.round(innerHeight*.72),x:8,y:Math.round(innerHeight*.22)}:{w:600,h:Math.min(740,innerHeight-110),x:Math.max(16,innerWidth-1040),y:86},
  notas:()=>mob.matches?{w:innerWidth-16,h:Math.round(innerHeight*.62),x:8,y:Math.round(innerHeight*.3)}:{w:420,h:520,x:24,y:110}
};
const chave=w=>'cj-v4-fw-'+w+(mob.matches?'-m':'');
const geo=el=>({x:el.offsetLeft,y:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight});
function aplicar(el,g){const t=topoMin(),mx=Math.max(8,innerWidth-g.w-8),my=Math.max(t,innerHeight-g.h-8);el.style.left=Math.min(Math.max(8,g.x),mx)+'px';el.style.top=Math.min(Math.max(t,g.y),my)+'px';el.style.width=Math.min(g.w,innerWidth-16)+'px';el.style.height=g.h+'px'}
function guardar(el){try{localStorage.setItem(chave(el.dataset.w),JSON.stringify(geo(el)))}catch(_){}}
function lerGeo(w){try{return JSON.parse(localStorage.getItem(chave(w))||'null')}catch(_){return null}}
const janela=w=>document.querySelector('.cx-fw[data-w="'+w+'"]');
const abertas=new Set();
function aoTopo(el){document.querySelectorAll('.cx-fw.topo').forEach(x=>x.classList.remove('topo'));el.classList.add('topo')}
function origem(el){const b=document.querySelector('.cx-dock [data-w="'+el.dataset.w+'"]');if(!b)return;const rb=b.getBoundingClientRect(),re=el.getBoundingClientRect();el.style.setProperty('--ox',(rb.left+rb.width/2-re.left)+'px');el.style.setProperty('--oy',(rb.top+rb.height/2-re.top)+'px')}
function marcar(){document.querySelectorAll('.cx-dock [data-w]').forEach(b=>{const on=abertas.has(b.dataset.w);b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))})}
function abrir(w){const el=janela(w);if(!el)return;aplicar(el,lerGeo(w)||PADRAO[w]());origem(el);el.classList.remove('fechada');el.removeAttribute('inert');aoTopo(el);abertas.add(w);marcar();tirarMini(w);if(w==='receita')carregarReceita()}
function minimizar(w){const el=janela(w);if(!el)return;origem(el);el.classList.add('fechada');el.classList.remove('max');el.setAttribute('inert','');abertas.delete(w);marcar();if(w==='video'&&emChamada)poeMini()}
function registrar(el){
  if(el.dataset.ok)return;el.dataset.ok='1';
  el.addEventListener('pointerdown',()=>aoTopo(el));
  el.querySelector('[data-fw="min"]').onclick=()=>minimizar(el.dataset.w);
  el.querySelector('[data-fw="max"]').onclick=()=>el.classList.toggle('max');
  const bar=el.querySelector('.cx-bar');let sx,sy,g0;
  bar.addEventListener('pointerdown',e=>{if(e.target.closest('button')||el.classList.contains('max'))return;bar.setPointerCapture(e.pointerId);el.classList.add('arrastando');sx=e.clientX;sy=e.clientY;g0=geo(el)});
  bar.addEventListener('pointermove',e=>{if(el.classList.contains('arrastando'))aplicar(el,{...g0,x:g0.x+e.clientX-sx,y:g0.y+e.clientY-sy})});
  const soltar=()=>{if(!el.classList.contains('arrastando'))return;el.classList.remove('arrastando');const g=geo(el),m=12;if(g.x<60)g.x=m;else if(g.x+g.w>innerWidth-60)g.x=innerWidth-g.w-m;if(g.y+g.h>innerHeight-60)g.y=innerHeight-g.h-m;aplicar(el,g);guardar(el)};
  bar.addEventListener('pointerup',soltar);bar.addEventListener('pointercancel',soltar);
  const res=el.querySelector('.cx-res');let rx,ry,r0;
  res.addEventListener('pointerdown',e=>{res.setPointerCapture(e.pointerId);el.classList.add('redim');rx=e.clientX;ry=e.clientY;r0=geo(el);e.stopPropagation()});
  res.addEventListener('pointermove',e=>{if(el.classList.contains('redim'))aplicar(el,{...r0,w:Math.max(220,r0.w+e.clientX-rx),h:Math.max(140,r0.h+e.clientY-ry)})});
  const fimR=()=>{if(!el.classList.contains('redim'))return;el.classList.remove('redim');guardar(el)};
  res.addEventListener('pointerup',fimR);res.addEventListener('pointercancel',fimR);
}
function moldura(w,extraBar,corpo){return `<section class="cx-fw fechada" inert data-w="${w}" role="dialog" aria-label="${TITULO[w]}"><div class="cx-bar"><b>${ICON[w]} ${TITULO[w]}</b><small data-sub></small><span class="cx-esp"></span>${extraBar||''}<button type="button" data-fw="max" aria-label="Ampliar ou restaurar">${ICON.max}</button><button type="button" data-fw="min" aria-label="Minimizar">${ICON.min}</button></div><div class="cx-body">${corpo}</div><span class="cx-res" aria-hidden="true"></span></section>`}
function camada(){let c=$('cx-layer');if(!c){c=document.createElement('div');c.id='cx-layer';document.body.appendChild(c)}return c}
function poeMini(){if($('cx-mini'))return;const b=document.createElement('button');b.type='button';b.id='cx-mini';b.className='cx-mini';b.innerHTML='<span class="cx-ponto" aria-hidden="true"></span>Vídeo em andamento';b.onclick=()=>abrir('video');camada().appendChild(b)}
function tirarMini(w){if(w==='video')$('cx-mini')?.remove()}
addEventListener('resize',()=>document.querySelectorAll('.cx-fw:not(.fechada):not(.max)').forEach(el=>aplicar(el,geo(el))));

/* ── vídeo ──────────────────────────────────────── */
let videoId=null,frame=null,emChamada=false,poll=null,nomePaciente='',dailyPronto=null;
const caminhoVideo=(id,s)=>'/api/especialista/v4/consulta/'+encodeURIComponent(id)+'/video/'+s;
function carregarDaily(){if(window.DailyIframe)return Promise.resolve();return dailyPronto||(dailyPronto=new Promise((ok,erro)=>{const s=document.createElement('script');s.src=DAILY_SRC;s.onload=ok;s.onerror=()=>{dailyPronto=null;erro(new Error('Não foi possível carregar o vídeo.'))};document.head.appendChild(s)}))}
function garantirJanelaVideo(){
  if(janela('video'))return;
  camada().insertAdjacentHTML('beforeend',moldura('video','<button type="button" class="cx-fim" data-cx="fim-video" hidden>Encerrar</button>','<div id="cx-call"></div><div class="cx-vazio" id="cx-vazio"><p>O paciente recebe o convite no chat e escolhe entrar no vídeo.</p><button type="button" class="cx-chamar" data-cx="chamar">Chamar paciente</button></div>'));
  const el=janela('video');registrar(el);
  el.addEventListener('click',e=>{const b=e.target.closest('[data-cx]');if(!b)return;if(b.dataset.cx==='chamar')chamar();if(b.dataset.cx==='fim-video')encerrar(false)});
}
const sub=t=>{const s=janela('video')?.querySelector('[data-sub]');if(s)s.textContent=t};
function vazio(mostrar,texto){const v=$('cx-vazio');if(!v)return;v.hidden=!mostrar;if(texto)v.querySelector('p').textContent=texto}
async function entrar(d){
  await carregarDaily();
  if(!frame){frame=DailyIframe.createFrame($('cx-call'),{lang:'pt-BR',showLeaveButton:false,showFullscreenButton:false,showParticipantsBar:false,iframeStyle:{position:'absolute',inset:'0',width:'100%',height:'100%',border:'0'}});
    frame.on('network-connection',e=>sub(e.event==='interrupted'?'Reconectando…':'Conectado'));
    frame.on('participant-joined',()=>{sub('Paciente no vídeo');toast('O paciente entrou no vídeo.')});
    frame.on('participant-left',()=>sub('O paciente saiu do vídeo'));
    frame.on('left-meeting',()=>{if(emChamada){sub('Desconectado');vazio(true,'A conexão caiu. Chame de novo para voltar.')}});
    frame.on('error',e=>toast((e&&e.errorMsg)||'Erro no vídeo'));}
  vazio(false);emChamada=true;janela('video').querySelector('.cx-fim').hidden=false;
  frame.join({url:d.url,token:d.token}).catch(e=>toast('Não foi possível entrar no vídeo: '+((e&&e.errorMsg)||'verifique câmera e microfone')));
}
async function chamar(){
  if(!videoId)return;
  try{
    if(emChamada&&frame&&frame.meetingState()!=='joined-meeting')return entrar(await api(caminhoVideo(videoId,'entrar'),{method:'POST'},false));
    const d=await api(caminhoVideo(videoId,'convite'),{method:'POST'},false);sub('Aguardando o paciente aceitar');
    await entrar(d);clearInterval(poll);
    const id=videoId;poll=setInterval(async()=>{try{const e=await api(caminhoVideo(id,'estado'),{},false);
      if(e.status==='em_chamada'){sub('Em vídeo');clearInterval(poll)}
      if(e.status==='recusado'||e.status==='sem_resposta'){clearInterval(poll);toast(e.status==='recusado'?'O paciente preferiu seguir pelo chat.':'O paciente não respondeu ao convite.');await encerrar(true)}}catch(_){}},2500);
  }catch(e){toast(e.message)}
}
async function encerrar(silencioso){
  const id=videoId;emChamada=false;clearInterval(poll);
  try{if(frame){await frame.leave();await frame.destroy()}}catch(_){}frame=null;
  if(id)try{await api(caminhoVideo(id,'encerrar'),{method:'POST'},false)}catch(_){}
  const el=janela('video');if(el){el.querySelector('.cx-fim').hidden=true;vazio(true,'O paciente recebe o convite no chat e escolhe entrar no vídeo.')}
  sub('');tirarMini('video');if(!silencioso)toast('Vídeo encerrado. A consulta segue pelo chat.');
  // Fora da consulta, a janela some depois de encerrar.
  if(!S.selected||Number(S.selected)!==Number(id)){janela('video')?.remove();videoId=null}
}
addEventListener('beforeunload',e=>{if(emChamada){e.preventDefault();e.returnValue=''}});

/* ── receita (Memed), em janela própria ─────────── */
let receitaDe=null;
function garantirJanelaReceita(id){
  if(receitaDe!==id){janela('receita')?.remove();receitaDe=id}
  if(janela('receita'))return;
  camada().insertAdjacentHTML('beforeend',moldura('receita','','<div class="cx-carregando">Abra para carregar a Memed.</div>'));
  registrar(janela('receita'));
}
function carregarReceita(){const el=janela('receita');if(!el||el.querySelector('iframe'))return;el.querySelector('.cx-body').innerHTML='<iframe class="cx-frame" title="Prescrição Memed" src="/panel-v4-specialist-view.html?v=4&clinical='+encodeURIComponent(receitaDe)+'"></iframe>'}

/* ── mudança de chat para vídeo ─────────────────── */
let pollUp=null,upAtual='';
const brl=c=>((Number(c)||0)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const primeiroNome=()=>String(clinical?.paciente_nome||'A paciente').trim().split(/\s+/)[0];
function contar(el,de,ate){if(!el)return;if(matchMedia('(prefers-reduced-motion: reduce)').matches){el.textContent=brl(ate);return}const t0=performance.now(),d=900;const passo=t=>{const k=Math.min(1,(t-t0)/d),e=1-Math.pow(1-k,3);el.textContent=brl(de+(ate-de)*e);if(k<1)requestAnimationFrame(passo)};requestAnimationFrame(passo)}
function cartaoUpgrade(r){
  const nome=esc(primeiroNome()),ganho=Math.max(0,(r.repasse_video_centavos||0)-(r.repasse_atual_centavos||0));
  const valores=`<div class="up-valor"><span class="up-de">${esc(brl(r.repasse_atual_centavos))}</span><span class="up-seta" aria-hidden="true">→</span><strong class="up-para" data-de="${r.repasse_atual_centavos||0}" data-para="${r.repasse_video_centavos||0}">${esc(brl(r.repasse_video_centavos))}</strong><span class="up-ganho">+${esc(brl(ganho))} nesta consulta</span></div>`;
  const chats=`<p class="up-chats">${r.outros_chats?`Você tem ${r.outros_chats} ${r.outros_chats===1?'outro chat':'outros chats'} em andamento agora.`:'Você não tem outros chats em andamento agora.'}</p>`;
  if(r.status==='solicitado')return `<section class="up-card vivo" aria-live="polite"><div class="up-topo"><span class="up-ic">${ICON.video}</span><div><strong>${nome} quer mudar para vídeo</strong><span>Ela paga a diferença de ${esc(brl(r.diferenca_centavos))} depois que você aceitar.</span></div></div>${valores}${chats}<div class="up-acoes"><button type="button" class="up-nao" data-cx-up="false">Seguir no chat</button><button type="button" class="up-sim" data-cx-up="true">Aceitar vídeo</button></div></section>`;
  if(r.status==='aceito')return `<section class="up-card calmo"><div class="up-topo"><span class="up-ic">${ICON.video}</span><div><strong>Aguardando o pagamento de ${nome}</strong><span>O botão de vídeo acende aqui assim que o pagamento for confirmado. O chat segue normal.</span></div></div></section>`;
  if(r.status==='sugerido')return `<section class="up-card calmo"><div class="up-topo"><span class="up-ic">${ICON.video}</span><div><strong>Sugestão enviada</strong><span>${nome} vê a opção de vídeo no chat e decide. Se ela aceitar, paga a diferença e o vídeo libera.</span></div></div></section>`;
  if(r.status==='recusado_paciente')return `<section class="up-card calmo"><div class="up-topo"><span class="up-ic">${ICON.notas}</span><div><strong>${nome} prefere seguir no chat</strong><span>A consulta continua por aqui.</span></div></div></section>`;
  if(r.status==='nenhum'&&r.pode_sugerir)return `<section class="up-sugerir"><span>${nome} pode mudar para vídeo. Para você, ${esc(brl(r.repasse_atual_centavos))} vira <b>${esc(brl(r.repasse_video_centavos))}</b>.</span><button type="button" class="up-link" data-cx-sugerir>Sugerir vídeo</button></section>`;
  return '';
}
async function verUpgrade(id){
  try{const r=await api('/api/especialista/v4/consulta/'+encodeURIComponent(id)+'/upgrade/medico',{},false);
    if(Number(S.selected)!==Number(id))return;
    if(r.modalidade==='video'&&clinical&&clinical.modalidade!=='video'){clinical.modalidade='video';clearInterval(pollUp);toast('Pagamento confirmado. O vídeo está liberado.');return reloadClinical()}
    const box=$('cx-upgrade');if(!box)return;const chaveUp=[r.status,r.pode_sugerir,r.outros_chats,r.diferenca_centavos].join(':');if(chaveUp===upAtual)return;upAtual=chaveUp;
    box.innerHTML=cartaoUpgrade(r);const para=box.querySelector('.up-para');if(para&&r.status==='solicitado')contar(para,Number(para.dataset.de),Number(para.dataset.para));
    if(['recusado','recusado_paciente'].includes(r.status))clearInterval(pollUp);
  }catch(_){}
}
document.addEventListener('click',async e=>{
  const sug=e.target.closest('[data-cx-sugerir]');
  if(sug&&S.selected){sug.disabled=true;try{await api('/api/especialista/v4/consulta/'+encodeURIComponent(S.selected)+'/upgrade/sugerir',{method:'POST'},false);upAtual='';verUpgrade(S.selected)}catch(err){toast(err.message);sug.disabled=false}return}
  const b=e.target.closest('[data-cx-up]');if(!b||!S.selected)return;b.disabled=true;
  try{await api('/api/especialista/v4/consulta/'+encodeURIComponent(S.selected)+'/upgrade/responder',{method:'POST',json:{aceitar:b.dataset.cxUp==='true'}},false);upAtual='';toast(b.dataset.cxUp==='true'?'Aceito. Avisamos quando ela pagar.':'Ok, a consulta segue pelo chat.');verUpgrade(S.selected)}
  catch(err){toast(err.message);b.disabled=false}});

/* ── preferência de upgrade no perfil ───────────── */
async function montarPreferencia(box){
  box.dataset.ok='1';
  try{const r=await api('/api/especialista/v4/preferencias',{},false);
    box.innerHTML=`<section class="card cx-pref"><label class="cx-switch"><input type="checkbox" id="cx-aceita-upgrade" ${r.aceita_upgrade?'checked':''}><span><strong>Permitir solicitações de vídeo pelos pacientes</strong><small>Ligado, a paciente de uma consulta por chat pode pedir para mudar para vídeo e pagar a diferença, e você aceita ou recusa caso a caso. Desligado, ela não vê essa opção. Em qualquer caso, você pode sugerir vídeo durante a consulta.</small></span></label></section>`;
    $('cx-aceita-upgrade').onchange=async ev=>{const v=ev.target.checked;ev.target.disabled=true;try{await api('/api/especialista/v4/preferencias',{method:'PATCH',json:{aceita_upgrade:v}},false);toast(v?'Pacientes podem pedir vídeo.':'Pacientes não veem mais o pedido de vídeo.')}catch(err){ev.target.checked=!v;toast(err.message)}finally{ev.target.disabled=false}};
  }catch(_){box.innerHTML=''}
}
new MutationObserver(()=>{const box=$('v4-upgrade-pref');if(box&&!box.dataset.ok&&!inPreview())montarPreferencia(box)}).observe(document.getElementById('app'),{childList:true,subtree:true});

/* ── integração com a tela da consulta ──────────── */
window.cjV4Clinico={
  dock(c){const aberta=c.status==='em_andamento';const itens=[];if(c.modalidade==='video')itens.push('video');if(aberta)itens.push('receita');itens.push('notas');
    return `<nav class="cx-dock" aria-label="Ferramentas da consulta">${itens.map(w=>`<button type="button" data-w="${w}" aria-pressed="false">${ICON[w]}<span>${TITULO[w]}</span></button>`).join('')}</nav>`},
  janelaNotas(corpo){return moldura('notas','',corpo)},
  montar(c){
    if(inPreview())return;nomePaciente=c.paciente_nome||'';
    const notas=janela('notas');if(notas)registrar(notas);
    if(c.modalidade==='video'){if(videoId!==null&&videoId!==c.id&&emChamada){toast('Encerre o vídeo da outra consulta antes.')}else{videoId=c.id;garantirJanelaVideo()}}
    if(c.status==='em_andamento')garantirJanelaReceita(c.id);
    document.querySelector('.cx-dock')?.addEventListener('click',e=>{const b=e.target.closest('[data-w]');if(!b)return;const w=b.dataset.w;abertas.has(w)?minimizar(w):abrir(w)});
    for(const w of [...abertas]){const el=janela(w);if(el){aplicar(el,lerGeo(w)||PADRAO[w]());el.classList.remove('fechada');el.removeAttribute('inert')}else abertas.delete(w)}
    if(emChamada&&videoId===c.id){abrir('video')}
    marcar();
    clearInterval(pollUp);upAtual='';if(c.modalidade==='chat'&&c.status==='em_andamento'){verUpgrade(c.id);pollUp=setInterval(()=>{if(!document.hidden)verUpgrade(c.id)},5000)}
  },
  sair(){
    clearInterval(pollUp);abertas.delete('notas');abertas.delete('receita');janela('receita')?.remove();receitaDe=null;marcar();
    if(emChamada){minimizar('video');poeMini();toast('O vídeo continua. Toque em Vídeo em andamento para voltar.')}else{janela('video')?.remove();abertas.delete('video');videoId=null}
  },
  emChamada:()=>emChamada,
  encerrarVideo:()=>emChamada?encerrar(true):Promise.resolve()
};
})();
