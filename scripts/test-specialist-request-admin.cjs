const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {setTimeout:wait}=require('node:timers/promises');
let observer,owner=false,token='synthetic',authenticated=false,patches=[],calls=[];
const rows=[{id:'test-1',especialidade:'psiquiatria',modalidade:'chat',nome:'<img src=x onerror=alert(1)>',contato:'11999999999',preferencia:'Manhã',status:'pendente',created_at:'2026-12-23T19:00:00Z',notificacao_status:'enviada'}];
class Elem{
 constructor(tag){this.tagName=tag;this.children=[];this.style={};this.events={};this.classSet=new Set();this._text='';this.classList={contains:c=>this.classSet.has(c),add:c=>this.classSet.add(c),remove:c=>this.classSet.delete(c)};}
 set textContent(t){this._text=String(t);this.children=[];}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
 append(...kids){for(const k of kids){k.parentNode=this;this.children.push(k);}}
 insertBefore(k,before){k.parentNode=this;this.children.splice(this.children.indexOf(before),0,k);}
 replaceChildren(){this.children=[];this._text='';}
 setAttribute(){}
 addEventListener(type,cb){this.events[type]=cb;}
 querySelectorAll(tag){return this.children.flatMap(c=>[...(c.tagName===tag?[c]:[]),...c.querySelectorAll(tag)]);}
 set innerHTML(_){throw Error('Unsafe DOM insertion');}
}
const body=new Elem('body'),sidebar=new Elem('aside'),hist=new Elem('div');hist.id='admin-hist-tab-btn';sidebar.append(hist);body.append(sidebar);
const document={body,readyState:'complete',createElement:t=>new Elem(t),getElementById:id=>[body,...body.querySelectorAll('div'),...body.querySelectorAll('button')].find(e=>e.id===id),addEventListener(){}};
const location={hash:'#solicitacoes-especialistas',pathname:'/',search:''};
const ctx={document,location,history:{replaceState(){location.hash='';}},MutationObserver:class{constructor(f){observer=f;}observe(){}},API:'https://synthetic.invalid',isAdminAtual:()=>owner,getToken:()=>token,sessionStorage:{getItem:()=>''},window:{addEventListener(){},confirm:()=>true,alert:()=>{throw Error('Unexpected error');}},fetch:async(url,opts)=>{
 calls.push([url,opts]);assert.equal(owner,true);assert.equal(authenticated,true);assert.equal(opts.headers.Authorization,'Bearer synthetic');
 if(opts.method==='PATCH'){patches.push(JSON.parse(opts.body));rows[0].status=patches.at(-1).status;}
 return {ok:true,json:async()=>({ok:true,solicitacoes:rows.filter(r=>r.status!=='encerrada')})};
}};
vm.runInNewContext(fs.readFileSync(require.resolve('../panel-solicitacoes-especialistas.js'),'utf8'),ctx);
const launch=document.getElementById('cj-sol-launch');
assert.equal(launch.style.display,'none');assert.equal(calls.length,0);
(async()=>{
 authenticated=true;body.classList.add('app-autenticado');observer();await wait(5);assert.equal(calls.length,0);
 owner=true;observer();await wait(5);assert.equal(calls.length,2);assert(calls.some(([u])=>u.endsWith('/v4/ofertas')));assert.equal(launch.style.display,'flex');
 const modal=document.getElementById('solicitacoes-especialistas');assert(modal.classList.contains('open'));assert(modal.textContent.includes(rows[0].nome));assert.equal(modal.querySelectorAll('img').length,0);
 const find=text=>modal.querySelectorAll('button').find(b=>b.textContent===text);
 await find('Marcar em contato').events.click();await wait(5);assert.equal(patches[0].status,'em_contato');assert(find('Voltar a pendente'));
 await find('Encerrar').events.click();await wait(5);assert.equal(patches[1].status,'encerrada');assert(modal.textContent.includes('Nenhuma solicitação'));
 owner=false;authenticated=false;body.classList.remove('app-autenticado');observer();assert.equal(launch.style.display,'none');assert.equal(modal.classList.contains('open'),false);assert(!modal.textContent.includes(rows[0].nome));const n=calls.length;launch.events.click();await wait(5);assert.equal(calls.length,n);
 console.log('Admin request mock tests passed: unauthorized hidden, authenticated deeplink, text-only rendering, status updates, logout cleanup.');
})().catch(e=>{console.error(e);process.exitCode=1;});
