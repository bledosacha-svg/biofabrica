-- ═══ AUDITORÍA DE REGISTROS (dic 2026) ═══
-- Cada cambio que la app guarda en lotes y puntos deja una fila con quién lo hizo,
-- qué movimiento fue y la cantidad, para poder revisar y sumar día por día.
-- La tabla solo la escriben estos disparadores: desde la app se puede leer, no editar ni borrar.

create table if not exists public.auditoria(
  id             bigint generated always as identity primary key,
  creado         timestamptz not null default now(),
  dia            date not null default (now() at time zone 'America/Bogota')::date,
  registrado_por text not null default public.quien_registra(),
  modulo         text not null,
  movimiento     text not null,
  clon           text not null default '',
  lote_id        text not null default '',
  lote_vivero    text not null default '',
  lugar_campo    text not null default '',
  etapa          text not null default '',
  recipiente     text not null default '',
  cantidad       numeric,
  fecha_registro text not null default '',
  detalle        text not null default ''
);
create index if not exists auditoria_dia on public.auditoria(dia);
alter table public.auditoria enable row level security;
drop policy if exists app_leer on public.auditoria;
create policy app_leer on public.auditoria for select to anon, authenticated using (public.app_ver_ok());
revoke insert, update, delete, truncate on public.auditoria from anon, authenticated;

-- ── ayudas ──
create or replace function public.aud_json(t text) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare j jsonb;
begin
  begin j := coalesce(nullif(t,''),'[]')::jsonb; exception when others then return '[]'::jsonb; end;
  if jsonb_typeof(j) <> 'array' then return '[]'::jsonb; end if;
  return j;
end $$;

create or replace function public.aud_num(t text) returns numeric
language sql immutable set search_path = '' as $$
  select case when trim(coalesce(t,'')) ~ '^-?[0-9]+([.,][0-9]+)?$' then replace(trim(t),',','.')::numeric else 0 end
$$;

create or replace function public.aud_ent(e jsonb, k text) returns integer
language sql immutable set search_path = '' as $$ select round(public.aud_num(e->>k))::integer $$;

-- plántulas de un registro: bolsas + jiffis, o el total si no trae detalle
create or replace function public.aud_tot(e jsonb) returns integer
language sql immutable set search_path = '' as $$
  select case when public.aud_ent(e,'bolsa')+public.aud_ent(e,'j7c')+public.aud_ent(e,'jc') > 0
              then public.aud_ent(e,'bolsa')+public.aud_ent(e,'j7c')+public.aud_ent(e,'jc')
              else public.aud_ent(e,'total') end
$$;

create or replace function public.aud_recip(b integer, j7 integer, jc integer) returns text
language sql immutable set search_path = '' as $$
  select concat_ws(' · ',
    case when coalesce(b,0)<>0 then 'Bolsas '||b end,
    case when coalesce(j7,0)<>0 then 'J7c '||j7 end,
    case when coalesce(jc,0)<>0 then 'Jc '||jc end)
$$;

-- elementos de a que no están en b (cuenta repetidos)
create or replace function public.aud_resta(a jsonb, b jsonb) returns setof jsonb
language sql immutable set search_path = '' as $$
  select x.e from (
    select t.e, row_number() over (partition by t.e order by t.i) rn
    from jsonb_array_elements(a) with ordinality t(e,i)) x
  where x.rn > (select count(*) from jsonb_array_elements(b) y(e) where y.e = x.e)
$$;

create or replace function public.aud_fecha(f text) returns text
language sql immutable set search_path = '' as $$
  select case when coalesce(f,'') ~ '^\d{4}-\d{2}-\d{2}' then to_char(left(f,10)::date,'DD/MM/YYYY') else coalesce(f,'') end
$$;

create or replace function public.aud_lote_txt(l public.lotes) returns text
language sql stable set search_path = '' as $$ select 'Túnel '||public.aud_fecha(l.f_tunel) $$;

create or replace function public.aud_ini(l public.lotes) returns integer
language sql stable set search_path = '' as $$
  select case when coalesce(l.ini_j7c,0)+coalesce(l.ini_jc,0)+coalesce(l.ini_bolsa,0) > 0
              then coalesce(l.ini_j7c,0)+coalesce(l.ini_jc,0)+coalesce(l.ini_bolsa,0)
              else round(public.aud_num(l.j_tunel)+public.aud_num(l.b_tunel))::integer end
