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


  const result=await frame.evaluate(async()=>{
   state.view='project';state.projectSection='planning';state.projectPlanningTab='wave';state.projectWave='Ola 3';
   const old=normalizeStakeholderCalendar({kickoffDate:'2026-12-01'}),next=normalizeStakeholderCalendar({kickoffDate:'2026-12-07',weekDays:{1:5},holidays:{'2026-12-09':{reason:'Prueba'}}});
   projectWavePlan().calendar=old;
   stakeholderWaveStore().participants.test=normalizeStakeholderData({scheduledHours:{'2026-12-01':4,'2026-12-10':3},comments:'Conservar'});
   parent.failWrites=true;
   const failed=await applyStakeholderCalendarConfig(old,next,['2026-12-01']);
   const rolledBack=stakeholderCalendar().kickoffDate===old.kickoffDate&&readStakeholderData('test').scheduledHours['2026-12-01']===4;
   parent.failWrites=false;
   const saved=await applyStakeholderCalendarConfig(old,next,['2026-12-01']);
   const changes=parent.savedChanges.map(c=>c.key);
   state.projectWavePlans={};state.projectStakeholders={};applyAfalTrialEdits();
   return {failed,rolledBack,saved,changes,calendar:stakeholderCalendar(),hours:readStakeholderData('test').scheduledHours};
  });
  assert.equal(result.failed,false);assert(result.rolledBack);assert(result.saved);
  assert(result.changes.includes('calendar-config:ola 3'));assert(result.changes.some(k=>k.startsWith('stakeholder:')));
  assert.equal(result.calendar.kickoffDate,'2026-12-07');assert.equal(result.calendar.weekDays[1],5);assert.equal(result.calendar.holidays['2026-12-09'].reason,'Prueba');
  assert.deepEqual(result.hours,{'2026-12-10':3});assert.deepEqual(errors,[]);
  console.log('PASS: calendar save, shared edits reload, holidays, week lengths, atomic hours removal and failed-save preservation');
 }finally{await browser.close();server.close()}
})().catch(error=>{console.error(error);server.close();process.exitCode=1});
