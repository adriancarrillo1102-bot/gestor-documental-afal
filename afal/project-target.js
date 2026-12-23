// Project-wide reference; keep the existing 100% progress calculation unchanged.
const PROJECT_TARGET_BASELINE=521,PROJECT_TARGET_RATE=.9;
function executiveProjectTargetMetrics(snapshot){
 const metrics=executiveMetrics(snapshot.units,'gross'),target=Math.ceil(PROJECT_TARGET_BASELINE*PROJECT_TARGET_RATE);
 const completed=snapshot.inactiveAccounting?metrics.documented+(metrics.inactive||0):metrics.documented;
 return {baseline:PROJECT_TARGET_BASELINE,target,completed,remaining:Math.max(0,target-completed),percent:100*completed/target,met:completed>=target};
}
function executiveProjectTargetHtml(snapshot){
 const m=executiveProjectTargetMetrics(snapshot),percent=executivePercent(m.completed,m.target);
 return '<section class="execProjectTarget" aria-label="Avance contra la meta del proyecto"><h2>Avance contra la meta del proyecto</h2><p>Referencia global del proyecto · 90% de 521 procedimientos · mínimo 469 procedimientos.</p><div class="execCards"><article><strong>'+m.completed+'</strong><h3>Avance acumulado</h3><p>'+m.completed+' de '+m.baseline+' procedimientos del proyecto</p></article><article><strong>'+m.target+'</strong><h3>Meta del proyecto · 90%</h3><p>90% × 521 = 468.9; se requieren al menos 469 procedimientos.</p></article><article><strong>'+percent+'</strong><h3>Cumplimiento de la meta</h3><p>'+m.completed+' / '+m.target+' procedimientos de la meta</p></article><article><strong>'+m.remaining+'</strong><h3>Faltan para la meta</h3><p>'+(m.met?'Meta alcanzada.':'Procedimientos adicionales para alcanzar la meta.')+'</p></article></div><div role="progressbar" aria-label="Cumplimiento de la meta del proyecto" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.min(100,m.percent).toFixed(1)+'" aria-valuetext="'+percent+' de la meta; '+m.completed+' de '+m.target+' procedimientos" style="height:16px;background:#e3ebef;border-radius:8px;overflow:hidden;margin:14px 0"><span style="display:block;height:100%;width:'+Math.min(100,m.percent)+'%;background:#237a57"></span></div><p class="execNote">'+(snapshot.inactiveAccounting?'Se conserva el criterio del avance actual: documentados + inactivos.':'Se conserva el criterio documental de este corte histórico.')+' El cumplimiento se calcula sobre 469; la medición existente contra el 100% del alcance no cambia. Esta sección considera todas las olas del '+(snapshot.createdAt?'corte guardado.':'proyecto.')+'</p></section>';
}
const executiveBeforeProjectTarget=executiveContent;
executiveContent=function(snapshot=executiveSnapshot()){
 const root=document.createElement('div');root.innerHTML=executiveBeforeProjectTarget(snapshot);
 const cards=root.querySelector('.execReport>.execCards');
 if(cards)cards.insertAdjacentHTML('afterend',executiveProjectTargetHtml(snapshot));else root.querySelector('.execReport')?.insertAdjacentHTML('beforeend',executiveProjectTargetHtml(snapshot));
 return root.innerHTML;
};