$$;

create or replace function public.aud_lugar(surco integer, punto integer) returns text
language sql immutable set search_path = '' as $$
  select case when surco>=200 then '6C' when surco>=100 then '6B' else '6A' end
    ||' · surco '||(case when surco>=200 then surco-199 when surco>=100 then surco-99 else surco end)
    ||' · punto '||punto
$$;

-- ── lotes de vivero ──
create or replace function public.aud_lotes() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  o jsonb := '[]'; n jsonb; e jsonb; k record; lt text; vlt text;
begin
  if tg_op = 'DELETE' then
    insert into auditoria(modulo,movimiento,clon,lote_id,lote_vivero,etapa,cantidad,fecha_registro,detalle)
    values('vivero','Lote borrado',old.clon,old.id,aud_lote_txt(old),'Túnel',aud_ini(old),aud_fecha(old.f_tunel),
           'Se borró el lote completo de la app');
    return old;
  end if;
  lt := aud_lote_txt(new);
  if tg_op = 'INSERT' then
    insert into auditoria(modulo,movimiento,clon,lote_id,lote_vivero,etapa,recipiente,cantidad,fecha_registro)
    values('vivero','Lote nuevo en túnel',new.clon,new.id,lt,'Túnel',
           aud_recip(new.ini_bolsa,new.ini_j7c,new.ini_jc),aud_ini(new),aud_fecha(new.f_tunel));
  else
    o := aud_json(old.conteos);
    vlt := aud_lote_txt(old);
    if new.clon is distinct from old.clon then
      insert into auditoria(modulo,movimiento,clon,lote_id,lote_vivero,detalle)
      values('vivero','Cambio de clon del lote',new.clon,new.id,lt,'Antes: '||coalesce(old.clon,''));
    end if;
    if (new.f_tunel,new.ini_bolsa,new.ini_j7c,new.ini_jc,new.j_tunel,new.b_tunel)
       is distinct from (old.f_tunel,old.ini_bolsa,old.ini_j7c,old.ini_jc,old.j_tunel,old.b_tunel) then
      insert into auditoria(modulo,movimiento,clon,lote_id,lote_vivero,etapa,recipiente,cantidad,fecha_registro,detalle)
      values('vivero','Corrección de la entrada a túnel',new.clon,new.id,lt,'Túnel',
             aud_recip(new.ini_bolsa,new.ini_j7c,new.ini_jc),aud_ini(new),aud_fecha(new.f_tunel),
             'Antes: '||aud_ini(old)||' el '||aud_fecha(old.f_tunel));
    end if;
    if (new.f_ce,new.j_ce,new.ce_bolsa,new.ce_j7c,new.ce_jc) is distinct from (old.f_ce,old.j_ce,old.ce_bolsa,old.ce_j7c,old.ce_jc) then
      insert into auditoria(modulo,movimiento,clon,lote_id,lote_vivero,etapa,recipiente,cantidad,fecha_registro,detalle)
      values('vivero',case when coalesce(old.f_ce,'')='' then 'Paso a endurecimiento' else 'Corrección del paso a endurecimiento' end,
             new.clon,new.id,lt,'Endurecimiento',aud_recip(new.ce_bolsa,new.ce_j7c,new.ce_jc),
             case when coalesce(new.ce_bolsa,0)+coalesce(new.ce_j7c,0)+coalesce(new.ce_jc,0)>0
                  then coalesce(new.ce_bolsa,0)+coalesce(new.ce_j7c,0)+coalesce(new.ce_jc,0) else aud_num(new.j_ce) end,
             aud_fecha(new.f_ce),
             case when coalesce(old.f_ce,'')<>'' then 'Antes: '||coalesce(nullif(old.j_ce,''),'0')||' el '||aud_fecha(old.f_ce) else '' end);
    end if;
    if (new.f_polis,new.p_polis,new.polis_bolsa,new.polis_j7c,new.polis_jc) is distinct from (old.f_polis,old.p_polis,old.polis_bolsa,old.polis_j7c,old.polis_jc) then
      insert into auditoria(modulo,movimiento,clon,lote_id,lote_vivero,etapa,recipiente,cantidad,fecha_registro,detalle)
      values('vivero',case when coalesce(old.f_polis,'')='' then 'Paso a polisombra' else 'Corrección del paso a polisombra' end,
             new.clon,new.id,lt,'Polisombra',aud_recip(new.polis_bolsa,new.polis_j7c,new.polis_jc),
             case when coalesce(new.polis_bolsa,0)+coalesce(new.polis_j7c,0)+coalesce(new.polis_jc,0)>0
                  then coalesce(new.polis_bolsa,0)+coalesce(new.polis_j7c,0)+coalesce(new.polis_jc,0) else aud_num(new.p_polis) end,
             aud_fecha(new.f_polis),
             case when coalesce(old.f_polis,'')<>'' then 'Antes: '||coalesce(nullif(old.p_polis,''),'0')||' el '||aud_fecha(old.f_polis) else '' end);
    end if;
  end if;
  n := aud_json(new.conteos);
  -- conteos de vivero: nuevos y borrados
  for e in select * from aud_resta(n,o) loop
    if coalesce(e->>'tipo','') <> 'siembra' then
      insert into auditoria(modulo,movimiento,clon,lote_id,lote_vivero,etapa,recipiente,cantidad,fecha_registro,detalle)
      values('vivero','Conteo',new.clon,new.id,lt,
             case e->>'etapa' when 'tunel' then 'Túnel' when 'ce' then 'Endurecimiento' when 'polis' then 'Polisombra' else coalesce(e->>'etapa','') end,
             aud_recip(aud_ent(e,'bolsa'),aud_ent(e,'j7c'),aud_ent(e,'jc')),aud_tot(e),aud_fecha(e->>'f'),coalesce(e->>'nota',''));
    end if;
  end loop;
  for e in select * from aud_resta(o,n) loop
    if coalesce(e->>'tipo','') <> 'siembra' then
      insert into auditoria(modulo,movimiento,clon,lote_id,lote_vivero,etapa,recipiente,cantidad,fecha_registro,detalle)
      values('vivero','Conteo borrado',new.clon,new.id,lt,
             case e->>'etapa' when 'tunel' then 'Túnel' when 'ce' then 'Endurecimiento' when 'polis' then 'Polisombra' else coalesce(e->>'etapa','') end,
             aud_recip(aud_ent(e,'bolsa'),aud_ent(e,'j7c'),aud_ent(e,'jc')),aud_tot(e),aud_fecha(e->>'f'),'');
    end if;
  end loop;
  -- siembras: diferencia neta por fecha y destino. Las siembras viejas que la app solo
  -- pasa al formato nuevo (legado) no cuentan como nuevas; si se borran, sí cuentan.
  for k in
    with sn as (select x.j from jsonb_array_elements(n) x(j)
                where x.j->>'tipo'='siembra' and coalesce(x.j->>'legado','')<>'true'),
         so as (select x.j from jsonb_array_elements(o) x(j)
                where x.j->>'tipo'='siembra' and coalesce(x.j->>'legado','')<>'true'
                union all
                select r.j from aud_resta(
                  coalesce((select jsonb_agg(x.j) from jsonb_array_elements(o) x(j) where x.j->>'tipo'='siembra' and x.j->>'legado'='true'),'[]'),
                  coalesce((select jsonb_agg(x.j) from jsonb_array_elements(n) x(j) where x.j->>'tipo'='siembra' and x.j->>'legado'='true'),'[]')) r(j)),
         s as (select 1 sg, sn.j from sn union all select -1, so.j from so)
    select coalesce(s.j->>'f','') f, coalesce(s.j->>'destino','') dest,
           sum(sg*aud_tot(s.j)) d, sum(sg*aud_ent(s.j,'bolsa')) db, sum(sg*aud_ent(s.j,'j7c')) dj, sum(sg*aud_ent(s.j,'jc')) dc
    from s group by 1,2 having sum(sg*aud_tot(s.j)) <> 0
  loop
    insert into auditoria(modulo,movimiento,clon,lote_id,lote_vivero,lugar_campo,etapa,recipiente,cantidad,fecha_registro,detalle)
    values('vivero',case when k.d>0 then 'Siembra en campo (sale del vivero)' else 'Siembra borrada (vuelve al vivero)' end,
           new.clon,new.id,lt,k.dest,'Campo',aud_recip(abs(k.db)::int,abs(k.dj)::int,abs(k.dc)::int),abs(k.d),aud_fecha(k.f),
           coalesce('Puntos: '||(
             select string_agg(p,', ') from (
               select jsonb_array_elements_text(x.j->'puntos') p from jsonb_array_elements(case when k.d>0 then n else o end) x(j)
                where x.j->>'tipo'='siembra' and coalesce(x.j->>'f','')=k.f and coalesce(x.j->>'destino','')=k.dest
                  and jsonb_typeof(x.j->'puntos')='array'
               except all
               select jsonb_array_elements_text(x.j->'puntos') from jsonb_array_elements(case when k.d>0 then o else n end) x(j)
                where x.j->>'tipo'='siembra' and coalesce(x.j->>'f','')=k.f and coalesce(x.j->>'destino','')=k.dest
                  and jsonb_typeof(x.j->'puntos')='array') z),''));
  end loop;
  return new;
