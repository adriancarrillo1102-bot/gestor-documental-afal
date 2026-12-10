create table afal_import_trial.architecture_references (
 reference_key text primary key check(reference_key='architecture-2025'),
 source_filename text not null,
 source_sha256 text not null check(length(source_sha256)=64),
 source_file bytea not null,
 workbook jsonb not null check(jsonb_typeof(workbook)='object'),
 created_at timestamptz not null default now(),
 check(source_sha256=encode(sha256(source_file),'hex'))
);
alter table afal_import_trial.architecture_references enable row level security;
revoke all on afal_import_trial.architecture_references from public,anon,authenticated;

create function afal_import_trial.protect_architecture_reference() returns trigger
language plpgsql set search_path='' as $$
begin raise exception 'La arquitectura original es una referencia fija y no se modifica' using errcode='PT422'; end;
$$;
revoke all on function afal_import_trial.protect_architecture_reference() from public,anon,authenticated;
create trigger fixed_architecture_reference before update or delete
on afal_import_trial.architecture_references for each row
execute function afal_import_trial.protect_architecture_reference();

create function afal_import_trial.read_architecture_reference(p_file boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if afal_import_trial.access_role() is null then raise exception 'Acceso AFAL denegado' using errcode='42501'; end if;
 select jsonb_build_object('filename',source_filename,'sha256',source_sha256) ||
  case when p_file then jsonb_build_object('base64',encode(source_file,'base64'))
       else jsonb_build_object('workbook',workbook) end
 into result from afal_import_trial.architecture_references where reference_key='architecture-2025';
 if result is null then raise exception 'La referencia 2025 todavía no está disponible'; end if;
 return result;
end;
$$;
revoke all on function afal_import_trial.read_architecture_reference(boolean) from public,anon;
grant execute on function afal_import_trial.read_architecture_reference(boolean) to authenticated;
create function public.afal_architecture_original_2025_read(p_file boolean default false) returns jsonb
language sql stable security invoker set search_path='' as $$
 select afal_import_trial.read_architecture_reference(p_file);
$$;
revoke all on function public.afal_architecture_original_2025_read(boolean) from public,anon;
grant execute on function public.afal_architecture_original_2025_read(boolean) to authenticated;
