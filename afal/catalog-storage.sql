-- Dedicated, atomic catalog persistence. Original imported snapshot stays immutable.
create or replace function afal_import_trial.save_catalogs(p_expected bigint,p_payload jsonb,p_matrix_changes jsonb default '[]') returns jsonb
language plpgsql security definer set search_path='' as $$
declare current_version bigint; previous jsonb; merged jsonb; k text; x jsonb; field text; refs jsonb; entry jsonb; lane jsonb; old_lanes jsonb; versions jsonb:='{}'; part jsonb;
begin
 if coalesce(afal_import_trial.access_role(),'') not in ('manager','admin') then raise exception 'Sólo administradores pueden guardar catálogos' using errcode='42501';end if;
 perform pg_advisory_xact_lock(2116120421);
 select version,payload into current_version,previous from afal_import_trial.edits where key='catalogs' for update;
 if p_expected is null or p_expected<>coalesce(current_version,0) then raise exception 'Otro usuario modificó los catálogos. Recarga antes de guardar.' using errcode='PT409';end if;
 if jsonb_typeof(p_payload) is distinct from 'object' or octet_length(p_payload::text)>3000000 or p_payload-array['areas','functions','roles','persons','areaFunctionAuthority','macroReferences','processReferences']<>'{}'::jsonb then raise exception 'Catálogo no válido' using errcode='PT422';end if;
 foreach k in array array['areas','functions','roles','persons'] loop
  if jsonb_typeof(p_payload->k) is distinct from 'array' or jsonb_array_length(p_payload->k)>10000 then raise exception 'Lista de catálogo no válida: %',k using errcode='PT422';end if;
  for x in select value from jsonb_array_elements(p_payload->k) loop
   if jsonb_typeof(x) is distinct from 'object' or jsonb_typeof(x->'id') is distinct from 'string' or coalesce(x->>'id','') !~ '^[a-zA-Z0-9_-]{1,100}$' or jsonb_typeof(x->'name') is distinct from 'string' or length(btrim(x->>'name')) not between 1 and 300 or jsonb_typeof(x->'active') is distinct from 'boolean' then raise exception 'Registro de catálogo inválido' using errcode='PT422';end if;
   if x-array['id','name','active',case k when 'functions' then 'areaId' when 'persons' then 'roleId' else 'id' end]<>'{}'::jsonb then raise exception 'Campo de catálogo no admitido' using errcode='PT422';end if;
   if k in ('persons','functions') then
    field:=case k when 'persons' then 'roleId' else 'areaId' end;
    if jsonb_typeof(x->field) is distinct from 'string' or (x->>field<>'' and not exists(select 1 from jsonb_array_elements(p_payload->case k when 'persons' then 'roles' else 'areas' end) parent where parent->>'id'=x->>field)) then raise exception 'La relación del catálogo ya no existe' using errcode='PT422';end if;
   end if;
  end loop;
  if exists(select 1 from jsonb_array_elements(p_payload->k) t group by t->>'id' having count(*)>1) or exists(select 1 from jsonb_array_elements(p_payload->k) t group by afal_import_trial.matrix_unification_identity(t->>'name') having count(*)>1) then raise exception 'Hay registros duplicados en %',k using errcode='PT422';end if;
 end loop;
 if jsonb_typeof(p_payload->'areaFunctionAuthority') is distinct from 'array' or exists(select 1 from jsonb_array_elements(p_payload->'areaFunctionAuthority') t where t-array['parent','child']<>'{}'::jsonb or jsonb_typeof(t->'parent') is distinct from 'string' or jsonb_typeof(t->'child') is distinct from 'string') then raise exception 'Relaciones de catálogo inválidas' using errcode='PT422';end if;
 -- Keep IDs used by confirmed teams; deactivation is available without losing history.
 if exists(select 1 from afal_import_trial.assignment_flows f where f.lead is not null and not exists(select 1 from jsonb_array_elements(p_payload->'persons') n where n->>'id'=f.lead)) or exists(select 1 from afal_import_trial.edits e cross join lateral (values (e.payload->'unifiedDocumentationTeam'->>'leadId'),(e.payload->'unifiedDocumentationTeam'->>'companionId')) person(id) where e.key like 'implementation:%' and coalesce(person.id,'')<>'' and not exists(select 1 from jsonb_array_elements(p_payload->'persons') n where n->>'id'=person.id)) then raise exception 'La persona tiene un equipo confirmado. Reasigna el equipo o desactívala.' using errcode='PT422';end if;
 merged:=p_payload;
 foreach k in array array['macroReferences','processReferences'] loop
  if jsonb_typeof(p_payload->k) is distinct from 'array' then raise exception 'Referencias de carriles inválidas' using errcode='PT422';end if;
  refs:=coalesce(previous->k,'[]');
  for entry in select value from jsonb_array_elements(p_payload->k) loop
   if entry-array['id','lanes']<>'{}'::jsonb or coalesce(entry->>'id','') !~ '^[a-zA-Z0-9_-]{1,100}$' or jsonb_typeof(entry->'lanes') is distinct from 'array' then raise exception 'Entidad de catálogo inválida' using errcode='PT422';end if;
   for lane in select value from jsonb_array_elements(entry->'lanes') loop
    if lane-array['id','name','catalogId',case k when 'macroReferences' then 'areaId' else 'functionId' end]<>'{}'::jsonb or coalesce(lane->>'id','') !~ '^[a-zA-Z0-9_-]{1,100}$' or exists(select 1 from jsonb_each(lane) a where a.value<>'null'::jsonb and jsonb_typeof(a.value)<>'string') then raise exception 'Carril de catálogo inválido' using errcode='PT422';end if;
   end loop;
   select coalesce(t->'lanes','[]') into old_lanes from jsonb_array_elements(refs) t where t->>'id'=entry->>'id';
   old_lanes:=coalesce(old_lanes,'[]');
   for lane in select value from jsonb_array_elements(entry->'lanes') loop
    select coalesce(jsonb_agg(t),'[]')||jsonb_build_array(coalesce((select t from jsonb_array_elements(old_lanes)t where t->>'id'=lane->>'id'),'{}')||lane) into old_lanes from jsonb_array_elements(old_lanes)t where t->>'id'<>lane->>'id';
   end loop;
   entry:=jsonb_set(entry,'{lanes}',old_lanes);
   select coalesce(jsonb_agg(t),'[]') into refs from jsonb_array_elements(refs) t where t->>'id'<>entry->>'id';
   -- Preserve patches to other lanes and fields from earlier catalog revisions.
   refs:=refs||jsonb_build_array(entry);
  end loop;
  merged:=jsonb_set(merged,array[k],refs);
 end loop;
 if jsonb_typeof(p_matrix_changes) is distinct from 'array' or jsonb_array_length(p_matrix_changes)>2000 or exists(select 1 from jsonb_array_elements(p_matrix_changes) c where c->>'key' not like 'matrix:%' or c-array['key','version','payload']<>'{}'::jsonb or jsonb_typeof(c->'payload') is distinct from 'object' or (c->'payload')-array['responsibleRole','responsibleName','documenterRole','documenterName','companionDocumenterRole','companionDocumenterName']<>'{}'::jsonb) then raise exception 'Asignaciones de catálogo no válidas' using errcode='PT422';end if;
 for part in select jsonb_agg(value) from (select value,(ordinality-1)/100 as batch from jsonb_array_elements(p_matrix_changes) with ordinality) t group by batch loop
  versions:=versions||afal_import_trial.write_edits(part);
 end loop;
 insert into afal_import_trial.assignment_people(id,person_key) select t->>'id','person:'||(t->>'id') from jsonb_array_elements(p_payload->'persons')t on conflict(id) do nothing;
 insert into afal_import_trial.edits as e(key,version,payload,actor) values('catalogs',coalesce(current_version,0)+1,merged,auth.uid()) on conflict(key) do update set version=excluded.version,payload=excluded.payload,actor=excluded.actor,updated_at=now();
 return jsonb_build_object('versions',versions||jsonb_build_object('catalogs',coalesce(current_version,0)+1),'payload',merged);
end $$;
revoke all on function afal_import_trial.save_catalogs(bigint,jsonb,jsonb) from public,anon;
grant execute on function afal_import_trial.save_catalogs(bigint,jsonb,jsonb) to authenticated;
create or replace function public.afal_catalogs_save(p_expected bigint,p_payload jsonb,p_matrix_changes jsonb default '[]') returns jsonb language sql security invoker set search_path='' as $$select afal_import_trial.save_catalogs(p_expected,p_payload,p_matrix_changes)$$;
revoke all on function public.afal_catalogs_save(bigint,jsonb,jsonb) from public,anon;
grant execute on function public.afal_catalogs_save(bigint,jsonb,jsonb) to authenticated;

