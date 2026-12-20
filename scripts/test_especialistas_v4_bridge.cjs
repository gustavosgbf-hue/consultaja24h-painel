const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const js = fs.readFileSync(path.join(root, 'panel-modo-teste.js'), 'utf8');
function simulate(search, admin, logged) {
  const timers = [], messages = [], replaced = [];
  let opened = 0;
  const window = {};
  const context = {
    window, URLSearchParams,
    location: {search, pathname: '/', hash: ''},
    history: {replaceState: (...args) => replaced.push(args[2])},
    document: {readyState: 'complete', body: {classList: {contains: () => logged}}},
    setInterval: fn => {timers.push(fn); return timers.length;},
    clearInterval: () => {},
    setTimeout: fn => fn(),
    isAdminAtual: () => admin,
    mostrarToast: (...args) => messages.push(args),
    apiFetch: () => {throw Error('No API side effects expected');}
  };
  vm.runInNewContext(js, context);
  window.abrirModoTeste = () => {opened++;};
  return {timers, messages, replaced, setLogged: value => {logged = value;}, opened: () => opened};
}
test('admin opens test modal only after login', () => {
  const sim = simulate('?cj_especialistas_teste=1&foo=bar', true, false);
  assert.equal(sim.timers.length, 2);
  sim.timers[1]();
  assert.equal(sim.opened(), 0);
  sim.setLogged(true);
  sim.timers[1]();
  assert.equal(sim.opened(), 1);
  assert.equal(sim.replaced[0], '/?foo=bar');
});
test('non-admin denied', () => {
  const sim = simulate('?cj_especialistas_teste=1', false, true);
  sim.timers[1]();
  assert.equal(sim.opened(), 0);
  assert.equal(sim.messages.length, 1);
});
test('normal panel and positive IDs do not trigger deeplink', () => {
  for (const url of ['', '?cj_teste=12', '?cj_especialistas_teste=0']) {
    const sim = simulate(url, true, true);
    assert.equal(sim.timers.length, 1);
    assert.equal(sim.opened(), 0);
  }
});
test('prototype is fetched only from admin API, not a public static file', () => {
  assert.ok(js.includes("api('/especialistas-v4')"));
  assert.ok(js.includes("if (!ehAdmin())"));
  assert.ok(js.includes("allow-scripts allow-popups allow-popups-to-escape-sandbox"));
  assert.ok(!js.includes('claude.ai/artifact/'));
  assert.ok(!fs.existsSync(path.join(root, 'especialistas-v4-teste.html')));
});
test('opening prototype renders returned HTML in isolated frame; failure closes tab', async () => {
  for (const allowed of [true, false]) {
    let closed = false, inserted, calls = [];
    const frame = {style:{}, attrs:{}, setAttribute(k,v){this.attrs[k]=v;}};
    const body = {style:{}, replaceChildren(el){inserted=el;}};
    const tab = {document:{body, createElement:()=>frame}, close(){closed=true;}, get closed(){return closed;}};
    const window = {open:()=>tab};
    const context = {
      window, URLSearchParams, location:{search:''},
      document:{readyState:'complete'}, setInterval:()=>1, clearInterval:()=>{},
      isAdminAtual:()=>true, mostrarToast:()=>{},
      apiFetch: async path => {calls.push(path); return allowed ? {ok:true,html:'<h1>V4</h1>'} : {ok:false};}
    };
    const exposed=js.replace(/\}\)\(\);\s*$/, 'window.openV4 = abrirPrototipoEspecialistas; })();');
    vm.runInNewContext(exposed, context);
    await window.openV4();
    assert.equal(calls[0], '/api/admin/modo-teste/especialistas-v4');
    assert.equal(tab.opener, null);
    if (allowed) {
      assert.equal(inserted, frame);
      assert.equal(frame.srcdoc, '<h1>V4</h1>');
      assert.ok(!frame.attrs.sandbox.includes('allow-same-origin'));
      assert.equal(closed, false);
    } else {
      assert.equal(closed,true);
      assert.equal(inserted,undefined);
    }
  }
});
