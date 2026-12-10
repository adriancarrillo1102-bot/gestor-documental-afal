// Historical imports are private data returned by afal_trial_read_edits.
// They never change the current Architecture assignments or document status.
function historicalWaveData(wave=state.projectWave){
 return (parent.afalTrialEdits||[]).find(e=>e.key==='historical-wave:'+projectWaveKey(wave))?.payload||null;
}
const loadBeforeHistoricalWaves=applyAfalTrialEdits;
applyAfalTrialEdits=function(){
 for(const e of parent.afalTrialEdits||[]){
  if(!e.key.startsWith('historical-wave:')||e.payload?.format!=='afal-historical-wave-1')continue;
  const h=e.payload,k=projectWaveKey(h.wave);
  state.projectWavePlans[k]={...state.projectWavePlans[k],...mutableClone(h.plan)};
  state.projectWaveActivities[k]=mutableClone(h.activities||[]);
 }
 return loadBeforeHistoricalWaves();
};
function historicalParticipantHtml(key){
 const h=historicalWaveData(),p=h?.people?.[key];if(!p)return '';
 const sessions=projectPlanningSessionStore().filter(s=>sessionParticipants(s).some(p=>p.key===key));
 const findings=(h.issues||[]).filter(x=>x.name===p.name);
 const markedAttendance=h.documentationAttendanceCriterion?.enabled===true;
 return '<section class="procedureSection historicalParticipant"><div class="procedureSectionHead">Antecedente histórico · '+esc(h.wave)+'</div>'+
 '<p><b>Nombre en la fuente:</b> '+esc(p.sourceNames.join(' / '))+'<br><b>Puesto en la fuente:</b> '+esc(p.sourceRole||p.relations[0]?.sourceRole||p.role)+'<br><b>Área / departamento:</b> '+esc([p.area,p.department].filter(Boolean).join(' / ')||'No registrado en Stakeholders')+'<br><b>Grupo:</b> '+esc([p.group,p.subgroup].filter(Boolean).join(' / ')||'No registrado en Stakeholders')+'<br><b>Confirmado por:</b> '+esc(p.confirmedBy||'No registrado')+'</p>'+
 '<p>'+p.relations.length+' procedimientos en el Excel histórico · '+sessions.length+' sesiones vinculadas. Las asignaciones vigentes se muestran en Participación en Arquitectura. '+(markedAttendance?'Por criterio confirmado, las marcas Mañana/Tarde de Documentación de Procedimientos acreditan asistencia del participante indicado. Se cuenta una vez por fecha y jornada, aunque tenga varios procedimientos. N/A y vacíos no acreditan asistencia.':'Las marcas Mañana/Tarde son programación; la asistencia se acredita por separado.')+'</p>'+
 '<div class="stakeholderDetailTableWrap"><table class="stakeholderDetailTable"><thead><tr><th>Procedimiento histórico</th><th>'+(markedAttendance?'Sesiones acreditadas':'Sesiones programadas')+'</th><th>Estado en la fuente</th></tr></thead><tbody>'+p.relations.map(r=>'<tr><td>'+esc(r.sourceCode)+'<br>'+esc(r.name)+'</td><td>'+r.sessions.map(s=>esc(s.date)+' · '+esc(s.value)).join('<br>')+(r.sessions.length?'':'Sin marca')+'</td><td>'+esc(r.sourceStatus)+(r.sourceComment?'<br>'+esc(r.sourceComment):'')+'</td></tr>').join('')+(p.relations.length?'':'<tr><td colspan="3">Sin procedimiento como titular en la hoja histórica; conserva su participación y asistencia.</td></tr>')+'</tbody></table></div>'+
 (findings.length?'<details><summary>'+findings.length+' diferencias conservadas entre fuentes</summary>'+findings.map(x=>x.description?'<p>'+esc(x.description)+'</p>':'<p>'+esc(x.date)+' · Formulario, fila '+esc(x.row)+': '+esc(x.selected)+(x.session?' · Calendario: '+esc(x.session):' · Sin sesión identificada en el plan; clasificación pendiente.')+'</p>').join('')+'</details>':'')+
 '<p class="mini">Fuentes: '+h.sources.map(esc).join(' · ')+'. La fecha de captura del formulario no mide la duración de la participación.</p></section>'+realInvitationAttendanceHtml(key);
}
const detailBeforeHistoricalWaves=openStakeholderDetail;
const attendanceSummaryBeforeHistoricalWaves=pool9AttendanceSummary;
pool9AttendanceSummary=function(key){
 const summary=attendanceSummaryBeforeHistoricalWaves(key);
 if(realInvitationAttendanceExcluded(key)){
  summary.rows=summary.rows.filter(r=>!r.session.realInvitation);
  summary.counts={attended:0,absent:0,justified:0,partial:0,unregistered:0};
  for(const r of summary.rows)summary.counts[r.status||'unregistered']++;
 }
 summary.hours=summary.rows.filter(r=>!r.session.historicalTimeUnconfirmed).reduce((n,r)=>n+Math.max(0,sessionMinutes(r.session.endTime)-sessionMinutes(r.session.startTime))/60,0);
 return summary;
};
const attendanceHtmlBeforeHistoricalWaves=pool9StakeholderAttendance;
pool9StakeholderAttendance=function(key){
 let html=attendanceHtmlBeforeHistoricalWaves(key);
 for(const s of projectPlanningSessionStore().filter(s=>s.historicalTimeUnconfirmed)){
  html=html.replace(esc(s.date)+'</td><td>'+esc(s.startTime)+'–'+esc(s.endTime)+'</td>',esc(s.date)+'</td><td>Horario sin confirmar</td>');
 }
 if(pool9AttendanceSummary(key).rows.some(r=>r.session.historicalTimeUnconfirmed))html+='<p class="mini">La asistencia con horario sin confirmar se conserva sin sumar horas. Su bloque en calendario es una referencia para localizar el registro.</p>';
 return html;
};
openStakeholderDetail=function(key,...args){
 detailBeforeHistoricalWaves(key,...args);
 const html=historicalParticipantHtml(key);
 if(html&&!document.querySelector('#modal .historicalParticipant'))document.querySelector('#modal .stakeholderDetailMetrics')?.insertAdjacentHTML('afterend',html);
};
const profileBeforeHistoricalWaves=stakeholderGeneralProfile;
stakeholderGeneralProfile=function(p,...args){
 let html=profileBeforeHistoricalWaves(p,...args),history='';
 for(const edit of parent.afalTrialEdits||[]){
  const h=edit.payload;
  if(!edit.key.startsWith('historical-wave:')||!h?.people?.[p.key])continue;
  history+=followupWithWave(h.wave,()=>historicalParticipantHtml(p.key)+pool9StakeholderAttendance(p.key));
 }
 return history?html.replace('<p class="sgNote">',history+'<p class="sgNote">'):html;
};
function realInvitationAttendanceExcluded(key){
 return historicalWaveData()?.realInvitations?.attendanceExclusions?.participants?.some(p=>p.key===key)||false;
}
function realInvitationAttendanceRows(key=''){
 const h=historicalWaveData();if(!h?.realInvitations)return [];
 return projectPlanningSessionStore().filter(s=>s.realInvitation||(h.realInvitations.scope==='pilot-implementation'&&s.outlookInvitation)).flatMap(s=>pool9AttendanceRows(s).filter(p=>(!key||p.key===key)&&!realInvitationAttendanceExcluded(p.key)).map(p=>({...p,session:s})));
}
function realInvitationAttendanceHtml(key=''){
 const h=historicalWaveData(),r=h?.realInvitations;if(!r)return '';
 if(r.scope==='pilot-implementation')return pilotInvitationAttendanceHtml(key,h);
 const exclusions=r.attendanceExclusions;
 if(key&&realInvitationAttendanceExcluded(key)){
  const excluded=exclusions.participants.find(p=>p.key===key);
  return '<section class="procedureSection realInvitationAttendance"><div class="procedureSectionHead">Asistencia de documentación · convocatorias de Outlook</div><p><b>Invitado opcional · excluido del cálculo de asistencia.</b></p><p>'+esc(excluded.invitations)+' convocatorias conservadas como antecedente. Exclusión confirmada por el usuario; estas invitaciones no se cuentan como pendientes ni afectan el porcentaje.</p></section>';
 }
 const rows=realInvitationAttendanceRows(key),attended=rows.filter(x=>x.status==='attended').length,pending=rows.filter(x=>!x.status).length;
 const outside=key?r.unmatchedEvidence.filter(x=>x.key===key):[];
 const declared=realInvitationDeclaredSummary(key,rows),informed=attended+declared.additional;
 return '<section class="procedureSection realInvitationAttendance"><div class="procedureSectionHead">Asistencia de documentación · convocatorias de Outlook</div>'+
 (declared.absenceRule?'<p><b>Total informado: '+informed+' asistencias de '+rows.length+' · '+(rows.length?(100*informed/rows.length).toFixed(1)+' %':'N/D')+'</b> · <b>'+declared.absent+' No asistió · declarado</b>.</p><p class="mini">'+attended+' asistencias acreditadas + '+declared.additional+' asistencias declaradas sin evidencia por sesión. Las inasistencias restantes fueron declaradas por el usuario. En '+pending+' convocatorias falta individualizar el estado por fecha; no se inventaron fechas.</p>':declared.additional?'<p><b>Total informado: '+informed+' de '+rows.length+' convocatorias · '+(rows.length?(100*informed/rows.length).toFixed(1)+' %':'N/D')+'</b> · '+attended+' acreditadas + '+declared.additional+' declaradas sin evidencia por sesión.</p><p class="mini">Declaración del usuario. No se asignaron fechas ni se generaron registros aleatorios. En el detalle permanecen '+pending+' convocatorias sin evidencia individual; '+declared.additional+' se cubren únicamente en el total declarado.</p>':'<p><b>'+attended+' de '+rows.length+' convocatorias · '+(rows.length?(100*attended/rows.length).toFixed(1)+' %':'N/D')+'</b> · '+pending+' sin registrar.</p>')+
 '<p class="mini">Organizadora: Cinthya Zambrano. Título: Sesiones de Documentación de Procedimientos. Equipo implementador excluido, incluida Zuleth Vargas. Fuente: '+esc(r.sourceFile)+'. El porcentaje corresponde únicamente a las sesiones de documentación incluidas en ese reporte.</p>'+
 (key?'<div class="stakeholderDetailTableWrap"><table class="stakeholderDetailTable"><thead><tr><th>Sesión / fecha</th><th>Horario / sala</th><th>Asistencia</th><th>Evidencia</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+esc(x.session.sourceId)+' · '+esc(x.session.date)+'</td><td>'+esc(x.session.startTime)+'–'+esc(x.session.endTime)+' · '+esc(x.session.room)+'</td><td>'+esc(pool9AttendanceLabels()[x.status]||'Sin registrar')+'</td><td>'+esc(x.comment||'Sin marca ni formulario coincidente para esta convocatoria')+'</td></tr>').join('')+(rows.length?'':'<tr><td colspan="4">Sin invitaciones identificadas para esta persona en el reporte de documentación.</td></tr>')+'</tbody></table></div>':'')+
 (outside.length?'<details><summary>'+outside.length+' participaciones acreditadas fuera de estas convocatorias</summary>'+outside.map(x=>'<p>'+esc(x.date)+' · '+esc(x.block==='am'?'Mañana':'Tarde')+' · '+esc(x.reason)+'. '+x.proof.map(p=>esc(p.ref)).join(' · ')+'</p>').join('')+'</details>':'')+
 (!key&&exclusions?'<p class="mini">'+esc(exclusions.excludedInvitations)+' convocatorias opcionales excluidas del cálculo por indicación del usuario: '+exclusions.participants.map(p=>esc(p.name)).join(' · ')+'. Se conservan en el antecedente de la fuente.</p>':'')+
 '<details><summary>Alcance de la fuente</summary><p>'+esc(r.coverage)+'</p></details></section>';
}
function realInvitationDeclaredSummary(key,rows){
 const declared=historicalWaveData()?.realInvitations?.reportedTotals?.participants||{};
 let additional=0;
 for(const [personKey,entry] of Object.entries(declared)){
  if(key&&key!==personKey)continue;
  const invited=rows.filter(r=>r.key===personKey),proven=invited.filter(r=>r.status==='attended').length;
  additional+=Math.max(0,Math.min(invited.length,Number(entry.totalReported)||0)-proven);
 }
 const absenceRule=historicalWaveData()?.realInvitations?.reportedTotals?.absenceRule==='remaining-invitations-declared-absent';
 return {additional,absenceRule,absent:absenceRule?Math.max(0,rows.length-rows.filter(x=>x.status==='attended').length-additional):0};
}
const stakeholderBeforeRealInvitations=renderProjectStakeholders;
renderProjectStakeholders=function(...args){return realInvitationAttendanceHtml()+stakeholderBeforeRealInvitations(...args);};
const participationBeforeHistoricalPilot=computePersonReportSessionParticipation;
computePersonReportSessionParticipation=function(...args){
 const evidence=participationBeforeHistoricalPilot(...args);
 if(historicalWaveData('Piloto')?.realInvitations?.scope!=='pilot-implementation')return evidence;
 return followupWithWave('Piloto',()=>{
  const units=implementationDocumentUnits(architectureRows()).filter(u=>!u.inactive&&u.generalStatus!=='Inactivo'&&u.sourceFlows.some(f=>projectWaveKey(ensureFlowMatrixMeta(f).implementationWave)==='piloto'));
  for(const session of projectPlanningSessionStore()){
   if(!session.outlookInvitation||sessionParticipantSource(session)!=='procedure'||!session.date||session.date>implementationLocalDate())continue;
   for(const person of pool9AttendanceRows(session).filter(p=>['attended','partial'].includes(p.status))){
    for(const unit of units){
     if(!sessionProcedureParticipation(unit,person))continue;
     const name=catalogByName('person',person.name)?.name||person.name;
     if(!evidence.has(unit.key))evidence.set(unit.key,[]);
     const rows=evidence.get(unit.key);
     if(!rows.some(r=>r.sessionId===session.id&&normText(r.name)===normText(name)))rows.push({name,wave:'Piloto',sessionId:session.id,date:session.date,status:person.status,source:person.comment||'Asistencia registrada en taller del piloto'});
    }
   }
  }
  return evidence;
 });
};
const planningWeeksBeforeHistoricalAgendas=planningWeekEntries;
planningWeekEntries=function(...args){
 const weeks=planningWeeksBeforeHistoricalAgendas(...args),h=historicalWaveData();
 if(h?.realInvitations?.scope!=='pilot-implementation')return weeks;
 const calendar=projectWaveCalendar(),dates=projectPlanningSessionStore().map(s=>s.date).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d));
 for(const date of dates){
  const monday=stakeholderMonday(date);if(weeks.some(w=>w[0]===monday))continue;
  weeks.push([monday,Array.from({length:5},(_,weekday)=>{const day=stakeholderAddDays(monday,weekday);return{date:day,weekday,holiday:!!calendar.holidays[day],reason:calendar.holidays[day]?.reason||''}}),'Agenda histórica del piloto']);
 }
 return weeks.sort((a,b)=>a[0].localeCompare(b[0]));
};
function pilotInvitationAttendanceHtml(key,h){
 const r=h.realInvitations,rows=realInvitationAttendanceRows(key),attended=rows.filter(x=>x.status==='attended').length,pending=rows.filter(x=>!x.status).length;
 return '<section class="procedureSection realInvitationAttendance"><div class="procedureSectionHead">Agendas y asistencia · Implementación Piloto</div><p><b>'+attended+' de '+rows.length+' convocatorias · '+(rows.length?(100*attended/rows.length).toFixed(1)+' %':'N/D')+'</b> · '+pending+' sin registrar.</p><p class="mini">Organizador principal: '+esc(r.organizer)+' ('+esc(r.organizerEmail)+'). Se conserva el organizador real de cada evento. Equipo implementador y recursos excluidos. '+(r.attendanceDeclaration?'Asistencia confirmada por el usuario: todos los convocados del piloto asistieron. Esta declaración es la fuente de asistencia; las respuestas de Outlook se conservan por separado.':'Las respuestas a las invitaciones no acreditan asistencia.')+'</p>'+
 (key?'<div class="stakeholderDetailTableWrap"><table class="stakeholderDetailTable"><thead><tr><th>Sesión / fecha</th><th>Horario / sala</th><th>Invitación / respuesta</th><th>Asistencia y fuente</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+esc(x.session.sourceId)+' · '+esc(x.session.date)+'<br>'+esc(x.session.title)+'</td><td>'+esc(x.session.startTime)+'–'+esc(x.session.endTime)+' · '+esc(x.session.room)+'</td><td>'+esc(x.invitationType||'')+' · '+esc(x.response||'Sin respuesta')+'</td><td>'+esc(pool9AttendanceLabels()[x.status]||'Sin registrar')+'<br>'+esc(x.comment||'Sin registro de asistencia')+'</td></tr>').join('')+'</tbody></table></div>':'')+'<details><summary>Alcance y pendientes de la extracción</summary><p>'+esc(r.coverage)+'</p></details></section>';
}
const stakeholderRowsBeforeHistoricalParticipants=projectStakeholderRows;
projectStakeholderRows=function(...args){
 const rows=stakeholderRowsBeforeHistoricalParticipants(...args),h=historicalWaveData();
 for(const p of Object.values(h?.people||{})){
  if(rows.some(r=>r.key===p.key)||!p.historicalOnly)continue;
  const data=stakeholderData(p.key);
  if(!data.manualIncluded)continue;
  rows.push({key:p.key,personId:'',name:p.name,role:p.sourceRole||p.role,relations:[],documenterProcedureIds:new Set(),automatic:false,manual:true,data,procedureCount:0,requiredHours:0,scheduledHours:0,sessions:0,completion:'Sin programación de procedimientos',origin:'Histórico · '+h.wave});
 }
 return rows.sort((a,b)=>a.name.localeCompare(b.name,'es'));
};
const blockBeforeRealInvitations=sessionWritingBlock;
sessionWritingBlock=function(s){return s?.realInvitation?(sessionMinutes(s.startTime)<810?'am':'pm'):blockBeforeRealInvitations(s);};
const proceduresBeforeRealInvitations=followupSessionProcedures;
followupSessionProcedures=function(s){
 const rows=proceduresBeforeRealInvitations(s);if(!s?.realInvitation)return rows;
 const h=historicalWaveData(),invited=new Set(sessionParticipants(s).map(p=>p.key)),block=sessionWritingBlock(s);
 return rows.filter(unit=>Object.entries(h?.people||{}).some(([key,p])=>invited.has(key)&&p.relations.some(r=>r.flowIds.some(id=>unit.sourceIds.includes(id))&&r.sessions.some(m=>m.date===s.date&&m.block===block))));
};
const conflictsBeforeRealInvitations=sessionConflicts;
sessionConflicts=function(s,...args){
 return conflictsBeforeRealInvitations(s,...args).map(c=>{
  const other=projectPlanningSessionStore().find(x=>x.id===c.id);
  if(s?.realInvitation&&other?.realInvitation&&s.eventId!==other.eventId)c={...c,reasons:c.reasons.filter(r=>r!=='redacción duplicada en la misma jornada')};
  return c;
 }).filter(c=>c.reasons.length);
};
