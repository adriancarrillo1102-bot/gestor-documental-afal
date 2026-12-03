const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'afal/workspace.html'),'utf8');
for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(m[1].trim())new vm.Script(m[1]);
function extract(name){let start=html.indexOf('function '+name+'(');assert(start>=0,name);if(html.slice(start-6,start)==='async ')start-=6;let end=html.indexOf('\n',start);for(;;){const text=html.slice(start,end);try{new vm.Script(text);return text;}catch{}end=html.indexOf('\n',end+1);assert(end>0,name);}}
function create(saved=[]){
 const state={areaCatalog:[{id:'a',name:'Área',active:true}],functionCatalog:[{id:'f',name:'Función',active:true,areaId:'a'}],roleCatalog:[{id:'r',name:'Puesto',active:true}],personCatalog:[{id:'p',name:'Persona',active:true,roleId:'r'}],catalogAreaFunctionAuthority:[],flows:[{id:'flow_test',matrix:{responsibleRole:'Puesto',responsibleName:'Persona'}}],macros:[{id:'macro',lanes:[{id:'ml',name:'Área',areaId:'a'}]}],processes:[]};
 const inputs={},alerts=[],calls=[];let seq=0;
 const c={ensureFlowMatrixMeta:f=>f.matrix,state,parent:{afalTrialSnapshot:{docs:[]},afalCanEdit:true,afalTrialEdits:saved},document:{querySelectorAll:()=>[]},console,mutableClone:structuredClone,commandEqual:(a,b)=>JSON.stringify(a)===JSON.stringify(b),applyAfalTrialEdits:()=>{},persistStateChange:async()=>{throw Error('Legacy storage used');},snapshotStateForPersistence:()=>structuredClone(state),restoreStateAfterPersistenceFailure:before=>{for(const k of Object.keys(state))delete state[k];Object.assign(state,structuredClone(before));},inputAlert:x=>alerts.push(x),alert:x=>alerts.push(x),setPersist:()=>{},$:id=>inputs[id],uid:kind=>kind+'_'+(++seq),closeModal:()=>{},renderCatalogsView:()=>{},ensureCatalogsFromLegacyLanes:()=>{},normText:x=>String(x||'').trim().toLowerCase(),catalogLabel:x=>x,catalogAtomicNameValid:()=>true,normalizeCatalogEntry:(x,k)=>({...x,...(k==='person'?{roleId:x.roleId||''}:{}),...(k==='function'?{areaId:x.areaId||''}:{})}),catalogIntegrityIssues:()=>[]};
 c.catalogList=k=>state[{area:'areaCatalog',function:'functionCatalog',role:'roleCatalog',person:'personCatalog'}[k]];c.catalogEntry=(k,id)=>c.catalogList(k).find(x=>x.id===id);c.catalogByName=(k,n)=>c.catalogList(k).find(x=>c.normText(x.name)===c.normText(n));
 vm.createContext(c);for(const name of ['propagateCatalogRename','commitCatalogItem','commitNewCatalogRelation','toggleCatalogItem'])vm.runInContext(extract(name),c);
 vm.runInContext(fs.readFileSync(path.join(root,'afal/catalog-storage.js'),'utf8'),c);
 c.parent.afalSaveCatalogs=async(payload,matrix)=>{calls.push({payload:structuredClone(payload),matrix:structuredClone(matrix)});const entry={key:'catalogs',version:1,payload:structuredClone(payload)};c.parent.afalTrialEdits=[entry];};
 return {c,state,inputs,alerts,calls,run:s=>vm.runInContext(s,c)};
}
(async()=>{
 const a=create();a.inputs['#catalogItemName']={value:'Nuevo puesto'};await a.run("commitCatalogItem('role')");assert.equal(a.calls.length,1);assert(a.calls[0].payload.roles.some(x=>x.name==='Nuevo puesto'));
 const reload=create(a.c.parent.afalTrialEdits);reload.run('applyAfalTrialEdits()');assert(reload.state.roleCatalog.some(x=>x.name==='Nuevo puesto'));
 a.inputs['#catalogItemName']={value:'Puesto actualizado'};await a.run("commitCatalogItem('role','r')");assert.equal(a.calls.at(-1).matrix[0].payload.responsibleRole,'Puesto actualizado');assert.equal(a.state.personCatalog[0].roleId,'r');
 await a.run("toggleCatalogItem('role','r')");assert.equal(a.calls.at(-1).payload.roles.find(x=>x.id==='r').active,false);
 const duplicate=create();duplicate.inputs['#matrixNewParent']={value:'Puesto huérfano'};duplicate.inputs['#matrixNewChild']={value:'Persona'};await duplicate.run("commitNewCatalogRelation('rolePerson')");assert.equal(duplicate.state.roleCatalog.length,1);assert.equal(duplicate.calls.length,0);
 const fail=create();fail.c.parent.afalSaveCatalogs=async()=>{throw Error('Conflicto');};fail.inputs['#catalogItemName']={value:'No guardado'};await fail.run("commitCatalogItem('role')");assert.equal(fail.state.roleCatalog.length,1);assert(fail.alerts.some(x=>x.includes('Conflicto')));
 const readonly=create();readonly.c.parent.afalCanEdit=false;readonly.inputs['#catalogItemName']={value:'Bloqueado'};await readonly.run("commitCatalogItem('role')");assert.equal(readonly.calls.length,0);assert.equal(readonly.state.roleCatalog.length,1);
 console.log('PASS: catalog create/reload, rename/reference propagation, activation, duplicate parent protection, rollback and read-only access; all inline scripts parse.');
})().catch(e=>{console.error(e);process.exitCode=1;});
