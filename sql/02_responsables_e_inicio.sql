-- 02 · Responsables e inicio con nombre y PIN (diciembre 2026)
-- Cada persona elige su nombre y escribe un PIN de 4 números. La primera vez lo crea.
-- El PIN se guarda cifrado (bcrypt). Al entrar, la base entrega una llave de sesión
-- que la app envía en la cabecera x-registra; así la base sabe quién hizo cada cambio.
-- Esto identifica a quien registra; no reemplaza una cuenta con correo y contraseña.

create table if not exists public.responsables(
  id serial primary key,
  nombre text not null unique,
  pin_hash text,
  activo boolean not null default true,
  fallidos int not null default 0,
  bloqueado_hasta timestamptz,
  creado timestamptz not null default now()
);
create table if not exists public.sesiones(
  token uuid primary key default gen_random_uuid(),
  responsable_id int not null references public.responsables(id) on delete cascade,
  creada timestamptz not null default now(),
  ultima timestamptz not null default now()
);
-- Nadie lee ni escribe estas tablas desde la app: solo a través de las funciones de abajo.
alter table public.responsables enable row level security;
alter table public.sesiones enable row level security;
revoke all on public.responsables, public.sesiones from anon, authenticated;

-- Los nombres de las personas se cargan directo en la base (no se guardan en este repositorio):
--   insert into public.responsables(nombre) values ('Nombre Apellido') on conflict (nombre) do nothing;

-- Quién está registrando, según la llave de sesión que manda la app
create or replace function public.quien_registra() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select r.nombre from public.sesiones s join public.responsables r on r.id = s.responsable_id
    where r.activo and s.token::text = coalesce((current_setting('request.headers', true))::json->>'x-registra','')
  ), 'Sin identificar')
$$;

-- Lista para el desplegable del inicio
create or replace function public.responsables_lista()
returns table(id int, nombre text, tiene_pin boolean)
language sql stable security definer set search_path = '' as $$
  select r.id, r.nombre, r.pin_hash is not null from public.responsables r
  where r.activo and public.app_ver_ok() order by r.nombre
$$;

-- Crear el PIN la primera vez (si la persona ya tiene PIN, no se puede cambiar desde aquí)
create or replace function public.crear_pin(p_id int, p_pin text) returns json
language plpgsql security definer set search_path = '' as $$
declare v_tok uuid;
begin
  if not public.app_ver_ok() then return json_build_object('ok',false,'motivo','version'); end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then return json_build_object('ok',false,'motivo','formato'); end if;
  update public.responsables set pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf')), fallidos = 0, bloqueado_hasta = null
   where id = p_id and activo and pin_hash is null;
  if not found then return json_build_object('ok',false,'motivo','ya_tiene_pin'); end if;
  insert into public.sesiones(responsable_id) values (p_id) returning token into v_tok;
  return json_build_object('ok',true,'token',v_tok,'nombre',(select nombre from public.responsables where id = p_id));
end $$;

-- Entrar con nombre y PIN. Cinco intentos fallidos bloquean a esa persona por 10 minutos.
create or replace function public.iniciar_sesion(p_id int, p_pin text) returns json
language plpgsql security definer set search_path = '' as $$
declare r public.responsables; v_tok uuid;
begin
  if not public.app_ver_ok() then return json_build_object('ok',false,'motivo','version'); end if;
  select * into r from public.responsables where id = p_id and activo;
  if not found then return json_build_object('ok',false,'motivo','no_existe'); end if;
  if r.pin_hash is null then return json_build_object('ok',false,'motivo','sin_pin'); end if;
  if r.bloqueado_hasta is not null and r.bloqueado_hasta > now() then
    return json_build_object('ok',false,'motivo','bloqueado','hasta',r.bloqueado_hasta); end if;
  if r.pin_hash <> extensions.crypt(coalesce(p_pin,''), r.pin_hash) then
    update public.responsables set fallidos = fallidos + 1,
      bloqueado_hasta = case when fallidos + 1 >= 5 then now() + interval '10 minutes' else null end
     where id = p_id;
    return json_build_object('ok',false,'motivo','pin');
  end if;
  update public.responsables set fallidos = 0, bloqueado_hasta = null where id = p_id;
  insert into public.sesiones(responsable_id) values (p_id) returning token into v_tok;
  return json_build_object('ok',true,'token',v_tok,'nombre',r.nombre);
end $$;

-- Al abrir la app: ¿la sesión guardada en el teléfono sigue valiendo?
create or replace function public.sesion_valida(p_token uuid) returns json
language plpgsql security definer set search_path = '' as $$
declare v_nombre text;
begin
  select r.nombre into v_nombre from public.sesiones s join public.responsables r on r.id = s.responsable_id
   where s.token = p_token and r.activo;
  if v_nombre is null then return json_build_object('ok',false); end if;
  update public.sesiones set ultima = now() where token = p_token;
  return json_build_object('ok',true,'nombre',v_nombre);
end $$;

-- "Cambiar de usuario": la llave de ese teléfono deja de valer
create or replace function public.cerrar_sesion(p_token uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.sesiones where token = p_token
$$;

revoke all on function public.crear_pin(int,text), public.iniciar_sesion(int,text), public.sesion_valida(uuid),
  public.cerrar_sesion(uuid), public.responsables_lista(), public.quien_registra() from public;
grant execute on function public.crear_pin(int,text), public.iniciar_sesion(int,text), public.sesion_valida(uuid),
  public.cerrar_sesion(uuid), public.responsables_lista() to anon, authenticated;
grant execute on function public.quien_registra() to anon, authenticated;

-- El historial guarda quién hizo cada movimiento (lo pone la base, no la app)
alter table public.historial add column if not exists registrado_por text default public.quien_registra();

-- Para olvidar el PIN de alguien (lo corre el administrador en el editor SQL):
--   update public.responsables set pin_hash = null, fallidos = 0, bloqueado_hasta = null where nombre = '...';
--   delete from public.sesiones where responsable_id = (select id from public.responsables where nombre = '...');
