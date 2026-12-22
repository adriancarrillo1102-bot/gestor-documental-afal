// Match the evidence and wave scope used by the participant report.
let stakeholderParticipationReading=false;
function stakeholderParticipationIndex(){
 if(stakeholderParticipationReading)return new Map();
 stakeholderParticipationReading=true;
 try{
 const index=new Map();
 for(const entries of personReportSessionParticipation().values())for(const e of entries){
  const key=normText(e.name);if(!index.has(key))index.set(key,new Set());index.get(key).add(projectWaveKey(e.wave));
 }
 return index;
 }finally{stakeholderParticipationReading=false}
}
memoizeReportRead('stakeholderParticipationIndex',()=> 'participation');
function stakeholderParticipationLabel(name,wave,index){
 const waves=index.get(normText(name));
 return waves&&(normText(wave)==='general'||waves.has(projectWaveKey(wave)))?'Ya participó':'Aún no participa';
}
function stakeholderParticipationBadge(label){return '<span class="stakeholderCompletion '+(label==='Ya participó'?'complete':'incomplete')+'">'+esc(label)+'</span>';}
const stakeholderRowsBeforeParticipation=projectStakeholderRows;
projectStakeholderRows=function(...args){return withReportReadCache(()=>{const index=stakeholderParticipationIndex();return stakeholderRowsBeforeParticipation.apply(this,args).map(x=>({...x,participation:stakeholderParticipationLabel(x.name,state.projectWave,index)}));});};
const stakeholderGeneralBeforeParticipation=stakeholderGeneralData;
stakeholderGeneralData=function(...args){return withReportReadCache(()=>{const index=stakeholderParticipationIndex(),data=stakeholderGeneralBeforeParticipation.apply(this,args);return {...data,people:data.people.map(p=>({...p,participation:stakeholderParticipationLabel(p.name,'General',index),sections:p.sections.map(s=>({...s,participation:stakeholderParticipationLabel(p.name,s.wave,index)}))}))};});};
