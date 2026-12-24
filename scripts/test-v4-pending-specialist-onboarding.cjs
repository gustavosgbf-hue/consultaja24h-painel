const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
assert(!html.includes('/mover-especialista'));
assert(html.includes('onclick="vincularMedicoEspecialistaV4('));
const source=html.slice(html.indexOf('async function vincularMedicoEspecialistaV4'),html.indexOf('// - PATCH APLICADO:'));
let admin=false,enabled=false,calls=[],prompts=[],confirmation=false,reloads=0;
const context={isAdminAtual:()=>admin,adminData:[{id:1,especialidade:'psiquiatria',crm:'12345',uf:'MA'}],apiFetch:async(path,options)=>{calls.push({path,options});return path.endsWith('onboarding')?{ok:true,liberado:enabled}:{ok:true};},prompt:()=>prompts.shift(),confirm:()=>confirmation,mostrarToast(){},carregarMedicosPendentes:async()=>reloads++};
vm.runInNewContext(source,context);
(async()=>{
 const btn={disabled:false};
 await context.vincularMedicoEspecialistaV4(1,btn);assert.equal(calls.length,0);
 admin=true;await context.vincularMedicoEspecialistaV4(1,btn);assert.equal(calls.length,1);assert.equal(btn.disabled,false);
 enabled=true;prompts=['psiquiatria','12345','MA','67890'];await context.vincularMedicoEspecialistaV4(1,btn);assert.equal(calls.length,2);
 confirmation=true;prompts=['psiquiatria','12345','MA','67890'];await context.vincularMedicoEspecialistaV4(1,btn);assert.equal(calls.length,4);assert.equal(reloads,1);
 assert.equal(calls[3].path,'/api/admin/medico/1/v4-vincular-especialista');assert.equal(calls[3].options.json.confirmado_cfm,true);assert.equal(calls[3].options.json.contrato_assinado,true);assert.equal(calls[3].options.json.rqe,'67890');assert(!('manter_medico_ativo' in calls[3].options.json));
 console.log('V4 onboarding guard mock tests passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