end $$;

-- ── puntos del mapa ──
create or replace function public.aud_puntos() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  o_sem boolean := false; o_fecha text := ''; o_res integer := 0; o_est text := 'vacia';
  o_cos jsonb := '[]'; o_fr jsonb := '[]'; o_lote text := '';
  n_sem boolean; lug text; lv text := ''; lid text := ''; e jsonb; sembro boolean := false; resem integer;
begin
  if tg_op = 'UPDATE' then
    o_sem := (coalesce(old.sembrada,'')='true' or coalesce(old.fecha,'')<>''); o_fecha := coalesce(old.fecha,'');
    o_res := coalesce(old.resiembras,0); o_est := coalesce(old.estado,''); o_cos := aud_json(old.cosechas);
    o_fr := aud_json(old.frutos); o_lote := coalesce(old.lote_origen,'');
  end if;
  n_sem := (coalesce(new.sembrada,'')='true' or coalesce(new.fecha,'')<>'');
  lug := aud_lugar(new.surco,new.punto);
  if coalesce(new.lote_origen,'')<>'' then
    select l.id, aud_lote_txt(l) into lid, lv from lotes l where l.id = new.lote_origen;
    lid := coalesce(lid,new.lote_origen); lv := coalesce(lv,'');
  end if;
  resem := coalesce(new.resiembras,0) - o_res;
  -- siembra
  if n_sem and not o_sem then
    sembro := true;
    insert into auditoria(modulo,movimiento,clon,lote_id,lote_vivero,lugar_campo,cantidad,fecha_registro,detalle)
    values('campo','Siembra en campo',new.clon,lid,lv,lug,1,aud_fecha(new.fecha),
           case when lid='' then 'Sin lote de vivero de origen' else '' end);
  elsif o_sem and not n_sem then
    insert into auditoria(modulo,movimiento,clon,lugar_campo,cantidad,fecha_registro,detalle)
    values('campo','Siembra quitada',new.clon,lug,1,aud_fecha(o_fecha),'');
  elsif n_sem and o_sem and coalesce(new.fecha,'') <> o_fecha then
    insert into auditoria(modulo,movimiento,clon,lugar_campo,fecha_registro,detalle)
    values('campo','Corrección de la fecha de siembra',new.clon,lug,aud_fecha(new.fecha),'Antes: '||aud_fecha(o_fecha));
  end if;
  -- resiembras
  if resem > 0 then
    insert into auditoria(modulo,movimiento,clon,lote_id,lote_vivero,lugar_campo,cantidad,fecha_registro,detalle)
    values('campo','Resiembra',new.clon,
           case when coalesce(new.lote_origen,'')<>o_lote then lid else '' end,
           case when coalesce(new.lote_origen,'')<>o_lote then lv else '' end,
           lug,resem,aud_fecha((aud_json(new.resiembras_fechas))->>-1),'');
  elsif resem < 0 then
    insert into auditoria(modulo,movimiento,clon,lugar_campo,cantidad,detalle)
    values('campo','Resiembra quitada',new.clon,lug,-resem,'');
  end if;
  -- lote de origen cambiado sin siembra ni resiembra
  if not sembro and resem = 0 and coalesce(new.lote_origen,'') <> o_lote then
    insert into auditoria(modulo,movimiento,clon,lote_id,lote_vivero,lugar_campo,detalle)
    values('campo','Cambio del lote de origen',new.clon,lid,lv,lug,
           case when coalesce(new.lote_origen,'')='' then 'Quedó sin lote de origen' else '' end);
  end if;
  -- estado (la siembra y la resiembra ya cambian el estado; eso no se repite)
  if coalesce(new.estado,'') <> o_est
     and not (sembro and o_est in ('vacia','muerta',''))
     and not (resem > 0 and new.estado = 'resem')
     and tg_op = 'UPDATE' then
    insert into auditoria(modulo,movimiento,clon,lugar_campo,cantidad,fecha_registro,detalle)
    values('campo',case when new.estado='muerta' then 'Planta muerta' else 'Cambio de estado' end,new.clon,lug,1,
           case when coalesce(aud_json(new.hist)->0->>'txt','') like 'Cambio de estado%' then aud_fecha(coalesce(aud_json(new.hist)->0->>'f','')) else '' end,
           'De '||coalesce(nullif(o_est,''),'—')||' a '||coalesce(new.estado,''));
  end if;
  -- cosechas de varetas
  for e in select * from aud_resta(aud_json(new.cosechas),o_cos) loop
    insert into auditoria(modulo,movimiento,clon,lugar_campo,cantidad,fecha_registro,detalle)
    values('campo','Cosecha de varetas',new.clon,lug,aud_ent(e,'n'),aud_fecha(e->>'f'),
           case when aud_ent(e,'es')>0 then 'Estacas: '||aud_ent(e,'es') else '' end);
  end loop;
  for e in select * from aud_resta(o_cos,aud_json(new.cosechas)) loop
    insert into auditoria(modulo,movimiento,clon,lugar_campo,cantidad,fecha_registro)
    values('campo','Cosecha de varetas borrada',new.clon,lug,aud_ent(e,'n'),aud_fecha(e->>'f'));
  end loop;
  -- frutos
  for e in select * from aud_resta(aud_json(new.frutos),o_fr) loop
    if aud_num(e->>'secos') > 0 then
      insert into auditoria(modulo,movimiento,clon,lugar_campo,cantidad,fecha_registro,detalle)
      values('campo','Cosecha de fruto seco',new.clon,lug,aud_num(e->>'secos'),aud_fecha(e->>'f'),
             case when aud_num(e->>'g')>0 then 'Gramos: '||aud_num(e->>'g') else '' end);
    elsif e ? 'verdes' then
      insert into auditoria(modulo,movimiento,clon,lugar_campo,cantidad,fecha_registro)
      values('campo','Conteo de frutos verdes',new.clon,lug,aud_num(e->>'verdes'),aud_fecha(e->>'f'));
    end if;
  end loop;
  for e in select * from aud_resta(o_fr,aud_json(new.frutos)) loop
    insert into auditoria(modulo,movimiento,clon,lugar_campo,cantidad,fecha_registro)
    values('campo',case when aud_num(e->>'secos')>0 then 'Cosecha de fruto seco borrada' else 'Conteo de frutos verdes borrado' end,
           new.clon,lug,case when aud_num(e->>'secos')>0 then aud_num(e->>'secos') else aud_num(e->>'verdes') end,aud_fecha(e->>'f'));
  end loop;
  return new;
end $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace s on s.oid=p.pronamespace
           where s.nspname='public' and p.proname like 'aud\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop; end $$;

drop trigger if exists auditar_lotes on public.lotes;
create trigger auditar_lotes after insert or update or delete on public.lotes
  for each row execute function public.aud_lotes();
drop trigger if exists auditar_puntos on public.puntos;
create trigger auditar_puntos after insert or update on public.puntos
  for each row execute function public.aud_puntos();
