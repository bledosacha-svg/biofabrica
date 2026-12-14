-- 05 · La fecha del cambio de estado (por ejemplo, cuándo murió la planta) pasa a la auditoría
-- como Fecha del registro. La app la guarda en la última entrada del historial del punto (campo f).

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
