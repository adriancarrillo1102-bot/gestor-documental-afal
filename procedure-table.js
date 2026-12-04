export const procedureColumns=Object.freeze([
 {key:'code',label:'Código',placeholder:'Buscar código'},
 {key:'name',label:'Procedimiento',placeholder:'Buscar procedimiento'},
 {key:'owner',label:'Responsable',placeholder:'Buscar responsable'},
 {key:'count',label:'Documentos relacionados',placeholder:'Buscar cantidad'},
 {key:'progress',label:'Estado',placeholder:'Buscar % o estado'}
]);
const normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').trim();
const collator=new Intl.Collator('es',{numeric:true,sensitivity:'base'});
export function filterProcedureTable(procedures,{queries={},sort={}}={},details){
 const rows=procedures.map(p=>{
  const {count,progress}=details(p);
  return {document:p,values:{code:p.code,name:p.name,owner:p.meta?.owner||'Sin asignar',count,progress:progress.percent},search:{
   code:p.code,name:[p.name,p.macro,p.meta?.wave?'Ola '+p.meta.wave:'Ola sin registrar'].join(' '),owner:p.meta?.owner||'Sin asignar',count:String(count),
   progress:`${progress.percent}% ${progress.loaded} de ${progress.total} documentos completos ${{loaded:'Carga completa',partial:'Carga parcial',pending:'Sin carga'}[progress.state]}`
  }};
 }).filter(row=>procedureColumns.every(({key})=>{
  const query=normalize(queries[key]);return !query||query.split(/\s+/).every(word=>normalize(row.search[key]).includes(word));
 }));
 if(procedureColumns.some(c=>c.key===sort.key)&&['asc','desc'].includes(sort.direction)){
  const direction=sort.direction==='asc'?1:-1;
  rows.sort((a,b)=>direction*((sort.key==='count'||sort.key==='progress')?a.values[sort.key]-b.values[sort.key]:collator.compare(a.values[sort.key],b.values[sort.key]))||collator.compare(a.document.code,b.document.code));
 }
 return rows.map(row=>row.document);
}
