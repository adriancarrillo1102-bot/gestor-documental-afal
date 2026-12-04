const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'C:/Users/afigueroa/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const JSZip=require('../vendor/jszip.min.js');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{const file=path.join(root,new URL(req.url,'http://localhost').pathname);if(fs.existsSync(file)&&fs.statSync(file).isFile()){res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html; charset=utf-8');res.end(fs.readFileSync(file));}else{res.writeHead(404);res.end();}});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.EDGE_BINARY||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 try{
  const page=await browser.newPage({acceptDownloads:true});
  await page.goto('http://127.0.0.1:'+server.address().port+'/prueba-pdf.html');
  const result=await page.evaluate(async()=>{
   const {exportFolders,exportFile,procedureExportPlan,createProcedureZip,safeName}=await import('/procedure-export.js');
   const {procedureLoadDetails}=await import('/load-state.js');
   await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='/vendor/jszip.min.js';s.onload=resolve;s.onerror=reject;document.head.append(s)});
   const check=(yes,label)=>{if(!yes)throw Error(label)};
   const bytes=new TextEncoder().encode('Contenido editable de prueba áéíóú');
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
   const file=(id,name,date='2026-12-01')=>({id,name,state:'ready',version:'1',created_at:date,storage_path:id,size:bytes.length,sha256:hash});
   const excel=file('excel','Procedimiento.xlsx'),p={id:'p',type:'PRO',code:'PRO001',files:[excel]},pair={source_id:'excel',version:'1',storage_path:`p/excel/${hash}.pdf`};
   const related=['FOR','MAN','DDS','EXT','FDP','FOR'].map((type,i)=>({id:'d'+i,type,code:type+i,files:[file('f'+i,'Documento '+i+(i===3?'.pdf':'.docx'))]}));
   related[0].files.push(file('newPdf','Copia.pdf','2026-12-04'));related[1].files.push(file('old','Antiguo.docx','2025-01-01'));
   check(exportFile(related[0]).id==='f0','Editable preferred over newer PDF');
   check(exportFile(related[1]).id==='f1','Newest editable');
   let progress=procedureLoadDetails(p,related,[pair]);check(progress.percent===100&&progress.loaded===7,'7/7 = 100%');
   const partial=structuredClone(related);partial[0].files=[];progress=procedureLoadDetails(p,partial,[pair]);check(progress.percent===86&&progress.loaded===6,'6/7 = 86%');
   check(procedureLoadDetails(p,related,[]).percent===86,'PRO without final PDF incomplete');
   check(procedureLoadDetails({...p,files:[]},[],[]).percent===0,'Empty = 0%');
   let blocked=false;try{procedureExportPlan(p,partial,[pair])}catch{blocked=true}check(blocked,'Partial export blocked');
   const plan=procedureExportPlan(p,related,[pair]);check(plan.entries.length===7,'One file per document');
   check(plan.entries.find(e=>e.document.type==='EXT').file.name.endsWith('.pdf'),'PDF only fallback');
   check(safeName('../../bad/name').includes('/')===false,'Safe paths');
   const duplicate=structuredClone(related);duplicate[5].code=duplicate[0].code;duplicate[5].files=[{...duplicate[0].files[0],id:'dup'}];const duplicatePlan=procedureExportPlan(p,duplicate,[pair]);check(new Set(duplicatePlan.entries.map(e=>e.path.toLowerCase())).size===7,'Duplicate names preserved');
   const updates=[],blob=await createProcedureZip(plan,{download:async()=>new Blob([bytes]),onProgress:text=>updates.push(text)});
   const zip=await JSZip.loadAsync(await blob.arrayBuffer());
   for(const folder of exportFolders)check(zip.files[folder+'/']?.dir,'Folder '+folder);
   for(const entry of plan.entries)check(await zip.file(entry.path).async('string')===new TextDecoder().decode(bytes),'ZIP payload intact');
   for(const download of [async()=>{throw Error('Sin permiso')},async()=>new Blob(['bad']),async()=>new Blob([new Uint8Array(bytes.length)])]){let failed=false;try{await createProcedureZip(plan,{download})}catch{failed=true}check(failed,'Network/size/hash errors block ZIP');}
   check(updates.some(x=>x.includes('Comprimiendo')),'Progress reported');
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=plan.name;a.id='testDownload';a.textContent='Descargar';document.body.append(a);
   return {name:plan.name,paths:Object.keys(zip.files),count:plan.entries.length};
  });
  const downloadEvent=page.waitForEvent('download');await page.locator('#testDownload').click();const download=await downloadEvent;
  assert.equal(download.suggestedFilename(),result.name);const zip=await JSZip.loadAsync(fs.readFileSync(await download.path()));assert.equal(Object.values(zip.files).filter(f=>!f.dir).length,7);
  const app=await browser.newPage({acceptDownloads:true}),errors=[];app.on('pageerror',e=>errors.push(e.message));
  await app.route('**/vendor/supabase.js',route=>route.fulfill({contentType:'application/javascript',body:`
   const content='Documento de prueba',base={state:'ready',version:'1',size:content.length,created_at:'2026-12-04'};
   const p={id:'p',code:'PRO001',name:'Procedimiento de prueba',type:'PRO',macro:'TEST',meta:{owner:'Responsable',wave:'1',version:'1'}};
   const child={id:'d',code:'FOR001',name:'Formato de prueba',type:'FOR',macro:'TEST',meta:{owner:'Responsable',wave:'1',procedureIds:['p']}};
   window.fixture={partial:false,files:[{...base,id:'excel',document_id:'p',name:'Procedimiento.xlsx',sha256:'abc',storage_path:'excel'},{...base,id:'form',document_id:'d',name:'Formato.docx',storage_path:'form'}]};
   const rows=table=>({gd_documents:[p,child],gd_files:fixture.files.filter(f=>!fixture.partial||f.id!=='form'),gd_macros:[{id:'TEST',name:'Macroproceso de prueba'}],gd_types:[{id:'PRO',name:'Procedimiento'},{id:'FOR',name:'Formato'}],gd_pdf_consultations:[{source_id:'excel',version:'1',storage_path:'p/excel/abc.pdf'}],gd_responsibles:[]}[table]||[]);
   window.supabase={createClient:()=>({rpc:async()=>({data:true}),from:table=>{const q={select:()=>q,is:()=>q,order:()=>q,eq:()=>q,range:async()=>({data:rows(table)}),single:async()=>({data:{role:'admin',is_general:true}})};return q},auth:{getUser:async()=>({data:{user:{email:'fixture@example.test'}}})},storage:{from:()=>({download:async()=>({data:new Blob([content])})})}})};
  `}));
  await app.goto('http://127.0.0.1:'+server.address().port+'/index.html');
  await app.locator('#proceduresTab').click();
  await app.locator('#procedureInventoryRows').getByText('100%',{exact:true}).waitFor();
  await app.locator('#procedureInventoryRows [data-proc]').first().click();
  const button=app.locator('[data-download-procedure]');await button.waitFor();assert(await button.isEnabled());
  const appDownloadEvent=app.waitForEvent('download');await button.click();const appDownload=await appDownloadEvent;
  const appZip=await JSZip.loadAsync(fs.readFileSync(await appDownload.path()));assert(appZip.file('1_Procedimiento/PRO001_Procedimiento.xlsx'));assert(appZip.file('2_Formatos_controlados/FOR001_Formato.docx'));
  await app.evaluate(()=>{fixture.partial=true;document.getElementById('refreshPreview').click()});
  await app.locator('#procedureData').getByText('50%',{exact:true}).waitFor();assert(await button.isDisabled());
  assert.deepEqual(errors,[]);
  console.log('PASS: browser ZIP generation and download; 5 folders; 7 intact files; editable priority; latest version; PDF fallback; 100%/86%/0%; partial blocked; safe paths; duplicate names; network, size and hash failures.');
  console.log('PASS: actual platform inventory and detail show 100%; ZIP button downloads editable files; refresh to 50% disables download; no uncaught browser errors.');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
