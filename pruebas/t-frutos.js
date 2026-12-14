const {abrir,esperar}=require('./abrir'); const rpcFake=require('./rpc-fake');
module.exports=async function(ok,P){
  const rpc=rpcFake(); rpc._S['k']=rpc._R[1];
  const a=await abrir(P,{rpc,localStorage:{'biofabrica-usuario':JSON.stringify({id:2,nombre:'Persona Dos',token:'k'})}}); const d=a.doc, w=a.w;
  const clic=id=>d.getElementById(id).dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
  const val=(id,v)=>{ d.getElementById(id).value=v; };
  ok(a.errores.filter(e=>!/reading 'set'/.test(e)).length===0,'abre sin errores');
  // colores separados
  const cfg=w.eval('cfg');
  ok(cfg.colores.viva!==cfg.colores.resem,'sembrada y resembrada con colores distintos');
  ok(cfg.migResem===true,'marca migResem guardada');
  ok(cfg.migGris===true&&cfg.migVerde===true,'se conservan las marcas migGris y migVerde');
  // planta 4-17 traía secos como verificación: se ve como cosecha
  ok(d.querySelector('#grid .pt[data-s="4"][data-p="17"]').classList.contains('tienefruto'),'4-17 muestra el punto café');
  const t=w.eval("totFrutos(data.puntos['4-17'])");
  ok(t.secos===6&&t.cosechas===3,'4-17: 6 frutos secos en 3 cosechas (verificaciones viejas)');
  // abrir un punto sin frutos y registrar cosecha
  const pt=d.querySelector('#grid .pt.viva:not(.tienefruto)')||d.querySelector('#grid .pt.desarrollo:not(.tienefruto)');
  const s=pt.dataset.s, p=pt.dataset.p, id=s+'-'+p;
  pt.dispatchEvent(new w.MouseEvent('click',{bubbles:true})); await esperar(50);
  ok(w.eval('current')&&w.eval('current.s')==s,'abre el panel del punto');
  val('d-secos','12'); val('d-gsecos','35.5'); val('d-fcosfr','2026-12-10'); clic('d-cosfr'); await esperar(1500);
  const p2=w.eval(`data.puntos['${id}']`);
  const reg=(p2.frutos||[]).find(r=>r.tipo==='cosecha');
  ok(reg&&reg.secos===12&&reg.g===35.5&&reg.f==='2026-12-10','guarda la cosecha con fecha, frutos y gramos');
  ok(d.querySelector(`#grid .pt[data-s="${s}"][data-p="${p}"]`).classList.contains('tienefruto'),'el mapa marca la planta con punto café');
  const fila=(a.DB.puntos||[]).find(r=>r.id===id);
  ok(fila&&/"tipo":"cosecha"/.test(fila.frutos),'la cosecha llega a la base');
  ok(/Cosecha de fruto seco/.test(d.getElementById('d-cosfr-lista').textContent)||/12 frutos secos/.test(d.getElementById('d-cosfr-lista').textContent),'la lista del panel muestra la cosecha');
  ok((a.DB.historial||[]).some(h=>h.tipo==='cosechafruto'&&h.punto),'queda en el historial');
  // conteo de verdes
  val('d-verdes','20'); val('d-ffruto','2026-12-11'); clic('d-fruto'); await esperar(300);
  ok(w.eval(`totFrutos(data.puntos['${id}']).verdes`)===20,'conteo de verdes registrado');
  // validaciones
  val('d-secos',''); clic('d-cosfr'); await esperar(50);
  ok(/Escribe cuántos frutos secos/.test(d.getElementById('toast').textContent),'pide los frutos secos si están vacíos');
  // reporte
  const r=w.eval("repCampo('frutos')");
  ok(r.kpis[0][1]===w.eval('frutosCampo().secos')&&r.kpis[0][1]>=18,'reporte de fruto seco suma las cosechas');
  ok(w.eval("repCampo('completo').tablas.some(t=>t.sub==='Cosecha de fruto seco')"),'el informe completo incluye la cosecha de fruto');
  ok(!w.eval("repCampo('completo').tablas.some(t=>/Ensayo/.test(t.sub))"),'el informe completo ya no trae Ensayos');
  // ensayos ocultos
  ok(w.getComputedStyle(d.querySelector('[data-tab="v-ens"]')).display==='none'&&w.getComputedStyle(d.querySelector('[data-tab="c-ens"]')).display==='none','pestañas de Ensayos ocultas');
  ok(w.eval("data.ensVivero.length===1&&data.ensCampo.length===1"),'los ensayos siguen guardados');
  // borrar la cosecha
  w.confirm=()=>true;
  const btn=[...d.querySelectorAll('#d-cosfr-lista [data-delfr]')][0]; btn.dispatchEvent(new w.MouseEvent('click',{bubbles:true})); await esperar(300);
  ok(!w.eval(`tieneCosechaFruto(data.puntos['${id}'])`),'se puede borrar una cosecha');
  ok(!d.querySelector(`#grid .pt[data-s="${s}"][data-p="${p}"]`).classList.contains('tienefruto'),'al borrarla se quita el punto café');
  w.close();
};
