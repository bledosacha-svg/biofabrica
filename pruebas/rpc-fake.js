// Funciones de inicio simuladas (mismas reglas que sql/02_responsables_e_inicio.sql)
module.exports=function(){
  const R=[{id:1,nombre:'Persona Uno',pin:null},{id:2,nombre:'Persona Dos',pin:'1234'}];
  const S={}; let n=0;
  return {
    responsables_lista:()=>({data:R.map(r=>({id:r.id,nombre:r.nombre,tiene_pin:!!r.pin})),error:null}),
    crear_pin:({p_id,p_pin})=>{ const r=R.find(x=>x.id===p_id); if(!/^\d{4}$/.test(p_pin)) return {data:{ok:false,motivo:'formato'},error:null};
      if(!r||r.pin) return {data:{ok:false,motivo:'ya_tiene_pin'},error:null}; r.pin=p_pin; const t='tok'+(++n); S[t]=r; return {data:{ok:true,token:t,nombre:r.nombre},error:null}; },
    iniciar_sesion:({p_id,p_pin})=>{ const r=R.find(x=>x.id===p_id); if(!r.pin) return {data:{ok:false,motivo:'sin_pin'},error:null};
      if(r.pin!==p_pin) return {data:{ok:false,motivo:'pin'},error:null}; const t='tok'+(++n); S[t]=r; return {data:{ok:true,token:t,nombre:r.nombre},error:null}; },
    sesion_valida:({p_token})=>({data:S[p_token]?{ok:true,nombre:S[p_token].nombre}:{ok:false},error:null}),
    registrar_responsable:({p_nombre,p_pin})=>{ const cl=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
      if(!/^\d{4}$/.test(p_pin)) return {data:{ok:false,motivo:'formato'},error:null};
      if(R.some(r=>cl(r.nombre)===cl(p_nombre))) return {data:{ok:false,motivo:'existe'},error:null};
      const r={id:R.length+1,nombre:p_nombre,pin:p_pin}; R.push(r); const t='tok'+(++n); S[t]=r; return {data:{ok:true,id:r.id,token:t,nombre:r.nombre},error:null}; },
    cerrar_sesion:({p_token})=>{ delete S[p_token]; return {data:null,error:null}; },
    _S:S,_R:R
  };
};
