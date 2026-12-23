import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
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
 await call('Page.enable');await call('Runtime.enable');
 await call('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const orig=window.fetch;window.fetch=function(input,options){const u=String(typeof input==='string'?input:input?.url||'');if(u.startsWith('https://triagem-api.onrender.com')){let d={ok:true,consultas:[],fila:[],agendamentos:[],atendimentos:[],mensagens:[],renovacoes:[],historico:[],medicos:[]};if(u.includes('/api/especialista/me'))d={ok:true,especialista:{id:101,nome:'Especialista Teste',nome_exibicao:'Especialista Teste',crm:'12345',uf:'MA',rqe:'54321',especialidade:'psiquiatria',valor_consulta:150,disponibilidade:[],ativo:true,visivel:false}};return Promise.resolve(new Response(JSON.stringify(d),{status:200,headers:{'Content-Type':'application/json'}}));}return orig.call(this,input,options)}})();`});
 await call('Page.navigate',{url:`http://127.0.0.1:${port}/index.html`});await sleep(1400);
 const spec={id:101,nome:'Especialista Teste',email:'teste@example.test',crm:'12345',uf:'MA',especialidade:'psiquiatria'};
 const med={id:2,nome:'Generalista Teste',email:'teste@example.test',crm:'12345',status_online:false};
 async function setCase(roles){await evaluate(`(()=>{localStorage.clear();localStorage.setItem('cj_v4_modalidades',JSON.stringify(${JSON.stringify(roles)}));${roles.generalista?`localStorage.setItem('token','token-ficticio');localStorage.setItem('medico',JSON.stringify(${JSON.stringify(med)}));`:''}${roles.especialista?`localStorage.setItem('esp_token','token-ficticio');localStorage.setItem('especialista',JSON.stringify(${JSON.stringify(spec)}));`:''}localStorage.setItem('cj_v4_ultimo_modo','especialista')})()`);await call('Page.reload',{ignoreCache:true});await sleep(1400);return evaluate(`(()=>({specialistVisible:!document.getElementById('cj-v4-specialist').hidden,generalVisible:getComputedStyle(document.getElementById('app-body')).display!=='none',generalButtonHidden:document.getElementById('cj-v4-mode-general').hidden,specialistButtonHidden:document.getElementById('cj-v4-mode-specialist').hidden,frameSource:document.getElementById('cj-v4-specialist-frame').getAttribute('src'),frameApp:!!document.getElementById('cj-v4-specialist-frame').contentDocument?.getElementById('screen-app')}))()`)}
 const a=await setCase({generalista:false,especialista:true});console.log('SPECIALIST_ONLY',JSON.stringify(a));if(!a.specialistVisible||a.generalVisible||!a.generalButtonHidden||!a.frameApp)throw Error('specialist-only layout failed');
 const b=await setCase({generalista:true,especialista:true});console.log('DUAL_INITIAL',JSON.stringify(b));if(!b.specialistVisible||b.generalButtonHidden||b.specialistButtonHidden)throw Error('dual initial layout failed');
 const switched=await evaluate(`cjV4AtivarModo('generalista')`);const c=await evaluate(`(()=>({specialistVisible:!document.getElementById('cj-v4-specialist').hidden,generalVisible:getComputedStyle(document.getElementById('app-body')).display!=='none',mode:document.getElementById('cj-v4-mode-general').getAttribute('aria-pressed')}))()`);console.log('DUAL_SWITCH',JSON.stringify({switched,...c}));if(!switched||c.specialistVisible||!c.generalVisible||c.mode!=='true')throw Error('dual switch failed');
 const d=await setCase({generalista:true,especialista:false});console.log('GENERAL_ONLY',JSON.stringify(d));if(d.specialistVisible||!d.specialistButtonHidden)throw Error('generalist-only layout failed');
 console.log('BROWSER_SMOKE_OK');
}catch(e){console.error('BROWSER_SMOKE_FAIL',e.stack||e);process.exitCode=1}
finally{ws?.close();chrome.kill('SIGTERM');server.close();await rm(dir,{recursive:true,force:true}).catch(()=>{})}
