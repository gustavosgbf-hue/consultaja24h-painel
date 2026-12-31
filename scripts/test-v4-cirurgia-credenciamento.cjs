const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../panel-v4-credenciamento.js'),'utf8');
const handlers={},calls=[],window={},fields={nome:'Dra. Fictícia',trat:'dra',exib:'Dra. Fictícia',email:'teste@example.invalid',esp:'cirurgia-geral',crm:'12345',uf:'MG',rqe:'54321',bio:''};
const v4={window,app:{addEventListener:(type,fn)=>{handlers[type]=fn}},document:{
 addEventListener(){},
 getElementById(id){const name=id.replace('cr-','');if(id==='cr-cfm'||id==='cr-video')return {checked:true};return {value:fields[name]||''}},
 querySelector(sel){return {value:sel.includes('cr-ct')?'externo':'tabela'}}
},admin:true,S:{tab:'cred'},api:async(path,opts)=>{calls.push([path,opts]);return opts?.method==='POST'?{especialista:{...opts.json,id:1}}:{especialistas:[],contrato:null}},
 render(){},toast(){},tocar(){},confirm:()=>true,btn:()=>'',esc:x=>String(x??''),sp:s=>s};
vm.runInNewContext(source,v4);
(async()=>{
 await window.cjCred.carregar();
 await handlers.click({target:{closest:()=>({dataset:{cr:'novo'}})}});
 const html=window.cjCred.admCred();
 assert.match(html,/<option value="cirurgia-geral"[^>]*>Cirurgia Geral<\/option>/);
 const btn={dataset:{cr:'salvar'},disabled:false};
 await handlers.click({target:{closest:()=>btn}});
 const [path,opts]=calls.find(([p,o])=>o?.method==='POST');
 assert.equal(path,'/api/admin/especialistas/v4/credenciamento');
 assert.equal(opts.json.especialidade,'cirurgia-geral');
 assert.equal(opts.json.confirmado_cfm,true);assert.equal(opts.json.concluir,undefined);
 assert.deepEqual([...opts.json.modalidades],['chat','video']);
 assert.equal(btn.disabled,false);
 console.log('Cirurgia Geral V4 editor and payload OK');
})().catch(e=>{console.error(e);process.exitCode=1});
