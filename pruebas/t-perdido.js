// Registrar un lote perdido (todas las plantas murieron) sin que el lote desaparezca.
const {abrir,esperar,base}=require('./abrir'); const rpcFake=require('./rpc-fake');
const lote=(id,o)=>Object.assign({id,clon:'98',tipo:'Clon élite',f_tunel:'2026-11-02',j_tunel:20,b_tunel:0,ini_bolsa:0,ini_j7c:20,ini_jc:0,
  f_ce:'',j_ce:'',ce_bolsa:0,ce_j7c:0,ce_jc:0,f_polis:'',p_polis:'',polis_bolsa:0,polis_j7c:0,polis_jc:0,
  f_campo:'',p_campo:'',campo_bolsa:0,campo_j7c:0,campo_jc:0,conteos:'[]',epj:2,epb:1},o);
module.exports=async function(ok,P){
  const tablas=base();
  tablas.lotes.push(lote('LP1',{f_ce:'2026-11-23',j_ce:12,ce_j7c:12}));
  tablas.lotes.push(lote('LP2',{clon:'98',f_tunel:'2026-11-05'}));
  tablas.lotes.push(lote('LP3',{f_ce:'2026-11-23',j_ce:10,ce_j7c:10,f_polis:'2026-12-01',p_polis:10,polis_j7c:10,
    conteos:JSON.stringify([{f:'2026-12-05',tipo:'siembra',etapa:'campo',bolsa:0,j7c:6,jc:0,destino:'Investigación 6A'}])}));
  const rpc=rpcFake(); rpc._S['k']=rpc._R[1];
  const a=await abrir(P,{rpc,tablas,localStorage:{'biofabrica-usuario':JSON.stringify({id:2,nombre:'Persona Dos',token:'k'})}});
  const d=a.doc, w=a.w;
  const clic=id=>d.getElementById(id).dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
  const toast=()=>d.getElementById('toast').textContent;
  const L=id=>w.eval(`data.lotes.find(l=>l.id==='${id}')`);

  w.eval("abrirLote('LP1')"); await esperar(30);
  ok(!d.getElementById('lp-form').hidden,'la ficha de un lote activo muestra «Registrar lote perdido»');
  const ops=[...d.querySelectorAll('#lp-etapa option')].map(o=>o.value);
  ok(ops.join()==='tunel,ce','solo ofrece las etapas a las que llegó el lote (túnel y endurecimiento)');
  ok(d.getElementById('lp-etapa').value==='ce','la etapa arranca en la que está hoy');
  ok(d.getElementById('lp-f').value===w.eval('hoyLocal()'),'la fecha arranca en hoy');
  ok(d.querySelectorAll('#lp-causas [data-lpcausa]').length===5,'ofrece las cinco causas');
  ok(/12/.test(d.getElementById('l-recorrido').textContent) && /20/.test(d.getElementById('l-recorrido').textContent),'el recorrido muestra cuántas entraron a cada etapa');

  d.getElementById('lp-f').value='2026-10-01'; clic('lp-add'); await esperar(20);
  ok(/anterior a la entrada al túnel/.test(toast()) && !w.eval("estadoLote(data.lotes.find(l=>l.id==='LP1')).cerrado"),'rechaza una fecha antes de la entrada al túnel');
  d.getElementById('lp-f').value='2026-11-20'; clic('lp-add'); await esperar(20);
  ok(/anterior a la entrada a endurecimiento/.test(toast()),'rechaza una fecha antes del pase a endurecimiento');
  const man=new Date(Date.now()+2*86400000).toISOString().slice(0,10);
  d.getElementById('lp-f').value=man; clic('lp-add'); await esperar(20);
  ok(/no puede ser futura/.test(toast()),'rechaza una fecha futura');

  d.getElementById('lp-f').value='2026-12-09';
  d.querySelector('#lp-causas [data-lpcausa="Necrosis basal"]').dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
  ok(d.querySelector('#lp-causas [data-lpcausa="Necrosis basal"]').classList.contains('on'),'la causa elegida queda marcada');
  d.getElementById('lp-nota').value='base negra';
  let preg=''; w.confirm=m=>{ preg=m; return true; };
  clic('lp-add'); await esperar(1500);
  ok(/clon 98/.test(preg) && /Necrosis basal/.test(preg) && /no se borra/.test(preg),'pide confirmar con fecha, etapa y causa');
  const c=JSON.parse(JSON.stringify(w.eval("conteosDe(data.lotes.find(l=>l.id==='LP1'))"))).pop();
  ok(c && c.perdido===true && c.f==='2026-12-09' && c.etapa==='ce' && c.causa==='Necrosis basal','guarda el registro en 0 con fecha real, etapa y causa');
  ok(c && c.j7c===0 && c.jc===0 && c.bolsa===0 && c.nota==='Necrosis basal · base negra','las cantidades quedan en 0 y la nota lleva causa y nota');
  ok(!!L('LP1'),'el lote NO desaparece');
  ok(w.eval("etapaDe(data.lotes.find(l=>l.id==='LP1'))")==='perdido','el lote queda como Perdido');
  ok(/Perdido el 09\/12\/2026 en endurecimiento · necrosis basal/.test(d.getElementById('l-meta').textContent),'el encabezado dice cuándo, dónde y por qué se perdió');
  ok(d.getElementById('lp-form').hidden && /Lote perdido/.test(d.getElementById('lp-hecho').textContent),'el bloque cambia a «Lote perdido» con cómo deshacerlo');
  ok(/lote perdido, 0 vivas/.test(d.getElementById('lc-lista').textContent),'en la lista de conteos se lee como lote perdido');
  ok(/perdido aquí/.test(d.getElementById('l-recorrido').textContent),'el recorrido marca la etapa donde se perdió');
  const fila=[...d.querySelectorAll('#perdidos-table tr[data-pid="LP1"]')][0];
  ok(fila && /Necrosis basal/.test(fila.textContent) && /Casa de endurecimiento/.test(fila.textContent),'la tabla de lotes perdidos muestra la etapa y la causa');
  ok(w.eval('data.log[0].detalle').indexOf('lote perdido, 0 vivas (09/12/2026) · Necrosis basal · base negra')>-1,'queda en el historial de movimientos');
  const fb=(a.DB.lotes||[]).find(r=>r.id==='LP1');
  ok(fb && /"perdido":true/.test(typeof fb.conteos==='string'?fb.conteos:JSON.stringify(fb.conteos)),'el registro llega a la base');

  // deshacer: borrar el registro en cero
  w.confirm=()=>true;
  const btn=d.querySelector('#lc-lista [data-delcon]'); btn.dispatchEvent(new w.MouseEvent('click',{bubbles:true})); await esperar(30);
  ok(w.eval("etapaDe(data.lotes.find(l=>l.id==='LP1'))")==='endure','al borrar el registro en cero el lote vuelve a estar activo');
  ok(!d.getElementById('lp-form').hidden,'y vuelve a ofrecer «Registrar lote perdido»');

  // un conteo posterior con plantas vivas impide registrar la pérdida antes de él
  w.eval("abrirLote('LP2')"); await esperar(30);
  w.eval("conteosDe(data.lotes.find(l=>l.id==='LP2')).push({f:'2026-11-20',etapa:'tunel',j7c:5,jc:0,bolsa:0,nota:''})");
  d.getElementById('lp-f').value='2026-11-15'; clic('lp-add'); await esperar(20);
  ok(/conteo posterior/.test(toast()) && w.eval("etapaDe(data.lotes.find(l=>l.id==='LP2'))")==='tunel','no deja registrar la pérdida si hay un conteo posterior con plantas vivas');
  ok([...d.querySelectorAll('#lp-etapa option')].map(o=>o.value).join()==='tunel','un lote solo en túnel solo ofrece túnel');

  // lote con siembra parcial: registra la pérdida del resto
  w.eval("abrirLote('LP3')"); await esperar(30);
  ok(/Ya se sembraron 6; esto registra la pérdida de las 4/.test(d.getElementById('lp-etapa-info').textContent),'con siembra parcial avisa que es la pérdida del resto');
  d.getElementById('lp-f').value='2026-12-10'; clic('lp-add'); await esperar(30);
  ok(w.eval("estadoLote(data.lotes.find(l=>l.id==='LP3')).cerrado") && w.eval("etapaDe(data.lotes.find(l=>l.id==='LP3'))")==='campo','la pérdida del resto cierra el lote sin borrar lo sembrado');

  // un pase con 0 ya no se guarda en silencio
  w.eval("abrirLote('LP2')"); await esperar(30);
  d.getElementById('l-fce').value='2026-11-26'; d.getElementById('l-jce').value='0';
  clic('l-save'); await esperar(30);
  ok(/Registrar lote perdido/.test(toast()) && !L('LP2').f_ce,'«pasaron 0» lleva a Registrar lote perdido y no guarda un pase vacío');
  w.close();
};
