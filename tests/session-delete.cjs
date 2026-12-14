// Isolated browser regression test. No production accounts, data or network writes.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),vm=require('node:vm');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'C:/Users/afigueroa/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'afal/workspace.html'),'utf8');
for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(match[1].trim())new vm.Script(match[1]);
const flow=(id,wave)=>({id,name:'Procedimiento '+id,architectureRow:true,macroId:'macro',processId:'process',laneId:'lane',sources:[],matrix:{macroOriginal:'Macro',macroFinal:'Macro',processOriginal:'Proceso',processFinal:'Proceso',procedureOriginal:'Procedimiento '+id,procedureFinal:'Procedimiento '+id,procedureNumber:'TEST-'+id,implementationWave:wave,status:'No Iniciado',completedDate:''}});
const values=[flow('one','Ola 1'),flow('two','Ola 1'),flow('three','Ola 3'),flow('four','Ola 3')];
const snapshot={docs:[...values.map(value=>({_docId:'flow_'+value.id,entityType:'flow',value})),{_docId:'macro_macro',entityType:'macro',value:{id:'macro',name:'Macro',lanes:[{id:'mlane',name:'Carril'}]}},{_docId:'process_process',entityType:'process',value:{id:'process',macroId:'macro',name:'Proceso',lanes:[{id:'lane',name:'Carril'}]}},{_docId:'settings_project',entityType:'settings',value:{prework:Object.fromEntries(['one','two','three'].map(id=>[id,{flowAdjustmentStatus:'completed'}])),implementation:{one:{completedDate:'2026-11-10',sections:{cover:'Validado'}}}}}]};
const server=http.createServer((req,res)=>{
 const file=req.url.split('?')[0];
 if(file.startsWith('/afal/')||file.startsWith('/vendor/')){const target=path.join(root,file);if(fs.existsSync(target)){res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':'text/html; charset=utf-8');return res.end(fs.readFileSync(target));}res.writeHead(404);return res.end();}
 res.setHeader('Content-Type','text/html; charset=utf-8');
 res.end(`<script>window.afalTrialSnapshot=${JSON.stringify(snapshot)};window.afalTrialEdits=[];window.afalCanEdit=true;window.afalProcedureHistory=[];window.savedChanges=[];window.failWrites=false;window.afalTrialCommit=async changes=>{if(window.failWrites)throw Error('Prueba de fallo de guardado');for(const c of changes){window.savedChanges.push(c);const old=window.afalTrialEdits.find(e=>e.key===c.key);if(old)old.payload={...old.payload,...c.payload};else window.afalTrialEdits.push({...c,version:1})}};</script><iframe src="/afal/workspace.html" style="width:100%;height:950px;border:0"></iframe>`);
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.EDGE_BINARY||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 try{const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());await page.goto('http://127.0.0.1:'+server.address().port);const frame=page.frames().find(f=>f.url().includes('/afal/workspace.html'));await frame.waitForFunction(()=>state.flows.length===4);
 const result=await frame.evaluate(async()=>{
  state.projectWave='Ola 4';state.view='project';state.projectSection='planning';state.projectPlanningTab='wave';
  const a={id:'delete-me',date:'2027-01-04',title:'Prueba',startTime:'09:00',endTime:'10:00',agendaClosed:true,agenda:{keep:'Dato'}},b={...a,id:'keep-me'};
  state.projectPlanningSessions={'ola 4':[a,b],'ola 3':[{...a,id:'other-wave'}]};state.projectStakeholders={'ola 4':{participants:{test:{scheduledHours:{'2027-01-04':4}}}}};const hours=JSON.stringify(state.projectStakeholders);
  saveMeta=async()=>{throw Error('No debe usarse el guardado antiguo')};const originalCommit=parent.afalTrialCommit;
  parent.failWrites=true;const failed=await deleteProjectSession('delete-me');const intact=JSON.stringify(state.projectPlanningSessions['ola 4'])===JSON.stringify([a,b]);parent.failWrites=false;
  parent.afalCanEdit=false;const denied=await deleteProjectSession('delete-me');parent.afalCanEdit=true;
  let release;parent.afalTrialCommit=async changes=>{await new Promise(r=>release=r);return originalCommit(changes)};
  const pending=deleteProjectSession('delete-me');const duplicate=await deleteProjectSession('delete-me');const retainedWhileSaving=state.projectPlanningSessions['ola 4'].length===2;release();const saved=await pending;parent.afalTrialCommit=originalCommit;
  const remaining=mutableClone(state.projectPlanningSessions);state.projectPlanningSessions={};applyAfalTrialEdits();const reloaded=mutableClone(state.projectPlanningSessions['ola 4']);const changes=mutableClone(parent.savedChanges);
  state.projectPlanningSessions['ola 4']=[b];const last=await deleteProjectSession('keep-me');
  return{failed,intact,denied,duplicate,retainedWhileSaving,saved,remaining,reloaded,changes,last,empty:state.projectPlanningSessions['ola 4'].length,hoursUnchanged:hours===JSON.stringify(state.projectStakeholders)};
 });
 assert.equal(result.failed,false);assert(result.intact);assert.equal(result.denied,false);assert.equal(result.duplicate,false);assert(result.retainedWhileSaving);assert(result.saved);assert.deepEqual(result.remaining['ola 4'].map(s=>s.id),['keep-me']);assert.deepEqual(result.remaining['ola 3'].map(s=>s.id),['other-wave']);assert.deepEqual(result.reloaded.map(s=>s.id),['keep-me']);assert.equal(result.changes.length,1);assert.equal(result.changes[0].key,'calendar-sessions:ola 4');assert(result.last);assert.equal(result.empty,0);assert(result.hoursUnchanged);assert.deepEqual(errors,[]);console.log('PASS: shared session deletion, failure preservation, readonly guard, duplicate prevention, reload, last session and other-wave/hour isolation');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
