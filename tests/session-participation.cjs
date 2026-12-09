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
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({executablePath:process.env.EDGE_BINARY||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1600,height:1050}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.frameLocator('iframe').locator('body').waitFor();
  const frame=page.frames().find(f=>f.url().includes('/afal/workspace.html'));
  await frame.waitForFunction(()=>state.flows.length===4);



  const result=await frame.evaluate(()=>{
   state.flows.forEach(f=>{f.matrix.documenterName='Ana';});
   state.flows.find(f=>f.id==='three').matrix.documenterName='Omar';
   state.flows.find(f=>f.id==='three').matrix.status='Inactivo';
   state.projectImplementation.one={...implementationDefault(),sessionsByWave:{'ola 1':{'2026-11-02':'am','2026-11-03':'am','2026-11-04':'am','2099-11-02':'am'}}};
   const people=[{key:stakeholderIdentity('Ana'),name:'Ana'},{key:stakeholderIdentity('Omar'),name:'Omar'}];
   const sessions=[['present','2026-11-02','attended'],['absent','2026-11-03','absent'],['partial','2026-11-04','partial'],['future','2099-11-02','attended']];
   state.projectPlanningSessions['ola 1']=sessions.map(([id,date])=>({id,date,startTime:'09:00',endTime:'13:00',typeId:'type_writing',agendaClosed:true,closedParticipants:people}));
   state.projectWavePlans['ola 1']={wave:'Ola 1',attendance:Object.fromEntries(sessions.map(([id,date,status])=>[id,Object.fromEntries(people.map(p=>[p.key,{name:p.name,status}]))]))};
   state.projectWave='General';
   const evidence=[...personReportSessionParticipation()].map(([key,rows])=>({key,rows}));
   const data=personReportRowsWithParticipation();
   const originalCompute=computePersonReportSessionParticipation;let computations=0;
   computePersonReportSessionParticipation=function(...args){computations++;return originalCompute.apply(this,args)};
   personReportData();const unnecessaryComputations=computations;
   withReportReadCache(()=>{personReportRowsWithParticipation();personReportRowsWithParticipation()});
   const computationsInRender=computations;
   for(const attendance of Object.values(state.projectWavePlans['ola 1'].attendance))for(const p of Object.values(attendance))p.status='absent';
   const refreshed=withReportReadCache(()=>personReportRowsWithParticipation()).every(row=>!row.sessionParticipation.length);
   computePersonReportSessionParticipation=originalCompute;
   return {evidence,data,scope:state.projectWave,unnecessaryComputations,computationsInRender,refreshed};
  });
  assert.equal(result.unnecessaryComputations,0);assert.equal(result.computationsInRender,1);assert(result.refreshed);
  assert.equal(result.scope,'General');
  const one=result.data.find(d=>d.name==='Procedimiento one');assert(one);assert.equal(one.progress,0);
  assert.deepEqual(one.sessionParticipation.map(e=>e.sessionId).sort(),['partial','present']);
  assert(!result.data.some(d=>d.status==='Inactivo'&&d.sessionParticipation?.length));
  assert(!result.evidence.flatMap(e=>e.rows).some(e=>e.name==='Omar'||e.sessionId==='future'||e.sessionId==='absent'));
  const start=html.indexOf('const personReportTemplate='),end=html.indexOf('\nfunction personReportSessionParticipation',start),context={};vm.createContext(context);vm.runInContext(html.slice(start,end)+';this.template=personReportTemplate',context);
  const report=context.template,logic=report.slice(report.indexOf('const participationByPerson=new Map();'),report.indexOf('function participationLabel(name)'));
  const scope={data:[...result.data,{id:'inactive-test',status:'Inactivo',sessionParticipation:[{name:'Omar',wave:'Ola 1'}]}],normalizeName:s=>s.toLowerCase(),$:()=>({value:scope.wave}),wave:'Todas las olas',Set,Map};vm.createContext(scope);vm.runInContext(logic,scope);
  assert.equal(vm.runInContext('participationCount("Ana")',scope),1);assert.equal(vm.runInContext('participationCount("Omar")',scope),0);
  scope.wave='Ola 5';assert.equal(vm.runInContext('participationCount("Ana")',scope),0);
  assert.deepEqual(errors,[]);console.log('PASS: recorded attendance/partial only, no future/absent/inactive credit, zero-progress attendance, procedure deduplication and wave scope');
 }finally{await browser.close();server.close()}
})().catch(error=>{console.error(error);server.close();process.exitCode=1});
