// Integration against triagem-api's actual notification module, not production.
// Requires an explicitly selected empty local database and backend worktree.
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {createRequire}=require('node:module');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..');
const backendDir=path.resolve(process.env.CJ24_BACKEND_DIR||'');
const dbUrl=new URL(process.env.CJ24_TEST_PG_URL||'');
assert.equal(dbUrl.protocol,'postgresql:');
assert(['localhost','127.0.0.1'].includes(dbUrl.hostname),'only local isolated DB is permitted');
assert(dbUrl.pathname.startsWith('/cj24_notif_integration_'),'dedicated fixture DB required');
const requireBackend=createRequire(path.join(backendDir,'package.json'));
const express=requireBackend('express');
const {Pool}=requireBackend('pg');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
const staticServer=http.createServer((req,res)=>{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const file=path.resolve(root, rel==='/'?'index.html':'.'+rel);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});
  fs.createReadStream(file).pipe(res);
});
async function listen(server){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return 'http://127.0.0.1:'+server.address().port;
}
async function close(server){await new Promise(resolve=>server.close(resolve));}
(async()=>{
  const {criarNotificacoesMedico}=await import(pathToFileURL(path.join(backendDir,'medico-notificacoes.js')).href);
  const pool=new Pool({connectionString:dbUrl.href});
  let browser,apiServer,staticOrigin;
  try {
    const pre=await pool.query("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema='public'");
    assert.equal(pre.rows[0].n,0,'fixture must be empty');
    await pool.query("CREATE TABLE medicos(id INTEGER PRIMARY KEY,telefone TEXT,email TEXT,ativo BOOLEAN,status TEXT,status_online BOOLEAN)");
    await pool.query("INSERT INTO medicos VALUES(9999,'11999990001','fixture@example.test',true,'aprovado',true)");
    const env={MEDICO_NOTIFICACOES_ATIVAS:'0',MEDICO_NOTIFICACOES_DESDE:'2000-01-01T00:00:00Z',
      MEDICO_WHATSAPP_NOTIFICACOES_ATIVO:'0',MEDICO_WHATSAPP_VERIFICACAO_ATIVA:'1',
      MEDICO_WHATSAPP_PHONE_NUMBER_ID:'1234',MEDICO_WHATSAPP_TOKEN:'fake-token',
      MEDICO_WHATSAPP_TEMPLATE:'medico_nova_consulta',MEDICO_WHATSAPP_OTP_TEMPLATE:'medico_codigo_confirmacao'};
    const providerCalls=[];
    const api=criarNotificacoesMedico({pool,secret:'test-only-secret',env,geraCodigo:()=>'123456',
      fetchImpl:async(url,opts)=>{assert.equal(url,'https://graph.facebook.com/v25.0/1234/messages');providerCalls.push(JSON.parse(opts.body));return {ok:true,json:async()=>({messages:[{id:'fixture'}]})}},
      sendEmail:async()=>{throw Error('email not expected in this preferences test');},log:{warn(){}}});
    const app=express();
    app.use(express.json());
    const auth=(req,res,next)=>{if(req.get('Authorization')!=='Bearer fixture-token')return res.status(401).json({ok:false});req.medico={id:9999};next()};
    api.montarRotas(app,auth);
    app.post('/api/medico/login',(req,res)=>res.json({ok:true,token:'fixture-token',medico:{id:9999,nome:'Médico Teste',email:'fixture@example.test'}}));
    app.use((req,res)=>res.json({ok:true,fila:[],historico:[],agendamentos:[],renovacoes:[],solicitacoes:[]}));
    apiServer=http.createServer(app);
    const apiOrigin=await listen(apiServer);
    staticOrigin=await listen(staticServer);
    const denied=await fetch(apiOrigin+'/api/medico/notificacoes/preferencias');
    assert.equal(denied.status,401);
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined});
    const page=await browser.newPage({viewport:{width:390,height:700},serviceWorkers:'block'});
    const captured=[];
    await page.route('**/*',async route=>{
      const req=route.request(),u=new URL(req.url());
      if(u.origin===staticOrigin)return route.continue();
      if(u.hostname!=='triagem-api.onrender.com')return route.abort();
      if(req.method()==='OPTIONS')return route.fulfill({status:200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS'},body:''});
      const headers={};
      for(const k of ['authorization','content-type'])if(req.headers()[k])headers[k]=req.headers()[k];
      const body=req.postData();
      const result=await fetch(apiOrigin+u.pathname+u.search,{method:req.method(),headers,...(body?{body}:{})});
      const data=await result.text();
      if(u.pathname.startsWith('/api/medico/notificacoes/'))captured.push({method:req.method(),path:u.pathname,status:result.status,data:JSON.parse(data)});
      return route.fulfill({status:result.status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:data});
    });
    await page.goto(staticOrigin,{waitUntil:'domcontentloaded'});
    const bell=page.locator('#cj-notify-trigger'),email=page.locator('#cj-notify-email'),wa=page.locator('#cj-notify-whatsapp');
    const wait=fn=>page.waitForFunction(fn);
    await page.locator('#inp-email').fill('fixture@example.test');
    await page.locator('#inp-senha').fill('fixture-password');
    await page.locator('#btn-login').click();
    await bell.waitFor({state:'visible'});
    await bell.click();
    await wait(()=>document.querySelector('#cj-notify-channels-status').textContent.includes('ainda indisponíveis'));
    assert.equal(await email.isChecked(),true);
    assert.equal(await email.isDisabled(),true);
    assert.equal(await wa.isDisabled(),true);
    assert.equal(providerCalls.length,0);
    console.log('Real backend overall rollout gate off, legacy email state visible');
    env.MEDICO_NOTIFICACOES_ATIVAS='1';
    await bell.click();await bell.click();
    await wait(()=>!document.querySelector('#cj-notify-email').disabled);
    assert.equal(await wa.isDisabled(),true);
    await email.click();
    await wait(()=>document.querySelector('#cj-notify-channels-status').textContent==='Preferências salvas.');
    assert.equal((await api.get(9999)).body.email,false);
    assert.equal((await api.get(9999)).body.whatsapp,false);
    console.log('Real backend email preference persists independently with WA unavailable');
    env.MEDICO_WHATSAPP_NOTIFICACOES_ATIVO='1';
    await bell.click();await bell.click();
    const verify=page.locator('#cj-notify-verify-send'),code=page.locator('#cj-notify-verify-code'),confirm=page.locator('#cj-notify-verify-confirm');
    await verify.waitFor({state:'visible'});
    assert.equal(await wa.isDisabled(),true);
    await verify.click();
    await code.waitFor({state:'visible'});
    assert.equal(providerCalls.length,1);
    assert.equal(providerCalls[0].to,'5511999990001');
    assert.equal(providerCalls[0].template.name,'medico_codigo_confirmacao');
    await code.fill('111111');await confirm.click();
    await wait(()=>document.querySelector('#cj-notify-channels-status').classList.contains('is-error'));
    assert.equal(await wa.isDisabled(),true);
    await code.fill('123456');await confirm.click();
    await wait(()=>!document.querySelector('#cj-notify-whatsapp').disabled);
    assert.equal(await wa.isChecked(),false);
    assert.equal((await api.get(9999)).body.whatsapp,false);
    await wa.click();
    await wait(()=>document.querySelector('#cj-notify-channels-status').textContent==='Preferências salvas.');
    assert.equal((await api.get(9999)).body.whatsapp,true);
    assert.equal((await api.get(9999)).body.email,false);
    await email.click();
    await wait(()=>document.querySelector('#cj-notify-channels-status').textContent==='Preferências salvas.');
    assert.equal((await api.get(9999)).body.email,true);
    assert.equal((await api.get(9999)).body.whatsapp,true);
    console.log('Actual OTP route + masked registered number + explicit opt-in + independent email/WA');
    env.MEDICO_WHATSAPP_NOTIFICACOES_ATIVO='0';
    await bell.click();await bell.click();
    await wait(()=>!document.querySelector('#cj-notify-email').disabled);
    assert.equal(await wa.isDisabled(),false);
    await wa.click();
    await wait(()=>document.querySelector('#cj-notify-channels-status').textContent==='Preferências salvas.');
    assert.equal((await api.get(9999)).body.whatsapp,false);
    assert.equal((await api.get(9999)).body.email,true);
    await page.evaluate(()=>logout());
    assert.equal((await api.get(9999)).body.whatsapp,false);
    assert.equal((await api.get(9999)).body.email,true);
    assert.equal(providerCalls.length,1);
    console.log('Actual WA outage opt-out + logout preserves persisted prefs');
    console.log('PASS: '+captured.length+' real Express route requests; isolated PostgreSQL; external provider simulated.');
  }finally{
    if(browser)await browser.close();
    if(apiServer)await close(apiServer);
    if(staticOrigin)await close(staticServer);
    await pool.end();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

