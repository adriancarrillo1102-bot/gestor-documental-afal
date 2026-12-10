// Isolated browser regression test. No production accounts, data or network writes.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),vm=require('node:vm');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'C:/Users/afigueroa/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'afal/workspace.html'),'utf8');
const entrySource=fs.readFileSync(path.join(root,'afal/index.html'),'utf8'),loaderSource=fs.readFileSync(path.join(root,'afal/trial.js'),'utf8');
const loaderVersion=entrySource.match(/src="trial\.js\?v=([^"<]+)"/)?.[1],workspaceVersion=loaderSource.match(/frame\.src='workspace\.html\?v=([^']+)'/)?.[1];
assert(loaderVersion&&workspaceVersion,'version both the entry module and the workspace');assert.equal(loaderVersion,workspaceVersion,'entry must request the same release as the corrected workspace, bypassing cached loaders');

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
   parent.afalCurrentUser={id:'architecture-save-test'};localStorage.removeItem(architectureDraftStorageKey());
   const template=mutableClone(state.flows[0]);state.flows=Array.from({length:16},(_,i)=>({...mutableClone(template),id:'save-'+i,name:'Procedure '+i,matrix:{...mutableClone(template.matrix),procedureOriginal:'Procedure '+i,procedureNumber:'SAVE-'+i,procedureFinal:'Procedure '+i,status:'No iniciado',implementationWave:'Ola 1'}}));
   state.roleCatalog=[{id:'role-test',name:'Test role',active:true}];state.personCatalog=[{id:'person-test',name:'Test person',roleId:'role-test',active:true}];
   state.view='bank';poolSorts.architecture={key:'status',direction:'asc'};pool9BeginUnlocked();
   for(let i=0;i<11;i++){architectureMatrixSetDraft('save-'+i,'implementationWave','Ola 5');if(i<7)architectureMatrixSetAssignment('save-'+i,'documenterName','Test person')}
   const counts=architectureMatrixSyncCounts();const stored=JSON.parse(localStorage.getItem(architectureDraftStorageKey()));
   let unitReads=0;const originalUnits=implementationDocumentUnits;implementationDocumentUnits=function(){unitReads++;throw Error('Repeated tracking calculation while editing')};
   requestSaveArchitectureMatrix();const confirmation=document.querySelector('#modal h3')?.textContent;implementationDocumentUnits=originalUnits;
   const unchanged=state.flows.every(f=>f.matrix.implementationWave==='Ola 1');
   state.bankEdit=null;closeModal();pool9BeginUnlocked();const recovered=architectureMatrixSyncCounts();
   parent.failWrites=true;await commitArchitectureMatrixEdit();const failedPreserved=architectureMatrixEditActive()&&!!localStorage.getItem(architectureDraftStorageKey());
   parent.failWrites=false;await commitArchitectureMatrixEdit();
   const saved=!architectureMatrixEditActive()&&!localStorage.getItem(architectureDraftStorageKey())&&state.flows.slice(0,11).every(f=>f.matrix.implementationWave==='Ola 5');
   return {counts,stored:stored.fields.length,unitReads,confirmation,unchanged,recovered,failedPreserved,saved};
  });
  assert.deepEqual(result.counts,{rows:11,cells:25});assert.equal(result.stored,25);assert.equal(result.unitReads,0);assert.equal(result.confirmation,'Confirmar cambios de Arquitectura');assert(result.unchanged);assert.deepEqual(result.recovered,{rows:11,cells:25});assert(result.failedPreserved);assert(result.saved);assert.deepEqual(errors,[]);
  console.log('PASS: 11 procedures/25 fields, status-sorted save without tracking rebuilds, private draft recovery, failed-save retention and successful atomic commit');
 }finally{await browser.close();server.close()}
})().catch(error=>{console.error(error);server.close();process.exitCode=1});
