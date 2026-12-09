// Cache derived reads only during a synchronous render. Every new render reads current state.
let reportReadScope=null;
function withReportReadCache(read){if(reportReadScope)return read();reportReadScope=new Map();try{return read();}finally{reportReadScope=null;}}
function memoizeReportRead(name,keyFor){const original=globalThis[name];if(typeof original!=='function')return;globalThis[name]=function(...args){if(!reportReadScope)return original.apply(this,args);let cache=reportReadScope.get(name);if(!cache){cache=new Map();reportReadScope.set(name,cache);}const key=keyFor(...args);if(cache.has(key))return cache.get(key);const value=original.apply(this,args);cache.set(key,value);return value;};}
const personDataBeforeCountBasis=personReportData;
personReportData=function(){const rows=personDataBeforeCountBasis(),weights=new Map(executiveUnits().map(u=>[u.id,u.weight]));return rows.map(row=>({...row,grossWeight:weights.get(row.id)||1}));};
function executiveProcessComparison(units,snapshot){if(snapshot?.createdAt)return 'Corte histórico: se conserva la clasificación ejecutiva guardada.';const weights=new Map(units.map(u=>[u.id,u.weight])),rows=personReportData().filter(row=>weights.has(row.id)&&row.status==='En proceso');return 'Por porcentaje documental: '+rows.length+' netos · '+rows.reduce((n,row)=>n+weights.get(row.id),0)+' brutos.';}
for(const name of ['getWaveCatalog','unifiedProcedureGroups','personReportData','executiveUnits','dashboardCompletionEvents','portalLiveCatalog','computeInactiveReportingUnits'])memoizeReportRead(name,()=>name);
for(const name of ['readImplementationFor','implementationRecordScore'])memoizeReportRead(name,id=>id);
memoizeReportRead('procedureHoursRows',today=>today||reportLocalClock().slice(0,10));
memoizeReportRead('ensureFlowMatrixMeta',flow=>flow);
for(const name of ['catalogByName','catalogEntry'])memoizeReportRead(name,(kind,value)=>kind+'|'+value);
memoizeReportRead('implementationEligibleRows',()=> 'eligible');
memoizeReportRead('implementationDocumentUnits',rows=>(rows||implementationEligibleRows()).map(f=>f.id).join('|'));
for(const name of ['implementationRows','projectStakeholderRows','projectWaveCalendar'])memoizeReportRead(name,()=>projectWaveKey(state.projectWave));
for(const name of ['sessionParticipants','pool9AttendanceRows'])memoizeReportRead(name,session=>projectWaveKey(state.projectWave)+'|'+session?.id);
const renderBeforeReportReadCache=renderProjectView;
renderProjectView=function(...args){return withReportReadCache(()=>renderBeforeReportReadCache.apply(this,args));};
const personBeforeReportReadCache=renderPersonReport;
renderPersonReport=function(...args){return withReportReadCache(()=>withReportUnifications(()=>personBeforeReportReadCache.apply(this,args)));};

// Share attendance relations only within one read; the next render sees edits immediately.
for(const name of ['computePersonReportSessionParticipation','personReportRowsWithParticipation'])memoizeReportRead(name,()=>name);
memoizeReportRead('readStakeholderWaveStore',()=>projectWaveKey(state.projectWave));
memoizeReportRead('followupWaveIds',wave=>projectWaveKey(wave));
memoizeReportRead('unifiedProcedure',flow=>flow);
memoizeReportRead('sessionProcedureAdditionalPeople',unit=>unit.key);
memoizeReportRead('followupSessions',(data,flowId,wave=implementationCalendarWave())=>projectWaveKey(wave)+'|'+flowId);
memoizeReportRead('sessionProcedureParticipation',(unit,person)=>unit.key+'|'+person.key);
