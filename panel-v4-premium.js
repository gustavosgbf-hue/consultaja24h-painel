'use strict';
// Camada de movimento do painel do especialista. O painel redesenha o HTML a cada ação;
// aqui lembramos onde estava a seleção e animamos até a nova posição (FLIP), sem tocar na lógica.
(function(){
  const app=document.getElementById('app');if(!app)return;
  const reduz=matchMedia('(prefers-reduced-motion: reduce)');
  const GRUPOS=['.nav','.view-switch','.simple-days','.v4-modality-pills','.v4-assist-group'];
  const antes=new Map();let abaAnterior=null,modoAnterior=null,diaAnterior=null;
  const ordemAbas=()=>[...document.querySelectorAll('.nav [data-a="tab"]')].map(b=>b.dataset.v);
  function pilula(grupo,chave){
    const ativo=grupo.querySelector(':scope>.on');if(!ativo){antes.delete(chave);return}
    grupo.classList.add('px-g');
    let p=grupo.querySelector(':scope>.px-pill');if(!p){p=document.createElement('i');p.className='px-pill';p.setAttribute('aria-hidden','true');grupo.prepend(p)}
    const g=grupo.getBoundingClientRect(),a=ativo.getBoundingClientRect();
    const alvo={x:a.left-g.left+grupo.scrollLeft,y:a.top-g.top+grupo.scrollTop,w:a.width,h:a.height};
    const ant=antes.get(chave);
    const aplica=r=>{p.style.width=r.w+'px';p.style.height=r.h+'px';p.style.transform=`translate(${r.x}px,${r.y}px)`};
    if(ant&&!reduz.matches&&(ant.x!==alvo.x||ant.y!==alvo.y||ant.w!==alvo.w)){
      p.classList.add('px-now');aplica(ant);p.getBoundingClientRect();
      requestAnimationFrame(()=>{p.classList.remove('px-now');aplica(alvo)});
    }else{p.classList.add('px-now');aplica(alvo);requestAnimationFrame(()=>p.classList.remove('px-now'))}
    antes.set(chave,alvo);
  }
  function cascata(el){
    if(!el||reduz.matches)return;
    [...el.children].forEach((c,i)=>c.style.setProperty('--px-i',String(Math.min(i,8))));
    el.classList.remove('px-stagger');void el.offsetWidth;el.classList.add('px-stagger');
  }
  function enfeitar(){
    GRUPOS.forEach(sel=>document.querySelectorAll(sel).forEach((g,i)=>pilula(g,sel+'#'+i)));
    const main=app.querySelector('.pro-layout>main')||app.querySelector('main');
    const aba=document.querySelector('.nav [data-a="tab"].on')?.dataset.v||null;
    if(main&&aba&&aba!==abaAnterior&&!reduz.matches){
      const ordem=ordemAbas(),dir=abaAnterior&&ordem.indexOf(aba)<ordem.indexOf(abaAnterior)?'l':'r';
      if(abaAnterior){main.classList.remove('px-enter-r','px-enter-l');void main.offsetWidth;main.classList.add('px-enter-'+dir)}
      cascata(main);
    }
    const modo=document.querySelector('.view-switch .on')?.dataset.v||null;
    if(modo&&modoAnterior&&modo!==modoAnterior&&aba===abaAnterior){
      const sw=document.querySelector('.view-switch');let n=sw?.closest('.card')||sw?.parentElement;
      n?.querySelectorAll(':scope>*').forEach(x=>{if(!x.contains(sw)){x.classList.remove('px-soft');void x.offsetWidth;x.classList.add('px-soft')}});
    }
    const dia=document.querySelector('.simple-days .on')?.dataset.v||null;
    if(dia!==diaAnterior||aba!==abaAnterior)document.querySelectorAll('.simple-list .day-item').forEach((d,i)=>d.style.setProperty('--px-i',String(Math.min(i,12))));
    else document.querySelectorAll('.simple-list .day-item').forEach(d=>d.style.animation='none');
    abaAnterior=aba;modoAnterior=modo;diaAnterior=dia;
    cabecalho();
  }
  // Cabeçalho vira vidro quando a página rola.
  function cabecalho(){const h=document.querySelector('.pagehead');if(h)h.classList.toggle('px-stuck',scrollY>24)}
  addEventListener('scroll',cabecalho,{passive:true});
  let agendado=false;
  new MutationObserver(()=>{if(agendado)return;agendado=true;requestAnimationFrame(()=>{agendado=false;enfeitar()})}).observe(app,{childList:true});
  addEventListener('resize',()=>{antes.clear();enfeitar()});
  if(document.readyState!=='loading')enfeitar();else addEventListener('DOMContentLoaded',enfeitar);
})();

