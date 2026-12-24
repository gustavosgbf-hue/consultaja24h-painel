import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, extname } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
const root=resolve(new URL('..',import.meta.url).pathname);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.woff2':'font/woff2','.png':'image/png','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{const name=decodeURI(new URL(req.url,'http://localhost').pathname);const pathname=name==='/'?'/index.html':name;if(pathname.includes('..'))throw Error('Traversal');const file=resolve(root,'.'+pathname);if(!file.startsWith(root+'/'))throw Error('Traversal');const d=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'}).end(d)}catch(e){res.writeHead(404).end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;
const dir=await mkdtemp(join(tmpdir(),'cj24-v4-smoke-'));
const chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',[`--user-data-dir=${dir}`,'--headless=new','--no-first-run','--no-default-browser-check','--disable-extensions','--disable-background-networking','--remote-debugging-port=0','about:blank'],{stdio:'ignore'});
let ws;
try{
 let endpoint;for(let i=0;i<80;i++){try{const a=(await readFile(join(dir,'DevToolsActivePort'),'utf8')).split('\n');endpoint=Number(a[0]);if(endpoint)break}catch(e){}await sleep(100)}if(!endpoint)throw Error('Chrome CDP unavailable');
 const tabs=await (await fetch(`http://127.0.0.1:${endpoint}/json/list`)).json();const page=tabs.find(t=>t.type==='page');if(!page)throw Error('CDP page unavailable');
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((ok,fail)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',fail,{once:true})});
 let id=0;const waiting=new Map();ws.addEventListener('message',ev=>{let d;try{d=JSON.parse(ev.data)}catch{return}if(!d.id)return;const x=waiting.get(d.id);if(x){waiting.delete(d.id);d.error?x.reject(new Error(JSON.stringify(d.error))):x.resolve(d.result)}});
 const call=(method,params={})=>new Promise((res,rej)=>{const n=++id;waiting.set(n,{resolve:res,reject:rej});ws.send(JSON.stringify({id:n,method,params}))});
 async function evaluate(expression){const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result?.value}
 await call('Page.enable');await call('Runtime.enable');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await call('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const orig=window.fetch;window.confirm=()=>true;window.alert=()=>{};window.fetch=function(input,options){const u=String(typeof input==='string'?input:input?.url||'');if(u.startsWith('https://triagem-api.onrender.com')){(window.__apiCalls ||= []).push({url:u,method:options?.method||'GET',auth:options?.headers?.Authorization});let d={ok:true,consultas:[],fila:[],agendamentos:[],atendimentos:[],mensagens:[],renovacoes:[],historico:[],medicos:[]};if(u.includes('/api/admin/especialistas')){const auth=options?.headers?.Authorization;window.__adminBearer=auth==='Bearer admin-ficticio';if(!window.__adminBearer)return Promise.resolve(new Response(JSON.stringify({ok:false,error:'Acesso negado'}),{status:403,headers:{'Content-Type':'application/json'}}));d=u.includes('v4-onboarding')?{ok:true,liberado:true}:u.includes('solicitacoes')?{ok:true,solicitacoes:[{id:'sol-escolhida',especialista_id:101,especialidade:'psiquiatria',preferencia:'noite',status:'pendente',nome:'Paciente fictício',contato:'contato fictício'}]}:u.includes('ofertas')?{ok:true,ofertas:[]}:u.includes('agendamentos')?{ok:true,agendamentos:[]}:{ok:true,especialistas:[{id:101,nome_exibicao:'Especialista Teste',especialidade:'psiquiatria'}]};}if(u.includes('/api/admin/especialistas/v4/sandbox/agenda')){if(window.__sandboxFail)return Promise.resolve(new Response(JSON.stringify({ok:false,error:'Sandbox indisponível para teste'}),{status:503,headers:{'Content-Type':'application/json'}}));window.__sandboxAgenda ||= {disponibilidade:[],disponibilidade_video:[],dias_bloqueados:[]};const mock=window.__sandboxAgenda;if(options?.method==='PATCH'){const body=JSON.parse(options.body);(window.__sandboxActions ||= []).push(body);const field=body.modalidade==='video'?'disponibilidade_video':'disponibilidade';function add(k,hs){mock[k]=[...new Set([...mock[k],...hs])];}if(body.acao==='adicionar')add(field,body.horarios);if(['adicionar_lote','adicionar_recorrencia'].includes(body.acao)){for(const g of body.grupos)add(g.modalidade==='video'?'disponibilidade_video':'disponibilidade',g.horarios);}if(body.acao==='remover')mock[field]=mock[field].filter(x=>!body.horarios.includes(x));if(body.acao==='repetir_dia'){for(const k of ['disponibilidade','disponibilidade_video']){const sameDay=mock[k].filter(x=>new Date(+new Date(x)-3*3600000).toISOString().slice(0,10)===body.data);add(k,sameDay.map(x=>new Date(+new Date(x)+86400000*7).toISOString()));}}if(body.acao==='bloquear_dia')mock.dias_bloqueados=[...new Set([...mock.dias_bloqueados,body.data])];if(body.acao==='desbloquear_dia')mock.dias_bloqueados=mock.dias_bloqueados.filter(d=>d!==body.data);if(body.acao==='imediato'){mock.imediato||={};mock.imediato[body.modalidade]=body.ate;}if(body.acao==='encerrar_imediato'){delete (mock.imediato||{})[body.modalidade];}if(body.acao==='resetar'){mock.imediato={};mock.disponibilidade=[];mock.disponibilidade_video=[];mock.dias_bloqueados=[];}}d={ok:true,sandbox:true,...mock};}
if(u.includes('/api/admin/especialistas/v4/sandbox/assistente')){window.__sandboxAssistantPayload=JSON.parse(options.body);const today=new Date(Date.now()-3*3600000).toISOString().slice(0,10),tomorrow=new Date(Date.now()-3*3600000+86400000).toISOString().slice(0,10);let grupos=[{modalidade:'chat',horarios:window.__sandboxAssistantInvalid?['invalid-date']:[tomorrow+'T22:00:00.000Z',tomorrow+'T22:30:00.000Z']}];if(window.__sandboxAssistantPayload.texto==='terça a quinta video das 8 as 11 sexta chat das 13 as 16'){const t=Date.parse(today+'T12:00:00Z'),offset=(2-new Date(t).getUTCDay()+7)%7||7,date=i=>new Date(t+(offset+i)*86400000).toISOString().slice(0,10),hours=(day,from)=>Array.from({length:6},(_,i)=>day+'T'+String(from+Math.floor(i/2)).padStart(2,'0')+':'+(i%2?'30':'00')+':00.000Z');grupos=[{modalidade:'video',horarios:[0,1,2].flatMap(i=>hours(date(i),11))},{modalidade:'chat',horarios:hours(date(3),16)}];}d={ok:true,grupos,day:tomorrow,horarios:grupos[0].horarios,origem:'ia'};}
if(u.includes('/api/admin/especialistas/v4/sandbox/recorrencia')){const tomorrow=new Date(Date.now()+16*86400000);tomorrow.setUTCMinutes(0,0,0);d={ok:true,passo_dias:15,duracao_dias:90,grupos:[{modalidade:'chat',horarios:[tomorrow.toISOString()]}]};return new Promise(resolve=>setTimeout(()=>resolve(new Response(JSON.stringify(d),{status:200,headers:{'Content-Type':'application/json'}})),400));}
if(u.includes('/api/admin/especialistas/v4/sandbox/imediato')){d={ok:true,modalidade:'chat',minutos:120,ate:new Date(Date.now()+7200000).toISOString()};return new Promise(resolve=>setTimeout(()=>resolve(new Response(JSON.stringify(d),{status:200,headers:{'Content-Type':'application/json'}})),400));}
if(u.includes('/api/admin/especialistas/v4/sandbox/notificacoes')){window.__sandboxPrefs ||= {preferencias:{email:false,whatsapp:false,push:false},disponiveis:{email:false,whatsapp:false,push:false}};if(options?.method==='PATCH'){window.__sandboxNotifPayload=JSON.parse(options.body);Object.assign(window.__sandboxPrefs.preferencias,window.__sandboxNotifPayload);}d={ok:true,...window.__sandboxPrefs};}
if(u.includes('/api/especialista/v4/solicitacoes')){if(options?.method==='POST'){window.__ofertaEnviada=JSON.parse(options.body);d={ok:true,avisos:{admin:'enviada',paciente:'manual'}};}else d={ok:true,solicitacoes:[{id:'ficticia',preferencia:'noite',created_at:'2026-12-24T01:10:00Z'}],slots:['2026-12-24T23:00:00Z']};}if(u.includes('/api/especialista/me'))d={ok:true,especialista:{id:101,nome:'Especialista Teste',nome_exibicao:'Especialista Teste',crm:'12345',uf:'MA',rqe:'54321',especialidade:'psiquiatria',valor_consulta:119.9,v4_credenciado:true,disponibilidade:[],ativo:true,visivel:false}};if(u.includes('/api/especialista/v4/agenda')){const today=new Date(Date.now()-3*3600000).toISOString().slice(0,10),tomorrow=new Date(Date.now()-3*3600000+86400000).toISOString().slice(0,10);window.__agendaMock ||= {disponibilidade:[tomorrow+'T18:00:00.000Z'],dias_bloqueados:[]};if(options?.method==='PATCH'){const body=window.__agendaPayload=JSON.parse(options.body);if(body.acao==='bloquear_dia')window.__agendaMock.dias_bloqueados=[body.data];else if(body.acao==='desbloquear_dia')window.__agendaMock.dias_bloqueados=[];else window.__agendaMock.disponibilidade=body.horarios||window.__agendaMock.disponibilidade;}d={ok:true,...window.__agendaMock};}if(u.includes('/api/especialista/v4/notificacoes')){window.__noticeMock ||= {preferencias:{email:true,whatsapp:false,push:false},disponiveis:{email:true,whatsapp:false,push:false}};if(options?.method==='PATCH'){window.__noticePayload=JSON.parse(options.body);Object.assign(window.__noticeMock.preferencias,window.__noticePayload);}d={ok:true,...window.__noticeMock};}if(u.includes('/api/especialista/v4/ganhos'))d={ok:true,ganhos:[]};if(u.endsWith('/api/especialista/consultas'))d={ok:true,consultas:[{id:321,paciente_nome:'Paciente Teste',status:'em_andamento',modalidade:'chat',horario_agendado:new Date().toISOString()}]};if(u.endsWith('/api/especialista/consulta/321'))d={ok:true,consulta:{id:321,paciente_nome:'Paciente Teste',status:'em_andamento',modalidade:'chat',horario_agendado:new Date().toISOString(),prontuario_texto:''}};if(u.includes('/api/especialista/chat/321')){if(options?.method==='POST')window.__chatPayload=JSON.parse(options.body);d={ok:true,mensagens:[{id:1,autor:'paciente',texto:'Mensagem de teste',criado_em:new Date().toISOString()},{id:2,autor:'especialista',texto:'Resposta do profissional',criado_em:new Date().toISOString()}]};}if(u.endsWith('/api/especialista/consulta/321/prontuario')){window.__notePayload=JSON.parse(options.body);d={ok:true};}return Promise.resolve(new Response(JSON.stringify(d),{status:200,headers:{'Content-Type':'application/json'}}));}return orig.call(this,input,options)}})();`});
 await call('Page.navigate',{url:`http://127.0.0.1:${port}/index.html`});await sleep(1400);
 const spec={id:101,nome:'Especialista Teste',email:'teste@example.test',crm:'12345',uf:'MA',especialidade:'psiquiatria'};
 const med={id:2,nome:'Generalista Teste',email:'teste@example.test',crm:'12345',status_online:false};
 async function setCase(roles){await evaluate(`(()=>{localStorage.clear();localStorage.setItem('cj_v4_modalidades',JSON.stringify(${JSON.stringify(roles)}));${roles.generalista?`localStorage.setItem('token','token-ficticio');localStorage.setItem('medico',JSON.stringify(${JSON.stringify(med)}));`:''}${roles.especialista?`localStorage.setItem('esp_token','token-ficticio');localStorage.setItem('especialista',JSON.stringify(${JSON.stringify(spec)}));`:''}localStorage.setItem('cj_v4_ultimo_modo','especialista')})()`);await call('Page.reload',{ignoreCache:true});await sleep(1400);return evaluate(`(()=>({specialistVisible:!document.getElementById('cj-v4-specialist').hidden,generalVisible:getComputedStyle(document.getElementById('app-body')).display!=='none',generalButtonHidden:document.getElementById('cj-v4-mode-general').hidden,specialistButtonHidden:document.getElementById('cj-v4-mode-specialist').hidden,frameSource:document.getElementById('cj-v4-specialist-frame').getAttribute('src'),frameApp:!!document.getElementById('cj-v4-specialist-frame').contentDocument?.querySelector('.pro-layout')}))()`)}
 const a=await setCase({generalista:false,especialista:true});console.log('SPECIALIST_ONLY',JSON.stringify(a));if(!a.specialistVisible||a.generalVisible||!a.generalButtonHidden||!a.frameApp)throw Error('specialist-only layout failed');
 if(process.env.V4_CAPTURE==='1'){const shot=await call('Page.captureScreenshot',{format:'png'});await writeFile('/tmp/cj24-v4-real-doctor.png',Buffer.from(shot.data,'base64'));}
 const offered=await evaluate(`(()=>{const w=document.getElementById('cj-v4-specialist-frame').contentWindow,d=w.document;const b=d.querySelector('[data-a="ofertar"]');if(!b||!d.body.textContent.includes('Noite'))return false;b.click();return true})()`);await sleep(350);
 const payload=await evaluate(`document.getElementById('cj-v4-specialist-frame').contentWindow.__ofertaEnviada`);if(!offered||payload?.horario!=='2026-12-24T23:00:00Z')throw Error('request acceptance payload failed');console.log('OFFER_UI_OK');
 const cal=await evaluate(`(()=>{const w=document.getElementById('cj-v4-specialist-frame').contentWindow,d=w.document;d.querySelector('[data-a="tab"][data-v="agenda"]').click();return !!d.querySelector('.simple-cal')&&d.body.textContent.includes('Minha agenda')})()`);if(!cal)throw Error('V4 calendar missing');if(await evaluate(`!!document.getElementById('cj-v4-specialist-frame').contentDocument.querySelector('.sandbox-mode-tabs')`))throw Error('sandbox mode leaked into real doctor');
 const appearance=await evaluate(`(()=>{const d=document.getElementById('cj-v4-specialist-frame').contentDocument,w=d.defaultView,t=d.querySelector('[data-a="theme"]'),a=d.querySelector('.v4-assistant-toggle'),r=d.querySelector('#v4-assistant-region');if(d.documentElement.dataset.v4Theme!=='dark')t.click();const dark=d.documentElement.dataset.v4Theme==='dark'&&t.getAttribute('role')==='switch'&&t.getAttribute('aria-checked')==='true'&&!!t.querySelector('.v4-theme-track .v4-theme-thumb'),closed=a.getAttribute('aria-expanded')==='false'&&r.inert;a.click();const opened=a.getAttribute('aria-expanded')==='true'&&!r.inert&&r.classList.contains('is-open');a.click();return {dark,closed,opened,closedAgain:r.inert,transition:getComputedStyle(r).transitionDuration,active:!!d.querySelector('.active-consultation')}})()`);
 if(!appearance.dark||!appearance.closed||!appearance.opened||!appearance.closedAgain||!appearance.active)throw Error('theme/assistant/active indication failure '+JSON.stringify(appearance));
 console.log('V4_THEME_ASSISTANT_OK');
 await evaluate(`(()=>{const d=document.getElementById('cj-v4-specialist-frame').contentDocument,w=d.defaultView;const day=w.__agendaMock.disponibilidade[0].slice(0,10);d.querySelector('#dia').value=day;d.querySelector('#dia').dispatchEvent(new Event('change',{bubbles:true}));d.querySelector('[data-a="close-day"]').click()})()`);await sleep(200);
 const blocked=await evaluate(`(()=>{const d=document.getElementById('cj-v4-specialist-frame').contentDocument,w=d.defaultView;return {action:w.__agendaPayload.acao,visible:!!d.querySelector('.v4-blocked-note'),reopen:!!d.querySelector('[data-a="unblock-day"]'),raw:w.__agendaMock.disponibilidade.length}})()`);
 if(blocked.action!=='bloquear_dia'||!blocked.visible||!blocked.reopen||blocked.raw!==1)throw Error('day block failed '+JSON.stringify(blocked));
 await evaluate(`document.getElementById('cj-v4-specialist-frame').contentDocument.querySelector('[data-a="unblock-day"]').click()`);await sleep(200);
 if(!await evaluate(`(()=>{const d=document.getElementById('cj-v4-specialist-frame').contentDocument,w=d.defaultView;return w.__agendaPayload.acao==='desbloquear_dia'&&!!d.querySelector('[data-a="remove"]')})()`))throw Error('day unblock failed');
 console.log('V4_REVERSIBLE_BLOCK_OK');

 const modes=await evaluate(`(()=>{const d=document.getElementById('cj-v4-specialist-frame').contentDocument;d.querySelector('[data-a="mode"][data-v="semana"]').click();const week=!!d.querySelector('.weekgrid');d.querySelector('[data-a="mode"][data-v="mes"]').click();return week&&!!d.querySelector('.month')})()`);if(!modes)throw Error('V4 week/month layouts missing');console.log('V4_CALENDAR_OK');
 const cclick=await evaluate(`(()=>{const d=document.getElementById('cj-v4-specialist-frame').contentDocument;const b=d.querySelector('[data-a="consulta"][data-v="321"]');if(!b)return false;b.click();return true})()`);await sleep(300);if(!cclick)throw Error('native clinical entry missing');
 const clinical=await evaluate(`(()=>{const d=document.getElementById('cj-v4-specialist-frame').contentDocument;return !!d.querySelector('#v4-message')&&!!d.querySelector('#v4-note')&&d.body.textContent.includes('Mensagem de teste')})()`);if(!clinical)throw Error('native clinical panel missing');
 const msgStyle=await evaluate(`(()=>{const d=document.getElementById('cj-v4-specialist-frame').contentDocument;return {received:!!d.querySelector('.msg:not(.me) .v4-chat-time'),sent:!!d.querySelector('.msg.me .v4-chat-time'),clip:d.querySelector('[data-a="attach-chat"]')?.getAttribute('aria-label'),theme:d.documentElement.dataset.v4Theme,receipt:!!d.querySelector('.msg [aria-label="Entregue"]')}})()`);
 if(!msgStyle.received||!msgStyle.sent||msgStyle.clip!=='Anexar documento'||msgStyle.theme!=='dark'||msgStyle.receipt)throw Error('chat styling/semantics failure '+JSON.stringify(msgStyle));
 console.log('V4_CHAT_POLISH_OK');
 await evaluate(`(()=>{const w=document.getElementById('cj-v4-specialist-frame').contentWindow,d=w.document;d.querySelector('#v4-message').value='Olá, teste';d.querySelector('[data-a="send-chat"]').click()})()`);await sleep(220);
 const chat=await evaluate(`document.getElementById('cj-v4-specialist-frame').contentWindow.__chatPayload`);if(chat?.texto!=='Olá, teste')throw Error('chat payload incorrect');
 await evaluate(`(()=>{const w=document.getElementById('cj-v4-specialist-frame').contentWindow,d=w.document,n=d.querySelector('#v4-note');n.value='Evolução fictícia';n.dispatchEvent(new Event('input',{bubbles:true}));d.querySelector('[data-a="save-note"]').click()})()`);await sleep(250);
 const note=await evaluate(`document.getElementById('cj-v4-specialist-frame').contentWindow.__notePayload`);if(note?.prontuario!=='Evolução fictícia'||note?.append!==true)throw Error('notes append failed');console.log('V4_NATIVE_CLINIC_OK');
 await evaluate(`document.getElementById('cj-v4-specialist-frame').contentDocument.querySelector('[data-a="close-clinical"]').click()`);await sleep(250);
 await evaluate(`(()=>{const d=document.getElementById('cj-v4-specialist-frame').contentDocument;d.querySelector('[data-a="tab"][data-v="perfil"]').click();d.querySelector('#bio-pro').value='Rascunho não salvo';d.querySelector('[data-notice-pref="email"]').checked=false;d.querySelector('[data-notice-pref="whatsapp"]').checked=true;d.querySelector('[data-a="save-notices"]').click()})()`);await sleep(200);
 const notices=await evaluate(`(()=>{const d=document.getElementById('cj-v4-specialist-frame').contentDocument,w=d.defaultView;return {payload:w.__noticePayload,message:d.querySelector('#v4-notification-card').textContent.includes('Entrega ainda não disponível'),bio:d.querySelector('#bio-pro').value,bell:!!d.querySelector('[data-a="notices"]'),active:!!d.querySelector('.active-consultation')}})()`);
 if(notices.payload?.email!==false||notices.payload?.whatsapp!==true||!notices.message||notices.bio!=='Rascunho não salvo'||!notices.bell||!notices.active)throw Error('notification preference failed '+JSON.stringify(notices));
 console.log('V4_NOTIFICATIONS_OK');
 await evaluate(`document.getElementById('cj-v4-specialist-frame').contentDocument.querySelector('[data-a="install-pwa"]').click()`);await sleep(50);
 if(!await evaluate(`(()=>{const d=document.getElementById('cj-v4-specialist-frame').contentDocument;return d.querySelector('#v4-install-help').textContent.includes('Adicionar à tela inicial')&&document.querySelector('link[rel="manifest"]').getAttribute('href')==='/manifest.webmanifest'})()`))throw Error('existing PWA install guidance missing');
 console.log('V4_PWA_GUIDANCE_OK');

 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await sleep(250);
 const mobile=await evaluate(`(()=>{const d=document.getElementById('cj-v4-specialist-frame').contentDocument,w=d.defaultView;d.querySelector('[data-a="tab"][data-v="agenda"]').click();return {rootWidth:document.documentElement.clientWidth,rootScroll:document.documentElement.scrollWidth,legacyNotifyHidden:getComputedStyle(document.getElementById('cj-notify-wrap')).display==='none',legacyQueueHidden:getComputedStyle(document.getElementById('nav-fila-btn')).display==='none',width:d.documentElement.clientWidth,scroll:d.documentElement.scrollWidth,nav:getComputedStyle(d.querySelector('.side .nav')).position,tappable:d.querySelector('[data-a="theme"]').getBoundingClientRect().width,theme:d.documentElement.dataset.v4Theme,assistant:!!d.querySelector('.v4-assistant-toggle'),active:!!d.querySelector('.active-consultation')}})()`);
 if(mobile.rootWidth!==390||mobile.rootScroll>mobile.rootWidth+1||!mobile.legacyNotifyHidden||!mobile.legacyQueueHidden||mobile.width>420||mobile.scroll>mobile.width+1||mobile.nav!=='fixed'||mobile.tappable<40||mobile.theme!=='dark'||!mobile.assistant||!mobile.active)throw Error('mobile layout failure '+JSON.stringify(mobile));
 console.log('V4_MOBILE_OK',JSON.stringify(mobile));if(process.env.V4_CAPTURE==='1'){const shot=await call('Page.captureScreenshot',{format:'png'});await writeFile('/tmp/cj24-v4-polish-mobile.png',Buffer.from(shot.data,'base64'));}
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await sleep(150);


 const b=await setCase({generalista:true,especialista:true});console.log('DUAL_INITIAL',JSON.stringify(b));if(!b.specialistVisible||b.generalButtonHidden||b.specialistButtonHidden)throw Error('dual initial layout failed');
 const switched=await evaluate(`cjV4AtivarModo('generalista')`);const c=await evaluate(`(()=>({specialistVisible:!document.getElementById('cj-v4-specialist').hidden,generalVisible:getComputedStyle(document.getElementById('app-body')).display!=='none',mode:document.getElementById('cj-v4-mode-general').getAttribute('aria-pressed')}))()`);console.log('DUAL_SWITCH',JSON.stringify({switched,...c}));if(!switched||c.specialistVisible||!c.generalVisible||c.mode!=='true')throw Error('dual switch failed');
 const d=await setCase({generalista:true,especialista:false});console.log('GENERAL_ONLY',JSON.stringify(d));if(d.specialistVisible||!d.specialistButtonHidden)throw Error('generalist-only layout failed');
 // Admin with only a generalist token can inspect management without pretending to be a specialist.
 await evaluate(`(()=>{localStorage.clear();localStorage.setItem('token','admin-ficticio');localStorage.setItem('medico',JSON.stringify({id:1,nome:'Admin Teste',email:'gustavosgbf@gmail.com',status_online:false}));localStorage.setItem('cj_v4_modalidades',JSON.stringify({generalista:true,especialista:false}));})()`);
 await call('Page.reload',{ignoreCache:true});await sleep(1200);
 const adminSwitch=await evaluate(`(()=>({hidden:document.getElementById('cj-v4-mode-specialist').hidden,switched:cjV4AtivarModo('especialista')}))()`);await sleep(650);
 const adminView=await evaluate(`(()=>{const f=document.getElementById('cj-v4-specialist-frame'),w=f.contentWindow,d=f.contentDocument;return {source:f.getAttribute('src'),panel:!!d.querySelector('.admin-summary')?.getClientRects().length,bearer:w.__adminBearer,espToken:!!localStorage.getItem('esp_token'),clinical:!!d.querySelector('.clinical-workspace')?.getClientRects().length}})()`);
 if(adminSwitch.hidden||!adminSwitch.switched||!adminView.source.includes('admin=1')||!adminView.panel||!adminView.bearer||adminView.espToken||adminView.clinical)throw Error('admin view failed '+JSON.stringify({adminSwitch,adminView}));
 const fdoc=`document.getElementById('cj-v4-specialist-frame').contentDocument`;
 async function adminClick(selector){await evaluate(`${fdoc}.querySelector(${JSON.stringify(selector)}).click()`);await sleep(220);}
 async function adminEval(body){return evaluate(`(()=>{const d=${fdoc},w=d.defaultView;${body}})()`)}
 if(!await adminEval("return d.body.textContent.includes('Profissional escolhido: Especialista Teste')"))throw Error('selected specialist absent in admin');
 await adminClick('[data-a="preview"]');
 if(!await adminEval("return !!d.querySelector('.pro-layout')&&d.querySelector('.v4-preview-panel').textContent.includes('Ambiente de teste')&&!d.querySelector('[data-a=ofertar]')"))throw Error('sandbox preview missing');
 await adminClick('[data-a="tab"][data-v="agenda"]');
 if(!await adminEval("return !!d.querySelector('.simple-cal')&&!d.querySelector('[data-a=range]').disabled"))throw Error('sandbox agenda readonly');
 await adminEval(`const tomorrow=new Date(Date.now()-3*3600000+86400000).toISOString().slice(0,10);const date=d.querySelector('#dia');date.value=tomorrow;date.dispatchEvent(new Event('change',{bubbles:true}));`);
 await adminClick('[data-a="range"]');
 if(!await adminEval("return w.__sandboxActions.at(-1).acao==='adicionar'&&w.__sandboxActions.at(-1).modalidade==='chat'&&w.__sandboxAgenda.disponibilidade.length===4&&d.querySelectorAll('[data-a=remove]').length===4"))throw Error('sandbox range failed');
 await adminClick('[data-a="repeat"]');
 if(!await adminEval("return w.__sandboxActions.at(-1).acao==='repetir_dia'&&w.__sandboxAgenda.disponibilidade.length===8"))throw Error('sandbox repeat failed');
 await adminClick('[data-a="sandbox-mode"][data-v="video"]');
 await adminClick('[data-a="range"]');
 if(!await adminEval("return w.__sandboxActions.at(-1).modalidade==='video'&&w.__sandboxAgenda.disponibilidade.length===8&&w.__sandboxAgenda.disponibilidade_video.length===4&&d.querySelectorAll('.day-item .v4-modality-pills .video').length===4"))throw Error('sandbox video manual slots not independently added');
 await adminClick('[data-a="remove"]');
 if(!await adminEval("return w.__sandboxActions.at(-1).modalidade==='video'&&w.__sandboxAgenda.disponibilidade.length===8&&w.__sandboxAgenda.disponibilidade_video.length===3"))throw Error('sandbox video removal touched chat');
 await adminClick('[data-a="cell"]');
 if(!await adminEval("return w.__sandboxAgenda.disponibilidade_video.length===4"))throw Error('sandbox video overlap restore failed');
 await adminClick('[data-a="repeat"]');
 if(!await adminEval("return w.__sandboxAgenda.disponibilidade.length===8&&w.__sandboxAgenda.disponibilidade_video.length===8"))throw Error('sandbox repeat did not preserve both modalities');
 await adminClick('[data-a="mode"][data-v="semana"]');
 if(!await adminEval("return d.querySelectorAll('.v4-week-both').length>=4"))throw Error('sandbox overlapping slots absent in week');
 await adminClick('[data-a="mode"][data-v="mes"]');
 if(!await adminEval("return !!d.querySelector('.v4-month-video')&&!!d.querySelector('.v4-month-chat')"))throw Error('sandbox modality labels absent in month');
 await adminClick('[data-a="mode"][data-v="simples"]');
 await adminClick('[data-a="sandbox-mode"][data-v="chat"]');

 await adminClick('[data-a="close-day"]');
 if(!await adminEval("return !!d.querySelector('.v4-blocked-note')&&!!d.querySelector('[data-a=unblock-day]')&&w.__sandboxAgenda.disponibilidade.length===8&&w.__sandboxAgenda.disponibilidade_video.length===8"))throw Error('sandbox block failed');
 await adminClick('[data-a="unblock-day"]');
 if(!await adminEval("return !d.querySelector('.v4-blocked-note')&&d.querySelectorAll('[data-a=remove]').length===4"))throw Error('sandbox unblock failed');
 await adminClick('.v4-assistant-toggle');
 await adminEval(`const t=d.querySelector('#v4-ia-text');t.value='amanhã 17h às 18h';t.dispatchEvent(new Event('input',{bubbles:true}));`);
 await adminClick('[data-a="ia-preview"]');
 if(!await adminEval("return d.querySelector('#v4-ia-result').textContent.includes('2 horários')&&w.__sandboxAgenda.disponibilidade.length===8"))throw Error('sandbox assistant preview failed');
 await adminClick('[data-a="ia-apply"]');
 if(!await adminEval("return w.__sandboxActions.at(-1).acao==='adicionar_lote'&&w.__sandboxActions.at(-1).grupos[0].modalidade==='chat'&&w.__sandboxAgenda.disponibilidade.length===10"))throw Error('sandbox assistant apply failed');
 // Alternative supported date formats and a rejected multi-day request.
 await adminEval(`const t=d.querySelector('#v4-ia-text'),day=new Date(Date.now()-3*3600000+2*86400000).toISOString().slice(0,10);t.value='dia '+Number(day.slice(-2))+' das 9 às 12';t.dispatchEvent(new Event('input',{bubbles:true}));`);
 await adminClick('[data-a="ia-preview"]');
 if(!await adminEval("return d.querySelector('#v4-ia-result').textContent.includes('6 horários')"))throw Error('sandbox assistant day-of-month failed');
 await adminEval(`const t=d.querySelector('#v4-ia-text'),day=new Date(Date.now()-3*3600000+2*86400000).toISOString().slice(0,10);t.value=day.slice(-2)+'/'+day.slice(5,7)+' das 14 às 16';t.dispatchEvent(new Event('input',{bubbles:true}));`);
 await adminClick('[data-a="ia-preview"]');
 if(!await adminEval("return d.querySelector('#v4-ia-result').textContent.includes('4 horários')"))throw Error('sandbox assistant explicit date failed');
 await adminEval(`const t=d.querySelector('#v4-ia-text');t.value='todos os dias das 9 às 12';t.dispatchEvent(new Event('input',{bubbles:true}));`);
 await adminClick('[data-a="ia-preview"]');
 if(!await adminEval("return !d.querySelector('[data-a=ia-apply]')&&w.__sandboxAgenda.disponibilidade.length===10"))throw Error('sandbox indefinite recurrence not rejected');
 await adminEval(`const t=d.querySelector('#v4-ia-text');t.value='amanhã entre 19 e 20 horas';t.dispatchEvent(new Event('input',{bubbles:true}));`);
 await adminClick('[data-a="ia-preview"]');
 if(!await adminEval("return w.__sandboxAssistantPayload.texto==='amanhã entre 19 e 20 horas'&&d.querySelector('#v4-ia-result').textContent.includes('2 horários de teste')&&w.__sandboxAgenda.disponibilidade.length===10"))throw Error('isolated server preview fallback failed or mutated slots');
 // Verify malformed server output cannot reach confirmation.
 await adminEval(`w.__sandboxAssistantInvalid=true;const t=d.querySelector('#v4-ia-text');t.value='amanhã entre 20 e 21 horas';t.dispatchEvent(new Event('input',{bubbles:true}));`);
 await adminClick('[data-a="ia-preview"]');
 if(!await adminEval("return !d.querySelector('[data-a=ia-apply]')&&w.__sandboxAgenda.disponibilidade.length===10"))throw Error('invalid server interpretation allowed');
 await adminEval("w.__sandboxAssistantInvalid=false;");
 await adminClick('[data-a="sandbox-reset"]');
 // Exact request from Gustavo: 3 video days and one chat day; concrete preview only.
 await adminEval(`const t=d.querySelector('#v4-ia-text');t.value='terça a quinta video das 8 as 11 sexta chat das 13 as 16';t.dispatchEvent(new Event('input',{bubbles:true}));`);
 await adminClick('[data-a="ia-preview"]');
 if(!await adminEval("return w.__sandboxAssistantPayload.texto==='terça a quinta video das 8 as 11 sexta chat das 13 as 16'&&d.querySelectorAll('.v4-assist-day').length===4&&d.querySelector('#v4-ia-result').textContent.includes('24 horários de teste')&&d.querySelector('#v4-ia-result').textContent.includes('Não se repetem automaticamente')&&w.__sandboxAgenda.disponibilidade.length===0&&w.__sandboxAgenda.disponibilidade_video.length===0"))throw Error('exact multi-day/mixed-mode preview failed or changed agenda');
 await adminClick('[data-a="ia-apply"]');
 if(!await adminEval("return w.__sandboxActions.at(-1).acao==='adicionar_lote'&&w.__sandboxActions.at(-1).grupos.some(g=>g.modalidade==='video'&&g.horarios.length===18)&&w.__sandboxActions.at(-1).grupos.some(g=>g.modalidade==='chat'&&g.horarios.length===6)&&w.__sandboxAgenda.disponibilidade.length===6&&w.__sandboxAgenda.disponibilidade_video.length===18"))throw Error('mixed-mode atomic apply failed');
 console.log('V4_SANDBOX_MULTIMODE_OK');
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await sleep(150);
 if(!await adminEval("return d.documentElement.clientWidth===390&&d.documentElement.scrollWidth<=391&&!!d.querySelector('.sandbox-mode-tabs')"))throw Error('multimode sandbox mobile overflow');
 if(process.env.V4_CAPTURE==='1'){const shot=await call('Page.captureScreenshot',{format:'png'});await writeFile('/tmp/cj24-v4-multimode-mobile.png',Buffer.from(shot.data,'base64'));}
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});await sleep(150);


 await adminClick('[data-a="tab"][data-v="perfil"]');
 if(!await adminEval("return d.querySelectorAll('[data-notice-pref]').length===3&&d.querySelector('#v4-notification-card').textContent.includes('Nenhum e-mail, WhatsApp ou push')&&d.querySelector('[data-a=save-profile]').disabled"))throw Error('sandbox preference or profile guard missing');
 await adminEval("for(const input of d.querySelectorAll('[data-notice-pref]'))input.checked=true;");
 await adminClick('[data-a="save-notices"]');
 if(!await adminEval("return Object.values(w.__sandboxNotifPayload).every(x=>x===true)&&d.querySelector('#v4-notification-card').textContent.includes('Apenas simulação')"))throw Error('sandbox preference save failed');
 await adminClick('[data-a="preview-off"]');
 if(!await adminEval("return !!d.querySelector('.admin-summary')"))throw Error('sandbox exit failed');
 await adminClick('[data-a="preview"]');
 await adminClick('[data-a="tab"][data-v="agenda"]');
 if(!await adminEval("return w.__sandboxAgenda.disponibilidade.length===6&&w.__sandboxAgenda.disponibilidade_video.length===18&&d.querySelectorAll('[data-a=remove]').length===0"))throw Error('sandbox state or new-day reset failed');
 await adminClick('[data-a="sandbox-reset"]');
 if(!await adminEval("return w.__sandboxActions.at(-1).acao==='resetar'&&w.__sandboxAgenda.disponibilidade.length===0&&w.__sandboxAgenda.disponibilidade_video.length===0"))throw Error('sandbox reset failed');
 if(!await adminEval("return !!d.querySelector('#v4-ia-text')&&!!d.querySelector('#v4-rec-text')&&!!d.querySelector('#v4-now-text')"))throw Error('three assistant fields missing');
 await adminEval("if(d.querySelector('#v4-assistant-region').inert)d.querySelector('.v4-assistant-toggle').click();const t=d.querySelector('#v4-rec-text');t.value='a cada 15 dias por três meses';t.dispatchEvent(new Event('input',{bubbles:true}));d.querySelector('[data-a=ia-extra-preview][data-v=rec]').click();");
 if(!await adminEval("return !!d.querySelector('.v4-ai-pulse')&&!!d.querySelector('.v4-ai-progress')&&d.querySelector('#v4-assistant-region').getAttribute('aria-busy')==='true'"))throw Error('animated processing state missing');
 await sleep(500);
 if(!await adminEval("return d.querySelector('#v4-rec-result').textContent.includes('Repete a cada 15 dias')&&!!d.querySelector('[data-a=ia-extra-apply]')&&w.__sandboxAgenda.disponibilidade.length===0"))throw Error('recurrence preview failed');
 await adminClick('[data-a="ia-extra-apply"]');
 if(!await adminEval("return w.__sandboxActions.at(-1).acao==='adicionar_recorrencia'&&w.__sandboxAgenda.disponibilidade.length===1"))throw Error('recurrence apply failed');
 await adminEval("const t=d.querySelector('#v4-now-text');t.value='chat agora por duas horas';t.dispatchEvent(new Event('input',{bubbles:true}));d.querySelector('[data-a=ia-extra-preview][data-v=now]').click();");
 await sleep(500);
 if(!await adminEval("return d.querySelector('#v4-now-result').textContent.includes('120 minutos')&&!w.__sandboxAgenda.imediato.chat"))throw Error('immediate preview changed state');
 await adminClick('[data-a="ia-extra-apply"]');
 if(!await adminEval("return w.__sandboxActions.at(-1).acao==='imediato'&&!!w.__sandboxAgenda.imediato.chat&&d.querySelector('.v4-now-status')"))throw Error('immediate activation failed');
 await adminClick('[data-a="ia-now-stop"]');
 if(!await adminEval("return w.__sandboxActions.at(-1).acao==='encerrar_imediato'&&!w.__sandboxAgenda.imediato.chat"))throw Error('immediate stop failed');
 await adminClick('[data-a="sandbox-reset"]');
 console.log('V4_THREE_ASSISTANT_MODES_ANIMATION_OK');

 await adminEval("w.__sandboxFail=true;");
 await adminClick('[data-a="refresh"]');
 if(!await adminEval("return d.body.textContent.includes('Sandbox indisponível para teste')&&d.querySelector('[data-a=range]').disabled&&d.querySelector('[data-a=sandbox-reset]').disabled"))throw Error('sandbox failure hidden or fake fallback');
 await adminEval("w.__sandboxFail=false;");
 await adminClick('[data-a="refresh"]');
 // Forged real actions are ignored in the isolated administrative POV.
 await adminEval(`const x=d.createElement('button');x.dataset.a='ofertar';d.querySelector('#app').append(x);x.click();x.remove();`);
 if(!await adminEval("return !w.__apiCalls.some(x=>new URL(x.url).pathname.startsWith('/api/especialista/'))&&w.__apiCalls.filter(x=>x.url.includes('/sandbox/')).every(x=>x.auth==='Bearer admin-ficticio')"))throw Error('sandbox touched production physician API or wrong bearer');
 console.log('ADMIN_SANDBOX_OK');
 await adminClick('[data-a="preview-off"]');
 console.log('ADMIN_PREVIEW_OK');if(process.env.V4_CAPTURE==='1'){const shot=await call('Page.captureScreenshot',{format:'png'});await writeFile('/tmp/cj24-v4-real-admin.png',Buffer.from(shot.data,'base64'));}
 if(!await evaluate(`cjV4AtivarModo('generalista')`))throw Error('admin cannot return to original view');
 console.log('ADMIN_SWITCH_OK');
 for(const width of [320,375,390,430,768]){
   await call('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});await sleep(220);
   const state=await evaluate(`(()=>{const b=document.querySelector('#nav-fila-btn'),r=b.getBoundingClientRect();return {viewport:innerWidth,scroll:document.documentElement.scrollWidth,x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b,modeMenu:!document.querySelector('#cj-v4-mode-mobile').hidden}})()`);
   if(state.viewport!==width||state.scroll>width+1||state.right>width||state.w<36||!state.hit||!state.modeMenu)throw Error('generalist mobile queue inaccessible '+JSON.stringify(state));
   await call('Input.dispatchMouseEvent',{type:'mousePressed',x:state.x+state.w/2,y:state.y+state.h/2,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:state.x+state.w/2,y:state.y+state.h/2,button:'left',clickCount:1});await sleep(330);
   if(!await evaluate(`(()=>{const s=document.querySelector('#sidebar'),r=s.getBoundingClientRect();return s.classList.contains('open')&&r.x>=-1&&r.width>200&&document.elementFromPoint(30,110)?.closest('#sidebar')!==null})()`))throw Error('mobile queue drawer did not open at '+width);
   await evaluate('fecharSidebarMobile()');await sleep(300);
 }
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await sleep(250);
 await evaluate("document.querySelector('#cj-status-btn').click()");
 if(!await evaluate(`(()=>{const b=document.querySelector('#cj-v4-mode-mobile');return b.getBoundingClientRect().width>0&&getComputedStyle(b).display==='flex'})()`))throw Error('mobile specialist switch absent');
 await evaluate("document.querySelector('#cj-v4-mode-mobile').click()");await sleep(650);
 if(!await evaluate("document.body.classList.contains('cj-v4-specialist-active')"))throw Error('mobile specialist mode inaccessible');
 if(!await evaluate("cjV4AtivarModo('generalista')"))throw Error('mobile generalist return failed');
 console.log('MOBILE_GENERALIST_QUEUE_OK');

 await evaluate(`(()=>{localStorage.setItem('token','token-ficticio');localStorage.setItem('medico',JSON.stringify({email:'teste@example.test'}));})()`);
 await call('Page.navigate',{url:`http://127.0.0.1:${port}/panel-v4-real.html?admin=1`});await sleep(700);
 const forbidden=await evaluate(`(()=>({shown:!!document.querySelector('.admin-summary')?.getClientRects().length,denied:document.body.textContent.includes('Acesso negado')}))()`);if(forbidden.shown||!forbidden.denied)throw Error('unauthorized admin view');
 console.log('ADMIN_AUTH_GATE_OK');
 console.log('BROWSER_SMOKE_OK');
}catch(e){console.error('BROWSER_SMOKE_FAIL',e.stack||e);process.exitCode=1}
finally{ws?.close();chrome.kill('SIGTERM');server.close();await rm(dir,{recursive:true,force:true}).catch(()=>{})}
