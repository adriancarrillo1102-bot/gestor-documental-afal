-- Extend only the calendar-block payload branch; retain all existing write rules and grants.
create or replace function afal_import_trial.validate_calendar_blocks(p_payload jsonb) returns void
language plpgsql set search_path='' as $$
declare b jsonb; first_day date; last_day date;
begin
 if jsonb_typeof(p_payload) is distinct from 'object' or p_payload-'blocks'<>'{}'::jsonb or jsonb_typeof(p_payload->'blocks') is distinct from 'array' then
  raise exception 'Bloqueos de horario no válidos' using errcode='PT422';
 end if;
 if jsonb_array_length(p_payload->'blocks')>500 then raise exception 'Demasiados bloqueos' using errcode='PT422'; end if;
 for b in select value from jsonb_array_elements(p_payload->'blocks') loop
  if jsonb_typeof(b) is distinct from 'object' or b-array['id','mode','from','to','startTime','endTime','description','weekdays']<>'{}'::jsonb
   or coalesce(b->>'id','') !~ '^[a-zA-Z0-9_-]{1,150}$' or coalesce(b->>'mode','') not in ('once','repeat')
   or jsonb_typeof(b->'description') is distinct from 'string' or length(btrim(b->>'description')) not between 1 and 120
   or coalesce(b->>'from','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or coalesce(b->>'to','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
   or coalesce(b->>'startTime','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or coalesce(b->>'endTime','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
   or jsonb_typeof(b->'weekdays') is distinct from 'array' then raise exception 'Datos del bloqueo no válidos' using errcode='PT422'; end if;
  begin first_day=(b->>'from')::date;last_day=(b->>'to')::date;
  exception when others then raise exception 'Fechas del bloqueo no válidas' using errcode='PT422'; end;
  if last_day<first_day or (b->>'mode'='once' and first_day<>last_day)
   or (b->>'startTime')::time<'09:00'::time or (b->>'endTime')::time>'18:00'::time or (b->>'startTime')::time>=(b->>'endTime')::time
   or (b->>'mode'='repeat' and jsonb_array_length(b->'weekdays')=0)
   or exists(select from jsonb_array_elements(b->'weekdays') d where d not in ('1'::jsonb,'2'::jsonb,'3'::jsonb,'4'::jsonb,'5'::jsonb))
   then raise exception 'Rango, horario o recurrencia no válidos' using errcode='PT422'; end if;
 end loop;
 if exists(select from jsonb_array_elements(p_payload->'blocks') duplicate_block(value) group by duplicate_block.value->>'id' having count(*)>1) then raise exception 'Bloqueos duplicados' using errcode='PT422'; end if;
end; $$;
revoke all on function afal_import_trial.validate_calendar_blocks(jsonb) from public,anon,authenticated;
do $patch$
declare definition text; marker text:='  if k like ''calendar-sessions:%'' then';
begin
 definition=pg_get_functiondef('afal_import_trial.write_edits(jsonb)'::regprocedure);
 if strpos(definition,'calendar-blocks:')=0 then
  if strpos(definition,'|calendar-sessions:|portal-catalog$')=0 or strpos(definition,marker)=0 then raise exception 'La función de guardado cambió; revisar antes de aplicar'; end if;
  definition=replace(definition,'|calendar-sessions:|portal-catalog$','|calendar-sessions:|calendar-blocks:|portal-catalog$');
  definition=replace(definition,marker,$branch$  if k like 'calendar-blocks:%' then
   if k !~ '^calendar-blocks:[a-z0-9 _-]{1,100}$' then raise exception 'Ola de bloqueo no válida' using errcode='PT422'; end if;
   perform afal_import_trial.validate_calendar_blocks(c->'payload');
  end if;
$branch$||marker);
  execute definition;
 end if;
end; $patch$;
