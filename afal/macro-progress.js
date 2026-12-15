// Status quantities and completion use the existing report definitions.
const MACRO_PROGRESS_STATES=[
 {key:'No Iniciado',label:'No iniciado',color:'#a0aab3',text:'#243746'},
 {key:'En Proceso',label:'En proceso',color:'#dca529',text:'#453300'},
 {key:'Por validar',label:'Por validar',color:'#65abd1',text:'#123d54'},
 {key:'En correcciones',label:'En correcciones',color:'#c36d2d',text:'#fff'},
 {key:'Validado',label:'Validado',color:'#328b50',text:'#fff'},
 {key:'Inactivo',label:'Inactivo',color:'#171f2a',text:'#fff'}
];
function macroProgressBar(row){
 const descriptions=MACRO_PROGRESS_STATES.map(s=>s.label+': '+(row.counts[s.key]||0));
 const percent=row.total?Math.round(100*row.complete/row.total):0;
 return '<div class="macroProgressSummary"><div class="macroStatusBar" role="img" aria-label="'+esc(descriptions.join(', '))+'">'+MACRO_PROGRESS_STATES.filter(s=>row.counts[s.key]>0).map(s=>{
  const count=row.counts[s.key],share=row.total?100*count/row.total:0;
  return '<span style="flex-grow:'+count+';background:'+s.color+';color:'+s.text+'" title="'+esc(s.label+': '+count+' · '+share.toLocaleString('es-MX',{maximumFractionDigits:1})+' %')+'">'+count+'</span>';
 }).join('')+'</div><strong class="macroProgressPercent" aria-label="Avance total '+percent+' por ciento">'+percent+'<small>%</small></strong></div>';
}
function renderMacroProgressTable(rows){
 rows=[...rows].sort((a,b)=>(b.total?b.complete/b.total:0)-(a.total?a.complete/a.total:0)||a.name.localeCompare(b.name,'es'));
 return '<div class="macroProgress"><table class="macroProgressTable"><colgroup><col class="macroNameCol">'+MACRO_PROGRESS_STATES.map(()=>'<col class="macroCountCol">').join('')+'<col class="macroBarCol"></colgroup><thead><tr><th scope="col">Macroproceso</th>'+MACRO_PROGRESS_STATES.map(s=>'<th scope="col" style="color:'+({"No Iniciado":'#5b6c78',"En Proceso":'#956b00',"Por validar":'#26749e',"En correcciones":'#a85620',Validado:'#23713d',Inactivo:'#171f2a'}[s.key])+'"><span class="macroStatusTitle"><i style="background:'+s.color+'"></i>'+s.label+'</span></th>').join('')+'<th scope="col">Estados y avance total</th></tr></thead><tbody>'+rows.map(row=>'<tr><th scope="row">'+esc(row.name)+'</th>'+MACRO_PROGRESS_STATES.map(s=>'<td class="macroStatusCount">'+(row.counts[s.key]||0)+'</td>').join('')+'<td>'+macroProgressBar(row)+'</td></tr>').join('')+(rows.length?'':'<tr><td colspan="8">Sin procedimientos en el alcance seleccionado.</td></tr>')+'</tbody></table></div><p class="macroProgressNote">Avance total: procedimientos documentados + inactivos / total. Cada segmento indica su cantidad; los segmentos pequeños conservan un ancho mínimo para facilitar su lectura.</p>';
}
function executiveMacroProgressRows(units){
 const flows=new Map(state.flows.map(f=>[f.id,f])),groups=new Map();
 for(const unit of units){
  const ids=unit.sourceIds?.length?unit.sourceIds:[unit.id];
  for(const id of ids){
   const flow=flows.get(id),m=flow?ensureFlowMatrixMeta(flow):{},name=String(m.macroOriginal||m.macroFinal||'Sin macroproceso').trim()||'Sin macroproceso';
   if(!groups.has(name))groups.set(name,{name,total:0,complete:0,counts:{}});
   const row=groups.get(name),status=unit.status==='Documentado'?(unit.corrections?'En correcciones':'Por validar'):unit.status==='En proceso'?'En Proceso':unit.status==='No iniciado'?'No Iniciado':unit.status;
   row.total++;row.counts[status]=(row.counts[status]||0)+1;
   if(['Documentado','Validado','Inactivo'].includes(unit.status))row.complete++;
  }
 }
 return [...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'es'));
}
const executiveBeforeMacroProgress=executiveContent;
executiveContent=function(snapshot=executiveSnapshot()){
 const html=executiveBeforeMacroProgress(snapshot);if(snapshot.createdAt)return html;
 const units=executiveUI.wave==='all'?snapshot.units:snapshot.units.filter(u=>u.wave===executiveUI.wave);
 const section='<section class="executiveMacroProgress"><h2>'+iconSvg('macro')+' Avance por macroproceso</h2>'+renderMacroProgressTable(executiveMacroProgressRows(units))+'</section>';
 const root=document.createElement('div');root.innerHTML=html;
 const activity=root.querySelector('.execProjectActivity');
 if(activity)activity.insertAdjacentHTML('beforebegin',section);else root.querySelector('.execReport')?.insertAdjacentHTML('beforeend',section);
 return '<style>'+MACRO_PROGRESS_CSS+'</style>'+root.innerHTML;
};
const MACRO_PROGRESS_CSS=`
.execReport{max-width:none;width:100%;margin:0}
.dashboard .dashGrid{grid-template-columns:1fr}
.executiveMacroProgress,.dashboard .dashPanel:has(.macroProgress){max-width:none;width:100%;margin-left:0;margin-right:0}
.macroProgress{overflow-x:auto;width:100%;margin-top:12px}
.macroProgressTable{width:100%;min-width:1160px;table-layout:fixed;border-collapse:collapse;font:14px/1.4 'Segoe UI',Arial,sans-serif}
.macroProgressTable .macroNameCol{width:24%}.macroProgressTable .macroCountCol{width:7%}.macroProgressTable .macroBarCol{width:34%}
.macroProgressTable th,.macroProgressTable td{padding:10px 8px;border-bottom:1px solid #e0e8ee;vertical-align:middle}
.macroProgressTable thead th{background:#f1f6f9;font-weight:700;text-align:center;font-size:13px;white-space:normal}
.macroProgressTable thead th:first-child,.macroProgressTable tbody th{text-align:left}
.macroProgressTable tbody th{font-size:14px;font-weight:600;color:#24465e;overflow-wrap:anywhere}
.macroProgressTable .macroStatusCount{text-align:center;font-size:16px;font-weight:650;font-variant-numeric:tabular-nums}
.macroStatusTitle{display:flex;align-items:center;justify-content:center;gap:5px;flex-wrap:nowrap}.macroStatusTitle i{width:8px;height:8px;border-radius:2px;flex:none}
.macroProgressSummary{display:grid;grid-template-columns:minmax(0,1fr) 66px;gap:12px;align-items:center}
.macroStatusBar{height:36px;display:flex;gap:1px;background:#edf1f4;border-radius:6px;overflow:hidden}
.macroStatusBar>span{flex-basis:0;min-width:27px;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;font-variant-numeric:tabular-nums}
.macroProgressPercent{font-size:23px;color:#005b7e;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.macroProgressPercent small{font-size:14px;margin-left:2px}
.macroProgressNote{font-size:11px;color:#60798b;margin:10px 0 0}
.dashboard .dashPanel:has(.macroProgress)>h3{font-size:18px}
.execReport .macroProgressTable th,.execReport .macroProgressTable td{padding:10px 8px}
.execReport .macroProgressTable thead th{font-size:13px;text-align:center}.execReport .macroProgressTable thead th:first-child{text-align:left}
.execReport .macroProgressTable .macroStatusCount{text-align:center;font-size:16px}
.execReport .macroProgressTable tbody th{font-size:14px}
.executiveMacroProgress>h2 svg{width:20px;height:20px;vertical-align:-4px;margin-right:6px}
@media print{.macroProgressTable th,.macroProgressTable td,.execReport .macroProgressTable th,.execReport .macroProgressTable td{padding:7px 4px}.executiveMacroProgress{break-inside:auto!important}.macroProgress{overflow:visible}.macroProgressTable{min-width:0;font-size:10px}.macroProgressTable tbody th,.execReport .macroProgressTable tbody th{font-size:10px}.macroProgressTable thead th,.execReport .macroProgressTable thead th{font-size:9px}.macroProgressTable .macroStatusCount,.execReport .macroProgressTable .macroStatusCount{font-size:11px}.macroStatusBar{height:30px}.macroStatusBar>span{min-width:14px;font-size:10px}.macroProgressSummary{grid-template-columns:minmax(0,1fr) 40px;gap:5px}.macroProgressPercent{font-size:15px}.macroProgressTable tr{break-inside:avoid}}
`;
const macroProgressStyle=document.createElement('style');macroProgressStyle.textContent=MACRO_PROGRESS_CSS;document.head.append(macroProgressStyle);
