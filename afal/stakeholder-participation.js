// Stakeholder participation follows recorded attendance, independently of current procedure assignments.
function stakeholderParticipationIndex(){
 const index=new Map(),today=implementationLocalDate(),visited=new Set();
 const waves=[...getWaveCatalog(),...Object.keys(state.projectWavePlans||{}),...Object.keys(state.projectPlanningSessions||{})];
 for(const wave of waves){const waveKey=projectWaveKey(wave);if(visited.has(waveKey))continue;visited.add(waveKey);
  followupWithWave(wave,()=>{
   const attendance=projectWavePlan().attendance||{};
   for(const session of projectPlanningSessionStore()){
    const source=sessionParticipantSource(session),pilot=waveKey==='piloto'&&session.outlookInvitation&&historicalWaveData(wave)?.realInvitations?.scope==='pilot-implementation';
    if(source!=='writing'&&!(pilot&&source==='procedure'))continue;
    if(!session.date||session.date>today)continue;
    for(const [key,entry] of Object.entries(attendance[session.id]||{})){
     if(!['attended','partial'].includes(entry?.status))continue;
     const name=entry.name||(key.startsWith('person:')?catalogEntry('person',key.slice(7))?.name:'');
     if(!name)continue;const identity=normText(name);if(!index.has(identity))index.set(identity,new Set());index.get(identity).add(waveKey);
    }
   }
  });
 }
 return index;
}
memoizeReportRead('stakeholderParticipationIndex',()=> 'participation');
function stakeholderParticipationLabel(name,wave,index){
 const waves=index.get(normText(name));
 return waves&&(normText(wave)==='general'||waves.has(projectWaveKey(wave)))?'Ya participó':'Aún no participa';
}
function stakeholderParticipationBadge(label){return '<span class="stakeholderCompletion '+(label==='Ya participó'?'complete':'incomplete')+'">'+esc(label)+'</span>';}
const stakeholderRowsBeforeParticipation=projectStakeholderRows;
projectStakeholderRows=function(...args){return withReportReadCache(()=>{const index=stakeholderParticipationIndex();return stakeholderRowsBeforeParticipation.apply(this,args).map(x=>({...x,participation:stakeholderParticipationLabel(x.name,'General',index)}));});};
const stakeholderGeneralBeforeParticipation=stakeholderGeneralData;
stakeholderGeneralData=function(...args){return withReportReadCache(()=>{const index=stakeholderParticipationIndex(),data=stakeholderGeneralBeforeParticipation.apply(this,args);return {...data,people:data.people.map(p=>({...p,participation:stakeholderParticipationLabel(p.name,'General',index),sections:p.sections.map(s=>({...s,participation:stakeholderParticipationLabel(p.name,'General',index)}))}))};});};
