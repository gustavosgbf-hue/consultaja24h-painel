/* Operação: crescimento da plataforma e distribuição do atendimento (admin).
 * Somente leitura. A autorização real é verificada no servidor (/api/admin/operacao).
 * Nenhum dado de paciente é exibido: só contagens, tempos e valores agregados.
 */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const novo=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const SVG='http://www.w3.org/2000/svg';
const sv=(tag,attrs)=>{const e=document.createElementNS(SVG,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);return e;};
const brl0=c=>c===null||c===undefined?'–':(Number(c)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0});
const int=n=>n===null||n===undefined?'–':Number(n).toLocaleString('pt-BR');
const min=n=>n===null||n===undefined?'–':(n<60?n.toLocaleString('pt-BR',{maximumFractionDigits:1})+' min':(n/60).toLocaleString('pt-BR',{maximumFractionDigits:1})+' h');
const pctv=n=>n===null||n===undefined?'–':Number(n).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
const hoje=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Fortaleza'}).format(new Date());
const somaDias=(iso,n)=>new Date(Date.parse(iso+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);
const MESES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const rotulo=(p,g)=>g==='mes'?MESES[+p.slice(5,7)-1]+'/'+p.slice(2,4):p.slice(8,10)+'/'+p.slice(5,7);
const DIAS=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
function isAdmin(){
 if(typeof window.cjAdminFinanceMode==='function')return !!window.cjAdminFinanceMode();
 try{return typeof medico==='object'&&String(medico?.email||'').toLowerCase()==='gustavosgbf@gmail.com';}catch(_){return false;}
}
const PRESETS=[
 ['7d','7 dias',()=>[somaDias(hoje(),-6),hoje()]],
 ['30d','30 dias',()=>[somaDias(hoje(),-29),hoje()]],
 ['mes','Este mês',()=>[hoje().slice(0,8)+'01',hoje()]],
 ['90d','90 dias',()=>[somaDias(hoje(),-89),hoje()]],
 ['12m','12 meses',()=>[somaDias(hoje(),-364),hoje()]]
];
let overlay,corpo,inDe,inAte,chips=[],gran='auto',granBtns=[],nonce=0,btnMenu,tip;

function construir(){
 if(overlay)return;
 overlay=novo('div','modal-overlay cj-financeiro cj-op');overlay.id='cj-operacao-admin';overlay.setAttribute('role','presentation');
 const modal=novo('section','modal cj-fin-modal cj-op-modal');modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label','Operação');
 const head=novo('div','cj-fin-header');const t=novo('div');
 t.appendChild(novo('h2',null,'Operação'));t.appendChild(novo('p',null,'Pacientes, aceite das consultas, distribuição entre médicos e resultado'));
 head.appendChild(t);
 const fechar=novo('button','cj-fin-close','×');fechar.type='button';fechar.setAttribute('aria-label','Fechar');fechar.addEventListener('click',close);head.appendChild(fechar);
 modal.appendChild(head);
 const filtro=novo('div','cj-fin-filtro');const presets=novo('div','cj-fin-presets');
 PRESETS.forEach(([id,rot,fn])=>{const b=novo('button','cj-fin-chip',rot);b.type='button';b.dataset.preset=id;b.setAttribute('aria-pressed','false');
  b.addEventListener('click',()=>{const [d,a]=fn();inDe.value=d;inAte.value=a;marcar(id);carregar();});chips.push(b);presets.appendChild(b);});
 filtro.appendChild(presets);
 const gg=novo('div','cj-fin-presets cj-op-gran');gg.setAttribute('role','group');gg.setAttribute('aria-label','Agrupar por');
 [['auto','Automático'],['dia','Dia'],['semana','Semana'],['mes','Mês']].forEach(([id,rot])=>{const b=novo('button','cj-fin-chip',rot);b.type='button';b.dataset.gran=id;b.setAttribute('aria-pressed',String(id===gran));
  b.addEventListener('click',()=>{gran=id;granBtns.forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.gran===id)));carregar();});granBtns.push(b);gg.appendChild(b);});
 filtro.appendChild(gg);
 const datas=novo('div','cj-fin-datas');
 inDe=novo('input');inDe.type='date';inDe.setAttribute('aria-label','Data inicial');
 inAte=novo('input');inAte.type='date';inAte.setAttribute('aria-label','Data final');
 [inDe,inAte].forEach(i=>i.addEventListener('change',()=>{marcar(null);if(inDe.value&&inAte.value)carregar();}));
 datas.appendChild(inDe);datas.appendChild(novo('span',null,'até'));datas.appendChild(inAte);
 const atualizar=novo('button','cj-fin-refresh','Atualizar');atualizar.type='button';atualizar.addEventListener('click',carregar);datas.appendChild(atualizar);
 filtro.appendChild(datas);modal.appendChild(filtro);
 corpo=novo('div','cj-fin-body');corpo.setAttribute('aria-live','polite');modal.appendChild(corpo);
 tip=novo('div','cj-op-tip');tip.setAttribute('role','tooltip');tip.hidden=true;modal.appendChild(tip);
 overlay.appendChild(modal);overlay.addEventListener('click',e=>{if(e.target===overlay)close()});
 document.body.appendChild(overlay);
}
function marcar(id){chips.forEach(c=>c.setAttribute('aria-pressed',String(c.dataset.preset===id)));}
function close(){nonce++;if(overlay)overlay.classList.remove('open');if(tip)tip.hidden=true;}
function abrir(){
 if(!isAdmin())return;
 construir();overlay.classList.add('open');
 if(!inDe.value){const [d,a]=PRESETS[1][2]();inDe.value=d;inAte.value=a;marcar('30d');}
 carregar();
}
async function carregar(){
 if(!isAdmin()){close();return}
 const de=inDe.value,ate=inAte.value;if(!de||!ate)return;
 const atual=++nonce;corpo.textContent='';corpo.appendChild(novo('p','cj-fin-empty','Montando a operação…'));
 try{
  const fn=window.cjOperacaoFonte||((d,a,g)=>window.apiFetch('/api/admin/operacao?de='+encodeURIComponent(d)+'&ate='+encodeURIComponent(a)+(g&&g!=='auto'?'&granularidade='+g:'')));
  const d=await fn(de,ate,gran);if(atual!==nonce)return;
  if(!d||d.ok!==true)throw Error(d?.error||'Dados indisponíveis');
  render(d);
 }catch(err){
  if(atual!==nonce)return;corpo.textContent='';corpo.appendChild(novo('p','cj-fin-empty','Operação indisponível agora. '+(err.message||'')));
 }
}

