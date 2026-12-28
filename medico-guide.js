/* Seleção de perfil por URL e demonstração local. Sem chamadas à API. */
(function(){
  'use strict';
  const params=new URLSearchParams(location.search), esp=params.get('perfil')==='especialista',
    embedded=params.get('embed')==='1'&&esp;
  document.documentElement.classList.toggle('guide-embed',embedded);
  const requestedTheme=params.get('tema');
  if(embedded&&['light','dark'].includes(requestedTheme)){document.documentElement.setAttribute('data-theme',requestedTheme)}
  document.getElementById('guide-general-intro').hidden=esp;
  document.getElementById('guide-general').hidden=esp;
  document.getElementById('guide-specialist').hidden=!esp;
  document.querySelectorAll('[data-guide-role]').forEach(a=>{
    const selected=a.dataset.guideRole===(esp?'especialista':'geral');
    if(selected)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  if(embedded&&window.parent!==window){addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();window.parent.postMessage('cj24-guide-close',location.origin)}})}
  if(!esp)return;
  document.title='Guia do especialista · ConsultaJá24h';
  const stage=document.getElementById('demo-stage'), progress=document.getElementById('demo-progress'), restart=document.getElementById('demo-restart');
  const steps=[
    {phase:1,title:'Perfil profissional',text:'Confira seu perfil e escolha os canais de aviso disponíveis.',preview:'<div class="demo-row"><span>Perfil do especialista</span><span class="demo-chip">Conferido</span></div><div class="demo-row"><span>Notificações por e-mail</span><span class="demo-chip">Exemplo ativo</span></div>',action:'Continuar para agenda'},
    {phase:2,title:'Assistente de agenda',text:'Veja como uma frase se transforma em uma prévia de horários.',preview:'<small>Exemplo de comando</small><div class="demo-message">Amanhã, das 14h às 16h</div>',action:'Revisar horários'},
    {phase:2,title:'Revise antes de aplicar',text:'Quatro horários de 30 minutos serão abertos neste exemplo.',preview:'<small>Amanhã · Chat</small><div class="demo-chips"><span class="demo-chip">14:00</span><span class="demo-chip">14:30</span><span class="demo-chip">15:00</span><span class="demo-chip">15:30</span></div>',action:'Aplicar exemplo'},
    {phase:3,title:'Uma solicitação chegou',text:'Selecione um horário aberto e ofereça à paciente.',preview:'<div class="demo-row"><span>Paciente demonstrativa<br><small>Consulta por chat</small></span><span class="demo-chip">14:00</span></div>',action:'Oferecer 14:00'},
    {phase:3,title:'Aguardando pagamento',text:'O horário foi oferecido. A consulta só será confirmada após o pagamento.',preview:'<div class="demo-row"><span>Oferta enviada</span><span class="demo-chip">Pendente</span></div>',action:'Simular pagamento'},
    {phase:3,title:'Próximas consultas',text:'Agora a consulta está confirmada e aparece no painel.',preview:'<div class="demo-row"><span>14:00 · Paciente demonstrativa</span><span class="demo-chip">Confirmada</span></div>',action:'Iniciar consulta fictícia'},
    {phase:4,title:'Atendimento em andamento',text:'Use chat, prontuário e Receita/Memed conforme a necessidade clínica.',preview:'<div class="demo-message">Paciente demonstrativa: Olá, doutor(a)!</div><div class="demo-chips"><span class="demo-chip">Chat</span><span class="demo-chip">Prontuário</span><span class="demo-chip">Receita</span></div><span class="demo-status">Evolução fictícia registrada</span>',action:'Encerrar exemplo'},
    {phase:4,title:'Tudo pronto!',text:'Você percorreu o fluxo básico do especialista. Agora, use seu painel real quando quiser atender.',preview:'<div class="demo-row"><span>Consulta demonstrativa</span><span class="demo-chip">Encerrada</span></div><span class="demo-status">Nenhuma consulta ou agenda real alterada.</span>',action:'Recomeçar demonstração'}
  ];
  let index=0;
  function paint(focus){
    const s=steps[index];
    progress.replaceChildren(...Array.from({length:4},(_,i)=>Object.assign(document.createElement('span'),{className:i<s.phase?'done':''})));
    progress.setAttribute('aria-label','Etapa '+s.phase+' de 4');
    stage.innerHTML='<div class="demo-step">ETAPA '+s.phase+' / 4</div><h3 tabindex="-1">'+s.title+'</h3><p>'+s.text+'</p><div class="demo-preview">'+s.preview+'</div><button class="btn demo-next" type="button" id="demo-next">'+s.action+'</button>';
    if(focus)stage.querySelector('h3').focus({preventScroll:true});
  }
  stage.addEventListener('click',e=>{if(e.target.id==='demo-next'){index=(index+1)%steps.length;paint(true)}});
  restart.addEventListener('click',()=>{index=0;paint(true)});
  paint(false);
})();