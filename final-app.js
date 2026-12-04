import {procedureColumns,filterProcedureTable} from './procedure-table.js?v=20261204-columns-1';
import {procedureExportPlan,createProcedureZip} from './procedure-export.js?v=20261204-name-date-2';
import {isExcel,publishedFiles} from './published-file.js';
import {platformRegistrationDate,documentRegistrationDate,registrationOrigin} from './historical-dates.js?v=20261102-1';
import {mountMacroCatalog} from './macro-catalog.js?v=20261102-1';
import {documentLoadState,procedureLoadDetails} from './load-state.js?v=20261204-progress-1';
import {createReadQueue,existingPdfOrConvert} from './reader-loading.js?v=20261029-speed-1';
import {mountUserManagement} from './user-management.js?v=20261029-users-1';
import {mountConsultationPdf,prepareConsultationPdf} from './consultation-viewer.js?v=20261029-speed-1';
import {consultationRequest} from './consultation-access.js?v=20261029-users-1';
import {consultationReady,mergeConfirmedUpload,synchronizeConfirmedUpload} from './upload-state.js?v=20261027-1';
import {versionChoices,nextVersion,calendarDate,emissionDate,choiceWithHistory,responsibleOptions,ownerMetadata} from './document-form.js?v=20261026-1';
import {importConsultationPdf} from './pdf-consultation-import.js?v=20261016-1';
import {config} from './config.js';
import {getPdfPreview,supportsPdf} from './pdf-preview.js?v=20261016-2';
import {getManualPdf,consultationPath,validatePairSelection} from './document-files.js?v=20261016-final-2';
let viewFile;
'use strict';
const $=id=>document.getElementById(id),D={docs:[],macros:[],types:[],free:{},high:{}},C=window.PreviewCore;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={library:'M4 4h16v16H4z M8 4v16 M12 8h5 M12 12h5',grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',flow:'M4 3h7v5H4z M13 16h7v5h-7z M4 8v10h9 M16 8v8 M11 5h5v3',chart:'M4 3v17h17 M8 15v-4 M13 15V7 M18 15V4',plus:'M12 5v14 M5 12h14',search:'M20 20l-5-5 M10 3a7 7 0 1 0 0 14a7 7 0 1 0 0-14',file:'M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6',refresh:'M20 7v5h-5 M4 17v-5h5 M5 8a8 8 0 0 1 14-2l1 6 M4 12l1 6a8 8 0 0 0 14-2',download:'M12 3v12 M7 10l5 5 5-5 M4 16v4h16v-4',upload:'M12 16V4 M7 9l5-5 5 5 M4 17v4h16v-4',clear:'M6 6l12 12 M18 6L6 18',close:'M6 6l12 12 M18 6L6 18',check:'M5 12l4 4L19 6',clock:'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18 M12 7v5l3 2',chevron:'M8 10l4 4 4-4',arrow:'M5 12h14 M14 7l5 5-5 5',edit:'M14 5l5 5 M4 20l5-1L20 8l-5-5L4 14z',eye:'M2 12s4-7 10-7s10 7 10 7s-4 7-10 7S2 12 2 12 M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6',exit:'M10 4H4v16h6 M9 12h12 M16 7l5 5-5 5',users:'M9 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8 M2 21v-3a6 6 0 0 1 12 0v3 M17 5a4 4 0 0 1 0 7 M18 15a5 5 0 0 1 4 5',partial:'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18 M12 7v5 M12 16h.01',shield:'M12 2l8 4v6c0 6-8 10-8 10S4 18 4 12V6z M8 12l3 3 5-6',info:'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18 M12 11v6 M12 7v1'};
const icon=n=>`<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[n]||paths.file}"/></svg>`;
function icons(root=document){root.querySelectorAll('[data-icon]').forEach(e=>e.outerHTML=icon(e.dataset.icon))}
const waveLabel=v=>v==='Piloto'?'Piloto':v?'Ola '+v:'';
const stamp=()=>new Date().toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'});
const field=(label,value,full=false)=>`<div class="${full?'full':''}"><dt>${esc(label)}</dt><dd class="${value?'':'unknown'}">${esc(value||'Sin registrar')}</dd></div>`;
const typeName=t=>D.types.find(x=>x.id===t)?.name||t;
const macroName=m=>D.macros.find(x=>x.id===m)?.name||m;
let docs=structuredClone(D.docs),selected=null,view='catalog',role='viewer',editId=null,uploadId=null,selectedProcedures=[],toastTimer;
const filters={search:'',macro:'',type:'',wave:'',procedure:'',status:''};
const filterDefs=[['macro','Macroproceso'],['type','Tipo'],['wave','Ola'],['status','Estado']];
function optionsFor(key){if(key==='macro')return D.macros.map(x=>({value:x.id,label:x.id+' · '+x.name}));if(key==='type')return D.types.map(x=>({value:x.id,label:x.id+' · '+x.name}));if(key==='wave')return [{value:'unknown',label:'Sin registrar'},{value:'Piloto',label:'Piloto'},...[1,2,3,4,5].map(n=>({value:String(n),label:'Ola '+n}))];if(key==='status')return [{value:'alert',label:'Documentos con alerta'},{value:'validated',label:'Registro completo'},{value:'review',label:'Revisión pendiente'},{value:'metadata',label:'Datos pendientes'},{value:'ready',label:'Archivo cargado'},{value:'pending',label:'Carga de documento pendiente'}];return docs.filter(x=>x.type==='PRO').map(x=>({value:x.id,label:x.code+' · '+x.name,search:x.macro+' '+macroName(x.macro)+' '+x.meta.owner}))}
function toast(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4500)}
function pdfAvailabilityBadge(d){return d.type==='PRO'&&C.ready(d)?`<span class="status pdf-availability ${d.consultationReady?'pdf-ready':'pending'}">${icon(d.consultationReady?'check':'clock')}${d.consultationReady?'PDF de consulta listo':'PDF de consulta pendiente'}</span>`:''}
function loadState(d){return documentLoadState(d,d.type==='PRO'?C.related(d,docs):[],links)}
function loadIndicator(value){const state=typeof value==='boolean'?(value?'loaded':'pending'):value,label={loaded:'Carga completa',partial:'Carga parcial',pending:'Sin carga'}[state];return `<span class="load-indicator is-${state}" role="img" aria-label="${label}" title="${label}"></span>`}
function procedureMissingMarkup(p,children){const {missing}=procedureLoadDetails(p,children,links);if(!missing.length)return '';return `<section class="procedure-missing"><h3>Archivos faltantes <span class="count-pill">${missing.length}</span></h3><ul>${missing.map(m=>`<li><span class="code">${esc(m.code)}</span><strong>${esc(m.description)}</strong><span>${esc(m.name)}</span></li>`).join('')}</ul></section>`}
let exportingProcedure=false;
function procedureDownloadMarkup(p,children){if(consultationAccess)return '';const complete=procedureLoadDetails(p,children,links).percent===100;return `<div class="procedure-export"><button type="button" class="primary" data-download-procedure="${esc(p.id)}" ${!complete||exportingProcedure?'disabled':''}>${icon('download')} Descargar documentación completa</button><small class="subtext">${complete?'Incluye editables; PDF cuando no exista editable.':'Disponible al completar el 100% de la carga.'}</small><p data-procedure-export-status role="status" aria-live="polite"></p></div>`}
async function downloadProcedure(id){
 if(consultationAccess||exportingProcedure)return;
 exportingProcedure=true;
 const update=text=>document.querySelectorAll('[data-procedure-export-status]').forEach(el=>el.textContent=text);
 try{
  document.querySelectorAll('[data-download-procedure]').forEach(el=>el.disabled=true);
  update('Verificando documentación…');await refreshCloud();
  const p=docs.find(d=>d.id===id);if(!p)throw Error('El procedimiento ya no está disponible.');
  const plan=procedureExportPlan(p,C.related(p,docs),links);
  const blob=await createProcedureZip(plan,{onProgress:update,download:async file=>{const {data,error}=await db.storage.from(config.bucket).download(file.storage_path);if(error)throw error;return data;}});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=plan.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  update('ZIP listo: '+plan.entries.length+' documentos.');toast('Documentación completa descargada.');
 }catch(error){update(error.message);toast(error.message);}finally{exportingProcedure=false;document.querySelectorAll('[data-download-procedure]').forEach(el=>{const p=docs.find(d=>d.id===el.dataset.downloadProcedure);el.disabled=!p||procedureLoadDetails(p,C.related(p,docs),links).percent!==100;});}
}
document.addEventListener('click',e=>{const button=e.target.closest('[data-download-procedure]');if(button){e.preventDefault();downloadProcedure(button.dataset.downloadProcedure);}});
function procedureProgressBadge(p){const progress=procedureLoadDetails(p,C.related(p,docs),links);return `<span class="status ${progress.percent===100?'':'pending'}" title="${progress.loaded} de ${progress.total} documentos completos; el procedimiento requiere Excel y PDF final">${loadIndicator(progress.state)}${progress.percent}%</span><span class="subtext">${progress.loaded} de ${progress.total} documentos completos</span>`}
function badge(d){const state=C.validation(d),label={validated:'Registro completo',review:'Revisión pendiente',metadata:'Datos pendientes',pending:'Carga pendiente'}[state],load=loadState(d),text=d.type==='PRO'?{loaded:'Carga completa',partial:'Carga parcial',pending:'Sin carga'}[load]:label;return `<span class="status ${state==='validated'?'':'pending'}">${loadIndicator(load)}${esc(text)}</span>${d.type==='PRO'&&['review','metadata'].includes(state)?` <span class="status pending">${esc(label)}</span>`:''}`}

