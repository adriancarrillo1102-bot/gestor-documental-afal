// Private, local recovery copy. Shared changes still require explicit confirmation.
function architectureDraftStorageKey(){const id=parent.afalCurrentUser?.id;return id?'afal-architecture-draft-v1:'+location.pathname+':'+id:null;}
function clearArchitectureDraftCopy(){try{const key=architectureDraftStorageKey();if(key)localStorage.removeItem(key);}catch(error){console.warn('No se pudo retirar la copia local del borrador',error);}}
function saveArchitectureDraftCopy(){
 if(!architectureMatrixEditActive())return;
 const key=architectureDraftStorageKey();if(!key)return;
 const fields=[];
 for(const [id,draft] of Object.entries(state.bankEdit.draft||{})){
  const original=state.bankEdit.original[id];if(!original)continue;
  for(const field of ARCH_MATRIX_EDITABLE_KEYS){
   if(['leaderRole','leaderName'].includes(field))continue;
   const before=String(original[field]??''),value=String(draft[field]??'');
   if(before!==value)fields.push({id,field,before,value});
  }
 }
 try{if(fields.length)localStorage.setItem(key,JSON.stringify({format:1,at:new Date().toISOString(),fields}));else clearArchitectureDraftCopy();}
 catch(error){setPersist('Borrador sólo en esta pestaña · no se pudo crear copia local');}
}
function restoreArchitectureDraftCopy(){
 const key=architectureDraftStorageKey();if(!key)return;
 let saved;try{saved=JSON.parse(localStorage.getItem(key)||'null');}catch{return;}
 if(saved?.format!==1||!Array.isArray(saved.fields))return;
 let restored=0,conflicts=0;
 for(const item of saved.fields){
  if(!ARCH_MATRIX_EDITABLE_KEYS.has(item.field)||['leaderRole','leaderName'].includes(item.field))continue;
  const draft=state.bankEdit?.draft?.[item.id];if(!draft){conflicts++;continue;}
  const current=String(draft[item.field]??'');
  if(current===item.value)continue;
  if(current!==item.before){conflicts++;continue;}
  draft[item.field]=item.value;restored++;
 }
 architectureMatrixRecount();
 if(restored)renderBankView();
 if(conflicts){inputAlert('Se recuperaron '+restored+' campos del borrador local. '+conflicts+' campos cambiaron en la plataforma o ya no existen; se conserva la copia local y no se sobrescribieron.');}
 else if(restored)setPersist('Borrador recuperado · '+restored+' cambios pendientes de confirmar');
 else clearArchitectureDraftCopy();
}
const draftRefreshFields=architectureMatrixRefreshFields;
architectureMatrixRefreshFields=function(...args){const result=draftRefreshFields(...args);saveArchitectureDraftCopy();return result;};
const draftBeginUnlocked=pool9BeginUnlocked;
pool9BeginUnlocked=function(...args){const editing=architectureMatrixEditActive(),result=draftBeginUnlocked(...args);if(!editing&&architectureMatrixEditActive())restoreArchitectureDraftCopy();return result;};
const draftRequestSave=requestSaveArchitectureMatrix;
requestSaveArchitectureMatrix=function(...args){saveArchitectureDraftCopy();return withReportReadCache(()=>withReportUnifications(()=>draftRequestSave(...args)));};
const draftCommit=commitArchitectureMatrixEdit;
commitArchitectureMatrixEdit=async function(...args){saveArchitectureDraftCopy();const result=await draftCommit(...args);if(!architectureMatrixEditActive())clearArchitectureDraftCopy();return result;};
const draftDiscard=discardArchitectureMatrixEdit;
discardArchitectureMatrixEdit=function(...args){const result=draftDiscard(...args);if(!architectureMatrixEditActive())clearArchitectureDraftCopy();return result;};
window.addEventListener('pagehide',saveArchitectureDraftCopy);
window.addEventListener('beforeunload',event=>{if(architectureMatrixEditActive()&&Object.keys(state.bankEdit.dirty||{}).length){saveArchitectureDraftCopy();event.preventDefault();event.returnValue='';}});
