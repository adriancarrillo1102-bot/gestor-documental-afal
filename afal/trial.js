import {createReadFetch} from './read-fetch.js?v=20261130-1';
import {config} from '../config.js';
import {documentRegistrationDate,registrationOrigin} from '../historical-dates.js?v=20261102-1';

const readFetch=createReadFetch(globalThis.fetch.bind(globalThis));
const afalClient=window.supabase.createClient(config.url,config.publishableKey,{auth:{storageKey:"afal-module-session"},global:{fetch:readFetch}});
const gestorClient=window.supabase.createClient(config.url,config.publishableKey,{global:{fetch:readFetch}});
let client=afalClient;
const login=document.getElementById('login');
const status=document.getElementById('status');
const frame=document.getElementById('module');
const exit=document.getElementById('exit');
const expectedHash='3b724e4e51789deefb7f301f7a514f5b04c1feb69c3c152f154a2226296fd1f0';

async function openTrial(){
 const [{data:role,error:roleError},{data:auth,error:authError}]=await Promise.all([client.rpc('afal_trial_access_role'),client.auth.getUser()]);
 if(roleError||authError||!role)throw Error('La cuenta no tiene acceso a AFAL.');
 const labels={manager:'Administrador general',admin:'Administrador',viewer:'Consultante'};
 window.afalCanEdit=role!=='viewer';
 window.afalCurrentUser={id:auth.user.id,label:auth.user.email.replace(/@afal-users\.invalid$/i,'')};
 document.getElementById('identity').textContent=auth.user.email.replace(/@afal-users\.invalid$/i,'')+' · '+labels[role];
 status.textContent='Leyendo la copia privada de Supabase…';
 const chunks=[];
 for(let i=0;i<13;i++){
  const {data,error}=await client.rpc('afal_trial_snapshot',{p_part:i});
  if(error||typeof data!=='string')throw Error(error?.message||'Falta un bloque de la copia.');
  chunks.push(Uint8Array.from(atob(data),c=>c.charCodeAt(0)));
 }
 const packed=new Blob(chunks);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await packed.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
 if(hash!==expectedHash)throw Error('La huella de la copia de prueba no coincide.');
 const snapshot=JSON.parse(await new Response(packed.stream().pipeThrough(new DecompressionStream('gzip'))).text());
 if(snapshot.docs?.length!==2004)throw Error('El número de registros no coincide.');
 const edits=await client.rpc('afal_trial_read_edits');
 if(edits.error)throw Error(edits.error.message);
 const firstOrganization=await client.rpc('afal_organization_read',{p_offset:0,p_limit:500});
 if(firstOrganization.error)throw Error('No se pudo cargar el catálogo de dependencias. '+firstOrganization.error.message);
 const total=firstOrganization.data.total;
 const pages=await Promise.all(Array.from({length:Math.max(0,Math.ceil(total/500)-1)},(_,i)=>client.rpc('afal_organization_read',{p_offset:(i+1)*500,p_limit:500})));
 if(pages.some(page=>page.error))throw Error('No se pudo completar el catálogo de dependencias. Recarga AFAL.');
 const organization=[...firstOrganization.data.rows,...pages.flatMap(page=>page.data.rows)];
 if(organization.length!==total||new Set(organization.map(r=>r.id)).size!==total)throw Error('El catálogo de dependencias está incompleto. Recarga AFAL.');
 window.afalOrganization=organization;
 const versions=new Map(edits.data.map(x=>[x.key,x.version]));
 window.afalTrialEdits=edits.data;
 window.afalReadGeneralPlan=async()=>{const {data,error}=await client.rpc('afal_general_plan_read').abortSignal(AbortSignal.timeout(15000));if(error)throw Error(error.message);return data;};
 window.afalSaveGeneralPlan=async(id,version,patch)=>{const {data,error}=await client.rpc('afal_general_plan_save',{p_id:id,p_expected:version,p_patch:patch}).abortSignal(AbortSignal.timeout(15000));if(error)throw Error(error.message);return data;};
 window.afalReadOriginalArchitecture2025=async(file=false)=>{
  const {data,error}=await client.rpc('afal_architecture_original_2025_read',{p_file:!!file}).abortSignal(AbortSignal.timeout(15000));
  if(error)throw Error(error.message);return data;
 };
 window.afalReadInactivationLedger=async()=>{
  const {data,error}=await client.rpc('afal_inactivation_ledger').abortSignal(AbortSignal.timeout(15000));
  if(error)throw Error(error.message);
  window.afalInactivationLedger=data;
  return data;
 };
 await window.afalReadInactivationLedger();
 window.afalReadPortalReport=async()=>{
  const {data,error}=await client.rpc('afal_report_document_catalog').abortSignal(AbortSignal.timeout(15000));
  if(error)throw Error(error.message);
  if(!Array.isArray(data?.documents)||!Array.isArray(data?.links))throw Error('Respuesta documental incompleta.');
  return {...data,documents:data.documents.map(d=>({...d,registeredDate:documentRegistrationDate(d),dateOrigin:registrationOrigin(d)}))};
 };
 window.afalReadDocumentCatalog=async()=>{
  const {data,error}=await client.rpc('afal_document_alignment_catalog').abortSignal(AbortSignal.timeout(15000));
  if(error)throw Error(error.message);
  window.afalDocumentCatalog=data;
  return data;
 };
 try{await window.afalReadDocumentCatalog();}catch{window.afalDocumentCatalog=null;}
 const procedureHistory=await client.rpc('afal_procedure_history');
 if(procedureHistory.error)throw Error(procedureHistory.error.message);
 window.afalProcedureHistory=procedureHistory.data;
 const separations=await client.rpc('afal_separation_history');
 if(separations.error)throw Error(separations.error.message);
 window.afalSeparationHistory=separations.data;
 window.afalSeparationPreview=async(sourceId,anchor)=>{
  const {data,error}=await client.rpc('afal_separation_preview',{p_source:sourceId,p_anchor:anchor}).abortSignal(AbortSignal.timeout(15000));
  if(error)throw Error(error.message);
  return data;
 };
 window.afalProcedurePreview=async ids=>{
  const {data,error}=await client.rpc('afal_procedure_preview',{p_ids:ids}).abortSignal(AbortSignal.timeout(15000));
  if(error)throw Error(error.message);
  return data;
 };
 window.afalAlignmentPreview=async(ids,documentId)=>{
  const {data,error}=await client.rpc('afal_alignment_preview',{p_ids:ids,p_document:documentId}).abortSignal(AbortSignal.timeout(15000));
  if(error)throw Error(error.message);
  return data;
 };
 const refreshIdentityState=async data=>{
  for(const [key,version] of Object.entries(data.versions||{}))versions.set(key,version);
  const [latest,history,separations]=await Promise.all([client.rpc('afal_trial_read_edits'),client.rpc('afal_procedure_history'),client.rpc('afal_separation_history'),window.afalReadDocumentCatalog()]);
  if(latest.error||history.error||separations.error)throw Error('La operación se guardó. Recarga AFAL para consultar el resultado.');
  window.afalTrialEdits=latest.data;
  window.afalProcedureHistory=history.data;
  window.afalSeparationHistory=separations.data;
  for(const edit of latest.data)versions.set(edit.key,edit.version);
  return data;
 };
 window.afalConfirmAlignment=async request=>{
  if(role==='viewer')throw Error('Tu cuenta tiene acceso de sólo lectura.');
  const {data,error}=await client.rpc('afal_confirm_alignment',{p_request:request}).abortSignal(AbortSignal.timeout(30000));
  if(error)throw Error(error.message);
  return refreshIdentityState(data);
 };
 window.afalConfirmProcedure=async request=>{
  if(role==='viewer')throw Error('Tu cuenta tiene acceso de sólo lectura.');
  const {data,error}=await client.rpc('afal_confirm_procedure',{p_request:request}).abortSignal(AbortSignal.timeout(30000));
  if(error)throw Error(error.message);
  return refreshIdentityState(data);
 };
 window.afalConfirmSeparation=async request=>{
  if(role==='viewer')throw Error('Tu cuenta tiene acceso de sólo lectura.');
  const {data,error}=await client.rpc('afal_confirm_separation',{p_request:request}).abortSignal(AbortSignal.timeout(30000));
  if(error)throw Error(error.message);
  return refreshIdentityState(data);
 };
 window.afalTrialReadEdits=async ()=>{
  const {data,error}=await client.rpc('afal_trial_read_edits').abortSignal(AbortSignal.timeout(15000));
  if(error)throw Error(error.message);
  return data;
 };
 window.afalTrialReadEdit=async key=>(await window.afalTrialReadEdits()).find(edit=>edit.key===key)||null;
 window.afalTrialCommit=async changes=>{
  if(role==='viewer')throw Error('Tu cuenta tiene acceso de sólo lectura.');
  const batch=changes.map(c=>({...c,version:c.version??(versions.get(c.key)||0)}));
  const saved=await client.rpc('afal_trial_write_edits',{p_changes:batch}).abortSignal(AbortSignal.timeout(15000));
  if(saved.error){
   const error=saved.error;
   if(error.code==='40001'||error.code==='PT409')throw Object.assign(Error('Otro guardado cambió este registro. Recarga AFAL antes de reintentar.'),{code:error.code});
   if(/abort|timeout/i.test(error.message||''))throw Error('No se pudo confirmar el guardado a tiempo. Recarga AFAL para comprobar si se aplicó antes de reintentar.');
   throw Error(error.message);
  }
  for(const [key,version] of Object.entries(saved.data))versions.set(key,version);
 };
 window.afalSaveCatalogs=async (payload,matrixChanges=[])=>{
  if(role==='viewer')throw Error('Tu cuenta tiene acceso de sólo lectura.');
  const expected=versions.get('catalogs')||0;
  const changes=matrixChanges.map(c=>({...c,version:versions.get(c.key)||0}));
  const {data,error}=await client.rpc('afal_catalogs_save',{p_expected:expected,p_payload:payload,p_matrix_changes:changes}).abortSignal(AbortSignal.timeout(30000));
  if(error)throw Error(error.message);
  for(const [key,version] of Object.entries(data.versions))versions.set(key,version);
  for(const change of [{key:'catalogs',payload:data.payload},...changes]){
   const old=window.afalTrialEdits.find(x=>x.key===change.key);
   const next={key:change.key,version:data.versions[change.key],payload:change.key==='catalogs'?change.payload:{...old?.payload,...change.payload}};
   if(old)Object.assign(old,next);else window.afalTrialEdits.push(next);
  }
 };
 window.afalTrialSnapshot=snapshot;
 login.hidden=true;
 exit.hidden=false;
 frame.src='workspace.html?v=20261218-stakeholder-participation-4';
 frame.hidden=false;
 document.getElementById('account').hidden=false;
 document.getElementById('accounts').hidden=role!=='manager';
 status.textContent='Copia verificada · '+labels[role];
}