/* ── peças ── */
function variacao(a,b){if(b===null||b===undefined||!isFinite(b)||b===0||a===null||a===undefined)return null;return (a-b)/Math.abs(b);}
function kpi(rot,valor,atual,anterior,fmt,menorMelhor){
 const k=novo('div','cj-fin-kpi');k.appendChild(novo('span',null,rot));k.appendChild(novo('strong',null,valor));
 const sm=novo('small');const v=variacao(atual,anterior);
 if(v===null)sm.textContent='Período anterior: '+fmt(anterior);
 else{const b=novo('b',(v>0)!==!!menorMelhor?'cj-op-bom':'cj-op-ruim',(v>0?'+':'')+Math.round(v*100)+'%');sm.appendChild(b);sm.appendChild(document.createTextNode(' vs '+fmt(anterior)));}
 k.appendChild(sm);return k;
}
function card(titulo,sub){const c=novo('section','cj-fin-card cj-op-card');c.appendChild(novo('h3',null,titulo));if(sub)c.appendChild(novo('p','cj-op-sub',sub));return c;}
function legenda(series){const l=novo('div','cj-op-legenda');series.forEach(s=>{const i=novo('span','cj-op-leg');const m=novo('i','cj-op-sw '+s.cls);i.appendChild(m);i.appendChild(document.createTextNode(s.nome));l.appendChild(i);});return l;}
function mostrarTip(ev,html){tip.textContent='';html.forEach(([a,b])=>{const r=novo('div');r.appendChild(novo('span',null,a));r.appendChild(novo('b',null,b));tip.appendChild(r);});
 tip.hidden=false;const box=tip.parentElement.getBoundingClientRect();let x=ev.clientX-box.left+14,y=ev.clientY-box.top+14;
 if(x+tip.offsetWidth>box.width-8)x=ev.clientX-box.left-tip.offsetWidth-14;tip.style.left=x+'px';tip.style.top=y+'px';}
function esconderTip(){tip.hidden=true;}

