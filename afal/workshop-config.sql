CREATE OR REPLACE FUNCTION afal_import_trial.write_edits(p_changes jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare c jsonb; k text; expected bigint; current_version bigint; result jsonb:='{}'::jsonb;
begin
 if coalesce(afal_import_trial.access_role(),'') not in ('manager','admin') then raise exception 'Sólo administradores pueden guardar' using errcode='42501'; end if; perform pg_advisory_xact_lock(2116120421);
 if jsonb_typeof(p_changes) is distinct from 'array' or jsonb_array_length(p_changes) not between 1 and 100 or octet_length(p_changes::text)>1000000 then raise exception 'Lote AFAL no válido'; end if;
 for c in select value from jsonb_array_elements(p_changes) order by (value->>'key' not like 'matrix:%'), value->>'key' loop
  k:=c->>'key'; expected:=(c->>'version')::bigint;
  if k is null or length(k)>350 or k !~ '^(implementation:|attendance:|matrix:|prework:|stakeholder:|agenda:|workshop-config:|calendar-config:|calendar-sessions:|portal-catalog$)' or expected is null or expected<0 or jsonb_typeof(c->'payload') is distinct from 'object' or result?k then raise exception 'Cambio AFAL no válido'; end if;
  if k='portal-catalog' and (c->'payload'->>'format' is distinct from 'afal-portal-catalog-1' or jsonb_typeof(c->'payload'->'rows') is distinct from 'array' or jsonb_typeof(c->'payload'->'mapping') is distinct from 'object') then raise exception 'Catálogo AFAL no válido' using errcode='PT422'; end if;
  if k like 'workshop-config:%' then
   if k !~ '^workshop-config:[a-z0-9 _-]{1,100}$' or (c->'payload')-'config'<>'{}'::jsonb or jsonb_typeof(c->'payload'->'config') is distinct from 'object' or (c->'payload'->'config')-array['groups','rooms','types']<>'{}'::jsonb or jsonb_typeof(c->'payload'->'config'->'groups') is distinct from 'array' or jsonb_typeof(c->'payload'->'config'->'rooms') is distinct from 'array' or jsonb_typeof(c->'payload'->'config'->'types') is distinct from 'array' then raise exception 'Configuración de talleres no válida' using errcode='PT422'; end if;
   if exists(select from jsonb_each(c->'payload'->'config') lists cross join lateral jsonb_array_elements(lists.value) x where jsonb_typeof(x) is distinct from 'object' or coalesce(x->>'id','') !~ '^[a-zA-Z0-9_-]{1,150}$' or jsonb_typeof(x->'name') is distinct from 'string' or length(btrim(x->>'name')) not between 1 and 120) or exists(select from jsonb_each(c->'payload'->'config') lists cross join lateral jsonb_array_elements(lists.value) x group by lists.key,x->>'id' having count(*)>1) then raise exception 'Nombres o identificadores no válidos' using errcode='PT422'; end if;
   if exists(select from jsonb_array_elements(c->'payload'->'config'->'groups') g where g-array['id','name','category','color','parentId']<>'{}'::jsonb or coalesce(g->>'category','') not in ('processSheet','procedure','writing') or coalesce(g->>'color','') !~ '^[0-9]$' or jsonb_typeof(g->'parentId') is distinct from 'string' or (g->>'parentId'<>'' and not exists(select from jsonb_array_elements(c->'payload'->'config'->'groups') p where p->>'id'=g->>'parentId' and p->>'parentId'='' and p->>'category'=g->>'category'))) then raise exception 'Relación de grupo o subgrupo no válida' using errcode='PT422'; end if;
   if exists(select from jsonb_array_elements(c->'payload'->'config'->'types') t where t-array['id','name','participantSource']<>'{}'::jsonb or coalesce(t->>'participantSource','') not in ('group','processSheet','procedure','writing')) or exists(select from jsonb_array_elements(c->'payload'->'config'->'rooms') r where r-array['id','name']<>'{}'::jsonb) then raise exception 'Sala o tipo de sesión no válido' using errcode='PT422'; end if;
  end if;
  if k like 'calendar-config:%' then
   if k !~ '^calendar-config:[a-z0-9 _-]{1,100}$'
      or (c->'payload')-'calendar'<>'{}'::jsonb
      or jsonb_typeof(c->'payload'->'calendar') is distinct from 'object'
      or (c->'payload'->'calendar')-array['kickoffDate','week1Start','kickoffStartTime','kickoffEndTime','weekDays','holidays']<>'{}'::jsonb
      or coalesce(c->'payload'->'calendar'->>'kickoffDate','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      or jsonb_typeof(c->'payload'->'calendar'->'weekDays') is distinct from 'object'
      or jsonb_typeof(c->'payload'->'calendar'->'holidays') is distinct from 'object'
   then raise exception 'Configuración de calendario no válida' using errcode='PT422'; end if;
   perform (c->'payload'->'calendar'->>'kickoffDate')::date;
   if c->'payload'->'calendar' ? 'week1Start' then
    if jsonb_typeof(c->'payload'->'calendar'->'week1Start') is distinct from 'string' or coalesce(c->'payload'->'calendar'->>'week1Start','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'Inicio de semana 1 no válido' using errcode='PT422'; end if;
    if extract(isodow from (c->'payload'->'calendar'->>'week1Start')::date)<>1 then raise exception 'La semana 1 debe comenzar en lunes' using errcode='PT422'; end if;
   end if;
   if coalesce(c->'payload'->'calendar'->>'kickoffStartTime','')<>'' or coalesce(c->'payload'->'calendar'->>'kickoffEndTime','')<>'' then
    if coalesce(c->'payload'->'calendar'->>'kickoffStartTime','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or coalesce(c->'payload'->'calendar'->>'kickoffEndTime','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Horario de Kick off no válido' using errcode='PT422'; end if;
    if (c->'payload'->'calendar'->>'kickoffStartTime')::time<'09:00'::time or (c->'payload'->'calendar'->>'kickoffEndTime')::time>'18:00'::time or (c->'payload'->'calendar'->>'kickoffStartTime')::time>=(c->'payload'->'calendar'->>'kickoffEndTime')::time then raise exception 'Revisa el inicio y fin del Kick off' using errcode='PT422'; end if;
   end if;

   if (select count(*) from jsonb_each(c->'payload'->'calendar'->'weekDays'))<>8
      or exists(select from jsonb_each(c->'payload'->'calendar'->'weekDays') d where d.key !~ '^[1-8]$' or d.value not in ('4'::jsonb,'5'::jsonb))
      or exists(select from jsonb_each(c->'payload'->'calendar'->'holidays') h where h.key !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or jsonb_typeof(h.value) is distinct from 'object' or h.value-'reason'<>'{}'::jsonb or jsonb_typeof(h.value->'reason') is distinct from 'string' or length(h.value->>'reason')>1000)
   then raise exception 'Semanas o días inhábiles no válidos' using errcode='PT422'; end if;
  end if;
  if k like 'calendar-sessions:%' then
   if jsonb_typeof(c->'payload'->'sessions') is distinct from 'array'
      or (c->'payload')-'sessions'<>'{}'::jsonb
      or exists(select from jsonb_array_elements(c->'payload'->'sessions') s where coalesce(s->>'id','')='')
      or exists(select from jsonb_array_elements(c->'payload'->'sessions') s group by s->>'id' having count(*)>1)
   then raise exception 'Sesiones de calendario no válidas' using errcode='PT422'; end if;
  end if;
  if k like 'agenda:%' then
   if jsonb_typeof(substr(k,8)::jsonb) is distinct from 'array'
     or jsonb_array_length(substr(k,8)::jsonb)<>2
     or jsonb_typeof(c->'payload'->'agendaClosed') is distinct from 'boolean'
     or jsonb_typeof(c->'payload'->'closedParticipants') is distinct from 'array'
     or jsonb_typeof(c->'payload'->'agendaClosedAt') is distinct from 'string'
     or (c->'payload')-array['agendaClosed','closedParticipants','agendaClosedAt']<>'{}'::jsonb
   then raise exception 'Estado de agenda inválido' using errcode='PT422'; end if;
  end if;
  if k like 'stakeholder:%' then
   if jsonb_typeof(substr(k,13)::jsonb) is distinct from 'array'
      or jsonb_array_length(substr(k,13)::jsonb)<>2
      or exists(select from jsonb_array_elements(substr(k,13)::jsonb) x where jsonb_typeof(x)<>'string' or x#>>'{}'='')
      or c->'payload'='{}'::jsonb
      or exists(select 1 from jsonb_each(c->'payload') f where not (
       (f.key in ('manualIncluded','kickoff','processSheet','riskWorkshop','procedureWorkshop') and jsonb_typeof(f.value)='boolean')
       or (f.key in ('processSheetSubgroup','procedureGroup','writingGroup','carryoverName','carryoverRole','updatedAt') and jsonb_typeof(f.value)='string' and length(f.value#>>'{}')<=500)
       or (f.key in ('comments','carryoverProcedures') and jsonb_typeof(f.value)='array')
       or (f.key='scheduledHours' and jsonb_typeof(f.value)='object')
      )) then raise exception 'Campo de Stakeholders no admitido' using errcode='PT422'; end if;
   if exists(select from jsonb_each(coalesce(c->'payload'->'scheduledHours','{}')) h where h.key !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or h.value not in ('0'::jsonb,'3'::jsonb,'4'::jsonb,'7'::jsonb)) then
    raise exception 'Horas de Stakeholders no válidas' using errcode='PT422';
   end if;
  end if;
  if k like 'prework:%' then
   if not exists(select 1 from afal_import_trial.assignment_flows where id=substr(k,9))
      or c->'payload'='{}'::jsonb
      or exists(select 1 from jsonb_each(c->'payload') f where not (
       (f.key in ('riskMatrix','folders','formats','manuals','procedureUpload','procedurePrefill') and jsonb_typeof(f.value)='boolean')
       or (f.key in ('assignedModelerId','associatedProcedure','updatedAt','flowAdjustedAt','flowAdjustedBy') and jsonb_typeof(f.value)='string' and length(f.value#>>'{}')<=10000)
       or (f.key='preload' and f.value#>>'{}' in ('Listo','No listo'))
       or (f.key='flowAdjustmentStatus' and f.value#>>'{}' in ('not_started','in_progress','completed'))
       or (f.key='comments' and jsonb_typeof(f.value)='array')
      )) then raise exception 'Campo de Pretrabajo no admitido' using errcode='PT422'; end if;
  end if;
  if k like 'matrix:%' then
   if not exists(select 1 from afal_import_trial.assignment_flows where id=substr(k,8))
      or c->'payload'='{}'::jsonb
      or exists(select 1 from jsonb_each(c->'payload') f where f.key not in ('mpNumber','macroOriginal','mpFinalNumber','macroFinal','processOriginal','processNumber','processFinal','procedureOriginal','procedureNumber','procedureFinal','implementationWave','status','completedDate','responsibleRole','responsibleName','documenterRole','documenterName','companionDocumenterRole','companionDocumenterName') or jsonb_typeof(f.value)<>'string' or length(f.value#>>'{}')>case when f.key in ('procedureNumber','mpNumber','mpFinalNumber','processNumber','completedDate') then 80 else 1000 end)
   then raise exception 'Campo de matriz no admitido' using errcode='PT422'; end if;
  end if;
  if k like 'implementation:%' then
   if c->>'operation'='team' and left(c->'payload'->'unifiedDocumentationTeam'->>'signature',15)='["matrix-final:' then
    perform afal_import_trial.validate_matrix_unification(c);
   else
    perform afal_import_trial.validate_implementation(c);
   end if;
  end if; insert into afal_import_trial.edits(key,version,payload,actor) values(k,1,c->'payload',auth.uid())
  on conflict(key) do update set version=afal_import_trial.edits.version+1,payload=case when k like 'implementation:%' or k like 'matrix:%' or k like 'prework:%' or k like 'stakeholder:%' then afal_import_trial.edits.payload || excluded.payload else excluded.payload end,actor=excluded.actor,updated_at=now()
  where afal_import_trial.edits.version=expected
  returning version into current_version;
  if current_version is null or current_version<>expected+1 then raise exception 'Otro guardado cambió este registro. Recarga AFAL antes de reintentar.' using errcode='PT409'; end if;
  result:=result||jsonb_build_object(k,current_version);
 end loop;
 return result;
end $function$
