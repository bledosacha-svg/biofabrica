-- 06 · Una persona que no está en la lista puede escribir su nombre y crear su PIN (diciembre 2026)
-- La base revisa el nombre (nombre y apellido, solo letras), que no esté repetido (sin importar
-- mayúsculas ni tildes) y permite como máximo 10 registros nuevos por hora.
-- Esto identifica a quien registra; no reemplaza una cuenta con correo y contraseña.

alter table public.responsables add column if not exists autorregistro boolean not null default false;

create or replace function public.resp_clave(t text) returns text
language sql immutable set search_path = '' as $$
  select lower(regexp_replace(trim(translate(coalesce(t,''),'ÁÉÍÓÚÜÑáéíóúüñ','AEIOUUNaeiouun')),'\s+',' ','g'))
$$;

create or replace function public.registrar_responsable(p_nombre text, p_pin text) returns json
language plpgsql security definer set search_path = '' as $$
declare v_nombre text; v_id int; v_tok uuid;
begin
  if not public.app_ver_ok() then return json_build_object('ok',false,'motivo','version'); end if;
  v_nombre := regexp_replace(trim(coalesce(p_nombre,'')),'\s+',' ','g');
  if length(v_nombre) < 5 or length(v_nombre) > 60
     or v_nombre !~ '^[[:alpha:]][[:alpha:]''.-]*( [[:alpha:]][[:alpha:]''.-]*)+$' then
    return json_build_object('ok',false,'motivo','nombre'); end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then return json_build_object('ok',false,'motivo','formato'); end if;
  if exists(select 1 from public.responsables r where public.resp_clave(r.nombre) = public.resp_clave(v_nombre)) then
    return json_build_object('ok',false,'motivo','existe'); end if;
  if (select count(*) from public.responsables r where r.autorregistro and r.creado > now() - interval '1 hour') >= 10 then
    return json_build_object('ok',false,'motivo','limite'); end if;
  insert into public.responsables(nombre, pin_hash, autorregistro)
  values (v_nombre, extensions.crypt(p_pin, extensions.gen_salt('bf')), true) returning id into v_id;
  insert into public.sesiones(responsable_id) values (v_id) returning token into v_tok;
  return json_build_object('ok',true,'id',v_id,'token',v_tok,'nombre',v_nombre);
exception when unique_violation then
  return json_build_object('ok',false,'motivo','existe');
end $$;

revoke all on function public.registrar_responsable(text,text), public.resp_clave(text) from public;
grant execute on function public.registrar_responsable(text,text) to anon, authenticated;

-- Para sacar de la lista a alguien registrado por error (lo corre el administrador en el editor SQL):
--   update public.responsables set activo = false where nombre = '...';