/* Gráfico de uma escala só. tipo 'linha' (séries como linhas) ou 'barras' (barras agrupadas). */
function grafico({rotulos,series,tipo='linha',fmt=int,fmtEixo,altura=190,periodos}){
 const W=Math.max(300,Math.min(980,(corpo&&corpo.clientWidth?corpo.clientWidth-34:720))),H=W<520?Math.round(altura*.9):altura,pl=W<520?38:44,pr=10,pt=12,pb=26,n=rotulos.length;
 const svg=sv('svg',{viewBox:`0 0 ${W} ${H}`,class:'cj-op-svg',role:'img','aria-label':series.map(s=>s.nome).join(', ')});
 const max=Math.max(1,...series.flatMap(s=>s.valores.map(v=>v||0)));
 const passo=[1,2,5,10,20,25,50,100,200,250,500,1000,2000,5000,10000,20000,50000,100000,200000,500000,1000000].find(p=>max/p<=4)||Math.ceil(max/4);
 const topo=Math.ceil(max/passo)*passo;
 const X=i=>pl+(n<=1?(W-pl-pr)/2:i*(W-pl-pr)/(n-1)),Y=v=>pt+(H-pt-pb)*(1-(v||0)/topo);
 for(let v=0;v<=topo;v+=passo){svg.appendChild(sv('line',{x1:pl,x2:W-pr,y1:Y(v),y2:Y(v),class:'cj-op-grid'}));const t=sv('text',{x:pl-6,y:Y(v)+3,class:'cj-op-eixo','text-anchor':'end'});t.textContent=(fmtEixo||fmt)(v);svg.appendChild(t);}
 const cada=Math.max(1,Math.ceil(n/(W<520?4:8)));
 rotulos.forEach((r,i)=>{if(i%cada&&i!==n-1)return;if(i===n-1&&n>1&&i%cada&&(i%cada)<cada*0.6)return;const t=sv('text',{x:tipo==='barras'?pl+(i+.5)*(W-pl-pr)/n:X(i),y:H-8,class:'cj-op-eixo','text-anchor':'middle'});t.textContent=r;svg.appendChild(t);});
 if(tipo==='barras'){
  const bw=(W-pl-pr)/n,g=Math.min(4,bw*.08),k=series.length,w=Math.max(2,(bw-g*2-(k-1)*2)/k);
  rotulos.forEach((_,i)=>series.forEach((s,j)=>{const v=s.valores[i]||0;const x=pl+i*bw+g+j*(w+2),y=Y(v);
   svg.appendChild(sv('rect',{x,y,width:w,height:Math.max(0,Y(0)-y),rx:Math.min(3,w/2),class:'cj-op-bar '+s.cls}));}));
 }else{
  series.forEach(s=>{let d='';s.valores.forEach((v,i)=>{if(v===null||v===undefined)return;d+=(d?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1);});
   svg.appendChild(sv('path',{d,class:'cj-op-linha '+s.cls}));
   if(n<=40)s.valores.forEach((v,i)=>{if(v!==null&&v!==undefined)svg.appendChild(sv('circle',{cx:X(i),cy:Y(v),r:2.6,class:'cj-op-ponto '+s.cls}));});});
 }
 const faixa=(W-pl-pr)/Math.max(1,tipo==='barras'?n:n-1);
 rotulos.forEach((r,i)=>{const cx=tipo==='barras'?pl+i*faixa:X(i)-faixa/2;const hit=sv('rect',{x:Math.max(pl,cx),y:pt,width:faixa,height:H-pt-pb,class:'cj-op-hit'});
  hit.addEventListener('mousemove',ev=>mostrarTip(ev,[[periodos?periodos[i]:r,''],...series.map(s=>[s.nome,s.valores[i]===null||s.valores[i]===undefined?'–':fmt(s.valores[i])])]));
  hit.addEventListener('mouseleave',esconderTip);svg.appendChild(hit);});
 const box=novo('div','cj-op-chart');box.appendChild(svg);
 if(series.length>1)box.appendChild(legenda(series));
 return box;
}
function tabela(cabec,linhas,classes){
 const w=novo('div','cj-op-tabela-wrap');const t=novo('table','cj-op-tabela');const th=novo('thead');const tr=novo('tr');
 cabec.forEach((c,i)=>{const h=novo('th',classes&&classes[i]||null,c);h.scope='col';tr.appendChild(h);});th.appendChild(tr);t.appendChild(th);
 const tb=novo('tbody');linhas.forEach(l=>{const r=novo('tr');l.forEach((c,i)=>{const td=novo('td',classes&&classes[i]||null);if(c instanceof Node)td.appendChild(c);else td.textContent=c;r.appendChild(td);});tb.appendChild(r);});
 t.appendChild(tb);w.appendChild(t);return w;
}
function barraParticipacao(p){const b=novo('div','cj-op-part');const f=novo('i');f.style.width=Math.max(1,Math.min(100,p))+'%';b.appendChild(f);b.appendChild(novo('span',null,pctv(p)));return b;}
function mapaCalor(m){
 const max=Math.max(1,...m.flat());const w=novo('div','cj-op-calor');
 const cab=novo('div','cj-op-calor-linha');cab.appendChild(novo('span','cj-op-calor-dia',''));for(let h=0;h<24;h++)cab.appendChild(novo('span','cj-op-calor-h',h%3?'':String(h).padStart(2,'0')));w.appendChild(cab);
 m.forEach((linha,d)=>{const l=novo('div','cj-op-calor-linha');l.appendChild(novo('span','cj-op-calor-dia',DIAS[d]));
  linha.forEach((v,h)=>{const c=novo('span','cj-op-calor-c');c.style.setProperty('--a',(v/max).toFixed(3));c.setAttribute('aria-label',DIAS[d]+' '+h+'h: '+v+' consultas');
   c.addEventListener('mousemove',ev=>mostrarTip(ev,[[DIAS[d]+', '+String(h).padStart(2,'0')+'h',''],['Consultas',int(v)]]));c.addEventListener('mouseleave',esconderTip);l.appendChild(c);});
  w.appendChild(l);});
 return w;
}

