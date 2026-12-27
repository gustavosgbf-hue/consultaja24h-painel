
/* Solicitações do médico vinculado. O backend limita e autoriza cada decisão. */
(function () {
  'use strict';
  var timer=null, epoca=0, listaEmCurso=false, detalheSequence=0, estado=null, detalheId=null, decidindo=false, adminAberto=false, adminSequence=0;
  function el(id){return document.getElementById(id);}
  function idValido(id){return /^\d+$/.test(String(id||''))&&Number(id)>0;}
  function sessao(){return typeof medico!=='undefined'&&medico&&getToken();}
  function vinculado(p){return !!(sessao()&&p&&idValido(p.id)&&p.medico_id!=null&&String(p.medico_id)===String(medico.id));}
  function contexto(id,seq){return !!(sessao()&&modoHistorico&&atendimentoAtual&&String(atendimentoAtual.id)===String(id)&&String(detalheId)===String(id)&&detalheSequence===seq&&vinculado(atendimentoAtual)&&atendimentoAtual._origemHistorico!=='geral');}
  function dataHora(ts){if(!ts)return '';var d=new Date(ts);return Number.isFinite(+d)?d.toLocaleString('pt-BR',{timeZone:'America/Fortaleza',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'';}
  function limparDetalhe(){
    detalheSequence++;detalheId=null;estado=null;decidindo=false;
    var box=el('cj-reabertura-detalhe');if(box)box.hidden=true;
  }
  function parar(){
    epoca++;clearInterval(timer);timer=null;listaEmCurso=false;limparDetalhe();
    var box=el('cj-reaberturas');if(box)box.hidden=true;
    if(el('cj-reabertura-lista'))el('cj-reabertura-lista').replaceChildren();
    adminSequence++;adminAberto=false;resetAdmin();
  }
  async function atualizarLista(){
    if(!sessao()||document.hidden||listaEmCurso)return;
    var chave=getToken(), e=epoca;listaEmCurso=true;
    try{
      var d=await apiFetch('/api/medico/reaberturas',{cache:'no-store'});
      if(e!==epoca||chave!==getToken())return;
      var box=el('cj-reaberturas'), lista=el('cj-reabertura-lista');
      if(!box||!lista)return;
      lista.replaceChildren();
      var rows=d&&d.ok&&Array.isArray(d.solicitacoes)?d.solicitacoes.filter(function(r){return idValido(r.atendimento_id);}):[];
      box.hidden=!rows.length;el('cj-reabertura-count').textContent=String(rows.length);
      rows.forEach(function(r){
        var a=document.createElement('button');a.type='button';a.className='cj-reabertura-review';
        var nome=document.createElement('strong');nome.textContent='Atendimento #'+r.atendimento_id;
        var meta=document.createElement('span');meta.textContent='Pedido '+(dataHora(r.solicitada_em)||'recebido')+' · revisar';
        a.append(nome,meta);a.onclick=function(){revisar(r.atendimento_id);};lista.appendChild(a);
      });
    }catch(err){if(epoca===e&&chave===getToken()){var box=el('cj-reaberturas');if(box)box.hidden=true;}}
    finally{if(epoca===e)listaEmCurso=false;}
  }
  function iniciar(){
    parar();if(!sessao())return;atualizarLista();timer=setInterval(function(){atualizarLista();if(adminAberto)atualizarAdmin();},30000);
    var admin=el('cj-reabertura-admin');if(admin)admin.hidden=!isAdminAtual();
  }
  async function revisar(id){
    if(!sessao()||!idValido(id))return;
    try{
      var d=await apiFetch('/api/atendimento/status/'+encodeURIComponent(id),{cache:'no-store'});
      var p=d&&d.ok?d.atendimento:null;
      if(!vinculado(p)||String(id)!==String(p.id)){mostrarToast('Atendimento indisponível para sua conta.','error');return;}
      // É possível que outro dispositivo já tenha aceitado o pedido.
      if(p.status==='assumido'){await retomarAtendimento(id,{stopPropagation:function(){}});atualizarLista();return;}
      if(p.status!=='encerrado'){atualizarLista();return;}
      var index=histData.findIndex(function(a){return String(a.id)===String(id);});
      if(index>=0)histData[index]=p;else histData.unshift(p);
      abrirHistoricoAtendimento(p.id);
    }catch(e){mostrarToast('Não foi possível abrir o atendimento.','error');}
  }
  function render(){
    var box=el('cj-reabertura-detalhe'), texto=el('cj-reabertura-texto'), aceitar=el('cj-reabertura-aceitar'), recusar=el('cj-reabertura-recusar'), retomar=el('cj-reabertura-retomar');
    if(!box||!estado)return;
    var pendente=estado.status==='pendente';
    box.hidden=!pendente&&!(estado.status==='aceita'&&estado.chat_aberto);
    aceitar.hidden=recusar.hidden=!pendente; aceitar.disabled=recusar.disabled=decidindo;
    retomar.hidden=!(estado.status==='aceita'&&estado.chat_aberto);retomar.disabled=decidindo;
    if(pendente){
      texto.textContent='O paciente solicitou a reabertura'+(estado.solicitada_em?' em '+dataHora(estado.solicitada_em):'')+'. O motivo declarado foi falha de comunicação na consulta original. O prazo para solicitar é de até 2 horas após o encerramento. Revise o atendimento e decida se pode continuar a mesma conversa. Novas queixas ou exigência de documentos não se enquadram.';
      var manual=el('btn-reabrir-atend');if(manual)manual.style.display='none';
    }else if(estado.chat_aberto){
      texto.textContent='A solicitação foi aceita. A conversa está aberta.';
    }
  }
  async function mostrarDetalhe(p){
    limparDetalhe();
    if(!modoHistorico||!vinculado(p)||p._origemHistorico==='geral'||p.status!=='encerrado')return;
    detalheId=p.id;var id=p.id,seq=detalheSequence;
    try{
      var d=await apiFetch('/api/atendimento/'+encodeURIComponent(id)+'/reabertura',{cache:'no-store'});
      if(!contexto(id,seq)||!d.ok||!d.reabertura)return;
      estado=d.reabertura;render();
    }catch(e){}
  }
  async function abrirAceita(id,seq){
    var d=await apiFetch('/api/atendimento/status/'+encodeURIComponent(id),{cache:'no-store'});
    var p=d&&d.ok?d.atendimento:null;
    if(!vinculado(p)||p.status!=='assumido'||String(p.id)!==String(id)){mostrarToast('Solicitação registrada. Atualize a fila para retomar.','info');return;}
    if(!contexto(id,seq))return;
    // Substitui apenas o slot histórico selecionado, nunca outro atendimento ativo.
    var idx=slotAtivo;pararPollingSlot(idx);
    delete p._origemHistorico;slots[idx]=criarSlot(p);slotAtivo=idx;
    sincronizarVisibilidadeSlots();modoHistorico=false;timerSegundos=0;iniciarTimer();
    sessionStorage.setItem('atendimentoAtual',JSON.stringify(p));
    renderSlotTabs();renderPainelAtendimento();renderEstado();buscarHistorico();buscarFila();
    mostrarToast('Consulta reaberta!','success');
  }
  async function decidir(decisao){
    var id=detalheId,seq=detalheSequence;
    if(decidindo||!contexto(id,seq)||!estado||estado.status!=='pendente'||!['aceitar','recusar'].includes(decisao))return;
    if(!confirm(decisao==='aceitar'?'Aceitar e reabrir esta conversa?':'Recusar a solicitação de reabertura?'))return;
    decidindo=true;render();
    try{
      var d=await apiFetch('/api/atendimento/'+encodeURIComponent(id)+'/reabertura/decidir',{method:'POST',json:{decisao:decisao}});
      if(!d||!d.ok||!d.reabertura){
        mostrarToast('Não foi possível registrar a decisão. Atualizando a solicitação.','error');
        if(contexto(id,seq))mostrarDetalhe(atendimentoAtual);
        return;
      }
      if(contexto(id,seq)){estado=d.reabertura;render();if(estado.chat_aberto)await abrirAceita(id,seq);}
      if(decisao==='recusar')mostrarToast('Resposta registrada.','success');
    }catch(e){mostrarToast('Não foi possível registrar a decisão.','error');}
    finally{if(contexto(id,seq)){decidindo=false;render();}atualizarLista();}
  }
  async function retomar(){var id=detalheId,seq=detalheSequence;if(!decidindo&&contexto(id,seq)&&estado&&estado.chat_aberto)await abrirAceita(id,seq);}
  function resetAdmin(){
    var box=el('cj-reabertura-admin'),btn=el('cj-reabertura-admin-btn'),lista=el('cj-reabertura-admin-lista');
    if(box)box.hidden=true;
    if(btn)btn.setAttribute('aria-expanded','false');
    if(lista){lista.hidden=true;lista.replaceChildren();}
  }
  function toggleAdmin(){
    if(!sessao()||!isAdminAtual())return;
    var lista=el('cj-reabertura-admin-lista'),btn=el('cj-reabertura-admin-btn');
    if(!lista||!btn)return;
    adminAberto=!adminAberto;adminSequence++;
    lista.hidden=!adminAberto;btn.setAttribute('aria-expanded',String(adminAberto));
    if(adminAberto)atualizarAdmin();else lista.replaceChildren();
  }
  async function atualizarAdmin(){
    if(!sessao()||!isAdminAtual()||!adminAberto||document.hidden)return;
    var lista=el('cj-reabertura-admin-lista');if(!lista)return;
    var seq=++adminSequence, token=getToken(), e=epoca;
    var atual=function(){return adminAberto&&seq===adminSequence&&e===epoca&&token===getToken()&&isAdminAtual();};
    if(!lista.children.length)lista.textContent='Carregando solicitações…';
    try{
      var d=await apiFetch('/api/admin/reaberturas',{_admin:true,cache:'no-store'});
      if(!atual())return;
      lista.replaceChildren();
      if(!d||!d.ok||!Array.isArray(d.solicitacoes)){lista.textContent='Visão administrativa indisponível.';return;}
      var rows=d.solicitacoes.filter(function(r){return idValido(r.atendimento_id);}).slice(0,100);
      var sum=document.createElement('p');sum.className='cj-reabertura-admin-resumo';
      sum.textContent=rows.length+' pedidos recentes · '+rows.filter(function(r){return r.status==='pendente';}).length+' pendentes · somente leitura';
      lista.appendChild(sum);
      if(!rows.length)return;
      var labels={pendente:'Pendente',aceita:'Aceita',recusada:'Recusada',expirada:'Expirada',fechada:'Finalizada'};
      rows.forEach(function(r){
        var item=document.createElement('div');item.className='cj-reabertura-admin-row';
        var strong=document.createElement('strong');strong.textContent='#'+r.atendimento_id+' · '+(r.fechada_em?'Finalizada':(labels[r.status]||'Status não informado'));
        var med=document.createElement('span');med.textContent='Médico: '+(r.medico_nome||('ID '+(r.medico_id||'—')));
        var meta=document.createElement('span');meta.textContent='Pedido: '+(dataHora(r.solicitada_em)||'—')+(r.decidida_em?' · Decisão: '+dataHora(r.decidida_em):'')+(r.fechada_em?' · Finalizada: '+dataHora(r.fechada_em):r.prazo_em?' · Prazo: '+dataHora(r.prazo_em):'');
        item.append(strong,med,meta);
        var estados={pendente:'Pendente',enviando:'Enviando',enviado:'Aceito pelo Resend',sem_destino:'Sem destinatário',falhou:'Falhou',mesmo_destino:'Mesmo destinatário'};
        var emailInfo=[['Médico',r.medico_email_estado],['Admin — pedido',r.admin_solicitacao_email_estado],['Admin — decisão',r.admin_decisao_email_estado]].filter(function(x){return !!x[1]&&!!estados[x[1]];});
        if(emailInfo.length){var emails=document.createElement('span');emails.textContent='E-mail: '+emailInfo.map(function(x){return x[0]+': '+estados[x[1]];}).join(' · ');item.appendChild(emails);}
        lista.appendChild(item);
      });
    }catch(err){if(atual()){lista.replaceChildren();lista.textContent='Não foi possível carregar. Tente novamente.';}}
  }
  window.cjReaberturas={iniciar:iniciar,parar:parar,mostrarDetalhe:mostrarDetalhe,decidir:decidir,retomar:retomar,atualizarLista:atualizarLista,toggleAdmin:toggleAdmin};
  document.addEventListener('visibilitychange',function(){if(!document.hidden&&sessao()){atualizarLista();if(adminAberto)atualizarAdmin();}});
})();