function loginAddress(value){
 const name=value.trim().toLowerCase();
 if(name.includes('@'))return name;
 if(!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(name))throw Error('Ingresa un nombre de usuario válido.');
 return name+'@afal-users.invalid';
}
login.onsubmit=async event=>{
 event.preventDefault();
 const button=login.querySelector('button');button.disabled=true;
 try{
  const identifier=login.elements.identifier.value.trim();
  client=identifier.includes('@')?gestorClient:afalClient;
  const {error}=await client.auth.signInWithPassword({email:loginAddress(identifier),password:login.elements.password.value});
  login.elements.password.value='';
  if(error)throw error;
  await openTrial();
 }catch(e){status.textContent=e.message}finally{button.disabled=false}
};
exit.onclick=async()=>{await client.auth.signOut({scope:'local'});location.reload()};
const retryConnection=document.getElementById('retryConnection');
retryConnection.onclick=()=>openExistingSession();
async function openExistingSession(){
 retryConnection.hidden=true;retryConnection.disabled=true;
 status.textContent='Comprobando la sesión de Control Documental…';
 try{
  const {data:gestor}=await gestorClient.auth.getSession();
  if(gestor.session){
   const {data:role,error}=await gestorClient.rpc('afal_trial_access_role');
   if(error)throw error;
   if(['manager','admin','viewer'].includes(role)){
    client=gestorClient;
    await openTrial();
    return;
   }
  }
  const {data:afal}=await afalClient.auth.getSession();
  if(afal.session){client=afalClient;await openTrial();return;}
  status.textContent=gestor.session?'La sesión de Control Documental no tiene acceso a AFAL.':'';
  login.hidden=false;
 }catch(error){
  status.textContent=/fetch|network|conexi|abort|timeout/i.test(error.message)?'Se interrumpió la conexión al abrir AFAL. Comprueba tu conexión y pulsa Reintentar conexión.':'No se pudo abrir la sesión de AFAL. '+error.message;
  retryConnection.hidden=false;
 }finally{
  retryConnection.disabled=false;
 }
}
await openExistingSession();

const createForm=document.getElementById('createAccount');
const reveal=document.getElementById('showInitial');
reveal.onchange=()=>{createForm.elements.password.type=reveal.checked?'text':'password'};
function bindAccountForm(id,submit){
 const form=document.getElementById(id);
 form.onsubmit=async event=>{
  event.preventDefault();
  const button=form.querySelector('button'),message=form.parentElement.querySelector('[role=status]');
  button.disabled=true;
  message.textContent='Procesando…';
  try{
   message.textContent=await submit(form.elements);
   form.reset();
   form.elements.password.type='password';
  }catch(e){message.textContent=e.message;}finally{button.disabled=false;}
 };
}
bindAccountForm('createAccount',async fields=>{
 const {data,error}=await client.functions.invoke('afal-trial-create-account',{body:{username:fields.username.value.trim(),role:fields.role.value,password:fields.password.value}});
 if(error){let detail;try{detail=await error.context?.json()}catch{}throw Error(detail?.error||error.message);}
 return 'Cuenta creada: '+data.username;
});
bindAccountForm('changePassword',async fields=>{
 const {error}=await client.auth.updateUser({password:fields.password.value});
 if(error)throw Error(error.message);
 return 'Contraseña actualizada.';
});