/* Guia de uso do especialista: somente interface, isolado do estado clínico e da API. */
(function(){
  const app=document.getElementById('app');if(!app)return;
  let dialog=null,frame=null,lastTrigger=null;
  const guideURL='/instrucoes-medicos?perfil=especialista';
  const art='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6c-3-3-6-3-9-2v15c3-1 6-1 9 2 3-3 6-3 9-2V4c-3-1-6-1-9 2zM12 6v15"/></svg>';
  function build(){
    if(dialog)return;
    dialog=document.createElement('dialog');
    dialog.className='v4-guide-drawer';
    dialog.id='v4-guide-drawer';
    dialog.setAttribute('aria-labelledby','v4-guide-title');
    dialog.innerHTML='<div class="v4-guide-head"><div><small>CONSULTAJÁ24H · ESPECIALISTA</small><strong id="v4-guide-title">Guia rápido</strong></div><a class="v4-guide-full" href="'+guideURL+'" target="_blank" rel="noopener noreferrer">Abrir guia completo ↗</a><button class="v4-guide-close" type="button" aria-label="Fechar guia">×</button></div><iframe class="v4-guide-frame" title="Guia interativo do especialista" referrerpolicy="no-referrer"></iframe>';
    document.body.appendChild(dialog);
    frame=dialog.querySelector('iframe');
    dialog.querySelector('.v4-guide-close').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
    dialog.addEventListener('close',()=>{document.documentElement.classList.remove('v4-guide-open');if(lastTrigger?.isConnected)lastTrigger.focus();else app.querySelector('[data-guide-trigger]')?.focus();});
    addEventListener('message',e=>{if(dialog.open&&e.origin===location.origin&&e.source===frame.contentWindow&&e.data==='cj24-guide-close')dialog.close()});
  }
  function open(trigger){
    if(!app.querySelector('.pro-layout .v4-professional-tools'))return;
    if(!('HTMLDialogElement' in window)||!HTMLDialogElement.prototype.showModal){window.open(guideURL,'_blank','noopener,noreferrer');return;}
    build();lastTrigger=trigger;
    const theme=document.documentElement.getAttribute('data-v4-theme')==='dark'?'dark':'light';
    const src=guideURL+'&embed=1&tema='+theme;
    if(frame.getAttribute('src')!==src)frame.src=src;
    if(!dialog.open){dialog.showModal();document.documentElement.classList.add('v4-guide-open');dialog.querySelector('.v4-guide-close').focus();}
  }
  function sync(){
    const host=app.querySelector('.pro-layout .v4-professional-tools');
    if(!host){if(dialog?.open)dialog.close();return;}
    if(host.querySelector('[data-guide-trigger]'))return;
    const b=document.createElement('button');b.type='button';b.className='v4-guide-trigger';b.dataset.guideTrigger='';b.setAttribute('aria-label','Guia rápido do especialista');b.setAttribute('aria-haspopup','dialog');b.title='Guia rápido do especialista';b.innerHTML=art+'<span>Guia rápido</span>';b.addEventListener('click',()=>open(b));
    const bell=host.querySelector('.v4-notification-pop');host.insertBefore(b,bell||null);
  }
  // O painel substitui os filhos de #app ao navegar; a janela mora fora dele.
  new MutationObserver(sync).observe(app,{childList:true});
  sync();
})();
