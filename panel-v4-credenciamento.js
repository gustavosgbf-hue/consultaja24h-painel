// Credenciamento (admin) e onboarding no primeiro acesso (médico).
// Usa os globais do panel-v4-real.js: S, api, render, refresh, toast, esc, icon, btn, sp, money, admin, inPreview, app, tocar, transicao.
(function(){
'use strict';
const ESPS=[['psiquiatria','Psiquiatria'],['endocrinologia','Endocrinologia'],['ginecologia','Ginecologia'],['ortopedia','Ortopedia']];
const STATUS={rascunho:['Rascunho','gray'],concluido_sem_convite:['Convite não saiu','warn'],convidado:['Convite enviado',''],convite_expirado:['Convite expirado','warn'],primeiro_acesso:['Senha criada, falta o onboarding',''],ativo:['Ativo','ok']};
const reais=c=>(c/100).toFixed(2).replace('.',',');
const centavos=v=>Math.round(Number(String(v).replace(/\./g,'').replace(',','.'))*100);

// ══ Administrativo ══════════════════════════════════════════════════
const A={lista:null,erro:'',edit:null,aceites:null};
async function carregar(){try{const d=await api('/api/admin/especialistas/v4/credenciamento');A.lista=d.especialistas;A.contrato=d.contrato;A.erro=''}catch(e){A.erro=e.message}if(admin&&S.tab==='cred')render()}
function novo(){return {id:null,nome:'',tratamento:'dr',nome_exibicao:'',email:'',especialidade:'psiquiatria',crm:'',uf:'MA',rqe:'',bio:'',foto_url:null,modalidades:['chat'],contrato_modo:'externo',preco_proprio:false,precos:null,status:'rascunho',faltando:[],convite:{}}}
function admCred(){
 if(!A.lista&&!A.erro){carregar();return '<div class="card"><p class="small muted">Carregando credenciamentos…</p></div>'}
 if(A.erro)return `<div class="card"><p>${esc(A.erro)}</p>${btn('Tentar de novo','cr-recarregar','','btn sm')}</div>`;
 return (A.edit?editor(A.edit):'')+lista()+contratoCard();
}
function chip(st){const [t,c]=STATUS[st]||[st,'gray'];return `<span class="cr-st ${c}">${esc(t)}</span>`}
function lista(){
 const linhas=A.lista.map(m=>`<tr><td><div class="cr-quem">${m.foto_url?`<img src="${esc(m.foto_url)}" alt="" class="cr-av">`:`<span class="cr-av cr-ini">${esc((m.nome_exibicao||m.nome).replace(/^Dr(a)?\.?\s*/i,'').slice(0,1))}</span>`}<div><b>${esc(m.nome_exibicao||m.nome)}</b><div class="small muted">${esc(sp(m.especialidade))} · CRM ${esc(m.crm)}-${esc(m.uf)}${m.rqe?' · RQE '+esc(m.rqe):''}</div></div></div></td>
  <td>${chip(m.status)}${m.aceites_pendentes?.length&&m.tem_acesso?`<div class="small muted">Falta aceitar: ${esc(m.aceites_pendentes.join(', '))}</div>`:''}${m.convite?.envios?`<div class="small muted">${m.convite.envios} ${m.convite.envios===1?'envio':'envios'}</div>`:''}</td>
  <td>${m.tem_acesso&&m.status==='ativo'?`<label class="rf-site"><input type="checkbox" role="switch" data-site="${esc(m.id)}" ${m.visivel?'checked':''} aria-label="Mostrar no site"><span>${m.visivel?'Aparece':'Oculto'}</span></label>`:'<span class="small muted">—</span>'}</td>
  <td class="cr-acoes"><button type="button" class="btn sm ghost" data-cr="abrir" data-v="${esc(m.id)}">Abrir</button>${!m.tem_acesso&&m.status!=='rascunho'?`<button type="button" class="btn sm ghost" data-cr="reenviar" data-v="${esc(m.id)}">Reenviar convite</button>`:''}${m.tem_acesso?`<button type="button" class="btn sm ghost" data-cr="aceites" data-v="${esc(m.id)}">Aceites</button>`:''}</td></tr>`).join('');
 return `<div class="card"><div class="row between"><h3>Credenciamentos</h3>${A.edit?'':`<button type="button" class="btn sm primary" data-cr="novo">Novo credenciamento</button>`}</div>
  <div class="tbl"><table><thead><tr><th>Profissional</th><th>Situação</th><th>No site</th><th></th></tr></thead><tbody>${linhas||'<tr><td colspan="4" class="small muted">Nenhum credenciamento ainda.</td></tr>'}</tbody></table></div>
  ${A.aceites?`<div class="cr-aceites"><h4>Aceites registrados</h4>${A.aceites.length?A.aceites.map(a=>`<p><b>${esc(a.tipo==='contrato'?'Contrato '+a.versao:'Condições comerciais')}</b> · ${esc(new Date(a.aceito_em).toLocaleString('pt-BR',{timeZone:'America/Fortaleza'}))}<br><span class="small muted">Nome digitado: ${esc(a.nome_confirmado)} · IP ${esc(a.ip||'—')} · versão ${esc(a.versao)} · hash ${esc(a.hash.slice(0,12))}…</span></p>`).join(''):'<p class="small muted">Nenhum aceite ainda.</p>'}</div>`:''}
  <p class="small muted" style="margin:12px 0 0">No site: aparece na lista da /consulta. Só para quem está ativo (senha criada, condições aceitas e onboarding concluído).</p></div>`;
}
function editor(e){
 const f=(id,l,v,kind='text',extra='')=>`<label class="v4-field">${l}<input id="cr-${id}" type="${kind}" value="${esc(v??'')}" autocomplete="off" ${extra}></label>`;
 const travado=e.tem_acesso?'disabled title="O médico já tem acesso. Mudança de identidade só com conferência manual."':'';
 const pr=e.precos||{};
 return `<div class="card cr-ed"><div class="row between"><h3>${e.id?'Credenciamento de '+esc(e.nome_exibicao||e.nome):'Novo credenciamento'}</h3>${e.id?chip(e.status):''}</div>
 <section class="cr-sec"><h4>Identidade</h4><div class="v4-form-grid">${f('nome','Nome completo',e.nome)}<label class="v4-field">Tratamento<select id="cr-trat"><option value="dr" ${e.tratamento!=='dra'?'selected':''}>Dr.</option><option value="dra" ${e.tratamento==='dra'?'selected':''}>Dra.</option></select></label>${f('exib','Nome de exibição',e.nome_exibicao,'text','placeholder="Gerado a partir do nome"')}${f('email','E-mail',e.email,'email',travado)}</div></section>
 <section class="cr-sec"><h4>Registro</h4><div class="v4-form-grid"><label class="v4-field">Especialidade<select id="cr-esp" ${travado}>${ESPS.map(([k,l])=>`<option value="${k}" ${e.especialidade===k?'selected':''}>${l}</option>`).join('')}</select></label>${f('crm','CRM',e.crm,'text',travado)}${f('uf','UF',e.uf,'text','maxlength="2" '+travado)}${f('rqe','RQE',e.rqe,'text',travado)}</div>
  <label class="chk"><input type="checkbox" id="cr-cfm" ${e.faltando&&!e.faltando.includes('conferência no CFM')&&e.id?'checked disabled':''}> CRM e RQE conferidos no portal do CFM</label></section>
 <section class="cr-sec"><h4>Perfil público</h4><div class="cr-perfil"><div class="cr-foto">${e.foto_url?`<img src="${esc(e.foto_url)}" alt="Foto">`:'<span>Sem foto</span>'}${e.id?`<label class="btn sm ghost">Trocar foto<input type="file" id="cr-foto" accept="image/jpeg,image/png,image/webp" hidden></label>`:'<small class="muted">Salve o rascunho para enviar a foto.</small>'}</div>
  <label class="v4-field cr-bio">Apresentação<textarea id="cr-bio" rows="4" maxlength="1200" placeholder="Formação, foco de atendimento, público que atende.">${esc(e.bio||'')}</textarea></label></div></section>
 <section class="cr-sec"><h4>Atendimento e valores</h4><div class="cr-linha"><span>Modalidades</span><div class="cr-seg"><label class="on"><input type="checkbox" checked disabled> Chat</label><label class="${e.modalidades?.includes('video')?'on':''}"><input type="checkbox" id="cr-video" ${e.modalidades?.includes('video')?'checked':''}> Vídeo</label></div></div>
  <div class="cr-linha"><span>Valores</span><div class="cr-seg"><label class="${!e.preco_proprio?'on':''}"><input type="radio" name="cr-preco" value="tabela" ${!e.preco_proprio?'checked':''}> Tabela da especialidade</label><label class="${e.preco_proprio?'on':''}"><input type="radio" name="cr-preco" value="proprio" ${e.preco_proprio?'checked':''}> Valores próprios</label></div></div>
  <div class="cr-precos" ${e.preco_proprio?'':'hidden'}>${[['chatCentavos','Chat agendado'],['videoCentavos','Vídeo agendado'],['chatImediatoCentavos','Chat imediato'],['videoImediatoCentavos','Vídeo imediato']].map(([k,l])=>f('p-'+k,l+' (R$)',pr[k]!=null?reais(pr[k]):'','text','inputmode="decimal"')).join('')}${f('p-rep','Honorários (%)',pr.repassePercentual??70,'text','inputmode="numeric"')}</div>
  ${!e.preco_proprio&&pr.chatCentavos?`<p class="small muted">Tabela atual: chat R$ ${reais(pr.chatCentavos)} · vídeo R$ ${reais(pr.videoCentavos)} · imediato R$ ${reais(pr.chatImediatoCentavos)} / R$ ${reais(pr.videoImediatoCentavos)} · honorários ${pr.repassePercentual}%</p>`:''}</section>
 <section class="cr-sec"><h4>Contrato</h4><div class="cr-seg"><label class="${e.contrato_modo!=='eletronico'?'on':''}"><input type="radio" name="cr-ct" value="externo" ${e.contrato_modo!=='eletronico'?'checked':''}> Já assinado fora (aceita só as condições comerciais)</label><label class="${e.contrato_modo==='eletronico'?'on':''}"><input type="radio" name="cr-ct" value="eletronico" ${e.contrato_modo==='eletronico'?'checked':''}> Aceite eletrônico do contrato no painel</label></div>
  <label class="v4-field cr-data" ${e.contrato_modo==='eletronico'?'hidden':''}>Data de assinatura do contrato (como está no documento)<input id="cr-data" type="date" value="${esc(e.contrato_assinado_em||'')}" max="${new Date(Date.now()-3*3600e3).toISOString().slice(0,10)}"></label></section>
 ${e.faltando?.length&&e.id?`<p class="small cr-falta">Falta: ${esc(e.faltando.join(', '))}</p>`:''}
 <div class="v4-actions row"><button type="button" class="btn sm ghost" data-cr="fechar">Fechar</button><button type="button" class="btn sm" data-cr="salvar">Salvar rascunho</button>${e.tem_acesso?'':`<button type="button" class="btn sm primary" data-cr="concluir">${e.convite?.envios?'Salvar e reenviar convite':'Concluir e enviar convite'}</button>`}</div></div>`;
}
function contratoCard(){
 return `<div class="card"><h3>Contrato para aceite eletrônico</h3><p class="small muted">${A.contrato?`Versão vigente: <b>${esc(A.contrato.versao)}</b>, publicada em ${esc(new Date(A.contrato.publicado_em).toLocaleDateString('pt-BR'))}. Publicar uma nova versão pede novo aceite de quem usa o aceite eletrônico.`:'Nenhuma versão publicada. Médicos com aceite eletrônico ficam aguardando até a publicação.'}</p>
 <details class="cr-det"><summary>Publicar nova versão</summary><div class="v4-form-grid"><label class="v4-field">Versão<input id="ct-versao" placeholder="ex.: 2027.1"></label></div><label class="v4-field">Texto integral<textarea id="ct-texto" rows="8" placeholder="Cole o contrato completo"></textarea></label><div class="v4-actions row"><button type="button" class="btn sm primary" data-cr="publicar">Publicar versão</button></div></details></div>`;
}
function coletar(){
 const v=id=>document.getElementById('cr-'+id)?.value?.trim()??'';const e=A.edit;
 const proprio=document.querySelector('input[name="cr-preco"]:checked')?.value==='proprio';
 const body={id:e.id,nome:v('nome'),tratamento:v('trat'),nome_exibicao:v('exib'),email:v('email')||e.email,especialidade:v('esp')||e.especialidade,crm:v('crm')||e.crm,uf:(v('uf')||e.uf).toUpperCase(),rqe:v('rqe')||e.rqe,bio:v('bio'),
  modalidades:document.getElementById('cr-video')?.checked?['chat','video']:['chat'],contrato_modo:document.querySelector('input[name="cr-ct"]:checked')?.value||'externo',contrato_assinado_em:v('data')||undefined,confirmado_cfm:!!document.getElementById('cr-cfm')?.checked};
 if(proprio){const p={};for(const k of ['chatCentavos','videoCentavos','chatImediatoCentavos','videoImediatoCentavos']){p[k]=centavos(v('p-'+k));if(!Number.isFinite(p[k])||p[k]<=0)throw Error('Preencha todos os valores próprios.')}p.repassePercentual=Number(v('p-rep'));body.preco_proprio=p}else body.preco_proprio=false;
 return body;
}
async function salvar(b,concluir){
 let body;try{body=coletar()}catch(err){return toast(err.message)}
 if(concluir){const ct=body.contrato_modo==='eletronico'?'aceite eletrônico do contrato':'contrato assinado em '+(body.contrato_assinado_em?body.contrato_assinado_em.split('-').reverse().join('/'):'(sem data)');if(!confirm(`Concluir o credenciamento e enviar o convite para ${body.email}?\n\nVai chamar de: ${body.nome_exibicao||'(gerado)'}\nContrato: ${ct}\nModalidades: ${body.modalidades.join(' e ')}`))return;body.concluir=true}
 b.disabled=true;try{const d=await api('/api/admin/especialistas/v4/credenciamento',{method:'POST',json:body});A.edit={...d.especialista};tocar();
  toast(concluir?(d.convite?.enviado?'Credenciamento concluído. Convite enviado.':'Salvo, mas o convite não saiu: '+(d.convite?.motivo||'tente reenviar.')):'Rascunho salvo.');await carregar()}
 catch(err){toast(err.message)}finally{b.disabled=false}
}
app.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-cr]');if(!b||!admin)return;const a=b.dataset.cr,v=b.dataset.v;
 if(a==='novo'){A.edit=novo();A.aceites=null;return render()}
 if(a==='fechar'){A.edit=null;return render()}
 if(a==='abrir'){A.edit={...A.lista.find(m=>String(m.id)===v)};A.aceites=null;render();return document.querySelector('.cr-ed')?.scrollIntoView({behavior:'smooth',block:'start'})}
 if(a==='salvar')return salvar(b,false);
 if(a==='concluir')return salvar(b,true);
 if(a==='cr-recarregar'){A.erro='';A.lista=null;return render()}
 if(a==='reenviar'){const m=A.lista.find(x=>String(x.id)===v);if(!confirm('Reenviar o convite para '+m.email+'? O link anterior deixa de valer.'))return;b.disabled=true;try{await api('/api/admin/especialistas/'+v+'/v4/convite',{method:'POST',json:{reenviar:true}});toast('Convite reenviado.');await carregar()}catch(err){toast(err.message)}finally{b.disabled=false}return}
 if(a==='aceites'){try{A.aceites=(await api('/api/admin/especialistas/'+v+'/v4/aceites')).aceites}catch(err){toast(err.message)}return render()}
 if(a==='publicar'){const versao=document.getElementById('ct-versao').value.trim(),texto=document.getElementById('ct-texto').value.trim();if(!versao||texto.length<200)return toast('Informe a versão e o texto completo.');if(!confirm('Publicar o contrato versão '+versao+'? Quem usa aceite eletrônico terá de aceitar no painel.'))return;b.disabled=true;try{await api('/api/admin/especialistas/v4/contrato',{method:'PUT',json:{versao,texto}});toast('Contrato publicado.');await carregar()}catch(err){toast(err.message)}finally{b.disabled=false}}
});
app.addEventListener('change',async ev=>{
 if(!admin)return;const t=ev.target;
 if(t.name==='cr-preco'){document.querySelector('.cr-precos').hidden=t.value!=='proprio';t.closest('.cr-seg').querySelectorAll('label').forEach(l=>l.classList.toggle('on',l.contains(t)))}
 if(t.name==='cr-ct'){const d=document.querySelector('.cr-data');if(d)d.hidden=t.value==='eletronico'}
 if(t.name==='cr-ct'||t.id==='cr-video')t.closest('.cr-seg')?.querySelectorAll('label').forEach(l=>l.classList.toggle('on',l.querySelector('input').checked));
 if(t.id==='cr-foto'&&t.files?.[0]&&A.edit?.id){
  const f=t.files[0];if(f.size>3*1024*1024)return toast('Imagem até 3 MB.');
  const fd=new FormData();fd.append('foto',await reduzir(f));
  try{const r=await fetch(API+'/api/admin/especialistas/'+A.edit.id+'/v4/foto',{method:'POST',headers:{Authorization:'Bearer '+localStorage.getItem('token')},body:fd});const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||'Não foi possível enviar a foto.');A.edit.foto_url=d.foto_url;toast('Foto atualizada.');await carregar()}catch(err){toast(err.message)}
 }
});
// Foto quadrada de 640 px em WebP: leve para a vitrine e sem metadados do arquivo original.
async function reduzir(file){
 try{const img=await createImageBitmap(file,{imageOrientation:'from-image'});const s=Math.min(img.width,img.height),c=document.createElement('canvas');c.width=c.height=640;
  c.getContext('2d').drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,640,640);
  const blob=await new Promise(r=>c.toBlob(r,'image/webp',.86));return blob?new File([blob],'foto.webp',{type:'image/webp'}):file}catch{return file}
}

