// Catalog changes use Supabase; the immutable imported workspace remains the baseline.
const AFAL_CATALOG_FIELDS={areas:'areaCatalog',functions:'functionCatalog',roles:'roleCatalog',persons:'personCatalog',areaFunctionAuthority:'catalogAreaFunctionAuthority'};
function catalogStorageValue(source=state){return Object.fromEntries(Object.entries(AFAL_CATALOG_FIELDS).map(([key,field])=>[key,mutableClone(source[field]||[])]));}
function applyCatalogStorage(payload){
 for(const [key,field] of Object.entries(AFAL_CATALOG_FIELDS))if(Array.isArray(payload[key]))state[field]=mutableClone(payload[key]);
 for(const [key,collection] of [['macroReferences',state.macros],['processReferences',state.processes]])for(const item of payload[key]||[]){const entity=collection.find(x=>x.id===item.id);if(!entity)continue;for(const patch of item.lanes){const lane=entity.lanes?.find(x=>x.id===patch.id);if(lane)Object.assign(lane,mutableClone(patch));}}
}
const loadEditsBeforeCatalogStorage=applyAfalTrialEdits;
applyAfalTrialEdits=function(){const saved=(parent.afalTrialEdits||[]).find(e=>e.key==='catalogs');if(saved)applyCatalogStorage(saved.payload);return loadEditsBeforeCatalogStorage();};
function catalogLaneChanges(before,field){
 const keys=['name','catalogId',field==='macros'?'areaId':'functionId'];
 return state[field].map(item=>{const old=before[field].find(x=>x.id===item.id);return {id:item.id,lanes:(item.lanes||[]).flatMap(lane=>{const prev=old?.lanes?.find(x=>x.id===lane.id);if(!prev)return [];const patch={id:lane.id};for(const key of keys)if(!commandEqual(lane[key],prev[key]))patch[key]=lane[key]??null;return Object.keys(patch).length>1?[patch]:[];})};}).filter(x=>x.lanes.length);
}
let catalogStorageBusy=false;
const persistBeforeCatalogStorage=persistStateChange;
persistStateChange=async function(before,message){
 if(!parent.afalTrialSnapshot||commandEqual(catalogStorageValue(before),catalogStorageValue()))return persistBeforeCatalogStorage(before,message);
 if(catalogStorageBusy){restoreStateAfterPersistenceFailure(before);inputAlert('Hay un guardado de catálogo en curso. Espera a que termine.');return false;}
 catalogStorageBusy=true;
 const controls=[...document.querySelectorAll('#view button,#modal button')].map(button=>[button,button.disabled]);controls.forEach(([button])=>button.disabled=true);
 try{
  if(parent.afalCanEdit===false)throw Error('Tu cuenta tiene acceso de sólo consulta.');
  const issues=catalogIntegrityIssues();if(issues.length)throw Error(issues.slice(0,5).join('\n'));
  const fields=['responsibleRole','responsibleName','documenterRole','documenterName','companionDocumenterRole','companionDocumenterName'];
  const matrixChanges=state.flows.flatMap(flow=>{const old=before.flows.find(x=>x.id===flow.id);if(!old)return [];const payload={};for(const key of fields)if(!commandEqual(flow.matrix?.[key],old.matrix?.[key]))payload[key]=String(flow.matrix?.[key]||'');return Object.keys(payload).length?[{key:'matrix:'+flow.id,payload}]:[];});
  if(typeof parent.afalSaveCatalogs!=='function')throw Error('Recarga la página para habilitar el guardado del catálogo.');
  setPersist('Guardando catálogo…');
  await parent.afalSaveCatalogs({...catalogStorageValue(),macroReferences:catalogLaneChanges(before,'macros'),processReferences:catalogLaneChanges(before,'processes')},matrixChanges);
  setPersist('Catálogo guardado');return true;
 }catch(error){restoreStateAfterPersistenceFailure(before);setPersist('Catálogo no guardado');inputAlert((message||'No se pudo guardar el catálogo.')+' '+error.message);return false;}
 finally{catalogStorageBusy=false;controls.forEach(([button,disabled])=>{if(button.isConnected)button.disabled=disabled;});}
};