/* Aquisição Meta por plataforma: comprovada, provável, desconhecida. Carrega à parte; se a rota não existir, avisa e segue. */
function cardMeta(de,ate){
 const dinheiro=v=>v==null?'–':(Number(v)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const c=card('Aquisição Meta por plataforma','Origem da aquisição e pagamentos confirmados, sem duplicidade');
 const alvo=novo('div');alvo.appendChild(novo('p','cj-fin-empty','Cruzando anúncios e pagamentos…'));c.appendChild(alvo);
 const meu=nonce;
 const fn=window.cjMetaAquisicaoFonte||((d,a)=>window.apiFetch('/api/admin/meta/aquisicao?de='+encodeURIComponent(d)+'&ate='+encodeURIComponent(a)));
 Promise.resolve().then(()=>fn(de,ate)).then(r=>{
  if(meu!==nonce)return;alvo.textContent='';
  if(!r||r.ok!==true){alvo.appendChild(novo('p','cj-fin-empty','Atribuição Meta ainda não disponível.'));return;}
  const P=r.plataformas,niv=[['comprovada','Comprovada'],['provavel','Provável'],['organico_instagram','Meta orgânico'],['desconhecida','Desconhecida']];
  const nomes={android:'Android',ios:'iOS',web:'Web',app_desconhecido:'App sem identificação'};
  const linhas=[];
  Object.keys(nomes).forEach(pl=>{const x=P[pl];if(!x)return;niv.forEach(([k,rot],i)=>{const v=x[k];if(!v)return;if((k==='organico_instagram'||k==='provavel')&&!v.pagamentos)return;
   linhas.push([i?'':nomes[pl],rot,int(v.pagamentos),int(v.novos_todos),int(v.recorrentes),int(v.renovacoes),dinheiro(v.receita_centavos),i?'':(x.gasto_meta_centavos?dinheiro(x.gasto_meta_centavos):'–'),i?'':(x.cac_comprovado_centavos?dinheiro(x.cac_comprovado_centavos):'–')]);});});
  alvo.appendChild(tabela(['Aquisição','Atribuição','Pagamentos','Novos','Recorrentes (consultas)','Renovações','Receita','Gasto Meta','Custo/novo pag.'],linhas,[null,null,'num','num','num','num','num','num','num']));
  const camp=(r.campanhas||[]).filter(x=>x.nivel==='comprovada'&&(x.pagamentos||x.instalacoes));
  if(camp.length){c.appendChild(novo('h4','cj-op-sub','Campanhas com evidência comprovada'));
   c.appendChild(tabela(['Aquisição','Campanha','Instalações no período','Inícios da coorte','Novos pagamentos','Receita','Gasto','Custo/novo pag.'],camp.map(x=>[nomes[x.plataforma]||x.plataforma,x.campanha,x.instalacoes===undefined?'–':int(x.instalacoes),x.iniciaram_atendimento===undefined?'–':int(x.iniciaram_atendimento),int(x.novos_todos),dinheiro(x.receita_centavos),x.gasto_centavos?dinheiro(x.gasto_centavos):'–',x.cac_novo_centavos?dinheiro(x.cac_novo_centavos):'–']),[null,null,'num','num','num','num','num','num']));}
  const ads=(r.anuncios||[]).filter(x=>x.pagamentos||x.instalacoes);
  if(ads.length){c.appendChild(novo('h4','cj-op-sub','Android por anúncio'));
   c.appendChild(tabela(['Anúncio','Campanha','Instalações','Inícios da coorte','Pagamentos','Novos','Receita','Gasto'],ads.map(x=>[x.anuncio,x.campanha,int(x.instalacoes),int(x.iniciaram_atendimento),int(x.pagamentos),int(x.novos_todos),dinheiro(x.receita_centavos),x.gasto_centavos==null?'–':dinheiro(x.gasto_centavos)]),[null,null,'num','num','num','num','num','num']));}
  const superf=r.superficies_pagamento||[];
  if(superf.length){c.appendChild(novo('h4','cj-op-sub','Onde o pagamento foi concluído'));
   c.appendChild(tabela(['Plataforma','Pagamentos','Novos','Renovações','Receita'],superf.map(x=>[nomes[x.plataforma]||x.plataforma,int(x.pagamentos),int(x.novos_todos),int(x.renovacoes),dinheiro(x.receita_centavos)]),[null,'num','num','num','num']));}
  const s=r.situacao||{};const av=[];
  if(!s.atribuicoes_decifradas)av.push('Instalações Android ainda não decifradas: a campanha aparece como "não decifrada".');
  if(!s.gasto_completo)av.push('Gasto Meta incompleto ('+(s.dias_gasto||0)+'/'+(s.dias_periodo||0)+' dias fechados): custo por pagamento novo indisponível.');
  av.concat(r.metodologia||[]).forEach(t=>c.appendChild(novo('p','cj-op-info',t)));
 }).catch(()=>{if(meu!==nonce)return;alvo.textContent='';alvo.appendChild(novo('p','cj-fin-empty','Atribuição Meta ainda não disponível.'));});
 return c;
}

/* Margem estimada após taxas e impostos: confirmado separado de hipótese. Carrega à parte. */
function cardMargemEstimada(de,ate){
 const dinheiro=v=>v==null?'–':(Number(v)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const num=v=>(Number(v)/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
 const faixa=(a,b)=>a==null?'–':(a===b?dinheiro(a):'R$ '+num(a)+' a '+num(b));
 const c=card('Margem estimada por consulta','Depois do repasse, da taxa do pagamento e do imposto. Pix e imposto ainda são hipóteses.');
 const alvo=novo('div');alvo.appendChild(novo('p','cj-fin-empty','Calculando a margem…'));c.appendChild(alvo);
 const meu=nonce;
 const fn=window.cjMargemEstimadaFonte||((d,a)=>window.apiFetch('/api/admin/margem/estimativa?de='+encodeURIComponent(d)+'&ate='+encodeURIComponent(a)));
 const nomes={propria:'Atendidas por você',repasse_55:'Médicos com repasse de 55%',repasse_70:'Médicos com repasse de 70%',renovacao:'Renovações',sem_medico:'Sem médico identificado'};
 const canal={google:'Google Ads',outros:'Outras origens'};
 Promise.resolve().then(()=>fn(de,ate)).then(r=>{
  if(meu!==nonce)return;alvo.textContent='';
  if(!r||r.ok!==true){alvo.appendChild(novo('p','cj-fin-empty','Margem estimada ainda não disponível.'));return;}
  const mini=novo('div','cj-op-mini');
  (r.canais||[]).forEach(x=>{const d=novo('div');d.appendChild(novo('span',null,canal[x.canal]||x.canal));d.appendChild(novo('b',null,faixa(x.margem_media_pessimista_centavos,x.margem_media_otimista_centavos)));mini.appendChild(d);});
  alvo.appendChild(mini);
  const K=r.custos;
  if(K){
   const k=novo('div','cj-op-mini');
   const add=(a,b)=>{const d=novo('div');d.appendChild(novo('span',null,a));d.appendChild(novo('b',null,b));k.appendChild(d);};
   add('Gasto Google no período',dinheiro(K.gasto_google_centavos));
   add('Custo por compra do Google',K.custo_por_compra_centavos==null?'–':dinheiro(K.custo_por_compra_centavos));
   add('Resultado por compra',K.resultado_por_compra_pessimista_centavos==null?'–':faixa(K.resultado_por_compra_pessimista_centavos,K.resultado_por_compra_otimista_centavos));
   add('Custo por paciente novo do Google',K.custo_por_paciente_novo_centavos==null?'–':dinheiro(K.custo_por_paciente_novo_centavos));
   alvo.appendChild(k);
   if(!K.gasto_completo)alvo.appendChild(novo('p','cj-op-info','Gasto do Google registrado em '+K.dias_com_gasto+' de '+K.dias_periodo+' dias: custos por compra e por paciente ficam indisponíveis.'));
   else alvo.appendChild(novo('p','cj-op-info','Compras do Google: '+int(K.compras_google)+' consultas encerradas com clique registrado no sistema. O Google Ads pode contar um número diferente.'));
  }
  alvo.appendChild(tabela(['Origem','Grupo','Consultas','Antes de taxa e imposto','Margem estimada (média)'],
   (r.grupos||[]).map((x,i,a)=>[i&&a[i-1].canal===x.canal?'':(canal[x.canal]||x.canal),nomes[x.grupo]||x.grupo,int(x.consultas),dinheiro(x.contribuicao_media_centavos),faixa(x.margem_media_pessimista_centavos,x.margem_media_otimista_centavos)]),
   [null,null,'num','num','num']));
  const G=(r.coorte||[]).find(x=>x.canal==='google');
  if(G){
   c.appendChild(novo('h4','cj-op-sub','Pacientes novos do Google: a primeira compra se paga depois?'));
   const menos=(a,b,cu)=>cu==null||a==null?'–':faixa(a-cu,b-cu);
   const linhas=[['Primeira compra',int(G.pacientes_novos),'1',faixa(G.primeira_compra_pessimista_centavos,G.primeira_compra_otimista_centavos),G.custo_por_paciente_novo_mesmo_periodo_centavos==null?'–':dinheiro(G.custo_por_paciente_novo_mesmo_periodo_centavos),menos(G.primeira_compra_pessimista_centavos,G.primeira_compra_otimista_centavos,G.custo_por_paciente_novo_mesmo_periodo_centavos)]];
   G.janelas.forEach(j=>linhas.push(['Em '+j.dias+' dias',j.pacientes_maduros?int(j.pacientes_maduros):'Ainda sem pacientes com '+j.dias+' dias completos',j.consultas_por_paciente==null?'–':j.consultas_por_paciente.toLocaleString('pt-BR'),j.pacientes_maduros?faixa(j.margem_acumulada_pessimista_centavos,j.margem_acumulada_otimista_centavos):'–',j.custo_por_paciente_novo_mesmo_periodo_centavos==null?'–':dinheiro(j.custo_por_paciente_novo_mesmo_periodo_centavos),j.pacientes_maduros?menos(j.margem_acumulada_pessimista_centavos,j.margem_acumulada_otimista_centavos,j.custo_por_paciente_novo_mesmo_periodo_centavos):'–']));
   c.appendChild(tabela(['Momento','Pacientes','Consultas por paciente','Margem acumulada por paciente','Custo por paciente novo da mesma época','Saldo por paciente'],linhas,[null,'num','num','num','num','num']));
   c.appendChild(novo('p','cj-op-info','Todos os pacientes novos desde '+(r.coorte_desde?r.coorte_desde.split('-').reverse().join('/'):'16/11/2026')+', quando a margem passou a ser apurada, independente do período escolhido acima. Cada janela só inclui quem já completou o prazo; as de 60 e 90 dias se preenchem nas próximas semanas. Cada linha usa o gasto do Google e os pacientes novos das mesmas datas de aquisição.'));
  }
  (r.premissas||[]).forEach(t=>c.appendChild(novo('p','cj-op-info',t)));
 }).catch(()=>{if(meu!==nonce)return;alvo.textContent='';alvo.appendChild(novo('p','cj-fin-empty','Margem estimada ainda não disponível.'));});
 return c;
}

function render(d){
 corpo.textContent='';const T=d.total,A=d.anterior,S=d.serie,g=d.periodo.granularidade;
 const rot=S.map(x=>rotulo(x.periodo,g));
 const per=S.map(x=>(g==='semana'?'Semana de '+rotulo(x.periodo,'dia'):g==='mes'?rotulo(x.periodo,'mes'):rotulo(x.periodo,'dia'))+(x.parcial?' (parcial)':''));
 const col=k=>S.map(x=>x[k]);

 const k=novo('div','cj-fin-kpis cj-op-kpis');
 k.appendChild(kpi('Pacientes novos',int(T.novos),T.novos,A.novos,int));
 k.appendChild(kpi('Consultas de recorrentes',int(T.recorrentes),T.recorrentes,A.recorrentes,int));
 k.appendChild(kpi('Consultas',int(T.consultas),T.consultas,A.consultas,int));
 k.appendChild(kpi('Aceite mediano',min(T.aceite_p50_min),T.aceite_p50_min,A.aceite_p50_min,min,true));
 k.appendChild(kpi('Checkouts pagos',pctv(T.conversao_checkout_pct),T.conversao_checkout_pct,A.conversao_checkout_pct,pctv));
 const cobA=(A.consultas+A.renovacoes)?A.com_margem/(A.consultas+A.renovacoes):0;
 if(cobA>=0.8)k.appendChild(kpi('Margem antes dos impostos',brl0(T.margem_antes_impostos_centavos),T.margem_antes_impostos_centavos,A.margem_antes_impostos_centavos,brl0));
 else{const km=novo('div','cj-fin-kpi');km.appendChild(novo('span',null,'Margem antes dos impostos'));km.appendChild(novo('strong',null,brl0(T.margem_antes_impostos_centavos)));km.appendChild(novo('small',null,'Sem comparação: período anterior com margem apurada em só '+Math.round(cobA*100)+'% dos atendimentos'));k.appendChild(km);}
 corpo.appendChild(k);

 const parciais=S.filter(x=>x.parcial).length;
 if(parciais)corpo.appendChild(novo('p','cj-op-info cj-op-parcial',(parciais===1?'1 '+(g==='mes'?'mês':'semana')+' do gráfico está incompleta':parciais+' '+(g==='mes'?'meses':'semanas')+' do gráfico estão incompletas')+' no período escolhido; veja "(parcial)" ao passar o mouse.'));
 const c1=card('Aquisição','Consultas de pacientes novos e de recorrentes, sem renovações');
 c1.appendChild(grafico({rotulos:rot,periodos:per,series:[{nome:'Novos',valores:col('novos'),cls:'s1'},{nome:'Recorrentes',valores:col('recorrentes'),cls:'s2 tracejada'}]}));
 corpo.appendChild(c1);
 corpo.appendChild(cardMeta(inDe.value,inAte.value));
 corpo.appendChild(cardMargemEstimada(inDe.value,inAte.value));

 const c2=card('Consultas por médico','Agrupado pelo cadastro do médico. Renovações em coluna própria.');
 const C=d.concentracao;
 c2.appendChild(novo('p','cj-op-info','Maior participação: '+pctv(C.maior_participacao_pct)+' das consultas. '+int(C.medicos_ativos)+' médicos atenderam no período. Indicador informativo: o atendimento é sob demanda.'));
 c2.appendChild(tabela(['Médico','Consultas','Participação','Novos','Renovações','Aceite mediano','Receita','Repasse','Margem antes dos impostos'],
  d.por_medico.map(m=>[m.nome,int(m.consultas),barraParticipacao(m.participacao_pct),int(m.novos),int(m.renovacoes),min(m.aceite_p50_min),brl0(m.receita_centavos),m.com_margem?brl0(m.repasse_centavos):'–',m.com_margem?brl0(m.margem_antes_impostos_centavos):'–']),
  [null,'num',null,'num','num','num','num','num','num']));
 corpo.appendChild(c2);

 const c3=card('Velocidade do aceite','Minutos entre o pagamento confirmado e o médico assumir a consulta');
 const mini=novo('div','cj-op-mini');
 [['Mediana',min(T.aceite_p50_min)],['90% em até',min(T.aceite_p90_min)],['Aceitas em até 5 min',pctv(T.aceite_ate_5min_pct)],['Pagas sem aceite (+30 min)',int(T.sem_aceite)],['Canceladas',int(T.cancelados)],['Sem resposta do paciente',int(T.sem_resposta)]].forEach(([a,b])=>{const x=novo('div');x.appendChild(novo('span',null,a));x.appendChild(novo('b',null,b));mini.appendChild(x);});
 c3.appendChild(mini);
 c3.appendChild(grafico({rotulos:rot,periodos:per,fmt:v=>min(v),fmtEixo:v=>int(v)+' min',series:[{nome:'Mediana',valores:col('aceite_p50_min'),cls:'s1'},{nome:'P90',valores:col('aceite_p90_min'),cls:'s2 tracejada'}]}));
 corpo.appendChild(c3);

 const c4=card('Conversão do checkout','Atendimentos iniciados e pagamentos concluídos, pela data de início');
 c4.appendChild(novo('p','cj-op-info',int(T.checkouts_pagos)+' de '+int(T.checkouts)+' iniciados foram pagos ('+pctv(T.conversao_checkout_pct)+').'));
 c4.appendChild(grafico({rotulos:rot,periodos:per,tipo:'barras',series:[{nome:'Iniciados',valores:col('checkouts'),cls:'s3'},{nome:'Pagos',valores:col('checkouts_pagos'),cls:'s1'}]}));
 corpo.appendChild(c4);

 const c5=card('Financeiro','Receita, repasses e margem antes dos impostos. A configuração tributária ainda não está completa.');
 const mf=novo('div','cj-op-mini');
 [['Receita',brl0(T.receita_centavos)],['Repasses',brl0(T.repasse_centavos)],['Taxas de pagamento',brl0(T.taxa_centavos)],['Margem antes dos impostos',brl0(T.margem_antes_impostos_centavos)],['Atendimentos com margem apurada',int(T.com_margem)+' de '+int(T.consultas+T.renovacoes)]].forEach(([a,b])=>{const x=novo('div');x.appendChild(novo('span',null,a));x.appendChild(novo('b',null,b));mf.appendChild(x);});
 c5.appendChild(mf);
 c5.appendChild(grafico({rotulos:rot,periodos:per,tipo:'barras',fmt:brl0,series:[{nome:'Receita',valores:col('receita_centavos'),cls:'s3'},{nome:'Repasses',valores:col('repasse_centavos'),cls:'s2'},{nome:'Margem antes dos impostos',valores:col('margem_antes_impostos_centavos'),cls:'s1'}]}));
 const mods=Object.entries(d.por_modalidade||{});
 if(mods.length)c5.appendChild(tabela(['Modalidade','Atendimentos','Receita','Repasses','Margem antes dos impostos'],mods.map(([m,x])=>[m==='renovacao'?'Renovação':m==='chat'?'Consulta por chat':m==='video'?'Consulta por vídeo':'Outros',int(x.consultas+x.renovacoes),brl0(x.receita_centavos),brl0(x.repasse_centavos),brl0(x.margem_antes_impostos_centavos)]),[null,'num','num','num','num']));
 corpo.appendChild(c5);

 const c6=card('Renovações','Acompanhadas à parte das consultas');
 const mr=novo('div','cj-op-mini');
 [['Renovações',int(T.renovacoes)],['De pacientes novos',int(T.renov_novos)],['De recorrentes',int(T.renov_recorrentes)],['Aceite mediano',min(T.renov_aceite_p50_min)],['Receita pronta (mediana)',min(T.renov_receita_pronta_p50_min)],['Receita pronta (90%)',min(T.renov_receita_pronta_p90_min)]].forEach(([a,b])=>{const x=novo('div');x.appendChild(novo('span',null,a));x.appendChild(novo('b',null,b));mr.appendChild(x);});
 c6.appendChild(mr);
 c6.appendChild(grafico({rotulos:rot,periodos:per,series:[{nome:'Novos',valores:col('renov_novos'),cls:'s1'},{nome:'Recorrentes',valores:col('renov_recorrentes'),cls:'s2 tracejada'}]}));
 corpo.appendChild(c6);

 const c7=card('Horários das consultas','Consultas pagas por dia da semana e hora (Brasília)');
 c7.appendChild(mapaCalor(d.hora_semana));corpo.appendChild(c7);

 const c8=card('Especialistas','Estrutura pronta para o fluxo V4');
 const E=d.especialistas;
 c8.appendChild(novo('p','cj-op-info',E?int(E.solicitados)+' agendamentos iniciados, '+int(E.pagos)+' pagos, '+brl0(E.receita_centavos)+' recebidos no período. '+E.nota:'Sem dados de especialistas no período.'));
 corpo.appendChild(c8);

 if(d.avisos?.length){const c=card('Como ler');const ul=novo('ul','cj-op-avisos');d.avisos.forEach(a=>ul.appendChild(novo('li',null,a)));c.appendChild(ul);corpo.appendChild(c);}
}

function init(){
 const menu=$('cj-status-pop');if(!menu)return;
 btnMenu=novo('button','cj-menu-item cj-op-launch','Operação');btnMenu.type='button';btnMenu.setAttribute('role','menuitem');btnMenu.hidden=true;
 btnMenu.addEventListener('click',abrir);
 const fin=menu.querySelector('.cj-fin-launch'),sair=menu.querySelector('.nav-logout');
 if(fin)menu.insertBefore(btnMenu,fin);else if(sair)menu.insertBefore(btnMenu,sair);else menu.appendChild(btnMenu);
 const sync=()=>{btnMenu.hidden=!isAdmin();if(!isAdmin())close();};
 sync();
 const app=$('screen-app'),name=$('nav-nome');
 if(app)new MutationObserver(sync).observe(app,{attributes:true,attributeFilter:['style','class']});
 if(name)new MutationObserver(sync).observe(name,{childList:true,subtree:true,characterData:true});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&overlay?.classList.contains('open')){e.preventDefault();close()}});
 window.cjAbrirOperacaoAdmin=abrir;
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
