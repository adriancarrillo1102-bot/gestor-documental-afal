-- Private plan baseline and per-action optimistic concurrency. No direct API table access.
create table afal_import_trial.general_plan_source(id boolean primary key default true check(id), payload jsonb not null, created_at timestamptz not null default now());
create table afal_import_trial.general_plan_actions(id text primary key, version bigint not null default 1, payload jsonb not null, actor uuid not null, updated_at timestamptz not null default now());
create table afal_import_trial.general_plan_history(id bigint generated always as identity primary key, action_id text not null, version bigint not null, payload jsonb not null, actor uuid not null, created_at timestamptz not null default now());
alter table afal_import_trial.general_plan_source enable row level security;
alter table afal_import_trial.general_plan_actions enable row level security;
alter table afal_import_trial.general_plan_history enable row level security;
revoke all on afal_import_trial.general_plan_source,afal_import_trial.general_plan_actions,afal_import_trial.general_plan_history from public,anon,authenticated;
create function afal_import_trial.general_plan_read() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if afal_import_trial.access_role() is null then raise exception 'Acceso AFAL denegado' using errcode='42501'; end if;
 select payload into result from afal_import_trial.general_plan_source where id;
 if result is null then raise exception 'Plan general no disponible'; end if;
 return result || jsonb_build_object('edits',coalesce((select jsonb_agg(jsonb_build_object('id',id,'version',version,'payload',payload)) from afal_import_trial.general_plan_actions),'[]'::jsonb));
end; $$;
create function afal_import_trial.general_plan_save(p_id text,p_expected bigint,p_patch jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare saved afal_import_trial.general_plan_actions; old_payload jsonb; current_version bigint; base jsonb; k text; a date; b date;
begin
 if coalesce(afal_import_trial.access_role(),'') not in ('manager','admin') then raise exception 'No tienes permiso para editar el plan' using errcode='42501'; end if;
 if p_expected is null or p_expected<0 or jsonb_typeof(p_patch) is distinct from 'object' or octet_length(p_patch::text)>8000 or p_patch='{}'::jsonb then raise exception 'Cambio inválido' using errcode='PT422'; end if;
 select t into base from afal_import_trial.general_plan_source s cross join lateral jsonb_array_elements(s.payload->'stages') w cross join lateral jsonb_array_elements(w->'tasks') t where t->>'id'=p_id;
 if base is null then raise exception 'Acción no encontrada' using errcode='PT404'; end if;
 for k in select jsonb_object_keys(p_patch) loop
  if k not in ('status','owner','startDate','dueDate','comments') or jsonb_typeof(p_patch->k) is distinct from 'string' or length(p_patch->>k)>4000 then raise exception 'Campo inválido' using errcode='PT422'; end if;
 end loop;
 if p_patch ? 'status' and p_patch->>'status' not in ('pending','progress','done') then raise exception 'Estado inválido' using errcode='PT422'; end if;
 perform pg_advisory_xact_lock(hashtextextended('general-plan:'||p_id,0));
 select payload,version into old_payload,current_version from afal_import_trial.general_plan_actions where id=p_id;
 if coalesce(current_version,0)<>p_expected then raise exception 'Otra persona actualizó esta acción. Actualiza el plan antes de volver a guardar.' using errcode='PT409'; end if;
 old_payload=coalesce(old_payload,'{}'::jsonb)||p_patch;
 foreach k in array array['startDate','dueDate'] loop
  if coalesce(old_payload->>k,'')<>'' then
   if (old_payload->>k)!~'^\d{4}-\d{2}-\d{2}$' then raise exception 'Fecha inválida' using errcode='PT422'; end if;
   begin perform (old_payload->>k)::date; exception when others then raise exception 'Fecha inválida' using errcode='PT422'; end;
  end if;
 end loop;
 a=nullif(old_payload->>'startDate','')::date;b=nullif(old_payload->>'dueDate','')::date;
 if a>b then raise exception 'La fecha final debe ser posterior al inicio' using errcode='PT422'; end if;
 insert into afal_import_trial.general_plan_actions(id,version,payload,actor) values(p_id,p_expected+1,old_payload,auth.uid())
 on conflict(id) do update set version=excluded.version,payload=excluded.payload,actor=excluded.actor,updated_at=now() returning * into saved;
 insert into afal_import_trial.general_plan_history(action_id,version,payload,actor) values(saved.id,saved.version,saved.payload,saved.actor);
 return jsonb_build_object('id',saved.id,'version',saved.version,'payload',saved.payload);
end; $$;
revoke all on function afal_import_trial.general_plan_read(),afal_import_trial.general_plan_save(text,bigint,jsonb) from public,anon;
grant execute on function afal_import_trial.general_plan_read(),afal_import_trial.general_plan_save(text,bigint,jsonb) to authenticated;
create function public.afal_general_plan_read() returns jsonb language sql stable security invoker set search_path='' as $$ select afal_import_trial.general_plan_read(); $$;
create function public.afal_general_plan_save(p_id text,p_expected bigint,p_patch jsonb) returns jsonb language sql security invoker set search_path='' as $$ select afal_import_trial.general_plan_save(p_id,p_expected,p_patch); $$;
revoke all on function public.afal_general_plan_read(),public.afal_general_plan_save(text,bigint,jsonb) from public,anon;
grant execute on function public.afal_general_plan_read(),public.afal_general_plan_save(text,bigint,jsonb) to authenticated;
