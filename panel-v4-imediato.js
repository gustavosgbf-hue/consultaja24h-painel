// Atendimento imediato e assistente único (Agendamentos + Imediato) do portal do especialista.
// Usa as funções globais do panel-v4-real.js (S, api, render, toast, esc, icon, hora, diaRel, restante, tocar, transicao, inPreview, admin, app).
// O servidor é a fonte da verdade: contador, expiração, distribuição e preços vêm da API.
(function(){
'use strict';
const IM={estado:null,carregando:false,confirmar:null,aceitando:null};
const AS={historico:[],previa:null,pergunta:null,ocupado:false,ouvindo:false,texto:''};
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const mmss=s=>{s=Math.max(0,Math.round(s));const m=Math.floor(s/60),x=s%60;return m>=60?Math.floor(m/60)+'h'+String(m%60).padStart(2,'0'):m+':'+String(x).padStart(2,'0')};
const restanteS=()=>IM.estado?.ate?Math.max(0,(new Date(IM.estado.ate)-Date.now())/1000):0;
const modNome=m=>m==='video'?'Vídeo':'Chat';
const ativo=()=>!!IM.estado?.ativo&&restanteS()>0;
const mostrar=()=>!admin&&!inPreview()&&!!IM.estado?.visivel;

async function carregar(force){
  if(admin||inPreview()||IM.carregando)return;IM.carregando=true;
  try{const d=await api('/api/especialista/v4/imediato',{},false);const antes=JSON.stringify(IM.estado);IM.estado=d;if(force||antes!==JSON.stringify(d))if(!S.selected&&S.tab==='atend'&&!S.busy&&document.activeElement?.tagName!=='INPUT')render();}
  catch{IM.estado=IM.estado||null}finally{IM.carregando=false}
}
async function alterar(json,b){
  if(S.busy)return;S.busy=true;if(b)b.disabled=true;
  try{const d=await api('/api/especialista/v4/imediato',{method:'POST',json},false);IM.estado=d;tocar();
    if(json.acao==='ativar')toast(d.limitado?'Imediato ligado até '+hora(d.ate)+', antes da sua próxima consulta.':'Imediato ligado por '+Math.round(d.restante_s/60)+' minutos.');
    else if(json.acao==='estender')toast(d.limitado?'Estendido até '+hora(d.ate)+', antes da próxima consulta.':'Mais '+json.minutos+' minutos.');
    else if(json.acao==='desativar')toast('Imediato desligado. Consultas em andamento continuam.');
    transicao(render);
  }catch(e){toast(e.message);render()}finally{S.busy=false}
}

// ── Bloco do imediato no Atendimento ───────────────────────────────
function bloco(hoje=[]){
  if(!mostrar())return '';
  const e=IM.estado,on=ativo(),rs=restanteS(),fim=on&&rs<=(e.aviso_s||300);
  const chk='<svg class="im-chk" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const mods=`<div class="im-modrow"><span class="rf-mut">Modalidades</span><div class="im-mods" role="group" aria-label="Modalidades do imediato, pode marcar as duas">${e.modalidades_disponiveis.map(m=>{const sel=e.modalidades.includes(m);return `<button type="button" class="im-mod ${sel?'on':''}" data-im="mod" data-v="${m}" role="checkbox" aria-checked="${sel}">${chk}${modNome(m)}</button>`}).join('')}</div></div>`;
  const ocup=e.ocupado==='em_atendimento'?'Em atendimento. Novos pedidos aparecem quando você encerrar.':e.ocupado==='aguardando_pagamento'?'Aguardando o pagamento do paciente que você aceitou.':e.ocupado==='consulta_imediata'?'Paciente pagou. Inicie a consulta.':e.ocupado==='consulta_agendada'?'Você tem uma consulta agendada agora.':'';
  const n=hoje.length;
  const rodape=`<div class="im-rodape"><span class="rf-dot ${n?'on':''}"></span><span>${n?`${n} ${n===1?'horário agendável':'horários agendáveis'} hoje`:'Nenhum horário agendável hoje'}</span>${btn('Agenda '+icon('chevron'),'tab','agenda','rf-link')}</div>`;
  return `<section class="im-wrap" aria-label="Disponibilidade"><div class="im ${on?'on':''} ${fim?'fim':''}">
   <div class="im-topo"><span class="im-pulso" aria-hidden="true"></span><b class="im-tit">Atendimento imediato</b>${on?'':'<span class="rf-mut im-sub">Desligado</span>'}
   <button type="button" class="im-switch" role="switch" aria-checked="${on}" aria-label="Atendimento imediato" data-im="toggle"><i></i></button></div>
   <div class="im-corpo" ${on?'':'inert'}><div class="im-corpo-in">
    <div class="im-linha"><div class="im-relogio"><span class="im-num" data-im-ate="${esc(e.ate||'')}">${on?mmss(rs):'0:00'}</span><span class="rf-mut im-leg">${fim?'encerra em breve':'restantes'}</span></div>
     <button type="button" class="im-voz" data-im="ia">${icon('mic')}Ajustar</button></div>
    <div class="im-mais" role="group" aria-label="Estender">${(e.extensoes||[15,30,60]).map(m=>`<button type="button" class="im-ext" data-im="ext" data-v="${m}">+${m} min</button>`).join('')}</div>
    ${mods}
    ${ocup?`<p class="im-aviso">${esc(ocup)}</p>`:''}
   </div></div></div>${rodape}</section>`;
}
// Pedidos imediatos entram no topo da fila, separados dos pedidos de horário.
function pedidos(){
  if(!mostrar())return '';
  const e=IM.estado,out=[];
  if(e.oferta)out.push(`<article class="rf-pedido rf-ofertado im-pedido"><div class="rf-of-ic" aria-hidden="true"><span></span></div><div class="rf-of-txt"><b>Imediato aceito · ${esc(modNome(e.oferta.modalidade))}</b><span class="rf-mut">${e.oferta.pagando?'Paciente pagando':'Aguardando o paciente pagar'}</span></div><span class="rf-relogio" data-expira="${esc(e.oferta.expira_em)}" aria-label="Tempo para o pagamento">${esc(restante(e.oferta.expira_em))}</span></article>`);
  if(ativo()&&!e.ocupado)for(const p of e.pedidos||[]){
    const conf=IM.confirmar===p.id,hon=e.honorarios?.[p.modalidade];
    out.push(`<article class="rf-pedido im-pedido" style="view-transition-name:im-${esc(p.id)}"><div class="rf-pedido-quem"><div class="rf-pedido-tit"><b><span class="im-agora">Agora</span> ${esc(sp(current().especialidade||'Consulta'))} por ${esc(modNome(p.modalidade).toLowerCase())}</b>${hon?`<span class="im-hon">${esc(money(hon))} <span class="rf-mut">para você</span></span>`:''}</div><span class="rf-mut">Esperando ${esc(ha(p.espera_desde))}</span></div>
     <div class="rf-acao">${conf?`<button type="button" class="rf-btn rf-btn-conf" data-im="aceitar" data-v="${esc(p.id)}">Confirmar e atender</button><button type="button" class="rf-cancela" data-im="cancelar" data-v="${esc(p.id)}">Cancelar</button>`:`<button type="button" class="rf-btn" data-im="aceitar" data-v="${esc(p.id)}">Atender agora</button>`}</div></article>`);
  }
  return out.join('');
}
function contaPedidos(){return mostrar()&&ativo()&&!IM.estado.ocupado?(IM.estado.pedidos||[]).length:0}

// ── Assistente único ───────────────────────────────────────────────
const MODS_TXT={chat:'Chat',video:'Vídeo',ambos:'Chat e vídeo'};
function itemPrevia(r){
  const ic={abrir:'+',fechar:'−',bloquear:'⦸',desbloquear:'↺'}[r.acao]||'';
  if(r.contexto==='imediato'){
    const t=r.acao==='desativar'?'Desligar':r.acao==='estender'?'+'+r.minutos+' min':(r.minutos>=60&&r.minutos%60===0?(r.minutos/60)+' h':r.minutos+' min');
    return `<div class="as-item"><span class="as-ic im">${icon('activity')}</span><div class="as-item-t"><b>${esc(r.acao==='desativar'?'Imediato desligado':r.acao==='estender'?'Estender imediato':'Imediato agora')}</b>${r.modalidades?`<span class="rf-mut">${esc(r.modalidades.map(modNome).join(' e '))}</span>`:''}</div><span class="as-num">${esc(t)}</span></div>`;
  }
  const sub=[r.periodo,r.modalidade&&MODS_TXT[r.modalidade]].filter(Boolean).join(' · ');
  return `<div class="as-item ${r.acao}"><span class="as-ic">${ic}</span><div class="as-item-t"><b>${esc(r.quando||r.texto)}</b>${sub?`<span class="rf-mut">${esc(sub)}</span>`:''}</div>${r.horarios!=null?`<span class="as-num">${r.horarios}<small>${r.horarios===1?'horário':'horários'}</small></span>`:''}</div>`;
}
function linhasPrevia(p){
  const grupos={agendamentos:[],imediato:[]};for(const r of p.resumo||[])grupos[r.contexto]?.push(r);
  const g=(k,t)=>grupos[k].length?`<div class="as-ctx as-${k}"><span class="as-ctx-n">${t}</span>${grupos[k].map(itemPrevia).join('')}</div>`:'';
  const c=p.contagem||{};
  return `${g('agendamentos','Agendamentos')}${g('imediato','Imediato')}${c.preservados?`<p class="im-aviso">${c.preservados===1?'1 consulta já marcada continua':c.preservados+' consultas já marcadas continuam'}. Só deixa de oferecer o horário.</p>`:''}${p.aviso_video?`<p class="rf-mut as-nota">${esc(p.aviso_video)}</p>`:''}`;
}
function conversa(){
  const h=AS.historico.slice(-4).map(m=>`<div class="as-msg ${m.de}">${esc(m.texto)}</div>`).join('');
  let corpo='';
  if(AS.ocupado)corpo=assistantLoading('Preparando a prévia');
  else if(AS.previa?.vazio)corpo=`<div class="as-previa"><p>${esc(AS.previa.mensagem)}</p></div>`;
  else if(AS.previa)corpo=`<div class="as-previa">${linhasPrevia(AS.previa)}<div class="as-acoes"><button type="button" class="rf-btn" data-im="aplicar">Aplicar</button><button type="button" class="as-descartar" data-im="descartar">Descartar</button></div></div>`;
  return h+corpo;
}
const EXEMPLOS=[['agendamentos','Terças e quintas, 14h às 18h, chat, até o fim do mês'],['agendamentos','Amanhã das 9 às 12 por vídeo'],['agendamentos','Fechar sexta'],['imediato','Ficar no imediato por 1 hora'],['imediato','Mais 30 minutos'],['imediato','Desligar o imediato']];
function assistCard(){
  const ex=EXEMPLOS.filter(([k])=>k==='agendamentos'||mostrar());
  return `<div class="v4-assistant-region ${S.assist?'is-open':''}" id="v4-assistant-region" aria-hidden="${!S.assist}" ${S.assist?'':'inert'}><div class="v4-assist-inner"><div class="ia as">
   <div class="row between"><span class="ia-t">${icon('spark')} Assistente</span><span class="as-ctxs">${['Agendamentos',...(mostrar()?['Imediato']:[])].map(t=>`<span class="as-ctx-chip">${t}</span>`).join('')}</span></div>
   <p class="small muted">Diga o que quer mudar, em vários dias de uma vez. Você confere a prévia antes de aplicar. Não inclua dados de pacientes.</p>
   <div class="as-conv" id="as-conv" aria-live="polite">${conversa()}</div>
   <div class="as-in"><input id="as-texto" type="text" maxlength="400" autocomplete="off" aria-label="O que você quer mudar na agenda" placeholder="${AS.pergunta?'Responda aqui':'Ex.: segundas e quartas das 8 às 12, chat'}" value="${esc(AS.texto)}">
    ${SR?`<button type="button" class="as-mic ${AS.ouvindo?'on':''}" data-im="voz" aria-pressed="${AS.ouvindo}" aria-label="${AS.ouvindo?'Parar de ouvir':'Falar'}">${icon(AS.ouvindo?'stop':'mic')}</button>`:''}
    <button type="button" class="as-env" data-im="enviar" aria-label="Ver prévia">${icon('send')}</button></div>
   ${AS.historico.length||AS.previa?'':`<div class="as-ex">${ex.map(([k,t])=>`<button type="button" class="as-exemplo" data-im="ex" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>`}
  </div></div></div>`;
}
function redesenharAssist(){const c=document.getElementById('as-conv');if(c)c.innerHTML=conversa();const ex=app.querySelector('.as-ex');if(ex&&(AS.historico.length||AS.previa))ex.remove();const i=document.getElementById('as-texto');if(i){i.placeholder=AS.pergunta?'Responda aqui':'Ex.: segundas e quartas das 8 às 12, chat';}}
async function enviar(texto){
  texto=String(texto||'').trim();if(!texto||AS.ocupado)return;
  AS.historico.push({de:'medico',texto});AS.previa=null;AS.ocupado=true;AS.texto='';const i=document.getElementById('as-texto');if(i)i.value='';redesenharAssist();
  try{
    const d=await api('/api/especialista/v4/agenda/plano/previa',{method:'POST',json:{texto,historico:AS.pergunta?AS.historico.slice(-5,-1):[]}},false);
    if(d.pergunta){AS.pergunta=d.pergunta;AS.historico.push({de:'assistente',texto:d.pergunta});}
    else{AS.pergunta=null;AS.previa=d;}
  }catch(e){AS.historico.push({de:'assistente',texto:e.message});AS.pergunta=null}
  finally{AS.ocupado=false;redesenharAssist();document.getElementById('as-texto')?.focus()}
}
async function aplicar(b){
  const p=AS.previa;if(!p?.token||S.busy)return;S.busy=true;b.disabled=true;b.textContent='Aplicando';
  try{const d=await api('/api/especialista/v4/agenda/plano/aplicar',{method:'POST',json:{token:p.token}},false);
    if(d.imediato)IM.estado=d.imediato;
    AS.previa=null;AS.historico=[];AS.pergunta=null;tocar();
    const partes=[d.agenda&&'Agenda atualizada',d.imediato&&(d.imediato.ativo?'imediato até '+hora(d.imediato.ate):'imediato desligado')].filter(Boolean);
    toast(partes.join(', ')+'.');
    S.busy=false;await refresh();
  }catch(e){toast(e.message);b.disabled=false;b.textContent='Aplicar'}finally{S.busy=false}
}
let rec=null;
function voz(){
  if(!SR)return;
  if(AS.ouvindo&&rec){rec.stop();return}
  rec=new SR();rec.lang='pt-BR';rec.interimResults=true;rec.maxAlternatives=1;
  let final='';const i=document.getElementById('as-texto');
  rec.onresult=ev=>{let t='';for(const r of ev.results){t+=r[0].transcript;if(r.isFinal)final=t}if(i)i.value=t;AS.texto=t};
  rec.onend=()=>{AS.ouvindo=false;const b=app.querySelector('[data-im="voz"]');if(b){b.classList.remove('on');b.innerHTML=icon('mic');b.setAttribute('aria-pressed','false')}if(final.trim())enviar(final)};
  rec.onerror=ev=>{if(ev.error==='not-allowed')toast('Permita o microfone no navegador para falar com o assistente.')};
  AS.ouvindo=true;const b=app.querySelector('[data-im="voz"]');if(b){b.classList.add('on');b.innerHTML=icon('stop');b.setAttribute('aria-pressed','true')}tocar();
  try{rec.start()}catch{AS.ouvindo=false}
}

// ── Administrativo: preços por especialidade ────────────────────────
const ADM={precos:null,erro:''};
const CAMPOS=[['chatCentavos','Chat agendado'],['videoCentavos','Vídeo agendado'],['chatImediatoCentavos','Chat imediato'],['videoImediatoCentavos','Vídeo imediato'],['repassePercentual','Repasse (%)']];
async function carregarPrecos(){try{ADM.precos=(await api('/api/admin/especialistas/v4/precos')).precos;ADM.erro=''}catch(e){ADM.erro=e.message}if(admin&&S.tab==='regras')render()}
function admRegras(){
  if(!ADM.precos&&!ADM.erro){carregarPrecos();return '<div class="card"><p class="rf-mut">Carregando preços…</p></div>'}
  if(ADM.erro)return `<div class="card"><p>${esc(ADM.erro)}</p></div>`;
  const reais=c=>(c/100).toFixed(2).replace('.',',');
  return `<div class="card adm-precos"><h3>Preços por especialidade</h3><p class="small muted">Valores cobrados em novas reservas. Consultas já reservadas mantêm o valor da reserva. O upgrade para vídeo cobra a diferença entre as modalidades do mesmo tipo.</p>
   <div class="tbl"><table><thead><tr><th>Especialidade</th>${CAMPOS.map(([,l])=>`<th>${l}</th>`).join('')}<th></th></tr></thead><tbody>${ADM.precos.map(p=>`<tr data-esp="${esc(p.especialidade)}"><td>${esc(sp(p.especialidade))}</td>${CAMPOS.map(([k])=>`<td><input class="adm-preco" inputmode="decimal" data-k="${k}" aria-label="${esc(k)}" value="${k==='repassePercentual'?p.config[k]:reais(p.config[k])}"></td>`).join('')}<td><button type="button" class="btn sm" data-im="salvar-preco" data-v="${esc(p.especialidade)}">Salvar</button></td></tr>`).join('')}</tbody></table></div>
   <hr><h3>Regras operacionais</h3><div class="cfg"><label>Oferta de horário<strong>Até 15 minutos</strong></label><label>Imediato<strong>30 min ao ligar, +15/+30/+60</strong></label><label>Pedido imediato<strong>Até 15 min esperando um médico</strong></label><label>Agenda<strong>Até 90 dias</strong></label></div></div>`;
}
async function salvarPreco(esp,b){
  const tr=b.closest('tr'),json={};
  for(const i of tr.querySelectorAll('.adm-preco')){const k=i.dataset.k,v=Number(String(i.value).replace(/\./g,'').replace(',','.'));if(!Number.isFinite(v))return toast('Valor inválido.');json[k]=k==='repassePercentual'?v:Math.round(v*100)}
  if(!confirm('Salvar os preços de '+sp(esp)+'? Valem para novas reservas.'))return;
  b.disabled=true;try{await api('/api/admin/especialistas/v4/precos/'+encodeURIComponent(esp),{method:'PUT',json});toast('Preços salvos.');await carregarPrecos()}catch(e){toast(e.message)}finally{b.disabled=false}
}

// ── Eventos ────────────────────────────────────────────────────────
app.addEventListener('click',async ev=>{
  const b=ev.target.closest('[data-im]');if(!b||b.disabled)return;const a=b.dataset.im,v=b.dataset.v;
  if(a==='salvar-preco'&&admin)return salvarPreco(v,b);
  if(admin||inPreview())return;
  if(a==='toggle')return alterar(ativo()?{acao:'desativar'}:{acao:'ativar'},b);
  if(a==='ext')return alterar({acao:'estender',minutos:Number(v)},b);
  if(a==='mod'){const e=IM.estado;const set=new Set(e.modalidades);set.has(v)?set.delete(v):set.add(v);if(!set.size)return toast('Mantenha ao menos uma modalidade.');return alterar({acao:'modalidades',modalidades:[...set]},b)}
  if(a==='ia'){if(!S.assist)toggleAssist();setTimeout(()=>{document.getElementById('as-texto')?.focus();if(SR)voz()},350);return}
  if(a==='cancelar'){IM.confirmar=null;return render()}
  if(a==='aceitar'){
    if(IM.confirmar!==v){IM.confirmar=v;tocar();clearTimeout(window.__imConf);window.__imConf=setTimeout(()=>{if(IM.confirmar===v){IM.confirmar=null;if(!S.selected)render()}},6000);return render()}
    if(S.busy)return;S.busy=true;b.disabled=true;b.textContent='Reservando';
    try{await api('/api/especialista/v4/imediato/pedidos/'+encodeURIComponent(v)+'/aceitar',{method:'POST'},false);IM.confirmar=null;tocar();toast('Paciente avisado. A consulta começa quando o pagamento cair.');}
    catch(e){IM.confirmar=null;toast(e.message)}finally{S.busy=false;await carregar(true)}
    return;
  }
  if(a==='enviar')return enviar(document.getElementById('as-texto')?.value);
  if(a==='ex'){const i=document.getElementById('as-texto');if(i){i.value=v;AS.texto=v}return enviar(v)}
  if(a==='voz')return voz();
  if(a==='aplicar')return aplicar(b);
  if(a==='descartar'){AS.previa=null;AS.historico=[];AS.pergunta=null;return redesenharAssist()}
});
app.addEventListener('input',e=>{if(e.target.id==='as-texto')AS.texto=e.target.value});
app.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.target.id==='as-texto'){e.preventDefault();enviar(e.target.value)}});

// Contador local a partir do horário do servidor; aviso discreto nos últimos minutos; ao zerar, confirma com o servidor.
setInterval(()=>{
  const el=document.querySelector('.im-num[data-im-ate]');if(!el||!IM.estado?.ativo)return;
  const rs=restanteS();el.textContent=mmss(rs);
  const sec=el.closest('.im');if(sec&&rs<=(IM.estado.aviso_s||300)&&!sec.classList.contains('fim')){sec.classList.add('fim');const l=sec.querySelector('.im-leg');if(l)l.textContent='Encerra em breve'}
  if(rs<=0){IM.estado.ativo=false;carregar(true)}
},1000);
// Pedidos imediatos chegam rápido: consulta a cada 8 s com a tela do Atendimento aberta.
setInterval(()=>{if(document.hidden||admin||inPreview()||S.selected||S.tab!=='atend')return;carregar(false)},8000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)carregar(false)});
setTimeout(()=>carregar(true),400);

window.cjIm={bloco,pedidos,contaPedidos,assistCard,admRegras};
})();
