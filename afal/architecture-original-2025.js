// Original workbook stays private and immutable; load only when this view is opened.
const ORIGINAL_2025_SHA256='ad38234d38a326ebfa9f589f971bd676baec9fda27537257e18486cef8533ec5';
const original2025={data:null,pending:null,error:'',search:'',filters:new Map(),hidden:new Set(),sort:null,page:0,size:100,index:[],filterOptions:[]};
function original2025Text(value){return value===null||value===undefined?'':String(value);}
function openArchitectureOriginal2025(){if(architectureMatrixEditActive())return inputAlert('Guarda o cancela la edición de la matriz antes de abrir la referencia.');state.view='original2025';render();}
async function loadArchitectureOriginal2025(){
 if(original2025.pending||original2025.data)return;
 original2025.error='';
 original2025.pending=(async()=>{
  try{
   const data=await parent.afalReadOriginalArchitecture2025();
   if(data?.sha256!==ORIGINAL_2025_SHA256||data.workbook?.format!=='afal-original-architecture-2025-v1'||!Array.isArray(data.workbook.rows)||!Array.isArray(data.workbook.columns))throw Error('La referencia no coincide con el archivo original verificado.');
   original2025.data=data;original2025.hidden=new Set(data.workbook.columns.flatMap((c,i)=>c.hidden?[i]:[]));
   original2025.index=data.workbook.rows.map((row,i)=>({row,i,search:normText(row.values.map(original2025Text).join(' '))}));
  }catch(error){original2025.error=error.message||String(error);}
  finally{original2025.pending=null;if(state.view==='original2025')renderArchitectureOriginal2025();}
 })();
 await original2025.pending;
}
function original2025FilteredRows(){
 const query=normText(original2025.search);
 const rows=original2025.index.filter(item=>(!query||item.search.includes(query))&&[...original2025.filters].every(([col,values])=>values.has(original2025Text(item.row.values[col]))));
 const sort=original2025.sort;
 if(sort)rows.sort((a,b)=>original2025Text(a.row.values[sort.col]).localeCompare(original2025Text(b.row.values[sort.col]),'es',{numeric:true,sensitivity:'base'})*sort.direction||a.i-b.i);
 return rows;
}
function original2025CellStyle(key){
 const style=original2025.data.workbook.styles[key]||{},parts=[];
 if(/^#[0-9a-f]{6}$/i.test(style.fill||''))parts.push('background:'+style.fill);
 if(/^#[0-9a-f]{6}$/i.test(style.color||''))parts.push('color:'+style.color);
 if(style.bold)parts.push('font-weight:600');
 if(style.italic)parts.push('font-style:italic');
 if(style.strike)parts.push('text-decoration:line-through');
 if(['left','center','right'].includes(style.align))parts.push('text-align:'+style.align);
 return parts.join(';');
}
let original2025SearchTimer;
function searchOriginal2025(value){original2025.search=value;original2025.page=0;clearTimeout(original2025SearchTimer);original2025SearchTimer=setTimeout(()=>{if(state.view==='original2025')renderArchitectureOriginal2025();},120);}
function clearOriginal2025Filters(){original2025.search='';original2025.filters.clear();original2025.sort=null;original2025.page=0;renderArchitectureOriginal2025();}
function sortOriginal2025(col){const old=original2025.sort;original2025.sort=old?.col===col?(old.direction===1?{col,direction:-1}:null):{col,direction:1};original2025.page=0;renderArchitectureOriginal2025();}
function pageOriginal2025(delta){original2025.page+=delta;renderArchitectureOriginal2025();}
function renderArchitectureOriginal2025(){
 const view=$('#view'),focus=document.activeElement?.id==='original2025Search',cursor=focus?document.activeElement.selectionStart:null,oldScroll=view.querySelector('.original2025TableWrap')?.scrollLeft||0;
 const nav=`<nav class="analysisViewActions" aria-label="Vistas de arquitectura"><button class="btn" onclick="navigateAnalysis('bank')">Matriz vigente</button><button class="btn" onclick="navigateAnalysis('bpmn')">Flujos BPMN</button><button class="btn" onclick="navigateAnalysis('map')">Mapa de procesos</button><button class="btn" onclick="navigateAnalysis('process')">Procesos 50/50</button><button class="btn primary" aria-current="page">Arquitectura original versión 2025</button></nav>`;
 $('#crumb').innerHTML='';
 if(!original2025.data){
  view.innerHTML=`<section class="original2025Shell">${nav}<h3>Arquitectura original versión 2025</h3><div class="empty" role="status">${original2025.error?esc(original2025.error)+' <button class="btn" onclick="loadArchitectureOriginal2025()">Reintentar</button>':'Cargando la referencia original…'}</div></section>`;
  if(!original2025.error&&!original2025.pending)void loadArchitectureOriginal2025();return;
 }
 const data=original2025.data,w=data.workbook,visible=w.columns.flatMap((c,i)=>original2025.hidden.has(i)?[]:[i]),rows=original2025FilteredRows(),pages=Math.max(1,Math.ceil(rows.length/original2025.size));
 original2025.page=Math.max(0,Math.min(pages-1,original2025.page));
 const shown=rows.slice(original2025.page*original2025.size,(original2025.page+1)*original2025.size);
 const active=original2025.filters.size;
 view.innerHTML=`<section class="original2025Shell">${nav}<header class="original2025Title"><div><h3>Arquitectura original versión 2025</h3><p>Referencia fija · Sólo lectura · ${esc(data.filename)} · ${esc(w.sheetName)}</p></div><button class="btn" id="original2025Download" onclick="downloadArchitectureOriginal2025()">${iconSvg('download')} Descargar Excel original</button></header><div class="original2025Tools"><label class="afalStandardSearch"><span>Buscar en la matriz original</span><input type="search" id="original2025Search" value="${esc(original2025.search)}" placeholder="Macroproceso, proceso, nombre, código, comentarios…" oninput="searchOriginal2025(this.value)"></label><button class="btn" onclick="openOriginal2025Columns()">Columnas (${visible.length}/${w.columns.length})</button><button class="btn" onclick="clearOriginal2025Filters()" ${!active&&!original2025.search&&!original2025.sort?'disabled':''}>Limpiar filtros${active?' ('+active+')':''}</button><span role="status"><b>${rows.length}</b> de <b>${w.rows.length}</b> filas · ${original2025.sort?'Orden de consulta':'Orden del archivo original'}</span></div><div class="original2025TableWrap" tabindex="0" aria-label="Matriz original 2025, desplazamiento horizontal"><table class="original2025Table"><colgroup><col style="width:48px">${visible.map(i=>`<col style="width:${w.columns[i].width}px">`).join('')}</colgroup><thead><tr><th scope="col">Fila<br>Excel</th>${visible.map(i=>{const c=w.columns[i],sort=original2025.sort?.col===i?original2025.sort.direction:0;return `<th scope="col" style="${original2025CellStyle(c.style)}" aria-sort="${sort===1?'ascending':sort===-1?'descending':'none'}"><div class="original2025Head"><button class="original2025Sort" title="Ordenar por ${esc(c.label)}" onclick="sortOriginal2025(${i})">${esc(c.label)}${sort===1?' ↑':sort===-1?' ↓':''}</button><button class="matrixFilterBtn ${original2025.filters.has(i)?'active':''}" aria-label="Filtrar ${esc(c.label)}" onclick="openOriginal2025Filter(${i})">${iconSvg('filter')}</button></div></th>`;}).join('')}</tr></thead><tbody>${shown.map(({row})=>`<tr><th scope="row">${row.sourceRow}</th>${visible.map(i=>`<td style="${original2025CellStyle(row.styles[i])}">${esc(original2025Text(row.values[i]))}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${visible.length+1}" class="empty">Sin coincidencias para estos filtros.</td></tr>`}</tbody></table></div><footer class="original2025Footer"><span>Datos y textos conservados como en el archivo. La consulta no modifica la arquitectura vigente.</span><div><button class="btn" onclick="pageOriginal2025(-1)" ${original2025.page===0?'disabled':''}>Anterior</button><span>Página ${original2025.page+1} de ${pages}</span><button class="btn" onclick="pageOriginal2025(1)" ${original2025.page===pages-1?'disabled':''}>Siguiente</button></div></footer></section>`;
 const wrap=view.querySelector('.original2025TableWrap');if(wrap)wrap.scrollLeft=oldScroll;
 if(focus){const input=$('#original2025Search');input.focus({preventScroll:true});if(cursor!==null)input.setSelectionRange(cursor,cursor);}
}
function openOriginal2025Columns(){
 const columns=original2025.data.workbook.columns;
 openModal(`<h3>Columnas · Arquitectura original 2025</h3><p>Las columnas ocultas en el Excel permanecen disponibles para consulta.</p><div class="original2025Options">${columns.map((c,i)=>`<label><input type="checkbox" data-original-column="${i}" ${original2025.hidden.has(i)?'':'checked'}> ${esc(c.letter+' · '+c.label)}${c.hidden?' · oculta en el archivo':''}</label>`).join('')}</div><div class="modalactions"><button class="btn" onclick="resetOriginal2025Columns()">Como en el archivo</button><button class="btn" onclick="closeModal()">Cancelar</button><button class="btn primary" onclick="applyOriginal2025Columns()">Aplicar</button></div>`);
}
function resetOriginal2025Columns(){original2025.hidden=new Set(original2025.data.workbook.columns.flatMap((c,i)=>c.hidden?[i]:[]));closeModal();renderArchitectureOriginal2025();}
function applyOriginal2025Columns(){const boxes=[...document.querySelectorAll('[data-original-column]')];if(!boxes.some(b=>b.checked))return inputAlert('Deja al menos una columna visible.');original2025.hidden=new Set(boxes.filter(b=>!b.checked).map(b=>Number(b.dataset.originalColumn)));closeModal();renderArchitectureOriginal2025();}
function openOriginal2025Filter(col){
 const column=original2025.data.workbook.columns[col],selected=original2025.filters.get(col);
 original2025.filterOptions=[...new Set(original2025.index.map(item=>original2025Text(item.row.values[col])))].sort((a,b)=>a.localeCompare(b,'es',{numeric:true}));
 openModal(`<h3>Filtrar · ${esc(column.label)}</h3><label>Buscar valores<input class="input" type="search" oninput="searchOriginal2025Filter(this.value)"></label><div class="original2025Options">${original2025.filterOptions.map((value,i)=>`<label data-original-filter-option><input type="checkbox" data-original-filter="${i}" ${!selected||selected.has(value)?'checked':''}> <span>${esc(value||'(Vacío)')}</span></label>`).join('')}</div><div class="modalactions"><button class="btn" onclick="clearOriginal2025ColumnFilter(${col})">Quitar filtro</button><button class="btn" onclick="selectOriginal2025Filter(false)">Ninguno</button><button class="btn" onclick="selectOriginal2025Filter(true)">Todos</button><button class="btn primary" onclick="applyOriginal2025Filter(${col})">Aplicar</button></div>`);
}
function searchOriginal2025Filter(query){for(const label of document.querySelectorAll('[data-original-filter-option]'))label.hidden=!normText(label.textContent).includes(normText(query));}
function selectOriginal2025Filter(value){document.querySelectorAll('[data-original-filter]').forEach(box=>box.checked=value);}
function clearOriginal2025ColumnFilter(col){original2025.filters.delete(col);original2025.page=0;closeModal();renderArchitectureOriginal2025();}
function applyOriginal2025Filter(col){const values=new Set([...document.querySelectorAll('[data-original-filter]:checked')].map(box=>original2025.filterOptions[Number(box.dataset.originalFilter)]));if(values.size===original2025.filterOptions.length)original2025.filters.delete(col);else original2025.filters.set(col,values);original2025.page=0;closeModal();renderArchitectureOriginal2025();}
async function downloadArchitectureOriginal2025(){
 const button=$('#original2025Download');button.disabled=true;
 try{
  const file=await parent.afalReadOriginalArchitecture2025(true),bytes=Uint8Array.from(atob(file.base64),c=>c.charCodeAt(0));
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(hash!==ORIGINAL_2025_SHA256)throw Error('La descarga no coincide con el Excel original.');
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),link=document.createElement('a');link.href=url;link.download=file.filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }catch(error){inputAlert('No se pudo descargar el original. '+error.message);}finally{if(button.isConnected)button.disabled=false;}
}