class SearchSelect{
 constructor(host,{id,label,options,value='',onChange,empty='Todos',multi=false}){this.host=host;this.id=id;this.label=label;this.options=options;this.value=value;this.onChange=onChange;this.empty=empty;this.multi=multi;this.draw()}
 draw(){const chosen=this.options.find(o=>o.value===this.value);this.host.innerHTML=`<div class="filter-select"><button class="filter-trigger ${chosen?'selected':''}" type="button" id="${this.id}Trigger" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(this.label)}"><span>${esc(chosen?.label||this.label)}</span>${icon('chevron')}</button><div class="filter-menu" id="${this.id}Menu" hidden><input type="search" id="${this.id}Query" aria-label="Buscar ${esc(this.label.toLowerCase())}" placeholder="Buscar nombre, código…" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="${this.id}Options" aria-autocomplete="list"><div class="filter-options" id="${this.id}Options" role="listbox" aria-label="${esc(this.label)}"></div></div></div>`;this.trigger=$(this.id+'Trigger');this.menu=$(this.id+'Menu');this.query=$(this.id+'Query');this.list=$(this.id+'Options');this.trigger.onclick=()=>this.menu.hidden?this.open():this.close();this.query.oninput=()=>this.renderOptions();this.query.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();this.close();this.trigger.focus()}if(e.key==='ArrowDown'){e.preventDefault();this.list.querySelector('button')?.focus()}};this.list.onkeydown=e=>{const b=[...this.list.querySelectorAll('button')],i=b.indexOf(document.activeElement);if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();b[(i+(e.key==='ArrowDown'?1:-1)+b.length)%b.length]?.focus()}if(e.key==='Escape'){e.stopPropagation();this.close();this.trigger.focus()}};this.list.onclick=e=>{const b=e.target.closest('[data-value]');if(!b)return;this.value=b.dataset.value;this.onChange(this.value);this.close();if(!this.multi)this.draw();else this.trigger.focus()};this.renderOptions()}
 open(){document.querySelectorAll('.filter-menu').forEach(m=>{if(m!==this.menu)m.hidden=true});document.querySelectorAll('.filter-trigger').forEach(b=>b.setAttribute('aria-expanded','false'));this.menu.hidden=false;this.trigger.setAttribute('aria-expanded','true');this.query.setAttribute('aria-expanded','true');this.query.value='';this.renderOptions();this.query.focus()}
 close(){this.menu.hidden=true;this.trigger.setAttribute('aria-expanded','false');this.query.setAttribute('aria-expanded','false')}
 renderOptions(){const q=C.norm(this.query.value),opts=this.options.filter(o=>!q||q.split(' ').every(w=>C.norm(o.label+' '+(o.search||'')).includes(w)));this.list.innerHTML=(!q&&!this.multi?`<button type="button" class="filter-option" role="option" aria-selected="${!this.value}" data-value="">${esc(this.empty)}</button>`:'')+opts.map(o=>`<button type="button" role="option" aria-selected="${o.value===this.value}" class="filter-option" data-value="${esc(o.value)}">${esc(o.label)}</button>`).join('')||'<div class="filter-none">Sin coincidencias</div>'}
}
function renderFilters(){for(const [k,label] of filterDefs){let host=$('filter-'+k);if(!host){host=document.createElement('div');host.id='filter-'+k;host.className='filter-select';$('filters').append(host)}new SearchSelect(host,{id:'filter'+k,label,options:optionsFor(k),value:filters[k],empty:'Todos · '+label,onChange:v=>{filters[k]=v;renderRows()}})}}
function renderSummary(){const s=C.stats(docs);$('summary').innerHTML=[['library',s.total,'Documentos activos'],['check',s.ready,'Archivos cargados'],['clock',s.pending,'Carga pendiente'],['flow',s.procedures,'Procedimientos']].map(([i,n,t])=>`<div class="summary-card"><div class="summary-icon">${icon(i)}</div><div><b>${n}</b><small>${t}</small></div></div>`).join('')}
function openDocumentAlerts(d){
 const meta=d.meta;
 const alerts=C.correctionReasons(d).map(detail=>{
  if(/duplic|mismo archivo|coincidente/i.test(detail))return {category:'Posible duplicidad',detail,action:'Comparar los archivos y confirmar el código que debe conservarse.'};
  if(/código|nombre|identidad/i.test(detail))return {category:'Nomenclatura',detail,action:'Contrastar el código y el título con el original y el procedimiento.'};
  if(/vínculo|relaci|procedimiento/i.test(detail))return {category:'Referencia documental',detail,action:'Verificar la referencia en el procedimiento y actualizar el vínculo.'};
  return {category:'Conflicto documental',detail,action:'Verificar el original y corregir el registro según la evidencia.'};
 });
 if(meta.duplicateReview?.detail)alerts.push({category:'Duplicidad confirmada',detail:meta.duplicateReview.detail,action:'Definir el código maestro y corregir las referencias.'});
 alerts.push(...(meta.documentAlerts||[]));
 return alerts.filter(a=>!Object.hasOwn(meta.resolvedDocumentAlerts||{},a.detail));
}
function documentStatus(d){
 return openDocumentAlerts(d).length?'Revisión pendiente':({validated:'Registro completo',review:'Revisión pendiente',metadata:'Datos pendientes',pending:'Carga pendiente'})[C.validation(d)];
}
function documentComments(d){
 const alerts=openDocumentAlerts(d).map(a=>[a.category,a.detail,'Acción: '+a.action].join(' · '));
 return [...alerts,d.meta.notes?.replace(/Código conservado del valor guardado en Excel\./g,'').trim()].filter(Boolean).join(' | ');
}
function documentAlertSection(d){
 const alerts=openDocumentAlerts(d);
 if(!alerts.length)return '';
 return `<section class="detail-section"><h3>Alertas por corregir</h3><ol>${alerts.map((a,i)=>`<li><strong>${esc(a.category)}</strong><p>${esc(a.detail)}</p><p>Acción a tomar · ${esc(a.action)}</p>${role==='admin'?`<button class="secondary" data-resolve-alert="${i}">Confirmar corrección</button>`:''}</li>`).join('')}</ol></section>`;
}
function docRow(d){return `<tr class="document-row ${selected===d.id?'selected':''}" tabindex="0" role="row" data-doc="${d.id}" aria-selected="${selected===d.id}"><td><span class="code">${esc(d.code)}</span><span class="subtext">${esc(typeName(d.type))}</span></td><td><span class="doc-name">${esc(d.name)}</span><span class="subtext">${esc(d.macro)} · ${waveLabel(d.meta.wave)||'Ola sin registrar'}</span></td><td class="owner-col">${d.meta.owner?esc(d.meta.owner):'<span class="unknown">Sin asignar</span>'}</td><td>${badge(d)}${openDocumentAlerts(d).length?` <span class="status pending">${esc(documentStatus(d))}</span>`:''}</td></tr>`}
function renderRows(){let found=C.filter(docs,filters);if(view==='procedures')found=found.filter(d=>d.type==='PRO');$('resultCount').textContent=found.length+' '+(view==='procedures'?'procedimientos':'documentos');$('matrixTitle').innerHTML=icon(view==='procedures'?'flow':'search')+(view==='procedures'?' Vista por procedimiento':' Buscar documentos');$('tableHead').innerHTML=view==='catalog'?'<tr><th style="width:22%">Código / tipo</th><th style="width:34%">Documento</th><th class="owner-col" style="width:24%">Responsable</th><th style="width:20%">Estado</th></tr>':'<tr><th style="width:23%">Código</th><th style="width:49%">Procedimiento</th><th style="width:28%">Documentos</th></tr>';$('rows').innerHTML=found.map(d=>view==='catalog'?docRow(d):`<tr class="document-row ${selected===d.id?'selected':''}" data-proc="${d.id}" tabindex="0"><td class="code">${esc(d.code)}</td><td><b class="doc-name">${esc(d.name)}</b><span class="subtext">${esc(d.meta.owner||d.macro)}</span></td><td><span class="procedure-count">${C.related(d,docs).length}</span> <span class="subtext">Ver documentos ${icon('arrow')}</span></td></tr>`).join('')||'<tr><td colspan="4" class="empty-table">Sin resultados</td></tr>'}
function showDetail(id){const d=docs.find(x=>x.id===id);if(!d)return;selected=id;const m=d.meta,related=C.related(d,docs),files=publishedFiles(d,links),miss=C.missing(d);$('detailPanel').innerHTML=`<div class="detail-head"><div class="detail-top"><span class="document-symbol">${icon(d.type==='PRO'?'flow':'file')}</span><span class="type-label">${esc(typeName(d.type))}</span></div><span class="code">${esc(d.code)}</span><h2>${esc(d.name)}</h2>${badge(d)}${pdfAvailabilityBadge(d)}<div class="detail-actions">${files.length?`<button class="primary" data-file="${d.id}">${icon('eye')} Visualizar archivo</button>`:''}${role==='admin'?`<button class="secondary" data-edit="${d.id}">${icon('edit')} Editar datos</button>`:''}</div></div><div class="detail-content"><section class="detail-section"><h3>${icon('info')} Datos del documento</h3><dl class="details-grid">${field('Ola de implementación',waveLabel(m.wave))}${field('Versión',(files[0]?.version??m.version)==='Sin identificar'?'':files[0]?.version??m.version)}${field('Fecha de emisión',m.date)}${field('Fecha de alta',documentRegistrationDate(d))}${field('Origen de fecha',registrationOrigin(d),true)}${field('Macroproceso',d.macro)}${field('Responsable',m.owner,true)}</dl>${miss.length?`<div class="completeness">${miss.length} datos por completar</div>`:''}</section><section class="detail-section"><h3>${icon('shield')} Control de registros</h3><dl class="details-grid">${field('Genera registro',m.recordKnown!==true?'':m.record?'Sí':'No')}${m.record?field('Periodicidad',m.period)+field('Conservación',m.retention)+field('Resguardo',m.custody,true):''}</dl></section><section class="detail-section"><h3>${icon('file')} Archivos <span class="count-pill">${files.length}</span></h3>${files.map((f,i)=>`<div class="file-tile">${loadIndicator(true)}<div class="file-name"><b>${esc(f.name)}</b><small>${(f.size/1048576).toFixed(2)} MB · v${esc(f.version||'Sin identificar')}</small></div><button class="icon-button" data-file="${d.id}" data-file-index="${i}" aria-label="Abrir archivo">${icon('eye')}</button></div>`).join('')||`<div class="empty-inline">${loadIndicator(false)} Carga pendiente${role==='admin'?` <button class="text-button" data-upload="${d.id}">${icon('upload')} Cargar documento</button>`:''}</div>`}</section><section class="detail-section"><h3>${icon('flow')} ${d.type==='PRO'?'Documentos relacionados':'Procedimientos relacionados'} <span class="count-pill">${related.length}</span></h3>${related.map(x=>`<button class="link-tile" data-related="${x.id}">${loadIndicator(loadState(x))}<span><strong>${esc(x.code)}</strong>${esc(x.name)}</span>${icon('arrow')}</button>`).join('')||'<div class="empty-inline">Sin relaciones registradas</div>'}</section>${documentAlertSection(d)}${m.notes?.trim()?`<section class="detail-section"><details><summary>Comentarios del documento</summary><p class="metadata-source">${esc(m.notes.replace(/Código conservado del valor guardado en Excel\./g,'').trim())}</p></details></section>`:''}<section class="detail-section"><details><summary>Fuentes y datos pendientes</summary>${m.historicalImport?.conflicts?.length?'<p class="metadata-source">Discrepancias: '+m.historicalImport.conflicts.map(esc).join(', ')+'</p>':''}<p class="metadata-source">${esc(miss.join(' · ')||'Datos completos')}</p></details></section></div>`;renderRows()}
function openProcedure(id){const d=docs.find(x=>x.id===id);if(!d)return;selected=id;showDetail(id);const related=C.related(d,docs);$('procedureCode').textContent=d.code;$('procedureTitle').innerHTML=icon('flow')+' '+esc(d.name);$('procedureBody').innerHTML=`<div class="results-line"><span>${related.length} documentos relacionados</span><span>${esc(d.meta.owner||'Responsable sin asignar')}</span></div><div class="stats-table-scroll"><table class="small-table"><thead><tr><th style="width:20%">Código</th><th style="width:40%">Documento</th><th style="width:15%">Tipo</th><th style="width:25%">Estado</th></tr></thead><tbody>${related.map(x=>`<tr class="document-row" tabindex="0" data-linked-doc="${x.id}"><td class="code">${esc(x.code)}</td><td><b>${esc(x.name)}</b><span class="subtext">${esc(x.meta.owner||'Sin responsable')}</span></td><td>${esc(typeName(x.type))}</td><td>${badge(x)}</td></tr>`).join('')||'<tr><td colspan="4" class="empty-table">Sin documentos vinculados</td></tr>'}</tbody></table></div>`;$('procedureDialog').showModal()}
function setView(v){view=v;$('catalogTab').classList.toggle('active',v==='catalog');$('proceduresTab').classList.toggle('active',v==='procedures');renderRows()}
function renderStats(){const s=C.stats(docs),types=D.types.map(t=>({...t,count:docs.filter(d=>d.type===t.id).length})),max=Math.max(...types.map(t=>t.count)),ratio=s.total?s.ready/s.total:0,arc=2*Math.PI*55;const rows=D.macros.map(m=>{const ds=docs.filter(d=>d.macro===m.id);return `<tr><td><b class="code">${esc(m.id)}</b><span class="subtext">${esc(m.name)}</span></td>${types.map(t=>`<td>${ds.filter(d=>d.type===t.id).length||'—'}</td>`).join('')}<td><b>${ds.length}</b></td></tr>`}).join('');$('statsBody').innerHTML=`<div class="summary-strip">${[['Total',s.total],['Registro completo',s.ready],['Carga pendiente',s.pending],['Relaciones',s.links]].map(([t,n])=>`<div class="summary-card"><div><b>${n}</b><small>${t}</small></div></div>`).join('')}</div><div class="charts-grid"><section class="chart-card"><h3>${icon('chart')} Documentos por tipo</h3>${types.map(t=>`<div class="bar-row"><span>${esc(t.name)}</span><div class="bar-track"><div class="bar-fill" style="width:${t.count/max*100}%"></div></div><b>${t.count}</b></div>`).join('')}</section><section class="chart-card"><h3>${icon('check')} Estado de carga documental</h3><div class="donut-wrap"><svg class="donut" viewBox="0 0 150 150" role="img" aria-label="${s.ready} registros completos y ${s.pending} cargas pendientes"><circle cx="75" cy="75" r="55" fill="none" stroke="#A6DEEF" stroke-width="18"/><circle cx="75" cy="75" r="55" fill="none" stroke="#007EB7" stroke-width="18" stroke-dasharray="${arc*ratio} ${arc}" transform="rotate(-90 75 75)"/><text x="75" y="74" text-anchor="middle" font-size="27" font-weight="700" fill="#005B7E">${Math.round(ratio*100)}%</text><text x="75" y="92" text-anchor="middle" font-size="9" fill="#78909c">con archivo</text></svg><div class="legend"><p><span class="legend-dot"></span>Archivos cargados<b>${s.ready}</b></p><p><span class="legend-dot amber"></span>Carga pendiente<b>${s.pending}</b></p></div></div></section></div><section><h3>${icon('library')} Documentos por macroproceso y tipo</h3><div class="stats-table-scroll"><table class="stats-table"><thead><tr><th>Macroproceso</th>${types.map(t=>`<th>${esc(t.id)}</th>`).join('')}<th>Total</th></tr></thead><tbody>${rows}<tr><td><b>Total</b></td>${types.map(t=>`<td><b>${t.count}</b></td>`).join('')}<td><b>${s.total}</b></td></tr></tbody></table></div></section>`;$('statsBody').insertAdjacentHTML('afterbegin','<div style="margin-bottom:20px"><a href="preparar-pdfs.html">PDFs de consulta · Preparación y resultados</a></div>'+waveChartMarkup());setView('stats')}
function drawProcedurePicker(){const options=optionsFor('procedure').filter(o=>o.value!==editId&&!selectedProcedures.includes(o.value));new SearchSelect($('editorProcedures'),{id:'editProcedure',label:'Agregar procedimiento',options,multi:true,onChange:id=>{if(id&&!selectedProcedures.includes(id))selectedProcedures.push(id);drawProcedurePicker()}});$('procedureChips').innerHTML=selectedProcedures.map(id=>{const d=docs.find(d=>d.id===id);return `<span class="chip">${esc(d?.code||id)} <button type="button" data-remove-proc="${id}" aria-label="Quitar ${esc(d?.code||id)}">×</button></span>`}).join('');$('procedureEditor').hidden=$('editType').value==='PRO'}
function unusedLocalCodePreview(){if(editId){$('nextCode').textContent=docs.find(x=>x.id===editId).code;return}const n=C.nextNumber($('editMacro').value,$('editType').value,D.free,D.high);$('nextCode').textContent=$('editMacro').value+'-'+$('editType').value+'-'+String(n).padStart(3,'0')}
function editorRecord(){document.querySelectorAll('.record-input').forEach(x=>x.hidden=$('editRecord').value!=='yes')}
let responsibleCatalog=[],selectedOwnerId='';
function selectChoices(id,choices,placeholder='Sin registrar'){
 const el=$(id);el.innerHTML=`<option value="">${esc(placeholder)}</option>`+choices.options.map(o=>`<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');el.value=choices.value;
}
function setVersionSelect(id,value,allowLegacy=false,exact=false){selectChoices(id,versionChoices(value,allowLegacy,exact),'Selecciona versión')}
function setupDocumentFields(d){
 const m=d?.meta||{};
 setVersionSelect('editVersion',d?m.version:'00',!!d);
 $('editDate').value=calendarDate(m.date);$('editDate').required=!d;
 $('legacyDate').hidden=!m.date||!!calendarDate(m.date);
 $('legacyDate').textContent=m.date&&!calendarDate(m.date)?'Fecha conservada: '+m.date:'';
 selectChoices('editPeriod',choiceWithHistory(['Semanas','Meses','Años'],m.period));
 selectChoices('editRetention',choiceWithHistory(Array.from({length:100},(_,i)=>String(i+1)),m.retention));
 const options=responsibleOptions(responsibleCatalog),known=options.some(o=>o.value===m.ownerId);
 selectedOwnerId=known?m.ownerId:m.owner?'legacy':'';
 if(selectedOwnerId==='legacy')options.unshift({value:'legacy',label:m.owner+' · Actual'});
 new SearchSelect($('ownerSelector'),{id:'editOwner',label:'Seleccionar responsable',empty:'Sin asignar',options,value:selectedOwnerId,onChange:id=>{selectedOwnerId=id;$('editOwner').value=ownerMetadata(responsibleCatalog,id,m).owner}});
 $('editOwner').value=m.owner||'';
}
function openEditor(id=null){if(role!=='admin')return;editId=id;const d=docs.find(x=>x.id===id),m=d?.meta||{};$('editorTitle').innerHTML=icon(d?'edit':'plus')+' '+(d?'Editar datos':'Generar registro');$('editorForm').reset();$('editMacro').innerHTML=D.macros.map(x=>`<option value="${x.id}">${esc(x.id+' · '+x.name)}</option>`).join('');$('editType').innerHTML=D.types.map(x=>`<option value="${x.id}">${esc(x.id+' · '+x.name)}</option>`).join('');for(const [k,v] of Object.entries({editName:d?.name||'',editMacro:d?.macro||D.macros[0].id,editType:d?.type||'PRO',editWave:m.wave||'',editVersion:m.version||'',editDate:m.date||'',editOwner:m.owner||'',editRecord:m.recordKnown===false?'':m.record===true?'yes':m.record===false?'no':'',editPeriod:m.period||'',editRetention:m.retention||'',editCustody:m.custody||'',editNotes:(m.notes||'').replace(/Código conservado del valor guardado en Excel\./g,'').trim()}))$(k).value=v;$('editMacro').disabled=$('editType').disabled=!!d;selectedProcedures=[...(m.procedureIds||[])];$('versionAction').hidden=!d;$('editUpload').innerHTML=icon('upload')+' '+(d&&C.ready(d)?'Reemplazar archivo':'Cargar documento');$('coincidences').innerHTML='';$('formError').textContent='';$('saveEditor').innerHTML=icon('check')+' '+(d?'Guardar datos':'Generar código');drawProcedurePicker();codePreview();editorRecord();setupDocumentFields(d);$('cancelRecord').hidden=!d;$('editor').showModal();$('editName').focus()}
function coincidenceList(){
 if(editId)return;
 const q=$('editName').value.trim(),matches=C.registrationMatches(docs,q);
 const labels={exact:'Mismo nombre',name:'Coincidencia en el nombre',metadata:'Coincidencia en código, responsable o notas'};
 $('coincidences').innerHTML=matches.length?`<div class="match-box"><div class="match-title">${icon('search')} Documentos coincidentes y similares <span class="match-count">${matches.length}</span></div><div class="match-results" role="region" aria-label="Todas las coincidencias" tabindex="0">${matches.map(({d,s,kind})=>`<div class="match-item"><div><b>${esc(d.name)}</b><span class="subtext">${esc(d.code)} · ${labels[kind]||`Nombre similar · ${Math.round(s*100)}% de coincidencia de palabras`}</span></div><button type="button" class="secondary" data-inspect="${esc(d.id)}">Consultar</button></div>`).join('')}</div><label class="confirm-new"><input type="checkbox" id="confirmNew">Registrar como documento nuevo</label></div>`:C.norm(q).length>=2?'<div class="match-empty" role="status">Sin coincidencias en el catálogo.</div>':'';
}
document.addEventListener('click',e=>{const close=e.target.closest('[data-close]');if(close){$(close.dataset.close).close();return}const edit=e.target.closest('[data-edit]');if(edit){openEditor(edit.dataset.edit);return}const up=e.target.closest('[data-upload]');if(up){openUpload(up.dataset.upload,up.dataset.source);return}const f=e.target.closest('[data-file]');if(f){viewFile(f.dataset.file,f.hasAttribute('data-file-index')?Number(f.dataset.fileIndex):undefined);return}const link=e.target.closest('[data-related]');if(link){const d=docs.find(x=>x.id===link.dataset.related);if(d.type==='PRO')openProcedure(d.id);else showDetail(d.id);return}const doc=e.target.closest('[data-doc]');if(doc){showDetail(doc.dataset.doc);return}const proc=e.target.closest('[data-proc]');if(proc){openProcedure(proc.dataset.proc);return}const linked=e.target.closest('[data-linked-doc]');if(linked){$('procedureDialog').close();setView('catalog');$('search').value='';filters.search='';showDetail(linked.dataset.linkedDoc);return}const rm=e.target.closest('[data-remove-proc]');if(rm){selectedProcedures=selectedProcedures.filter(x=>x!==rm.dataset.removeProc);drawProcedurePicker();return}const inspect=e.target.closest('[data-inspect]');if(inspect){const matched=docs.find(d=>d.id===inspect.dataset.inspect);const available=publishedFiles(matched,links);if(available.length)viewFile(matched.id,available.length-1);else viewFile(matched.id);return}if(!e.target.closest('.filter-select')){document.querySelectorAll('.filter-menu').forEach(m=>m.hidden=true);document.querySelectorAll('.filter-trigger').forEach(b=>b.setAttribute('aria-expanded','false'))}});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('tr[data-doc],tr[data-proc],tr[data-linked-doc]')){e.preventDefault();e.target.click()}});
$('search').oninput=()=>{filters.search=$('search').value;renderRows()};$('clearFilters').onclick=()=>{Object.keys(filters).forEach(k=>filters[k]='');$('search').value='';renderFilters();renderRows()};$('catalogTab').onclick=()=>setView('catalog');$('proceduresTab').onclick=()=>setView('procedures');$('statsOpen').onclick=renderStats;$('newDocument').onclick=()=>openEditor();$('editName').oninput=coincidenceList;$('editType').onchange=()=>{codePreview();drawProcedurePicker()};$('editMacro').onchange=codePreview;$('editRecord').onchange=editorRecord;$('editUpload').onclick=()=>openUpload(editId);
function registrationDate(value){return platformRegistrationDate(value)}
$('exportCsv').onclick=()=>{if(consultationAccess)return;const cell=v=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"',rows=[['Código','Documento','Responsable','Macroproceso','Tipo','Ola','Fecha de alta','Origen de fecha','Estado','Comentarios','Categoría del problema','Acción a tomar'],...C.filter(docs,filters).map(d=>[d.code,d.name,d.meta.owner,d.macro,d.type,d.meta.wave,documentRegistrationDate(d),registrationOrigin(d),documentStatus(d),documentComments(d),openDocumentAlerts(d).map(a=>a.category).join(" | "),openDocumentAlerts(d).map(a=>a.action).join(" | ")])],url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download='AFAL_catalogo.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)};

'use strict';
const typeColors=['#005B7E','#007EB7','#00B3EF','#438DA9','#66C2E4','#A6DEEF','#D6F1F9'];
let procedureCurrent=null,procedureDocument=null,procMacro='',procQuery='',procLoad='';
const procedureTableState={queries:{},sort:{}};
const readerContexts=new Map();
function waveChartMarkup(){const waves=C.waveCounts(docs,D.types),max=Math.max(1,...waves.map(w=>w.total));return `<section class="chart-card waves-card"><div class="panel-heading"><h3>${icon('chart')} Documentos por ola de implementación</h3><span class="chart-total">${docs.length} <small>documentos</small></span></div><div class="chart-legend">${D.types.map((t,i)=>`<span><i style="background:${typeColors[i]}"></i>${esc(t.id)} · ${esc(t.name)}</span>`).join('')}</div><div class="wave-bars" role="img" aria-label="Documentos por ola y tipo. Total ${docs.length}">${waves.map(w=>`<div class="wave-bar-row"><b>${esc(w.label)}</b><div class="wave-track"><div class="wave-stack" style="width:${w.total/max*100}%">${w.counts.map((t,i)=>t.count?`<span style="width:${t.count/w.total*100}%;background:${typeColors[i]};color:${i>3?'#005B7E':'white'}" title="${esc(w.label)} · ${esc(t.type)}: ${t.count}">${t.count/w.total>.075?t.count:''}</span>`:'').join('')}</div></div><strong>${w.total}</strong></div>`).join('')}</div><details class="wave-table"><summary>Ver cantidades por ola y tipo</summary><div class="stats-table-scroll"><table class="stats-table"><thead><tr><th>Ola</th>${D.types.map(t=>`<th>${esc(t.id)}</th>`).join('')}<th>Total</th></tr></thead><tbody>${waves.map(w=>`<tr><td>${esc(w.label)}</td>${w.counts.map(t=>`<td>${t.count}</td>`).join('')}<td><b>${w.total}</b></td></tr>`).join('')}</tbody></table></div></details></section>`}
setView=function(v){if(['users','macros'].includes(v)&&!isGeneral){toast('Acceso exclusivo del Administrador general');return}view=v;const catalog=document.querySelector('main>.workspace');catalog.hidden=v!=='catalog';$('summary').hidden=false;$('statsPage').hidden=v!=='stats';$('usersPage').hidden=v!=='users';$('macrosPage').hidden=v!=='macros';$('macroCatalogOpen').classList.toggle('active',v==='macros');$('procedurePage').hidden=v!=='procedures';$('catalogTab').classList.toggle('active',v==='catalog');$('proceduresTab').classList.toggle('active',v==='procedures');$('statsOpen').classList.toggle('active',v==='stats');$('consultationLinksOpen').classList.toggle('active',v==='users');if(v==='users')mountUserManagement({host:$('usersBody'),api:manageUsers,docs,macros:D.macros,SearchSelect,esc,icon,toast});if(v==='macros')mountMacroCatalog({host:$('macrosBody'),api:manageMacros,esc,icon,toast,onChanged:refreshCloud});if(v==='catalog')renderRows();if(v==='procedures'){renderProcedureFilters();showProcedureInventory()}};
function showProcedureInventory(){
 procedureCurrent=null;procedureDocument=null;readerTokens.delete('procedureReaderContent');
 $('procedureInventory').hidden=false;$('procedureWorkspace').hidden=true;$('procedureBack').hidden=true;
 $('procedurePageTitle').innerHTML=icon('flow')+' Inventario de procedimientos';
 $('procedureToolbar').hidden=false;renderProcedureInventory();
}
function renderProcedureColumnHeaders(){
 const head=$('procedureInventoryHead');if(!head)return;
 head.innerHTML='<tr>'+procedureColumns.map(column=>`<th scope="col" data-procedure-column="${column.key}" aria-sort="none"><button class="procedure-column-sort" type="button" data-procedure-sort="${column.key}" aria-label="Ordenar por ${esc(column.label)}">${esc(column.label)} <span data-sort-indicator aria-hidden="true">↕</span></button><input type="search" data-procedure-query="${column.key}" aria-label="Filtrar por ${esc(column.label)}" placeholder="${esc(column.placeholder)}" value="${esc(procedureTableState.queries[column.key]||'')}" autocomplete="off"></th>`).join('')+'<th scope="col"><span class="sr-only">Acciones</span></th></tr>';
 updateProcedureSortHeaders();
}
function updateProcedureSortHeaders(){document.querySelectorAll('[data-procedure-column]').forEach(th=>{
 const active=procedureTableState.sort.key===th.dataset.procedureColumn,direction=active?procedureTableState.sort.direction:'';
 th.setAttribute('aria-sort',direction==='asc'?'ascending':direction==='desc'?'descending':'none');th.querySelector('[data-sort-indicator]').textContent=direction==='asc'?'↑':direction==='desc'?'↓':'↕';
 const button=th.querySelector('[data-procedure-sort]'),column=procedureColumns.find(c=>c.key===th.dataset.procedureColumn);
 button.setAttribute('aria-label','Ordenar por '+column.label+(direction==='asc'?' de mayor a menor':direction==='desc'?' · quitar orden':' de menor a mayor'));
});}
$('procedureInventoryHead').addEventListener('input',event=>{const input=event.target.closest('[data-procedure-query]');if(!input)return;procedureTableState.queries[input.dataset.procedureQuery]=input.value;updateProcedureSelection();});
$('procedureInventoryHead').addEventListener('click',event=>{const button=event.target.closest('[data-procedure-sort]');if(!button)return;const key=button.dataset.procedureSort,previous=procedureTableState.sort;procedureTableState.sort=previous.key!==key?{key,direction:'asc'}:previous.direction==='asc'?{key,direction:'desc'}:{};updateProcedureSortHeaders();updateProcedureSelection();});
renderProcedureColumnHeaders();
function renderProcedureInventory(){const list=procedureCandidates();$('procedureResults').textContent=list.length+' procedimientos';$('procedureInventoryRows').innerHTML=list.map(p=>`<tr class="document-row" data-proc="${esc(p.id)}" tabindex="0"><td class="code">${esc(p.code)}</td><td><b class="doc-name">${esc(p.name)}</b><span class="subtext">${esc(p.macro)} · ${waveLabel(p.meta.wave)||'Ola sin registrar'}</span></td><td>${esc(p.meta.owner||'Sin asignar')}</td><td><span class="procedure-count">${C.related(p,docs).length}</span></td><td>${procedureProgressBadge(p)}</td><td><button class="secondary" type="button" data-proc="${esc(p.id)}" aria-label="Abrir ${esc(p.code)}">${icon('eye')} Ver detalle</button></td></tr>`).join('')||'<tr><td colspan="6" class="empty-table">Sin procedimientos coincidentes</td></tr>'}

function procedureCandidates(){const base=C.filter(docs,{search:procQuery,macro:procMacro,type:'PRO'}).filter(p=>!procLoad||loadState(p)===procLoad);return filterProcedureTable(base,procedureTableState,p=>{const related=C.related(p,docs);return {count:related.length,progress:procedureLoadDetails(p,related,links)}})}
function renderProcedureFilters(){const candidates=procedureCandidates();$('procedureResults').textContent=candidates.length+' procedimientos';new SearchSelect($('procedureMacroFilter'),{id:'procMacro',label:'Macroproceso',options:D.macros.map(m=>({value:m.id,label:m.id+' · '+m.name})),value:procMacro,empty:'Todos los macroprocesos',onChange:value=>{procMacro=value;updateProcedureSelection()}});new SearchSelect($('procedureLoadFilter'),{id:'procLoad',label:'Estado de carga',options:[{value:'loaded',label:'Carga completa'},{value:'partial',label:'Carga parcial'},{value:'pending',label:'Sin carga'}],value:procLoad,empty:'Todos los estados de carga',onChange:value=>{procLoad=value;updateProcedureSelection()}});new SearchSelect($('procedureSelect'),{id:'procPick',label:'Seleccionar procedimiento',options:candidates.map(p=>({value:p.id,label:p.code+' · '+p.name,search:p.meta.owner+' '+p.macro})),value:procedureCurrent||'',empty:'Seleccionar procedimiento',onChange:value=>{if(value)openProcedure(value);else clearProcedureSelection()}})}
function clearProcedureSelection(){showProcedureInventory()}
function updateProcedureSelection(){renderProcedureFilters();renderProcedureInventory()}
openProcedure=function(id){const p=docs.find(d=>d.id===id&&d.type==='PRO');if(!p)return;if(view!=='procedures')setView('procedures');procedureCurrent=id;procedureDocument=null;$('procedureInventory').hidden=true;$('procedureWorkspace').hidden=false;$('procedureBack').hidden=false;$('procedureToolbar').hidden=true;$('procedurePageTitle').innerHTML=icon('flow')+' Documentos por procedimiento';renderProcedurePage(id)};
function renderProcedurePage(id,documentId=procedureDocument,sourceId=null){const p=docs.find(d=>d.id===id);if(!p)return;const children=C.related(p,docs);$('procedureData').innerHTML=`<div class="procedure-info-head"><span class="document-symbol">${icon('flow')}</span><span class="code">${esc(p.code)}</span><h2>${esc(p.name)}</h2>${procedureProgressBadge(p)}${pdfAvailabilityBadge(p)}</div><div class="procedure-info-body">${procedureDownloadMarkup(p,children)}${procedureMissingMarkup(p,children)}<dl class="details-grid">${field('Macroproceso',p.macro)}${field('Ola',waveLabel(p.meta.wave))}${field('Versión',publishedFiles(p,links)[0]?.version??p.meta.version)}${field('Fecha de emisión',p.meta.date)}${field('Fecha de alta',documentRegistrationDate(p))}${field('Origen de fecha',registrationOrigin(p),true)}${field('Responsable',p.meta.owner,true)}</dl><button class="procedure-original" data-procedure-file="${p.id}">${loadIndicator(loadState(p))} Ver procedimiento ${icon('arrow')}</button><h3>${icon('library')} Documentos relacionados <span class="count-pill">${children.length}</span></h3><div class="procedure-documents">${children.map(d=>`<button class="procedure-doc-button" data-procedure-file="${d.id}">${loadIndicator(loadState(d))}<span><b class="code">${esc(d.code)}</b><strong>${esc(d.name)}</strong><small>${esc(typeName(d.type))} · ${C.ready(d)?'Archivo cargado':'Carga pendiente'}</small></span>${icon('arrow')}</button>`).join('')||'<div class="empty-inline">Sin documentos relacionados</div>'}</div>${role==='admin'?`<div class="procedure-edit"><button class="secondary" data-edit="${p.id}">${icon('edit')} Editar datos</button></div>`:''}</div>`;const target=[p.id,...children.map(d=>d.id)].includes(documentId)?documentId:p.id;return showProcedureDocument(target,sourceId)}
function showProcedureDocument(id,sourceId=null){const d=docs.find(x=>x.id===id);if(!d)return;procedureDocument=id;document.querySelectorAll('[data-procedure-file]').forEach(b=>b.classList.toggle('selected',b.dataset.procedureFile===id));const ready=publishedFiles(d,links),matched=ready.findIndex(f=>f.id===sourceId),index=matched>=0?matched:Math.max(0,ready.length-1),f=ready[index];$('procedureViewer').innerHTML=`<div class="reader-heading"><div><span class="code">${esc(d.code)}</span><h2>${esc(d.name)}</h2></div>${f?`<button class="secondary" data-file="${d.id}" data-file-index="${index}">${icon('expand')} Ampliar</button>`:''}</div><div id="procedureReaderContent" class="reader-content"></div>`;if(f)return mountReader('procedureReaderContent',d.id,index);else $('procedureReaderContent').innerHTML='<div class="empty-detail">'+loadIndicator(false)+'<h2>Carga de documento pendiente</h2></div>'}
paths.expand='M8 3H3v5 M16 3h5v5 M3 16v5h5 M21 16v5h-5';
function mountReader(hostId,id,index=0){const d=docs.find(x=>x.id===id),f=publishedFiles(d,links)[index];if(!f)return;readerContexts.set(hostId,{d,f,sheet:0});renderReader(hostId)}
function renderReader(hostId){const host=$(hostId),ctx=readerContexts.get(hostId);if(!host||!ctx)return;const {d,f}=ctx,ext=f.name.split('.').pop().toUpperCase(),preview=f.preview;let content='';if(/\.pdf$/i.test(f.name))content=`<iframe class="document-frame" title="${esc(f.name)}" src="${esc(f.url)}"></iframe>`;else if(/\.(png|jpg|jpeg|webp)$/i.test(f.name))content=`<div class="image-reader"><img src="${esc(f.url)}" alt="${esc(f.name)}"></div>`;else if(preview?.kind==='spreadsheet'){const sheet=preview.sheets[ctx.sheet];content=`<div class="sheet-tabs" role="tablist" aria-label="Hojas del documento">${preview.sheets.map((s,i)=>`<button role="tab" aria-selected="${i===ctx.sheet}" class="sheet-tab ${i===ctx.sheet?'active':''}" data-reader="${hostId}" data-sheet="${i}">${esc(s.name)}</button>`).join('')}</div><div class="spreadsheet-reader" role="tabpanel"><div class="paper"><span class="content-label">Vista de contenido · Excel</span><h2>${esc(sheet?.name||f.name)}</h2>${sheet?.rows.map(row=>`<div class="sheet-row" style="grid-template-columns:repeat(${Math.min(3,row.cells.length)},minmax(0,1fr))">${row.cells.map(c=>`<div class="sheet-cell">${esc(c.text)}</div>`).join('')}</div>`).join('')||'<p>Sin contenido extraído</p>'}</div></div>`}else if(preview?.kind==='text')content=`<div class="text-reader"><article class="paper"><span class="content-label">Vista de contenido · Word</span><h2>${esc(d.name)}</h2>${preview.paragraphs.map(t=>'<p>'+esc(t)+'</p>').join('')}</article></div>`;else content=`<div class="empty-detail">${icon('file')}<h2>${esc(ext)} · Archivo original</h2><a href="${esc(f.url)}" download="${esc(f.name)}" class="original-link">${icon('download')} Abrir original</a></div>`;host.innerHTML=`<div class="reader-toolbar"><span>${icon('file')} ${esc(f.name)}</span><a href="${esc(f.url)}" download="${esc(f.name)}" class="original-link">${icon('download')} Original</a></div>${content}`}
viewFile=function(id,index=0){const d=docs.find(x=>x.id===id),f=publishedFiles(d,links)[index];if(!f)return;$('fileTitle').textContent=f.name;$('fileDialog').showModal();mountReader('fileBody',id,index)};
document.addEventListener('click',e=>{const p=e.target.closest('[data-procedure-file]');if(p){showProcedureDocument(p.dataset.procedureFile);return}const sheet=e.target.closest('[data-sheet][data-reader]');if(sheet){const ctx=readerContexts.get(sheet.dataset.reader);if(ctx){ctx.sheet=Number(sheet.dataset.sheet);renderReader(sheet.dataset.reader)}}});
$('procedureBack').onclick=showProcedureInventory;
$('statsOpen').onclick=()=>renderStats();$('proceduresTab').onclick=()=>setView('procedures');$('catalogTab').onclick=()=>setView('catalog');$('procedureSearch').oninput=()=>{procQuery=$('procedureSearch').value;updateProcedureSelection()};$('clearProcedureFilters').onclick=()=>{procQuery='';procMacro='';procLoad='';procedureTableState.queries={};procedureTableState.sort={};renderProcedureColumnHeaders();$('procedureSearch').value='';updateProcedureSelection()};

const db=window.supabase.createClient(config.url,config.publishableKey,{global:{fetch:(url,options)=>fetch(url,{...options,cache:"no-store"})}});
let consultationAccess=sessionStorage.getItem('afal-user-session')||'',isGeneral=false,currentUsername='';
sessionStorage.removeItem('afal-consultation-session');
let user=null,links=[],mutationBusy=false,editorRevision=null,createRequest=crypto.randomUUID(),refreshToken=0;
const blobUrls=new Map(),readerTokens=new Map(),readOnce=createReadQueue(),consultationReadOnce=createReadQueue();
async function rpc(name,args={}){const r=await db.rpc(name,args);if(r.error)throw r.error;return r.data}
async function allRows(table,modify=q=>q){let out=[];for(let i=0;;i+=1000){const r=await modify(db.from(table).select('*')).range(i,i+999);if(r.error)throw r.error;out.push(...r.data);if(r.data.length<1000)return out}}
function codePreview(){$('nextCode').textContent=editId?(docs.find(d=>d.id===editId)?.code||''):'Código automático al guardar'}
function applyRole(){ $('roleName').textContent=isGeneral?'Administrador general':(role==='admin'?'Administrador':'Consulta')+(currentUsername?' · '+currentUsername:'');$('newDocument').hidden=role!=='admin';$('consultationLinksOpen').hidden=!isGeneral||!!consultationAccess;$('macroCatalogOpen').hidden=!isGeneral||!!consultationAccess;$('exportCsv').hidden=!!consultationAccess;document.body.classList.toggle('consultation-mode',!!consultationAccess);if(selected)showDetail(selected);if(view==='procedures'&&procedureCurrent)renderProcedurePage(procedureCurrent)}
async function refreshCloud(){
 if(consultationAccess)return refreshConsultation();
 const token=++refreshToken;if(!await rpc('gd_is_member'))throw Error('Acceso no habilitado para este correo.');
 const r=await Promise.all([allRows('gd_documents',q=>q.is('deleted_at',null).order('code')),allRows('gd_files',q=>q.order('created_at')),allRows('gd_macros',q=>q.order('id')),allRows('gd_types',q=>q.order('id')),allRows('gd_pdf_consultations'),db.from('gd_members').select('*').eq('email',user.email.toLowerCase()).single(),allRows('gd_responsibles',q=>q.eq('active',true).order('position').order('name'))]);
 if(token!==refreshToken||!user)return;if(r[5].error)throw r[5].error;
 const [raw,files,macros,types,pairs,member,catalog]=r;responsibleCatalog=catalog;links=pairs;D.macros=macros;D.types=types;docs=raw.map(d=>({...d,files:files.filter(f=>f.document_id===d.id),consultationReady:consultationReady({id:d.id,files:files.filter(f=>f.document_id===d.id)},pairs)}));D.docs=docs;role=member.data.role||'viewer';isGeneral=member.data.is_general===true;currentUsername=isGeneral?'':member.data.display_name||'';
 $('appShell').hidden=false;$('loginCard').hidden=true;$('logoutDemo').hidden=false;$('syncTime').textContent='Actualizado '+new Date().toLocaleString('es-MX',{timeZone:'America/Tijuana'});$('roleName').title=user.email;
 renderSummary();renderFilters();renderRows();applyRole();if(!selected&&docs.length)showDetail(docs[0].id);if(view==='stats')renderStats();if(view==='procedures'){renderProcedureFilters();if(!procedureCurrent)renderProcedureInventory()}
}
function setMutationBusy(value){mutationBusy=value;for(const id of ['saveEditor','uploadSubmit','cancelRecord','refreshPreview','newDocument'])$(id).disabled=value;document.querySelectorAll('[data-close="editor"],[data-close="uploadDialog"]').forEach(b=>b.disabled=value)}
const baseOpenEditor=openEditor;openEditor=function(id=null){if(role!=='admin'||consultationAccess||mutationBusy)return;baseOpenEditor(id);editorRevision=docs.find(d=>d.id===id)?.revision;createRequest=crypto.randomUUID();if(!$('correctCode')||!$('useExistingCode'))return;const allowed=isGeneral&&!consultationAccess;$('correctCode').hidden=!allowed||!id;$('existingCodeAction').hidden=!allowed||!!id;$('useExistingCode').onchange()};

if($('useExistingCode'))$('useExistingCode').onchange=()=>{
 const manual=$('useExistingCode').checked&&!$('existingCodeAction').hidden;
 $('existingCodeFields').hidden=!manual;
 for(const id of ['existingCode','existingCodeReason']) $(id).required=manual;
};
function parseExistingCode(value){
 return value.trim().toUpperCase().match(/^(GA-[A-Z]{2}[0-9]{2,3})-([A-Z0-9]+)-([0-9]{3,9})$/);
}
if($('correctCode'))$('correctCode').onclick=async()=>{
 if(!isGeneral||consultationAccess||mutationBusy||!editId)return;
 const d=docs.find(doc=>doc.id===editId);
 const input=window.prompt('Nomenclatura actual: '+d.code+'\nEscribe la nueva nomenclatura completa.',d.code);
 if(input===null)return;
 const parts=parseExistingCode(input);
 if(!parts){$('formError').textContent='Escribe una nomenclatura válida.';return}
 if(parts[0]===d.code)return;
 const reason=window.prompt('Confirma el cambio de '+d.code+' a '+parts[0]+'.\nEscribe el motivo. Los cambios sin guardar en Editar datos se descartarán.');
 if(reason===null)return;
 setMutationBusy(true);
 try{
  await rpc('gd_assign_existing_code',{p_id:d.id,p_revision:editorRevision,p_code:parts[0],p_name:null,p_meta:null,p_request:null,p_reason:reason});
  $('editor').close();await refreshCloud();setView('catalog');showDetail(d.id);toast('Nomenclatura corregida');
 }catch(error){if($('editor').open)$('formError').textContent=error.message;else toast(error.message)}
 finally{setMutationBusy(false)}
};
async function saveCloudEditor(e){e.preventDefault();if(role!=='admin'||mutationBusy)return;const d=docs.find(d=>d.id===editId),m={...d?.meta,wave:$('editWave').value==='Piloto'?'Piloto':Number($('editWave').value)||null,version:$('editVersion').value.trim(),date:emissionDate($('editDate').value,d?.meta.date),...ownerMetadata(responsibleCatalog,selectedOwnerId,d?.meta),recordKnown:$('editRecord').value!=='',record:$('editRecord').value==='yes',period:$('editPeriod').value.trim(),retention:$('editRetention').value.trim(),custody:$('editCustody').value.trim(),notes:$('editNotes').value.trim(),procedureIds:$('editType').value==='PRO'?[]:[...selectedProcedures]};
 if(!editId&&$('confirmNew')&&!$('confirmNew').checked){$('formError').textContent='Confirma que es un documento nuevo.';return}
 if(!editId&&(!m.wave||!m.version||!m.date)){$('formError').textContent='Completa ola, versión y fecha.';return}
 if(!editId&&$('editType').value!=='PRO'&&!m.procedureIds.length){$('formError').textContent='Selecciona un procedimiento relacionado.';return}
 const manual=!editId&&isGeneral&&!consultationAccess&&$('useExistingCode')?.checked;
 const parts=manual?parseExistingCode($('existingCode').value):null;
 if(manual&&(!parts||parts[1]!==$('editMacro').value||parts[2]!==$('editType').value)){
  $('formError').textContent='El código existente debe coincidir con el macroproceso y el tipo seleccionados.';return
 }
 if(manual&&!window.confirm('Dar de alta con '+parts[0]+'?'))return;
 setMutationBusy(true);try{let id=editId;if(id)await rpc('gd_edit',{p_id:id,p_name:$('editName').value.trim(),p_meta:m,p_revision:editorRevision});else if(manual)id=await rpc('gd_assign_existing_code',{p_id:null,p_revision:null,p_code:parts[0],p_name:$('editName').value.trim(),p_meta:m,p_request:createRequest,p_reason:$('existingCodeReason').value});else id=await rpc('gd_register',{p_macro:$('editMacro').value,p_type:$('editType').value,p_name:$('editName').value.trim(),p_meta:m,p_request:createRequest});await refreshCloud();$('editor').close();setView('catalog');showDetail(id);toast(d?'Datos actualizados':'Registro creado · Carga de documento pendiente')}catch(error){$('formError').textContent=error.message}finally{setMutationBusy(false)}
}
function openUpload(id,sourceId=null){if(role!=='admin'||mutationBusy)return;const d=docs.find(d=>d.id===id);if(!d)return;uploadId=id;$('uploadForm').reset();$('uploadProgress').textContent='';$('uploadTitle').innerHTML=icon('upload')+' '+(C.ready(d)?'Reemplazar archivo':'Cargar documento');$('uploadCode').textContent=d.code;
 const ready=d.files.filter(f=>f.state==='ready'),available=ready.filter(f=>d.type==='PRO'?isExcel(f):supportsPdf(f.name));$('pdfPairFields').hidden=false;$('existingSource').innerHTML='<option value="">Cargar un original nuevo</option>'+available.map(f=>`<option value="${f.id}">v${esc(f.version)} · ${esc(f.name)}</option>`).join('');$('uploadFile').required=d.type!=='PRO';$('uploadFile').disabled=false;$('uploadVersion').disabled=false;$('uploadFile').closest('.drop-zone').hidden=false;$('consultationFile').required=false;document.querySelector('label[for="consultationFile"]').textContent='PDF de consulta (opcional con un original nuevo)';$('uploadSubmit').textContent='Cargar archivos';
 setVersionSelect('uploadVersion',nextVersion(d.files,d.meta.version));$('originalLabel').textContent=d.type==='PRO'?'Excel original':'Archivo original';if(sourceId&&available.some(f=>f.id===sourceId)){$('existingSource').value=sourceId;$('existingSource').onchange();$('uploadTitle').innerHTML=icon('upload')+' Cargar PDF de consulta'}$('uploadDialog').showModal();
}
$('existingSource').onchange=()=>{const f=docs.find(d=>d.id===uploadId)?.files.find(f=>f.id===$('existingSource').value);$('uploadFile').disabled=!!f;$('uploadFile').required=!f&&docs.find(d=>d.id===uploadId)?.type!=='PRO';$('uploadVersion').disabled=!!f;$('uploadFile').closest('.drop-zone').hidden=!!f;$('consultationFile').required=!!f;document.querySelector('label[for="consultationFile"]').textContent=f?'Selecciona el PDF final del original indicado':'PDF de consulta (opcional con un original nuevo)';$('uploadSubmit').textContent=f?'Guardar PDF de consulta':'Cargar archivos';if(f){$('uploadFile').value='';setVersionSelect('uploadVersion',f.version,true,true)}else{const d=docs.find(d=>d.id===uploadId);setVersionSelect('uploadVersion',nextVersion(d.files,d.meta.version))}};
async function uploadOne(documentId,file,version,sourceId=null){
 const bytes=await file.arrayBuffer(),hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
 if(/\.pdf$/i.test(file.name)&&new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')throw Error('El archivo seleccionado no contiene un PDF válido.');
 const match=docs.flatMap(d=>d.files.map(f=>({...f,doc:d}))).find(f=>f.sha256===hash&&['ready','pending'].includes(f.state));
 if(match){if(match.doc.id===documentId&&match.version===version&&(!sourceId||match.source_file_id===sourceId)){if(match.state==='ready')return match;if(match.created_by===user.id){await rpc('gd_finish_upload',{p_file:match.id});return {...match,state:'ready'}}}throw Error('Este archivo ya está registrado en '+match.doc.code)}
 const mime=/\.pdf$/i.test(file.name)?'application/pdf':file.type||'application/octet-stream',r=await rpc('gd_begin_upload',{p_id:documentId,p_name:file.name,p_hash:hash,p_size:file.size,p_mime:mime,p_version:version}),f=Array.isArray(r)?r[0]:r;
 const result=await db.storage.from(config.bucket).upload(f.storage_path,file,{contentType:mime,upsert:false});if(result.error)throw Error('Carga pendiente de confirmar: '+result.error.message);await rpc('gd_finish_upload',{p_file:f.id});return {...f,document_id:documentId,name:file.name,size:file.size,sha256:hash,version,state:'ready'};
}
async function uploadManualPdf(source,file){
 const document=docs.find(d=>d.id===source.document_id);if(document?.type!=='PRO'||links.some(pair=>pair.source_id===source.id)){const result=await importConsultationPdf(db,source,file,()=>window.confirm('¿Reemplazar el PDF de consulta de esta versión? El original se conserva.'));const key='gd-vistas-pdf/'+consultationPath(source);if(blobUrls.has(key)){URL.revokeObjectURL(blobUrls.get(key));blobUrls.delete(key)}return {source_id:source.id,storage_path:result.path,version:source.version,pdf_sha256:result.pdf_sha256,size:file.size}}

 const bytes=await file.arrayBuffer();if(new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')throw Error('Selecciona un PDF válido.');if(file.size>30*1048576)throw Error('El PDF de consulta admite hasta 30 MB.');
 const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join(''),path=consultationPath(source);
 const r=await db.storage.from('gd-vistas-pdf').upload(path,file,{contentType:'application/pdf',upsert:false});
 if(r.error){const previous=await db.storage.from('gd-vistas-pdf').download(path);if(previous.error)throw r.error;const oldHash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await previous.data.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('');if(oldHash!==hash)throw Error('Este original ya tiene otro PDF. Carga una nueva versión para reemplazarlo.');}
 await rpc('gd_finish_consultation',{p_source:source.id,p_hash:hash});return {source_id:source.id,storage_path:path,version:source.version,pdf_sha256:hash,size:file.size};
}
function reconcileUploadedDocument(documentId,source,pair){
 const result=mergeConfirmedUpload(docs,links,documentId,source,pair);docs=result.documents;links=result.pairs;D.docs=docs;
}
async function renderUploadedDocument(documentId,sourceId,focus){
 renderSummary();renderRows();if(focus||selected===documentId)showDetail(documentId);
 const tasks=[];
 if(view==='procedures'&&procedureCurrent)tasks.push(renderProcedurePage(procedureCurrent,focus?documentId:procedureDocument,sourceId));
 const shown=readerContexts.get('fileBody');
 if($('fileDialog').open&&shown?.d.id===documentId){
  const d=docs.find(d=>d.id===documentId),ready=publishedFiles(d,links);$('fileTitle').textContent=d.name;
  tasks.push(mountReader('fileBody',documentId,Math.max(0,ready.findIndex(f=>f.id===sourceId))));
 }
 await Promise.all(tasks);
}
async function uploadCloud(e){
 e.preventDefault();if(role!=='admin'||mutationBusy)return;
 const d=docs.find(d=>d.id===uploadId),version=$('uploadVersion').value.trim(),existing=d.files.find(f=>f.id===$('existingSource').value),original=$('uploadFile').disabled?null:$('uploadFile').files[0],pdf=$('consultationFile').files[0];
 try{validatePairSelection({original,pdf,existing,version});if(d.type==='PRO'&&!existing&&(!original||!isExcel(original)))throw Error('Selecciona el Excel o vincula el PDF a un Excel cargado.')}catch(error){$('uploadProgress').textContent=error.message;return}
 setMutationBusy(true);let source=existing,pair=null,originalSaved=false;
 try{
  if(original){$('uploadProgress').textContent='Guardando original…';source=await uploadOne(d.id,original,version);originalSaved=true}
  if(pdf){$('uploadProgress').textContent='Guardando PDF final…';if(source)pair=await uploadManualPdf(source,pdf);else{source=await uploadOne(d.id,pdf,version);originalSaved=true}}
  let cleanupPending=false;
  if((original&&d.type!=='PRO')||(pair&&d.type==='PRO')){
   const result=await db.functions.invoke('gd-replace-file',{body:{file_id:source.id}});
   if(result.error){await refreshCloud();throw Error('El archivo se guardó, pero falta confirmar el reemplazo. Vuelve a intentar.');}
   cleanupPending=result.data.cleanupPending;
  }
  $('uploadProgress').textContent='';$('uploadDialog').close();if($('editor').open)$('editor').close();
  const message=pair?'PDF guardado y vinculado al original':pdf?'PDF guardado':'Archivo guardado';toast(message+' · Actualizando visor…');
  let cached=false;
  const result=await synchronizeConfirmedUpload({
   render:async focus=>{
    reconcileUploadedDocument(d.id,source,pair);
    if(pair&&!cached){const key='gd-vistas-pdf/'+pair.storage_path;if(blobUrls.has(key))URL.revokeObjectURL(blobUrls.get(key));blobUrls.set(key,URL.createObjectURL(pdf));cached=true}
    $('syncTime').textContent='Actualizado '+new Date().toLocaleString('es-MX',{timeZone:'America/Tijuana'});
    await renderUploadedDocument(d.id,source.id,focus);
   },
   refresh:()=>refreshCloud()
  });
  if(result.displayError)toast(message+' · No se pudo actualizar el visor; el archivo se conserva.');
  else if(result.syncError)toast(message+' · Visor actualizado; sincronización general pendiente.');
  else if(cleanupPending)toast(message+' · Limpieza del almacenamiento pendiente.');
  else if(d.type==='PRO'&&!pair)toast('Excel guardado. Carga el PDF final para completar el reemplazo.');
  else toast(message+' · Visor y estado actualizados.');
  if(d.type!=='PRO'&&!pdf&&original&&supportsPdf(original.name))getPdfPreview(db,source.id).then(()=>toast('PDF de consulta generado')).catch(error=>toast('Original guardado · '+error.message));
 }catch(error){
  $('uploadProgress').textContent=(originalSaved?'Original guardado; PDF pendiente. ':'')+error.message;
  toast(originalSaved?'El original quedó guardado. Revisa el PDF pendiente.':'No se completó la carga. Revisa el mensaje del formulario.');
  await refreshCloud().catch(()=>{});
 }finally{setMutationBusy(false)}
}

async function fileBlob(f,bucket=config.bucket,path=f.storage_path){
 const key=bucket+'/'+path;if(blobUrls.has(key))return blobUrls.get(key);
 return readOnce(key,async()=>{if(blobUrls.has(key))return blobUrls.get(key);const r=consultationAccess?{data:await consultationRequest('file',{token:consultationAccess,file_id:f.id,variant:bucket==='gd-vistas-pdf'?'pdf':'original'})}:await db.storage.from(bucket).download(path);if(r.error)throw r.error;
  // An upload may have replaced this PDF while the previous read was in flight.
  if(blobUrls.has(key))return blobUrls.get(key);
  const url=URL.createObjectURL(r.data);blobUrls.set(key,url);return url});
}
async function downloadOriginal(id){if(consultationAccess)return;const f=docs.flatMap(d=>d.files).find(f=>f.id===id);if(!f)return;const url=await fileBlob(f),a=document.createElement('a');a.href=url;a.download=f.name;a.click()}
mountReader=async function(hostId,id,index=0){const d=docs.find(d=>d.id===id),files=publishedFiles(d,links),original=files[index],host=$(hostId),token=crypto.randomUUID();if(!host)return;readerContexts.set(hostId,{d,f:original,index,sheet:0});readerTokens.set(hostId,token);if(!original){host.innerHTML='<div class="empty-detail">'+loadIndicator(false)+'<h2>Carga de documento pendiente</h2></div>';return}
 host.innerHTML='<div class="empty-detail" role="status">Cargando documento…</div>';
 try{if(consultationAccess){const access=consultationAccess;prepareConsultationPdf().catch(()=>{});const blob=await consultationReadOnce(access+':'+original.id,()=>consultationRequest('file',{token:access,file_id:original.id,variant:'pdf'}));if(consultationAccess!==access)return;if(readerTokens.get(hostId)!==token||!host.isConnected)return;await mountConsultationPdf(host,blob,()=>readerTokens.get(hostId)===token&&host.isConnected);return}
 const f=original,manual=getManualPdf(f,links);let url,ext=f.name.split('.').pop().toLowerCase(),displayName=f.name;
 if(manual){url=await fileBlob(f,'gd-vistas-pdf',manual.storage_path);ext='pdf';displayName=f.name.replace(/\.[^.]+$/,'.pdf')}
 else if(supportsPdf(f.name)){
  if(d.type==='PRO'){host.innerHTML=`<div class="reader-error"><h2>PDF de consulta pendiente</h2><button class="secondary" data-download="${f.id}">${icon('download')} Descargar original</button>${role==='admin'?`<button class="primary" data-upload="${d.id}" data-source="${f.id}">${icon('upload')} Cargar PDF final</button>`:''}</div>`;return}
  url=await existingPdfOrConvert(()=>fileBlob(f,'gd-vistas-pdf',consultationPath(f)),async()=>{
   const p=await getPdfPreview(db,f.id,text=>{if(readerTokens.get(hostId)===token)host.textContent=text});return fileBlob(f,p.bucket,p.path);
  });ext='pdf';displayName=f.name.replace(/\.[^.]+$/,'.pdf');
 }else url=await fileBlob(f);
 if(readerTokens.get(hostId)!==token||!host.isConnected)return;
 if(ext==='pdf'&&host.closest('#compareDialog')){
  const blob=await (await fetch(url)).blob();
  if(readerTokens.get(hostId)!==token||!host.isConnected)return;
  await mountConsultationPdf(host,blob,()=>readerTokens.get(hostId)===token&&host.isConnected);
  return;
 }
 const content=ext==='pdf'?`<iframe class="document-frame" title="${esc(displayName)}" src="${esc(url)}"></iframe>`:['png','jpg','jpeg','gif','webp'].includes(ext)?`<div class="image-reader"><img src="${esc(url)}" alt="${esc(f.name)}"></div>`:'<div class="empty-detail">Vista previa no disponible para este formato.</div>';
 host.innerHTML=`<div class="reader-toolbar"><span>${icon('file')} ${esc(displayName)} · v${esc(f.version)}</span><button class="secondary" data-download="${original.id}">${icon('download')} Original</button>${manual?`<a class="original-link" href="${esc(url)}" download="${esc(displayName)}">${icon('download')} PDF final</a>`:''}</div>${content}`;
 }catch(error){if(readerTokens.get(hostId)!==token)return;if(consultationAccess){host.innerHTML=`<div class="reader-error"><p>${esc(error.message)}</p><button class="secondary" data-retry-host="${hostId}" data-reader-doc="${id}" data-reader-index="${index}">Reintentar</button></div>`;return}host.innerHTML=`<div class="reader-error"><p>${esc(error.message)}</p><button class="primary" data-retry-host="${hostId}" data-reader-doc="${id}" data-reader-index="${index}">Reintentar</button><button class="secondary" data-download="${original.id}">Descargar original</button>${role==='admin'?`<button class="primary" data-upload="${d.id}" data-source="${original.id}">Cargar PDF de consulta</button>`:''}</div>`}
};
viewFile=function(id,index){const d=docs.find(d=>d.id===id),files=publishedFiles(d,links);if(index===undefined)index=Math.max(0,files.length-1);$('fileTitle').textContent=d?.name||'Documento';$('fileDialog').showModal();mountReader('fileBody',id,index)};
const baseShowDetail=showDetail;showDetail=function(id){baseShowDetail(id);const d=docs.find(d=>d.id===id);if(!d)return;const manualSource=d.files.filter(f=>f.state==='ready'&&supportsPdf(f.name)).at(-1);if(role==='admin'&&d.type!=='PRO'&&manualSource)$('detailPanel').insertAdjacentHTML('beforeend',`<div class="detail-actions"><button class="secondary" data-upload="${d.id}" data-source="${manualSource.id}">${icon('upload')} Cargar PDF de consulta</button></div>`);const unpaired=d.type==='PRO'&&d.files.some(f=>f.state==='ready'&&supportsPdf(f.name)&&!links.some(p=>p.source_id===f.id));if(unpaired)$('detailPanel').insertAdjacentHTML('beforeend','<p class="file-pair-state">PDF final de consulta pendiente</p>');
 const pending=d.files.filter(f=>f.state==='pending'&&f.created_by===user?.id);if(role==='admin'&&pending.length)$('detailPanel').insertAdjacentHTML('beforeend',pending.map(f=>`<div class="reader-error">${loadIndicator(false)} ${esc(f.name)}<button data-finish-upload="${f.id}">Verificar carga</button><button data-discard-upload="${f.id}">Descartar intento</button></div>`).join(''));
};
document.addEventListener('click',async e=>{try{const down=e.target.closest('[data-download]');if(down){await downloadOriginal(down.dataset.download);return}const retry=e.target.closest('[data-retry-host]');if(retry){await mountReader(retry.dataset.retryHost,retry.dataset.readerDoc,Number(retry.dataset.readerIndex));return}const finish=e.target.closest('[data-finish-upload]'),discard=e.target.closest('[data-discard-upload]');if((finish||discard)&&role==='admin'&&!mutationBusy){await rpc(finish?'gd_finish_upload':'gd_fail_upload',{p_file:(finish||discard).dataset[finish?'finishUpload':'discardUpload']});await refreshCloud();if(selected)showDetail(selected)}}catch(error){toast(error.message)}});
$('cancelRecord').onclick=async()=>{if(role!=='admin'||mutationBusy||!editId)return;const d=docs.find(d=>d.id===editId);if(d.type==='PRO'&&C.related(d,docs).length){toast('Retira o reasigna sus documentos relacionados antes de cancelar.');return}const reason=window.prompt('Motivo para cancelar '+d.code+' y liberar su número:');if(!reason)return;if(reason.trim().length<3){toast('Indica un motivo de al menos tres caracteres.');return}setMutationBusy(true);try{await rpc('gd_cancel',{p_id:d.id,p_reason:reason});$('editor').close();selected=null;if(procedureCurrent===d.id)clearProcedureSelection();await refreshCloud();toast('Registro cancelado · Número disponible para otra alta')}catch(error){toast(error.message)}finally{setMutationBusy(false)}};
$('editorForm').onsubmit=saveCloudEditor;$('uploadForm').onsubmit=uploadCloud;
$('refreshPreview').onclick=()=>refreshCloud().catch(e=>toast(e.message));
for(const id of ['editor','uploadDialog'])$(id).addEventListener('cancel',e=>{if(mutationBusy)e.preventDefault()});
$('fileDialog').addEventListener('close',()=>{readerTokens.delete('fileBody');$('fileBody').replaceChildren()});
$('logoutDemo').onclick=async()=>{if(consultationAccess){await consultationRequest('signout',{token:consultationAccess}).catch(()=>{});sessionStorage.removeItem('afal-user-session');for(const u of blobUrls.values())URL.revokeObjectURL(u);blobUrls.clear();location.hash='';location.reload();return}const {data}=await db.auth.getSession();if(data.session)await consultationRequest('admin_signout',{},data.session.access_token).catch(()=>{});await db.auth.signOut();location.reload()};
$('loginForm').onsubmit=async e=>{e.preventDefault();$('loginSubmit').disabled=true;$('loginMessage').textContent='Abriendo catálogo…';try{const r=await db.auth.signInWithPassword({email:$('loginEmail').value.trim(),password:$('loginPassword').value});if(r.error)throw r.error;consultationAccess='';sessionStorage.removeItem('afal-user-session');user=r.data.user;$('loginPassword').value='';await refreshCloud();$('loginMessage').textContent=''}catch(error){$('loginMessage').textContent=error.message}finally{$('loginSubmit').disabled=false}};
async function refreshConsultation(){
 const token=++refreshToken,data=await consultationRequest('catalog',{token:consultationAccess});if(token!==refreshToken)return;
 responsibleCatalog=[];links=data.pairs;D.macros=data.macros;D.types=data.types;role='viewer';isGeneral=false;currentUsername=data.profile.username;user=null;
 docs=data.documents.map(d=>({...d,files:data.files.filter(f=>f.document_id===d.id),consultationReady:consultationReady({id:d.id,files:data.files.filter(f=>f.document_id===d.id)},links)}));D.docs=docs;
 $('appShell').hidden=false;$('loginCard').hidden=true;$('logoutDemo').hidden=false;$('logoutDemo').innerHTML='Salir de consulta '+icon('exit');$('roleName').title='Usuario: '+currentUsername;$('syncTime').textContent='Actualizado '+new Date().toLocaleString('es-MX',{timeZone:'America/Tijuana'});
 renderSummary();renderFilters();renderRows();applyRole();if(!selected&&docs.length)showDetail(docs[0].id);if(view==='stats')renderStats();if(view==='procedures'){renderProcedureFilters();if(!procedureCurrent)renderProcedureInventory()}
}
async function manageUsers(action,body={}){if(!isGeneral||consultationAccess)throw Error('Solo el Administrador general puede gestionar usuarios');const {data,error}=await db.auth.getSession();if(error||!data.session)throw Error('Inicia sesión como Administrador general');return consultationRequest(action,body,data.session.access_token)}
$('consultationLinksOpen').onclick=()=>setView('users');
function loginMode(mode){$('loginForm').hidden=mode!=='admin';$('consultationLoginForm').hidden=mode!=='consultation';$('adminLoginTab').classList.toggle('active',mode==='admin');$('consultationLoginTab').classList.toggle('active',mode==='consultation');$('loginPassword').value='';$('consultationPassword').value=''}
$('adminLoginTab').onclick=()=>loginMode('admin');$('consultationLoginTab').onclick=()=>loginMode('consultation');
$('consultationLoginForm').onsubmit=async e=>{e.preventDefault();$('consultationLoginSubmit').disabled=true;$('consultationLoginMessage').textContent='Abriendo catálogo…';try{
 const r=await consultationRequest('signin',{username:$('appUsername').value.trim(),password:$('consultationPassword').value});$('consultationPassword').value='';
 if(r.mode==='admin'){consultationAccess='';sessionStorage.removeItem('afal-user-session');const signed=await db.auth.setSession(r.session);if(signed.error)throw signed.error;user=signed.data.user;await refreshCloud()}
 else{consultationAccess=r.token;sessionStorage.setItem('afal-user-session',r.token);await refreshConsultation()}
 $('consultationLoginMessage').textContent='';
}catch(error){sessionStorage.removeItem('afal-user-session');consultationAccess='';$('consultationLoginMessage').textContent=error.message}finally{$('consultationLoginSubmit').disabled=false}};
document.addEventListener('keydown',e=>{if(consultationAccess&&(e.ctrlKey||e.metaKey)&&['s','p'].includes(e.key.toLowerCase()))e.preventDefault()});
icons();$('logoutDemo').hidden=true;$('consultationLinksOpen').hidden=true;loginMode('consultation');
try{if(consultationAccess){await refreshConsultation()}else{const r=await db.auth.getUser();if(r.data.user){user=r.data.user;await refreshCloud()}}}catch(error){if(consultationAccess){sessionStorage.removeItem('afal-user-session');consultationAccess='';$('consultationLoginMessage').textContent=error.message}else $('loginMessage').textContent=error.message}

async function manageMacros(action,args={}){if(!isGeneral||consultationAccess)throw Error('Solo el Administrador general puede gestionar macroprocesos');const name={list:'gd_macro_catalog',save:'gd_macro_save',delete:'gd_macro_delete'}[action];if(!name)throw Error('Operación no válida');return rpc(name,args)}
$('macroCatalogOpen').onclick=()=>setView('macros');

const comparisonSides=['Left','Right'];
$('compareOpen')?.addEventListener('click',()=>{
 const options=docs.filter(d=>publishedFiles(d,links).length).map(d=>({value:d.id,label:d.code+' · '+d.name}));
 for(const side of comparisonSides){
  const readerId='compare'+side+'Reader';
  const pickerId='compare'+side+'Picker';
  const clear=()=>{
   readerTokens.delete(readerId);
   readerContexts.delete(readerId);
   $(readerId).textContent='Selecciona un documento cargado.';
  };
  clear();
  new SearchSelect($(pickerId),{
   id:pickerId+'Select',label:side==='Left'?'Documento izquierdo':'Documento derecho',options,empty:'Quitar documento',
   onChange:id=>{
    if(!id){clear();return}
    const doc=docs.find(d=>d.id===id);
    const index=publishedFiles(doc,links).length-1;
    mountReader(readerId,id,index);
   }
  });
 }
 $('compareDialog').showModal();
});
$('compareDialog')?.addEventListener('close',()=>{
 for(const side of comparisonSides){
  const readerId='compare'+side+'Reader';
  readerTokens.delete(readerId);
  readerContexts.delete(readerId);
  $(readerId).replaceChildren();
 }
});

$('detailPanel').addEventListener('click',async event=>{
 const button=event.target.closest('[data-resolve-alert]');
 if(!button||role!=='admin'||mutationBusy)return;
 const doc=docs.find(d=>d.id===selected);
 const alert=doc&&openDocumentAlerts(doc)[Number(button.dataset.resolveAlert)];
 if(!alert||!window.confirm('¿Confirmas que corregiste esta alerta? '+alert.detail))return;
 setMutationBusy(true);
 button.disabled=true;
 try{
  await rpc('gd_resolve_document_alert',{p_id:doc.id,p_detail:alert.detail,p_revision:doc.revision});
  await refreshCloud();showDetail(doc.id);toast('Corrección confirmada');
 }catch(error){toast(error.message);button.disabled=false}
 finally{setMutationBusy(false)}
});
