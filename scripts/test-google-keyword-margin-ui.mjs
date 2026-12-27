import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdtemp,readFile,rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join,resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const root=resolve(new URL('..',import.meta.url).pathname);
const dir=await mkdtemp(join(tmpdir(),"cj24-keywords-ui-"));
const html=`<!doctype html><html data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/panel-financeiro-admin.css"><style>*{box-sizing:border-box}body{margin:0;font-family:Arial;background:#f6faf8;color:#13201c}html[data-theme]{--cj-text:#13201c;--cj-text-2:#4b5;--cj-text-3:#667;--cj-text-4:#789;--cj-surface:white;--cj-surface-2:#f5f5f5;--cj-border:#ddd;--cj-accent:#16c783;--cj-accent-soft:#e0f6e8;--cj-accent-line:#99e8b2;--cj-danger:#b22}.modal-overlay{display:none}.modal-overlay.open{display:flex;justify-content:center}.modal{max-height:100vh;overflow:auto}</style></head><body><div id="cj-status-pop"></div><div id="screen-app"></div><div id="nav-nome"></div><script>
window.__isAdmin=true;window.cjAdminFinanceMode=()=>window.__isAdmin;window.__calls=0;
const total={gasto:10000,resultado:-1500,margem:8500,bruto:10000,estornos:0,repasse:1000,pagamentos:12,novos:8,recorrentes:4,cac_novo:1250,taxa_recorrencia:0.33};
window.cjFinanceiroFonte=async()=>{await new Promise(r=>setTimeout(r,2500));return ({ok:true,de:'2026-12-01',ate:'2026-12-26',total,anterior:{de:'2026-11-05',ate:'2026-11-30',total},canais:[],incremental:{total:{delta_gasto:0,delta_margem:0,delta_resultado:0,delta_novos:0,margem_por_real_adicional:null,custo_por_novo_adicional:null}},diario:[],pendencias:{}})};
const row={campanha:'Campanha Teste',grupo:'Grupo Teste',palavra:'<b>Palavra Teste</b>',tipo_correspondencia:'PHRASE',gasto_centavos:10000,cliques:80,conversoes_google:3.25,pagamentos_atribuidos:5,custo_por_pagamento_centavos:2000,margem_min_centavos:5000,margem_max_centavos:7000,resultado_min_centavos:-5000,resultado_max_centavos:-3000};
window.cjGooglePalavrasFonte=async(dias)=>{window.__calls++;window.__dias=dias;if(window.__fail)throw Error('fixture error');return {ok:true,periodo:{de:'2026-11-21',ate:'2026-12-20'},cobertura:{cliques_distintos:150,pagamentos_atribuidos:5},niveis:{campanha:[row],grupo:[row],palavra:[row,{...row,palavra:'Amostra pequena',pagamentos_atribuidos:null,margem_min_centavos:null,margem_max_centavos:null,resultado_min_centavos:null,resultado_max_centavos:null,custo_por_pagamento_centavos:null}]},notas:['Somente agregados de teste']}}
</script><script src="/panel-financeiro-admin.js" defer></script></body></html>`;
const server=createServer(async(req,res)=>{const u=req.url;if(u==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html);return}if(u==='/panel-financeiro-admin.js'||u==='/panel-financeiro-admin.css'){res.writeHead(200,{'Content-Type':u.endsWith('.js')?'text/javascript; charset=utf-8':'text/css; charset=utf-8'}).end(await readFile(join(root,u.slice(1))));return}res.writeHead(404).end()});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;
const chrome=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',[`--user-data-dir=${dir}`,'--headless=new','--no-first-run','--no-default-browser-check','--disable-extensions','--disable-background-networking','--remote-debugging-port=0','about:blank'],{stdio:'ignore'});
let ws;
try{
 let endpoint;for(let i=0;i<70;i++){try{endpoint=Number((await readFile(join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0]);if(endpoint)break;}catch{}await sleep(100)}
 assert.ok(endpoint);const page=(await (await fetch('http://127.0.0.1:'+endpoint+'/json/list')).json()).find(t=>t.type==='page');
 ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((res,rej)=>{ws.addEventListener('open',res,{once:true});ws.addEventListener('error',rej,{once:true})});
 let id=0;const pending=new Map();ws.addEventListener('message',ev=>{const d=JSON.parse(ev.data);if(pending.has(d.id)){const f=pending.get(d.id);pending.delete(d.id);d.error?f.reject(Error(JSON.stringify(d.error))):f.resolve(d.result)}});
 const call=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
 const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 await call('Page.enable');await call('Runtime.enable');
 for(const width of [390,1280]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:800,deviceScaleFactor:1,mobile:width<500});
  await call('Page.navigate',{url:'http://127.0.0.1:'+port+'/'});await sleep(250);
  await evaluate("window.__isAdmin=false;window.cjAbrirFinanceiroAdmin()");assert.equal(await evaluate("!!document.querySelector('#cj-financeiro-admin')"),false);
  await evaluate("window.__isAdmin=true;window.cjAbrirFinanceiroAdmin()");await sleep(150);
  assert.equal(await evaluate("window.__calls"),0);assert.equal(await evaluate("!!document.querySelector('#cj-fin-google-palavras') && document.querySelector('.cj-fin-content').innerText.includes('Montando')"),true);
  await evaluate("document.querySelector('#cj-fin-google-palavras button').click()");await sleep(100);
  const facts=await evaluate(`(()=>{const c=document.querySelector('#cj-fin-google-palavras');return {rows:c.querySelectorAll('tbody tr').length,htmlEscaped:!c.querySelector('tbody tr b')&&c.innerText.includes('<b>Palavra Teste</b>'),sample:c.innerText.includes('<5'),result:c.innerText.includes('Resultado observado'),wrap:c.querySelector('.cj-fin-tabela-wrap').clientWidth<=c.clientWidth,days:window.__dias}})()`);
  assert.deepEqual(facts,{rows:2,htmlEscaped:true,sample:true,result:true,wrap:true,days:30});
  await evaluate("document.querySelector('[data-nivel=campanha]').click()");assert.equal(await evaluate("document.querySelectorAll('#cj-fin-google-palavras tbody tr').length"),1);
  await evaluate("window.__fail=true;document.querySelector('#cj-fin-google-palavras button').click()");await sleep(250);const failState=await evaluate("({text:document.querySelector('#cj-fin-google-palavras').innerText, calls:window.__calls,disabled:document.querySelector('#cj-fin-google-palavras button').disabled})");assert.ok(failState.text.includes("Relatório indisponível"),JSON.stringify(failState));
  console.log("keyword report UI "+width+"px ok: admin-only, on-demand, escaped labels, suppressed small sample, tabs, error");
 }
}finally{ws?.close();chrome.kill();server.close();await sleep(300);await rm(dir,{recursive:true,force:true})}
