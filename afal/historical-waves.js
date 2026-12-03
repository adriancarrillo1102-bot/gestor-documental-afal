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
 (findings.length?'<details><summary>'+findings.length+' diferencias conservadas entre fuentes</summary>'+findings.map(x=>'<p>'+esc(x.date)+' · Formulario, fila '+esc(x.row)+': '+esc(x.selected)+(x.session?' · Calendario: '+esc(x.session):' · Sin sesión identificada en el plan; clasificación pendiente.')+'</p>').join('')+'</details>':'')+
 '<p class="mini">Fuentes: '+h.sources.map(esc).join(' · ')+'. La fecha de captura del formulario no mide la duración de la participación.</p></section>';
}
const detailBeforeHistoricalWaves=openStakeholderDetail;
const attendanceSummaryBeforeHistoricalWaves=pool9AttendanceSummary;
pool9AttendanceSummary=function(key){
 const summary=attendanceSummaryBeforeHistoricalWaves(key);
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
