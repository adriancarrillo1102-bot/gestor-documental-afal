// Isolated browser regression test. No production accounts, data or network writes.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),vm=require('node:vm');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'C:/Users/afigueroa/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'afal/workspace.html'),'utf8');
for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(match[1].trim())new vm.Script(match[1]);
const flow=(id,wave)=>({id,name:'Procedimiento '+id,architectureRow:true,macroId:'macro',processId:'process',laneId:'lane',sources:[],matrix:{macroOriginal:'Macro',macroFinal:'Macro',processOriginal:'Proceso',processFinal:'Proceso',procedureOriginal:'Procedimiento '+id,procedureFinal:'Procedimiento '+id,procedureNumber:'TEST-'+id,implementationWave:wave,status:'No Iniciado',completedDate:''}});
const values=[flow('one','Ola 1'),flow('two','Ola 1'),flow('three','Ola 3'),flow('four','Ola 3')];
const snapshot={docs:[...values.map(value=>({_docId:'flow_'+value.id,entityType:'flow',value})),{_docId:'macro_macro',entityType:'macro',value:{id:'macro',name:'Macro',lanes:[{id:'mlane',name:'Carril'}]}},{_docId:'process_process',entityType:'process',value:{id:'process',macroId:'macro',name:'Proceso',lanes:[{id:'lane',name:'Carril'}]}},{_docId:'settings_project',entityType:'settings',value:{prework:Object.fromEntries(['one','two','three'].map(id=>[id,{flowAdjustmentStatus:'completed'}])),implementation:{one:{completedDate:'2026-11-10',sections:{cover:'Validado'}}}}}]};
const reference=process.env.ORIGINAL_2025_DATA?JSON.parse(fs.readFileSync(process.env.ORIGINAL_2025_DATA,'utf8')):{filename:'Referencia de prueba.xlsx',sha256:'ad38234d38a326ebfa9f589f971bd676baec9fda27537257e18486cef8533ec5',workbook:{format:'afal-original-architecture-2025-v1',sheetName:'Prueba',columns:Array.from({length:16},(_,i)=>({letter:String.fromCharCode(65+i),label:'Columna '+i,width:180,hidden:[0,5,12,13,15].includes(i),style:'0'})),rows:Array.from({length:655},(_,i)=>({sourceRow:i+5,values:Array.from({length:16},(_,j)=>j===0?'Macro '+i:j===10?i%2?'UNIFICADO':'#N/A':j===8?'Procedimiento '+i:'Valor '+i+' '+j),styles:Array(16).fill('0')})),styles:{'0':{}}}};
const server=http.createServer((req,res)=>{
 const file=req.url.split('?')[0];
 if(file.startsWith('/afal/')||file.startsWith('/vendor/')){const target=path.join(root,file);if(fs.existsSync(target)){res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html; charset=utf-8');return res.end(fs.readFileSync(target));}res.writeHead(404);return res.end();}
 res.setHeader('Content-Type','text/html; charset=utf-8');
 res.end(`<script>window.referencePayload=${JSON.stringify(reference).replace(/</g,'\\u003c')};window.afalTrialSnapshot=${JSON.stringify(snapshot)};window.afalTrialEdits=[];window.afalCanEdit=true;window.afalProcedureHistory=[];window.referenceReads=0;window.afalReadOriginalArchitecture2025=async file=>{window.referenceReads++;return file?{filename:window.referencePayload.filename,sha256:window.referencePayload.sha256,base64:window.referencePayload.xlsx}:window.referencePayload;};window.savedChanges=[];window.failWrites=false;window.afalTrialCommit=async changes=>{if(window.failWrites)throw Error('Prueba de fallo de guardado');for(const c of changes){window.savedChanges.push(c);const old=window.afalTrialEdits.find(e=>e.key===c.key);if(old)old.payload={...old.payload,...c.payload};else window.afalTrialEdits.push({...c,version:1})}};</script><iframe src="/afal/workspace.html" style="width:100%;height:950px;border:0"></iframe>`);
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



  assert.equal(await page.evaluate(()=>window.referenceReads),0,'reference must not be fetched on startup');
  const before=await frame.evaluate(()=>{state.view='bank';renderBankView();return JSON.stringify(state.flows)});
  await frame.getByRole('button',{name:'Arquitectura original versión 2025',exact:true}).click();await frame.locator('#original2025Search').waitFor();
  assert.equal(await page.evaluate(()=>window.referenceReads),1);assert.equal(await frame.locator('.original2025Table tbody tr').count(),100);assert.equal(await frame.locator('.original2025Table thead th').count(),12);
  assert.deepEqual(await frame.evaluate(()=>original2025.data.workbook),reference.workbook,'all source values, styles, columns and order remain unchanged');
  const sample=String(reference.workbook.rows[0].values[8]);await frame.locator('#original2025Search').fill(sample);await page.waitForTimeout(250);const filtered=await frame.evaluate(()=>original2025FilteredRows().length);assert(filtered>0&&filtered<=655);
  await frame.getByRole('button',{name:/Limpiar filtros/}).click();
  await frame.getByRole('button',{name:/Columnas \(/}).click();await frame.locator('[data-original-column="0"]').check();await frame.getByRole('button',{name:'Aplicar',exact:true}).click();assert.equal(await frame.locator('.original2025Table thead th').count(),13);
  const label=reference.workbook.columns[10].label;await frame.getByRole('button',{name:'Filtrar '+label,exact:true}).click();await frame.getByRole('button',{name:'Ninguno',exact:true}).click();await frame.getByRole('button',{name:'Aplicar',exact:true}).click();assert.match(await frame.locator('.original2025Table tbody').textContent(),/Sin coincidencias/);
  await frame.getByRole('button',{name:/Limpiar filtros/}).click();await frame.getByRole('button',{name:'Siguiente',exact:true}).click();assert.equal(await frame.locator('.original2025Table tbody tr th').first().textContent(),'105');
  await frame.getByRole('button',{name:'Anterior',exact:true}).click();await frame.locator('.original2025Shell').screenshot({path:'tmp/original-2025-preview.png'});
  if(reference.xlsx){const downloadEvent=page.waitForEvent('download');await frame.locator('#original2025Download').click();const download=await downloadEvent;const target=require('path').join(require('os').tmpdir(),'verified-original-2025.xlsx');await download.saveAs(target);assert.equal(require('crypto').createHash('sha256').update(fs.readFileSync(target)).digest('hex'),reference.sha256);}
  await frame.getByRole('button',{name:'Matriz vigente',exact:true}).click();await frame.getByRole('button',{name:'Arquitectura original versión 2025',exact:true}).click();assert.equal(await page.evaluate(()=>window.referenceReads),reference.xlsx?2:1,'reopening uses existing reference; only an explicit download adds a read');
  assert.equal(await frame.evaluate(()=>JSON.stringify(state.flows)),before);assert.deepEqual(await page.evaluate(()=>window.savedChanges),[]);assert.equal(await frame.locator('.original2025Table input, .original2025Table select, [data-arch-edit-save]').count(),0);assert.deepEqual(errors,[]);
  console.log('PASS: lazy private reference, exact source data, hidden columns, search/filter/pagination, readonly isolation and original-file checksum');
 }finally{await browser.close();server.close()}
})().catch(error=>{console.error(error);server.close();process.exitCode=1});
