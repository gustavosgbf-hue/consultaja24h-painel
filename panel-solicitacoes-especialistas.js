/* Solicitações de especialistas: área administrativa protegida; sem cobrança/agendamento automático. */
(() => {
'use strict';
const endpoint='/api/admin/especialistas/solicitacoes';
const anchor='#solicitacoes-especialistas';
const $=id=>document.getElementById(id);
const el=(tag,cls,value)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(value!=null)e.textContent=String(value);return e;};
const admin=()=>typeof isAdminAtual==='function'&&isAdminAtual()&&!!getToken()&&document.body.classList.contains('app-autenticado');
let ofertas=new Map();
let button,count,overlay,content,opened=false,isSessionAdmin=false,epoch=0,loadSeq=0;
const labelStatus={pendente:'Pendente',em_contato:'Em contato',encerrada:'Encerrada'};
const labelNotification={pendente:'Aviso pendente',enviada:'Aviso enviado',falha:'Falha no aviso'};
const labelSpecialty={psiquiatria:'Psiquiatria',endocrinologia:'Endocrinologia',ginecologia:'Ginecologia e Obstetrícia','cirurgia-geral':'Cirurgia Geral'};
const labelMode={chat:'Chat',video:'Videochamada + chat',video_chat:'Videochamada + chat'};
async function request(path,method='GET',data){
 if(!admin())throw Error('Acesso administrativo necessário.');
 const headers={Authorization:'Bearer '+getToken(),'x-admin-password':sessionStorage.getItem('adminPwd')||''};
 const opts={method,headers,cache:'no-store'};
 if(data){headers['Content-Type']='application/json';opts.body=JSON.stringify(data);}
 const res=await fetch(API+path,opts);
 if(!res.ok)throw Error('Não foi possível acessar as solicitações.');
 const d=await res.json();
 if(d.ok!==true)throw Error('Não foi possível acessar as solicitações.');
 return d;
}
function action(text,handler,cls='cj-sol-action'){
 const b=el('button',cls,text);b.type='button';b.addEventListener('click',handler);return b;
}
function close(){
 opened=false;loadSeq++;
 if(overlay){overlay.classList.remove('open');content.replaceChildren();}
 if(location.hash===anchor)history.replaceState(history.state,'',location.pathname+location.search);
}
function reset(){
 epoch++;loadSeq++;
 isSessionAdmin=false;count.textContent='–';button.style.display='none';
 close();
}
function build(){
 if(overlay)return;
 overlay=el('div','modal-overlay cj-sol-overlay');overlay.id='solicitacoes-especialistas';
 const modal=el('section','modal cj-sol-modal');modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label','Solicitações de especialistas');
 const head=el('div','cj-sol-head');
 const text=el('div');text.append(el('h2',null,'Solicitações de especialistas'),el('p',null,'Contatos para organizar uma consulta. A consulta fica confirmada somente após o pagamento.'));
 head.append(text,action('Fechar',close));
 modal.append(head);
 const toolbar=el('div','cj-sol-toolbar');toolbar.append(action('Atualizar',()=>refresh(true)));modal.append(toolbar);
 content=el('div','cj-sol-content');content.setAttribute('aria-live','polite');modal.append(content);
 overlay.append(modal);document.body.append(overlay);
 overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
}
function open(){
 if(!admin())return;
 build();opened=true;overlay.classList.add('open');refresh(true);
}
function detail(parent,key,value){
 if(value==null||String(value).trim()==='')return;
 const row=el('div','cj-sol-meta');row.append(el('span',null,key),el('span',null,value));parent.append(row);
}
function render(rows){
 content.replaceChildren();
 const active=rows.filter(r=>r.status!=='encerrada');
 if(!active.length){content.append(el('p','cj-sol-empty','Nenhuma solicitação em aberto.'));return;}
 for(const r of active){
  const card=el('article','cj-sol-card');
  const title=el('div','cj-sol-title');
  title.append(el('strong',null,r.nome||'Nome não informado'),el('span','cj-sol-status',labelStatus[r.status]||'Status indisponível'));
  card.append(title);
  detail(card,'Especialidade',labelSpecialty[r.especialidade]||r.especialidade);
  detail(card,'Modalidade',labelMode[r.modalidade]||r.modalidade);
  detail(card,'Contato',r.contato);
  detail(card,'Preferência',r.preferencia);
  const date=new Date(r.created_at);
  detail(card,'Recebida',Number.isNaN(date.getTime())?'':date.toLocaleString('pt-BR',{timeZone:'America/Fortaleza'}));
  detail(card,'Notificação',labelNotification[r.notificacao_status]||'Não informada');
  const controls=el('div','cj-sol-actions');
  const o=ofertas.get(r.id);
  if(o){
    const states={ofertada:'Horário oferecido',aguardando_pagamento:'Aguardando pagamento',confirmada:'Consulta confirmada',expirada:'Oferta expirada',reconciliar:'Pagamento em conferência',cancelada:'Oferta cancelada'};
    detail(card,'Especialista',o.especialista);
    detail(card,'Horário',new Date(o.horario).toLocaleString('pt-BR',{timeZone:'America/Fortaleza'}));
    detail(card,'Reserva',states[o.estado]||o.estado);
    detail(card,'Aviso ao admin',labelNotification[o.aviso_admin]||o.aviso_admin);
    detail(card,'Aviso à paciente',o.aviso_paciente==='manual'?'Enviar link pelo contato informado':labelNotification[o.aviso_paciente]||o.aviso_paciente);
    if(o.link&&o.link.startsWith('https://consultaja24h.com.br/especialistas/confirmar/#'))controls.append(action('Copiar link de pagamento',async()=>{try{await navigator.clipboard.writeText(o.link);alert('Link copiado. Envie apenas à pessoa desta solicitação.');}catch{prompt('Copiar link de pagamento',o.link);}},'cj-sol-action cj-sol-primary'));
  }
  if(!o||['expirada','cancelada','confirmada'].includes(o.estado)){
  if(r.status==='pendente')controls.append(action('Marcar em contato',()=>update(r.id,'em_contato',controls), 'cj-sol-action cj-sol-primary'));
  if(r.status==='em_contato')controls.append(action('Voltar a pendente',()=>update(r.id,'pendente',controls)));
  controls.append(action('Encerrar',()=>update(r.id,'encerrada',controls)));}
  card.append(controls);content.append(card);
 }
}
async function refresh(show){
 if(!admin())return;
 const sequence=++loadSeq,session=epoch;
 if(show&&opened)content.textContent='Buscando solicitações…';
 try{
  const d=await request(endpoint);
  const of=await request('/api/admin/especialistas/v4/ofertas').catch(()=>({ofertas:[]}));
  ofertas=new Map((of.ofertas||[]).map(x=>[x.solicitacao_id,x]));
  if(!admin()||session!==epoch||sequence!==loadSeq)return;
  if(!Array.isArray(d.solicitacoes))throw Error('Resposta inválida');
  count.textContent=String(d.solicitacoes.filter(r=>r.status!=='encerrada').length);
  if(opened)render(d.solicitacoes);
 }catch(_){
  if(!admin()||session!==epoch||sequence!==loadSeq)return;
  count.textContent='–';if(opened)content.textContent='Não foi possível carregar as solicitações. Tente Atualizar.';
 }
}
async function update(id,status,controls){
 if(!admin()||!opened||!['pendente','em_contato','encerrada'].includes(status))return;
 if(status==='encerrada'&&!window.confirm('Encerrar esta solicitação? Esta ação não cancela nem cria atendimentos.'))return;
 const session=epoch;
 for(const b of controls.querySelectorAll('button'))b.disabled=true;
 try{
  await request(endpoint+'/'+encodeURIComponent(id),'PATCH',{status});
  if(admin()&&session===epoch)await refresh(true);
 }catch(_){
  if(admin()&&session===epoch&&opened){for(const b of controls.querySelectorAll('button'))b.disabled=false;window.alert('Não foi possível alterar o status. Atualize e tente novamente.');}
 }
}
function sync(){
 if(!admin()){if(isSessionAdmin)reset();return;}
 if(!isSessionAdmin){isSessionAdmin=true;epoch++;button.style.display='flex';if(location.hash===anchor)open();else refresh(false);}
}
function init(){
 button=action('Solicitações de especialistas',open,'cj-side-action cj-sol-launch');button.id='cj-sol-launch';button.style.display='none';
 count=el('span','fila-count','–');button.append(count);
 const before=$('admin-hist-tab-btn');if(!before)return;
 before.parentNode.insertBefore(button,before);
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
 window.addEventListener('hashchange',()=>{if(location.hash===anchor&&admin())open();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened)close();});
 sync();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
