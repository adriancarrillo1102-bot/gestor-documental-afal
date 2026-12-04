import {procedureLoadDetails} from './load-state.js?v=20261204-progress-1';

export const exportFolders = Object.freeze([
 '1_Procedimiento',
 '2_Formatos_controlados',
 '3_Manuales_controlados',
 '4_Documentos_de_soporte_controlados',
 '5_Documentos_externos'
]);
const folderIndex = {PRO:0,FOR:1,MAN:2,DDS:3,FDP:3,EXT:4};
const newest = files => [...files].sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||''))||String(b.id).localeCompare(String(a.id)))[0];
const editable = f => /\.(docx?|docm|xlsx?|xlsm|xlsb|pptx?|pptm|odt|ods|odp|rtf|txt|csv|tsv|vsdx?|drawio|svg|html?|xml|md)$/i.test(f.name||'');

export function exportFile(document){
 const ready=(document.files||[]).filter(f=>f.state==='ready');
 return newest(ready.filter(editable)) || newest(ready.filter(f=>/\.pdf$/i.test(f.name||''))) || newest(ready);
}
export function safeName(value){
 return String(value||'Documento').normalize('NFC').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/\.{2,}/g,'_').replace(/[. ]+$/g,'').slice(0,160)||'Documento';
}
export function procedureExportPlan(procedure,related=[],pairs=[],downloadDate=new Date()){
 if(procedure?.type!=='PRO'||procedure.deleted_at)throw Error('Selecciona un procedimiento activo.');
 const documents=[procedure,...related.filter(d=>!d.deleted_at&&d.id!==procedure.id)].filter((d,i,all)=>all.findIndex(x=>x.id===d.id)===i);
 if(procedureLoadDetails(procedure,documents.slice(1),pairs).percent!==100)throw Error('Completa la carga de todos los documentos antes de descargar el expediente.');
 const dateParts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Tijuana',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(downloadDate);
 const part=type=>dateParts.find(p=>p.type===type).value,date=part('year')+'-'+part('month')+'-'+part('day');
 const root=(safeName(procedure.code)+'_'+safeName(procedure.name)).slice(0,140).replace(/[. ]+$/g,'')+'_'+date;
 const used=new Set();
 return {name:root+'.zip',root,entries:documents.map(d=>{
  const file=exportFile(d),index=folderIndex[d.type];
  if(index===undefined)throw Error('Tipo documental sin carpeta asignada: '+d.type);
  if(!file?.storage_path)throw Error('Archivo no disponible: '+d.code);
  const folder=root+'/'+exportFolders[index],base=safeName(d.code)+'_'+safeName(file.name);
  let path=folder+'/'+base,n=2;
  while(used.has(path.toLowerCase())){const dot=base.lastIndexOf('.');path=folder+'/'+(dot>0?base.slice(0,dot)+'_'+n+base.slice(dot):base+'_'+n);n++;}
  used.add(path.toLowerCase());return {document:d,file,path};
 })};
}

export async function createProcedureZip(plan,{download,Zip=globalThis.JSZip,onProgress=()=>{}}){
 if(!Zip)throw Error('No se pudo cargar el generador ZIP. Actualiza la página y vuelve a intentar.');
 const zip=new Zip();for(const folder of exportFolders)zip.folder(plan.root+'/'+folder);
 for(let i=0;i<plan.entries.length;i++){
  const entry=plan.entries[i];onProgress(`Descargando ${i+1} de ${plan.entries.length}: ${entry.document.code}`);
  try{
   const blob=await download(entry.file);
   if(!blob?.size||(entry.file.size&&blob.size!==Number(entry.file.size)))throw Error('El tamaño descargado no coincide con el archivo registrado.');
   const bytes=await blob.arrayBuffer();
   if(entry.file.sha256&&/^[a-f0-9]{64}$/i.test(entry.file.sha256)){
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
    if(hash!==entry.file.sha256.toLowerCase())throw Error('La verificación de integridad del archivo falló.');
   }
   zip.file(entry.path,bytes);
  }catch(error){throw Error('No se pudo descargar '+entry.document.code+': '+error.message+'. Vuelve a intentar la descarga completa.');}
 }
 onProgress('Comprimiendo documentación…');
 return zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:3},streamFiles:true},info=>onProgress('Comprimiendo documentación… '+Math.round(info.percent)+'%'));
}
