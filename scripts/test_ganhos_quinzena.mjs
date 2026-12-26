import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PW||'playwright');
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const browser=await chromium.launch(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{});
let n=0;
const fixture={
 ok:true,natureza:'estimativa',moeda:'BRL',periodo:{inicio:'2026-11-16'},
 hoje:{data:'2026-12-20',atendimentos:1,valor_centavos:2745},
 total:{atendimentos:12,valor_centavos:32940},valor_por_atendimento_centavos:2745,
 quinzenas:[
   {id:'2026-12-Q2',inicio:'2026-12-16',fim:'2026-12-31',atendimentos:4,valor_centavos:10980,registrado_pago:false},
   {id:'2026-12-Q1',inicio:'2026-12-01',fim:'2026-12-15',atendimentos:7,valor_centavos:19215,registrado_pago:true,atendimentos_registrados:8,valor_registrado_centavos:27944},
   {id:'2026-11-Q2',inicio:'2026-11-16',fim:'2026-11-30',atendimentos:1,valor_centavos:2745,registrado_pago:true}
 ]
};
try{
 for(const width of [320,390,1280]){
  const page=await browser.newPage({viewport:{width,height:800}});
  await page.route('**/*',r=>r.abort());
  await page.setContent('<html data-theme="light"><body><button id="cj-menu-ganhos">Ganhos</button></body></html>');
  await page.addStyleTag({path:path.join(root,'panel-v6.css')});
  await page.evaluate(f=>{window.cjGanhosFonte=()=>Promise.resolve(f)},fixture);
  await page.addScriptTag({path:path.join(root,'panel-v6.js')});
  await page.click('#cj-menu-ganhos');
  await page.waitForSelector('.cj-fin-count');
  assert.match(await page.locator('.cj-fin-count').textContent(),/4 atendimentos contabilizados na quinzena/);
  assert.match(await page.locator('.cj-fin-main').textContent(),/109,80/);
  await page.locator('.cj-fin-history summary').click();
  const paid=page.locator('.cj-fin-history-item').nth(0);
  assert.match(await paid.textContent(),/8 atendimentos · Pago/);
  assert.match(await paid.textContent(),/279,44/);
  assert.doesNotMatch(await paid.textContent(),/192,15/);
  const legacy=page.locator('.cj-fin-history-item').nth(1);
  assert.match(await legacy.textContent(),/1 atendimento · Registro de pagamento · estimativa/);
  assert.doesNotMatch(await page.locator('#cj-ganhos').textContent(),/55%|70%|percentual|faixa/i);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
  await page.close();n++;
 }
 console.log('Ganhos: '+n+' tamanhos aprovados; histórico pago, contagem e fallback sem rede.');
}finally{await browser.close()}