// ══ Onboarding do médico ═══════════════════════════════════════════
const O={d:null,passo:0,aberto:false,ocupado:false,bio:null,aceitos:{}};
const passos=()=>{const d=O.d;if(!d)return [];if(O.tour)return ['boas','modos','fluxo','valores','assistente'];if(d.so_aceite)return d.aceites_pendentes.map((_,i)=>'aceite:'+i);return ['boas','modos','fluxo','valores','assistente',...d.aceites_pendentes.map((_,i)=>'aceite:'+i),'perfil','agenda']};
async function verificar(){
 if(admin||inPreview())return;
 try{const d=await api('/api/especialista/v4/onboarding',{},false);O.d=d;if(d.mostrar&&!O.aberto){O.aberto=true;O.passo=0;O.bio=d.perfil.bio||'';abrir()}else if(!d.mostrar&&O.aberto)fechar()}catch{}
}
function host(){let h=document.getElementById('onb');if(!h){h=document.createElement('div');h.id='onb';document.body.appendChild(h)}return h}
function abrir(){document.documentElement.classList.add('onb-aberto');desenhar(true)}
function fechar(){O.aberto=false;const h=document.getElementById('onb');if(h){h.classList.add('saindo');setTimeout(()=>{h.remove();document.documentElement.classList.remove('onb-aberto')},260)}}
const tit=t=>t==='dra'?'Dra.':t==='dr'?'Dr.':'';
const nomeCurto=p=>p.nome_exibicao||'';
function tela(k){
 const d=O.d,p=d.perfil;
 if(k==='boas')return `<div class="onb-hero"><div class="onb-av">${p.foto_url?`<img src="${esc(p.foto_url)}" alt="">`:esc((p.nome_exibicao||'').replace(/^Dr(a)?\.?\s*/i,'').slice(0,1))}</div><h2>Boas-vindas, ${esc(nomeCurto(p))}</h2><p>Este é o seu painel de ${esc(p.especialidade_nome.toLowerCase())} na ConsultaJá24h. Em poucos passos você entende como funciona e deixa tudo pronto.</p></div>
  <ul class="onb-lista"><li>${icon('contact')}<span><b>Pacientes pedem, você escolhe</b>Você decide quando e quem atender.</span></li><li>${icon('wallet')}<span><b>Pagamento antes da consulta</b>A consulta só é confirmada depois que o paciente paga.</span></li><li>${icon('shield')}<span><b>Nada abre sozinho</b>Seus horários e o imediato ficam fechados até você abrir.</span></li></ul>`;
 if(k==='modos'){const m=d.modalidades,dv=d.disponivel;const pill=(on,t,breve)=>`<span class="onb-pill ${on?'on':''}">${t}${breve?' <small>em breve</small>':''}</span>`;
  return `<h2>Como você atende</h2><p class="onb-sub">Agendado e imediato são independentes. Você pode usar um, outro ou os dois.</p>
  <div class="onb-modos"><div class="onb-modo"><b>${icon('calendar')} Agendado</b><p>Você abre horários na agenda. Os pacientes pedem e você oferece um horário.</p></div>
  <div class="onb-modo ${dv.imediato?'':'breve'}"><b>${icon('activity')} Imediato${dv.imediato?'':' <small>em breve</small>'}</b><p>Você liga quando está livre, por 30 minutos ou mais. Quem aceitar primeiro atende.</p></div></div>
  <div class="onb-linha"><span>Suas modalidades</span><div>${pill(true,'Chat')}${m.includes('video')?pill(dv.video,'Vídeo',!dv.video):''}</div></div>
  ${m.includes('video')?'<p class="onb-nota">No chat, você pode sugerir vídeo durante a consulta. O paciente só paga a diferença se aceitar.</p>':''}`}
 if(k==='fluxo')return `<h2>Pedidos e pagamentos</h2><ol class="onb-fluxo"><li><i>1</i><span><b>Paciente pede</b>Aparece no Atendimento, sem nome nem contato.</span></li><li><i>2</i><span><b>Você oferece um horário</b>${d.disponivel.imediato?'Ou toca em Atender agora, no imediato.':'Você escolhe entre os horários que abriu.'}</span></li><li><i>3</i><span><b>Paciente paga</b>Pix ou cartão. A oferta expira se não houver pagamento.</span></li><li><i>4</i><span><b>Consulta confirmada</b>Nome e contato aparecem. Você inicia na hora marcada.</span></li></ol>`;
 if(k==='valores')return `<h2>Honorários</h2><p class="onb-sub">Você recebe ${d.repasse_percentual}% do que o paciente paga.</p><div class="onb-tab"><div class="onb-tr onb-th"><span></span><span>Paciente paga</span><span>Você recebe</span></div>${d.valores.map(v=>`<div class="onb-tr"><span>${v.modalidade==='video'?'Vídeo':'Chat'} <small>${v.tipo}</small></span><span>${money(v.paciente)}</span><span class="onb-hon">${money(v.honorarios)}</span></div>`).join('')}</div><p class="onb-nota">Repasses quinzenais. Consultas confirmadas mantêm sempre o valor do momento da reserva.</p>`;
 if(k==='assistente')return `<h2>Assistente da agenda</h2><p class="onb-sub">Escreva ou fale do jeito que você falaria com uma secretária. Ele monta uma prévia e só muda algo depois que você confirmar.</p><div class="onb-ex"><span>${icon('mic')}</span><p>“Terças e quintas, das 14 às 18, até o fim do mês”</p></div><div class="onb-ex"><span>${icon('mic')}</span><p>“Fechar sexta”</p></div>${d.disponivel.imediato?`<div class="onb-ex"><span>${icon('mic')}</span><p>“Ficar no imediato por uma hora”</p></div>`:''}`;
 if(k.startsWith('aceite:')){const a=d.aceites_pendentes[+k.split(':')[1]];
  if(a.indisponivel)return `<h2>${esc(a.titulo)}</h2><p class="onb-sub">O contrato ainda está sendo publicado pela equipe. Assim que estiver disponível, ele aparece aqui para o seu aceite.</p>`;
  return `<h2>${esc(a.tipo==='contrato'?a.titulo:(d.so_aceite?'Novas condições comerciais':'Condições comerciais'))}</h2><p class="onb-sub">${a.tipo==='contrato'?'Leia o contrato integral. Versão '+esc(a.versao)+'.':d.so_aceite?'Houve uma alteração comercial. Consultas já confirmadas não mudam.':'Complementam o contrato que você já assinou.'}</p>
  <div class="onb-termo" tabindex="0">${esc(a.conteudo).replace(/\n/g,'<br>')}</div>
  <label class="onb-chk"><input type="checkbox" id="onb-li"> Li e concordo com ${a.tipo==='contrato'?'o contrato':'estas condições'}</label>
  <label class="onb-nome">Seu nome completo<input id="onb-nome" autocomplete="name" placeholder="Como no seu registro"></label>`}
 if(k==='perfil')return `<h2>Seu perfil</h2><p class="onb-sub">É assim que os pacientes veem você. Confira e ajuste a apresentação.</p>
  <div class="onb-perfil"><div class="onb-av sm">${p.foto_url?`<img src="${esc(p.foto_url)}" alt="">`:esc((p.nome_exibicao||'').replace(/^Dr(a)?\.?\s*/i,'').slice(0,1))}</div><div><b>${esc(p.nome_exibicao)}</b><span>${esc(p.especialidade_nome)} · CRM ${esc(p.crm)}-${esc(p.uf)} · RQE ${esc(p.rqe||'—')}</span></div></div>
  <label class="onb-bio">Apresentação<textarea id="onb-bio" rows="5" maxlength="1200" placeholder="Formação, foco de atendimento, público que atende.">${esc(O.bio??'')}</textarea></label><p class="onb-nota">Foto, nome e registro são ajustados pela equipe. Para mudar, fale com a gente.</p>`;
 if(k==='agenda')return `<div class="onb-hero"><div class="onb-ok">${icon('check')}</div><h2>Tudo pronto</h2><p>Seus horários e o imediato continuam fechados. Abra quando quiser receber pacientes.</p></div>`;
 return '';
}
function desenhar(entrada){
 const ps=passos(),k=ps[O.passo],ultimo=O.passo===ps.length-1,ac=k?.startsWith('aceite:')?O.d.aceites_pendentes[+k.split(':')[1]]:null;
 const prox=O.tour&&ultimo?`<button type="button" class="onb-btn" data-onb="fim-tour">Fechar</button>`:k==='agenda'?'':ac?(ac.indisponivel?'':`<button type="button" class="onb-btn" data-onb="aceitar">Aceitar</button>`):k==='perfil'?`<button type="button" class="onb-btn" data-onb="perfil">Salvar e continuar</button>`:`<button type="button" class="onb-btn" data-onb="prox">${O.passo===0?'Começar':'Continuar'}</button>`;
 const fim=k==='agenda'?`<div class="onb-fim"><button type="button" class="onb-btn" data-onb="agenda">Abrir meus horários</button><button type="button" class="onb-sec" data-onb="depois">Fazer depois</button></div>`:'';
 host().innerHTML=`<div class="onb-fundo"></div><div class="onb-folha ${entrada?'entra':''}" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="onb-t"><div class="onb-topo"><div class="onb-pontos" aria-label="Passo ${O.passo+1} de ${ps.length}">${ps.map((_,i)=>`<i class="${i<O.passo?'feito':i===O.passo?'atual':''}"></i>`).join('')}</div></div>
  <div class="onb-corpo" id="onb-t">${tela(k)}</div>
  <div class="onb-pe">${O.passo>0&&k!=='agenda'?'<button type="button" class="onb-sec" data-onb="voltar">Voltar</button>':'<span></span>'}${prox}</div>${fim}</div>`;
 const c=host().querySelector('.onb-corpo');c.scrollTop=0;host().querySelector('.onb-folha')?.focus({preventScroll:true});
}
function ir(n){const ps=passos();O.passo=Math.max(0,Math.min(ps.length-1,n));const go=()=>desenhar(false);(document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches)?document.startViewTransition(go):go()}
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-onb]');if(!b||O.ocupado)return;const a=b.dataset.onb;if(['tour','doc-ver','doc-pdf'].includes(a))return;tocar();
 if(a==='prox')return ir(O.passo+1);
 if(a==='voltar')return ir(O.passo-1);
 if(a==='aceitar'){
  const k=passos()[O.passo],ac=O.d.aceites_pendentes[+k.split(':')[1]];
  if(!document.getElementById('onb-li').checked)return toast('Marque que leu e concorda.');
  const nome=document.getElementById('onb-nome').value.trim();if(nome.length<5)return toast('Digite seu nome completo.');
  O.ocupado=true;b.disabled=true;b.textContent='Registrando';
  try{await api('/api/especialista/v4/aceites',{method:'POST',json:{tipo:ac.tipo,hash:ac.hash,nome,concordo:true}},false);
   if(O.d.so_aceite&&O.passo===passos().length-1){toast('Aceite registrado.');O.ocupado=false;fechar();return refresh()}
   O.ocupado=false;ir(O.passo+1)}
  catch(err){O.ocupado=false;b.disabled=false;b.textContent='Aceitar';toast(err.message);if(/atualizadas/.test(err.message)){const d=await api('/api/especialista/v4/onboarding',{},false);O.d=d;desenhar(false)}}
  return;
 }
 if(a==='perfil'){
  const bio=document.getElementById('onb-bio').value.trim();O.ocupado=true;b.disabled=true;
  try{if(bio!==(O.d.perfil.bio||''))await api('/api/especialista/v4/perfil',{method:'PATCH',json:{bio}},false);O.bio=bio;O.d.perfil.bio=bio;
   await api('/api/especialista/v4/onboarding/concluir',{method:'POST'},false);O.ocupado=false;ir(O.passo+1)}
  catch(err){O.ocupado=false;b.disabled=false;toast(err.message)}
  return;
 }
 if(a==='fim-tour'){O.tour=false;fechar();return}
 if(a==='agenda'||a==='depois'){fechar();if(a==='agenda'){S.tab='agenda';S.selected=null}await refresh();return}
});
document.addEventListener('keydown',ev=>{if(!O.aberto||ev.key!=='Tab')return;const f=[...document.querySelectorAll('#onb button,#onb input,#onb textarea,#onb [tabindex="0"]')].filter(x=>!x.disabled);if(!f.length)return;const i=f.indexOf(document.activeElement);if(ev.shiftKey&&i<=0){ev.preventDefault();f.at(-1).focus()}else if(!ev.shiftKey&&i===f.length-1){ev.preventDefault();f[0].focus()}});

