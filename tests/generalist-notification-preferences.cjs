const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
const server = http.createServer((req,res) => {
  const rel = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const file = path.resolve(root, rel === '/' ? 'index.html' : '.'+rel);
  if(!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {res.writeHead(404);return res.end();}
  res.writeHead(200, {'Content-Type':types[path.extname(file)] || 'application/octet-stream'});
  fs.createReadStream(file).pipe(res);
});
let browser;
const wait = async (p, fn) => p.waitForFunction(fn);
async function scenario(viewport, origin, {provider=true, verified=true, rollout=true}={}) {
  const ctx = await browser.newContext({viewport, serviceWorkers:'block', ...(viewport.width<768 ? {isMobile:true, hasTouch:true} : {})});
  const page=await ctx.newPage(), calls=[], pushCalls=[];
  if(viewport.width===1440){
    await page.addInitScript(()=>{
      const sub={endpoint:'https://push.example.invalid/test',toJSON(){return {endpoint:this.endpoint,keys:{p256dh:'fixture',auth:'fixture'}}},unsubscribe(){return Promise.resolve(true)}};
      const reg={pushManager:{getSubscription(){return Promise.resolve(sub)}}};
      Object.defineProperty(window,'Notification',{configurable:true,value:{permission:'default',requestPermission(){this.permission='granted';return Promise.resolve('granted')}}});
      Object.defineProperty(window,'PushManager',{configurable:true,value:function(){}});
      Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{register(){return Promise.resolve(reg)},ready:Promise.resolve(reg),getRegistration(){return Promise.resolve(reg)},addEventListener(){}}});
    });
  }
  let saved={ok:true,preferencias_disponiveis:rollout,email:true,whatsapp:false,whatsapp_disponivel:provider,whatsapp_verificado:verified,whatsapp_verificacao_disponivel:provider,telefone_mascarado:'(98) *****-1234'};
  let failGet=false, failPatch=false, delayGet=false, failCode=false;
  let pending=null;
  await page.route('**/*', async route => {
    const req=route.request(), url=new URL(req.url());
    if(url.origin===origin) return route.continue();
    if(url.hostname!=='triagem-api.onrender.com') return route.abort();
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS'};
    const respond=(status,data) => route.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(data)});
    if(req.method()==='OPTIONS')return respond(200,{});
    if(url.pathname==='/api/medico/login') return respond(200,{ok:true,token:'fixture-token',medico:{id:9999,nome:'Médico Teste',email:'fixture@example.invalid'}});
    if(url.pathname==='/api/web-push/medico/preferencias'){
      pushCalls.push(req.postDataJSON());
      return respond(200,{ok:true,ativo:!!req.postDataJSON().mensagens,mensagens:!!req.postDataJSON().mensagens});
    }
    if(url.pathname==='/api/medico/notificacoes/preferencias'){
      calls.push({method:req.method(), auth:req.headers().authorization, data:req.postDataJSON?.() || null});
      if(req.headers().authorization!=='Bearer fixture-token')return respond(401,{ok:false});
      if(req.method()==='GET'){
        if(delayGet){await new Promise(resolve => {pending=resolve});}
        return respond(failGet?503:200,failGet?{ok:false}:saved);
      }
      if(failPatch)return respond(500,{ok:false});
      const d=req.postDataJSON();
      if(d.whatsapp&&!saved.whatsapp&&(!saved.whatsapp_disponivel||!saved.whatsapp_verificado||d.whatsapp_consentimento!==true))return respond(422,{ok:false});
      saved={...saved,email:d.email,whatsapp:d.whatsapp};
      return respond(200,saved);
    }
    if(url.pathname==='/api/medico/notificacoes/whatsapp/verificar'){
      calls.push({method:req.method(), auth:req.headers().authorization, data:req.postDataJSON(), action:'verify'});
      assert.equal(req.headers().authorization,'Bearer fixture-token');
      assert.deepEqual(req.postDataJSON(),{consentimento:true});
      return respond(200,{ok:true,telefone_mascarado:saved.telefone_mascarado});
    }
    if(url.pathname==='/api/medico/notificacoes/whatsapp/confirmar'){
      calls.push({method:req.method(), auth:req.headers().authorization, data:req.postDataJSON(), action:'confirm'});
      if(failCode||req.postDataJSON().codigo!=='123456')return respond(422,{ok:false});
      saved={...saved,whatsapp_verificado:true};
      return respond(200,saved);
    }
    return respond(200,{ok:true,fila:[],agendamentos:[],historico:[],renovacoes:[],solicitacoes:[]});
  });
  await page.goto(origin, {waitUntil:'domcontentloaded'});
  const bell=page.locator('#cj-notify-trigger'), email=page.locator('#cj-notify-email'), wa=page.locator('#cj-notify-whatsapp'),
    popup=page.locator('#cj-notify-pop'), status=page.locator('#cj-notify-channels-status'),
    retry=page.locator('#cj-notify-channels-retry'), verifySend=page.locator('#cj-notify-verify-send'),
    code=page.locator('#cj-notify-verify-code'), confirm=page.locator('#cj-notify-verify-confirm');
  assert.equal(await bell.isVisible(),false,'Unauthenticated user must not see the bell');
  assert.equal(calls.length,0);
  await page.locator('#inp-email').fill('fixture@example.invalid');
  await page.locator('#inp-senha').fill('fixture-password');
  await page.locator('#btn-login').click();
  await bell.waitFor({state:'visible'});
  await bell.click();
  if(!rollout){
    await wait(page,()=>document.querySelector('#cj-notify-channels-status').textContent.includes('ainda indisponíveis'));
    assert.equal(await email.isChecked(),true);
    assert.equal(await email.isDisabled(),true);
    assert.equal(await wa.isDisabled(),true);
    assert.equal(await verifySend.isVisible(),false);
    assert.equal(calls.length,1);
    assert.equal(calls[0].method,'GET');
    console.log('Rollout gate off, switches disabled without changing existing browser push');
    await ctx.close();
    return;
  }
  await wait(page,()=>!document.querySelector('#cj-notify-email').disabled);
  assert.equal(await email.isChecked(),true);
  assert.equal(await wa.isChecked(),false);
  assert.equal(await wa.isDisabled(),!(provider&&verified));
  assert.equal(calls[0].method,'GET');
  assert.equal(calls[0].auth,'Bearer fixture-token');
  const bounds=await popup.boundingBox();
  assert(bounds.x>=-1&&bounds.x+bounds.width<=viewport.width+1, 'Popover overflow x '+JSON.stringify(bounds));
  assert(bounds.y+bounds.height<=viewport.height+1,'Popover overflow y '+JSON.stringify(bounds));
  console.log('AUTH + layout',viewport.width,viewport.height,JSON.stringify(bounds));
  if(process.env.CJ24_SCREENSHOTS && viewport.width===390 && !verified) {
    await page.waitForTimeout(3300);
    await page.screenshot({path:path.join(process.env.CJ24_SCREENSHOTS,'generalist-notification-mobile.png')});
  }
  if(viewport.width===1440) {
    const push=page.locator('#cj-notify-enabled');
    assert.equal(await push.isChecked(),false);
    const beforeCount=calls.length;
    await push.click();
    await wait(page,()=>document.querySelector('#cj-notify-enabled').checked && !document.querySelector('#cj-notify-enabled').disabled);
    assert.equal(pushCalls.at(-1).mensagens,true);
    await push.click();
    await wait(page,()=>!document.querySelector('#cj-notify-enabled').checked && !document.querySelector('#cj-notify-enabled').disabled);
    assert.equal(pushCalls.at(-1).mensagens,false);
    assert.equal(calls.length,beforeCount,'device Web Push never touches account preference route');
    assert.equal(await email.isChecked(),true);
    assert.equal(await wa.isChecked(),false);
    console.log('Existing browser Web Push toggles independently of account preferences');
  }
  await email.click();
  await wait(page,()=>document.querySelector('#cj-notify-channels-status').textContent==='Preferências salvas.');
  assert.equal(await email.isChecked(),false);
  assert.equal(saved.whatsapp,false);
  assert.deepEqual(calls.at(-1).data,{email:false,whatsapp:false});
  if(provider&&!verified) {
    assert.equal(await verifySend.isVisible(),true);
    await verifySend.click();
    await code.waitFor({state:'visible'});
    assert.equal(await confirm.isDisabled(),true);
    await code.fill('1234');
    assert.equal(await confirm.isDisabled(),true);
    await code.fill('111111');
    failCode=true;
    await confirm.click();
    await wait(page,()=>document.querySelector('#cj-notify-channels-status').classList.contains('is-error'));
    assert.equal(await wa.isDisabled(),true);
    failCode=false;
    await code.fill('123456');
    await confirm.click();
    await wait(page,()=>!document.querySelector('#cj-notify-whatsapp').disabled);
    assert.equal(await wa.isChecked(),false);
    assert.equal(await verifySend.isVisible(),false);
    console.log('OTP consent, validation, no implicit opt-in');
  }
  if(provider) {
    await wa.click();
    await wait(page,()=>document.querySelector('#cj-notify-channels-status').textContent==='Preferências salvas.');
    assert.equal(await wa.isChecked(),true);
    assert.equal(await email.isChecked(),false);
    assert.deepEqual(calls.at(-1).data,{email:false,whatsapp:true,whatsapp_consentimento:true});
    await email.click();
    await wait(page,()=>document.querySelector('#cj-notify-channels-status').textContent==='Preferências salvas.');
    assert.equal(await email.isChecked(),true);
    assert.equal(await wa.isChecked(),true);
    assert.deepEqual(calls.at(-1).data,{email:true,whatsapp:true});
    // Provider goes down while WA on: opt-out still available.
    saved.whatsapp_disponivel=false;
    await bell.click(); await bell.click();
    await wait(page,()=>!document.querySelector('#cj-notify-email').disabled);
    assert.equal(await wa.isDisabled(),false);
    await wa.click();
    await wait(page,()=>document.querySelector('#cj-notify-channels-status').textContent==='Preferências salvas.');
    assert.equal(await wa.isDisabled(),true);
    assert.equal(await email.isChecked(),true);
    assert.equal(saved.whatsapp,false);
    console.log('independent preferences + provider outage + consent');
  }
  failPatch=true;
  const before={...saved};
  await email.click();
  await wait(page,()=>document.querySelector('#cj-notify-channels-status').classList.contains('is-error'));
  assert.equal(await email.isDisabled(),true);
  assert.equal(await retry.isVisible(),true);
  assert.deepEqual(saved,before,'failed PATCH may not mutate mock server');
  failPatch=false;
  await retry.click();
  await wait(page,()=>!document.querySelector('#cj-notify-email').disabled);
  assert.equal(await email.isChecked(),before.email);
  failGet=true;
  await bell.click();await bell.click();
  await wait(page,()=>document.querySelector('#cj-notify-channels-status').classList.contains('is-error'));
  assert.equal(await retry.isVisible(),true);
  failGet=false;
  await retry.click();
  await wait(page,()=>!document.querySelector('#cj-notify-email').disabled);
  assert.equal(await email.isChecked(),before.email);
  console.log('PATCH/GET fail + retry');
  // In-flight GET then logout: response may not repopulate the logged-out UI.
  await bell.click();
  delayGet=true;
  await bell.click();
  await page.waitForFunction(()=>document.querySelector('#cj-notify-channels-status').textContent==='Carregando preferências…');
  for(let i=0;i<50&&!pending;i++) await new Promise(r=>setTimeout(r,20));
  assert(pending,'expected pending GET');
  await page.evaluate(()=>logout());
  pending();
  await page.waitForTimeout(200);
  assert.equal(await bell.isVisible(),false);
  assert.equal(await email.isDisabled(),true);
  assert.equal(await email.isChecked(),false);
  assert.equal(await wa.isChecked(),false);
  assert.equal(await popup.isVisible(),false);
  assert.equal(await page.evaluate(()=>localStorage.getItem('token')),null);
  console.log('logout during fetch: stale response ignored');
  await ctx.close();
}
(async()=>{
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const origin='http://127.0.0.1:'+server.address().port;
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN || undefined});
    await scenario({width:1440,height:900},origin);
    await scenario({width:390,height:650},origin,{provider:true,verified:false});
    await scenario({width:320,height:568},origin,{provider:false,verified:false});
    await scenario({width:390,height:650},origin,{provider:true,verified:false,rollout:false});
    console.log('ALL PASSED; network mocked, no real external requests sent.');
  } finally {if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

