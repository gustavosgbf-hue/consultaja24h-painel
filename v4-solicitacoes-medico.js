(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const mk=(tag,text)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;return el;};
  const fmt=x=>new Date(x).toLocaleString('pt-BR',{timeZone:'America/Fortaleza',dateStyle:'short',timeStyle:'short'});
  const pref={manha:'Manhã',tarde:'Tarde',noite:'Noite',qualquer:'Qualquer período'};
  let dialog, list, button, busy=false;
  function btn(text,fn){const b=mk('button',text);b.type='button';b.className='agenda-admin-btn';b.addEventListener('click',fn);return b;}
  async function load(open=false){
    if(!getToken()||busy)return;
    busy=true;
    try{
      const d=await apiFetch('/api/especialista/v4/solicitacoes');
      if(!d.ok){button.hidden=true;if(open)list.textContent='Solicitações ainda indisponíveis.';return;}
      button.hidden=false;button.textContent='Solicitações ('+d.solicitacoes.length+')';
      if(!dialog.open)return;
      list.replaceChildren();
      if(!d.solicitacoes.length){list.append(mk('p','Nenhuma solicitação aguardando horário.'));return;}
      if(!d.slots.length){list.append(mk('p','Cadastre seus horários de atendimento na agenda e atualize.'));return;}
      for(const r of d.solicitacoes){
        const item=mk('section');item.className='v4-request-card';
        item.append(mk('strong','Consulta por chat'),mk('p','Preferência: '+(pref[r.preferencia]||r.preferencia)+' · Recebida '+fmt(r.created_at)));
        const select=mk('select');select.setAttribute('aria-label','Horário oferecido');
        for(const s of d.slots){const o=mk('option',fmt(s)+' (Brasília)');o.value=s;select.append(o);}
        const send=btn('Oferecer este horário',async()=>{
          if(!confirm('oferecer '+fmt(select.value)+'? O horário ficará reservado durante o prazo para iniciar o pagamento. A consulta só será confirmada após o pagamento.'))return;
          send.disabled=true;
          try{
            const a=await apiFetch('/api/especialista/v4/solicitacoes/'+encodeURIComponent(r.id)+'/aceitar',{method:'POST',json:{horario:select.value}});
            if(!a.ok){alert(a.error||'Não foi possível reservar.');return;}
            alert('Horário oferecido. Aguarde a confirmação do pagamento.');
            await load(true);
          }catch{alert('Falha de conexão; atualize para conferir.');}finally{send.disabled=false;}
        });
        item.append(select,send);list.append(item);
      }
    }catch{if(open)list.textContent='Falha de conexão. Atualize e tente novamente.';}finally{busy=false;}
  }
  function init(){
    const header=document.querySelector('.agenda-header');if(!header)return;
    button=btn('Solicitações',()=>{dialog.showModal();load(true);});button.hidden=true;
    header.append(button);
    dialog=mk('dialog');dialog.className='v4-request-dialog';dialog.setAttribute('aria-label','Solicitações de atendimento');
    const title=mk('h2','Solicitações de atendimento');
    list=mk('div');list.setAttribute('aria-live','polite');
    dialog.append(title,mk('p','Escolha um horário livre. Dados do paciente ficam disponíveis somente após a confirmação.'),btn('Atualizar',()=>load(true)),btn('Fechar',()=>dialog.close()),list);
    document.body.append(dialog);
    load();setInterval(()=>{if(!document.hidden)load();},20000);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