// ── Perfil: documentos aceitos e rever a apresentação ──
const DOC={lista:null,carregando:false};
async function carregarDocs(){if(DOC.carregando)return;DOC.carregando=true;try{DOC.lista=(await api('/api/especialista/v4/aceites',{},false)).aceites}catch{DOC.lista=[]}DOC.carregando=false;if(S.tab==='perfil'&&!S.selected)render()}
const dt=t=>new Date(t).toLocaleString('pt-BR',{timeZone:'America/Fortaleza',dateStyle:'long',timeStyle:'short'});
const nomeDoc=a=>a.tipo==='contrato'?'Contrato de prestação de serviços':'Condições comerciais';
function perfilCard(){
 if(admin||inPreview())return '';
 if(!DOC.lista){carregarDocs();}
 const l=DOC.lista||[];
 return `<div class="card doc-card"><div class="doc-topo"><div><h3>Contrato e condições</h3><p class="small muted">O que você aceitou no painel, com data e código de verificação.</p></div><button type="button" class="btn sm ghost" data-onb="tour">Rever apresentação</button></div>
  ${!DOC.lista?'<p class="small muted">Carregando…</p>':l.length?l.map(a=>`<div class="doc-item"><div><b>${esc(nomeDoc(a))}</b><span class="small muted">Aceito em ${esc(dt(a.aceito_em))} · versão ${esc(a.versao)}</span></div><div class="doc-acoes"><button type="button" class="btn sm ghost" data-onb="doc-ver" data-v="${esc(a.id)}">Ver</button><button type="button" class="btn sm ghost" data-onb="doc-pdf" data-v="${esc(a.id)}">Salvar PDF</button></div></div>`).join(''):'<p class="small muted">Nenhum aceite registrado ainda.</p>'}</div>`;
}
function abrirDoc(id,imprimir){
 const a=(DOC.lista||[]).find(x=>String(x.id)===String(id));if(!a)return;
 const p=S.p||{};
 const html=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(nomeDoc(a))} - ConsultaJá24h</title><style>body{font:15px/1.6 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#12251c;max-width:720px;margin:40px auto;padding:0 24px}h1{font-size:22px;margin:0 0 4px}.m{color:#5e6d66;font-size:13px;margin:0 0 24px}.t{white-space:pre-wrap;border-top:1px solid #e3e9e4;border-bottom:1px solid #e3e9e4;padding:20px 0}.r{font-size:12.5px;color:#5e6d66;margin-top:20px}@media print{body{margin:0}}</style></head><body><h1>${esc(nomeDoc(a))}</h1><p class="m">ConsultaJá24h · JG Fonseca Serviços Médicos LTDA</p><div class="t">${esc(a.conteudo)}</div><div class="r">Aceito eletronicamente por ${esc(a.nome_confirmado)} (${esc(p.nome_exibicao||'')}, CRM ${esc(p.crm||'')}-${esc(p.uf||'')}) em ${esc(dt(a.aceito_em))}.<br>Versão ${esc(a.versao)} · código de verificação ${esc(a.hash)}</div>${imprimir?'<script>addEventListener("load",()=>setTimeout(()=>print(),300))<\/script>':''}</body></html>`;
 const w=window.open('','_blank');
 if(!w){const u=URL.createObjectURL(new Blob([html],{type:'text/html'}));const l=document.createElement('a');l.href=u;l.download=(a.tipo==='contrato'?'contrato':'condicoes-comerciais')+'-'+a.versao+'.html';l.click();setTimeout(()=>URL.revokeObjectURL(u),5000);return}
 w.document.open();w.document.write(html);w.document.close();
}
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-onb="tour"],[data-onb="doc-ver"],[data-onb="doc-pdf"]');if(!b)return;const a=b.dataset.onb;
 if(a==='tour'){try{O.d=O.d||await api('/api/especialista/v4/onboarding',{},false)}catch(err){return toast(err.message)}O.tour=true;O.aberto=true;O.passo=0;return abrir()}
 abrirDoc(b.dataset.v,a==='doc-pdf');
});

window.cjCred={admCred,carregar};window.cjOnb={verificar,perfilCard};
})();
