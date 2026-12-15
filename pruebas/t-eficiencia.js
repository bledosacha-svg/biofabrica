// Panel de Inicio «Dónde se pierden las plantas»: entraron y salieron por etapa, por clon y por lote.
const {abrir,esperar,base}=require('./abrir'); const rpcFake=require('./rpc-fake');
const lote=(id,o)=>Object.assign({id,clon:'98',tipo:'Clon élite',f_tunel:'2026-10-01',j_tunel:0,b_tunel:0,ini_bolsa:0,ini_j7c:0,ini_jc:0,
  f_ce:'',j_ce:'',ce_bolsa:0,ce_j7c:0,ce_jc:0,f_polis:'',p_polis:'',polis_bolsa:0,polis_j7c:0,polis_jc:0,
  f_campo:'',p_campo:'',campo_bolsa:0,campo_j7c:0,campo_jc:0,conteos:'[]',epj:2,epb:1},o);
const J=x=>JSON.stringify(x);
module.exports=async function(ok,P){
  const tablas=base();
  tablas.lotes=[
    lote('A',{f_tunel:'2026-10-01',j_tunel:100,ini_j7c:100,f_ce:'2026-10-22',j_ce:60,ce_j7c:60,f_polis:'2026-10-29',p_polis:50,polis_j7c:50,
      conteos:J([{f:'2026-11-12',tipo:'siembra',etapa:'campo',bolsa:0,j7c:45,jc:0,destino:'Investigación 6A'},{f:'2026-11-13',etapa:'polis',j7c:0,jc:0,bolsa:0,nota:'el resto no sirvió'}])}),
    lote('B',{f_tunel:'2026-10-05',j_tunel:40,ini_j7c:40,f_ce:'2026-10-26',j_ce:20,ce_j7c:20,
      conteos:J([{f:'2026-11-01',etapa:'ce',j7c:0,jc:0,bolsa:0,nota:'Hongos',perdido:true,causa:'Hongos'}])}),
    lote('C',{clon:'Clon 99 I6A',f_tunel:'2026-11-10',j_tunel:30,ini_j7c:30,conteos:J([{f:'2026-11-20',etapa:'tunel',j7c:25,jc:0,bolsa:0}])}),
    lote('D',{clon:'99',f_tunel:'2026-11-12',j_tunel:10,ini_j7c:10,conteos:J([{f:'2026-11-22',etapa:'tunel',j7c:12,jc:0,bolsa:0}])}),
    lote('APO',{clon:'Apodandra',tipo:'Apodandra (patrón)',f_tunel:'2026-10-01',j_tunel:500,ini_j7c:500})];
  const rpc=rpcFake(); rpc._S['k']=rpc._R[1];
  const a=await abrir(P,{rpc,tablas,localStorage:{'biofabrica-usuario':JSON.stringify({id:2,nombre:'Persona Dos',token:'k'})}});
  const d=a.doc, w=a.w, txt=el=>(el?el.textContent:'').replace(/\s+/g,' ');
  w.eval('renderInicio()');
  const E=JSON.parse(w.eval("JSON.stringify((()=>{const e=eficiencia('todos'),t=e.tot;return {ini:t.ini,campo:t.campo,vivas:t.vivas,perd:t.perdidas,lotes:t.lotes,perdidos:t.perdidos,revisar:t.revisar,et:t.et,clones:e.clones.map(c=>c.clon)}})())"));
  ok(E.lotes===4 && E.ini===180,'cuenta solo clones élite: 4 lotes, 180 plantas al entrar al túnel');
  ok(E.campo===45 && E.vivas===37 && E.perd===100,'en campo 45, vivas hoy 37, perdidas 100');
  ok(E.perdidos===1,'un lote perdido completo');
  ok(E.et.tunel.ent===140 && E.et.tunel.sal===80 && E.et.tunel.aqui===2 && E.et.tunel.vivasAqui===37,'túnel: entraron 140 y salieron 80 de los lotes que ya salieron; 2 lotes siguen ahí');
  ok(E.et.ce.ent===80 && E.et.ce.sal===50,'endurecimiento: entraron 80, salieron 50 (el lote perdido sale con 0)');
  ok(E.et.polis.ent===50 && E.et.polis.sal===45,'polisombra: entraron 50, salieron 45 a campo');
  ok(E.clones.join()==='98,99','«Clon 99 I6A» se agrupa con el clon 99');
  ok(E.revisar===1,'el lote con más vivas que las que entraron se marca para revisar');

  // lo que se ve
  ok(d.querySelectorAll('#inv-cuerpo .inv-tile').length===4,'los cuatro recuadros de etapas siguen en Inicio');
  ok(!/Inventario por clon/.test(txt(d.getElementById('inv-cuerpo'))),'el bloque «Inventario por clon» ya no aparece');
  ok(/Campo por lote/.test(txt(d.getElementById('inv-cuerpo'))) && /Estacas clonadas por clon/.test(txt(d.getElementById('inv-cuerpo'))),'los demás desplegables siguen');
  const ef=d.querySelector('#inv-cuerpo .ef');
  ok(ef && d.querySelector('.inv-grid').compareDocumentPosition(ef)&4,'el panel va debajo de los recuadros');
  ok(/56 %/.test(txt(ef.querySelector('.ef-big'))) && /180/.test(txt(ef.querySelector('.ef-big'))),'el dato general: 56 % de 180 perdido');
  ok(/1 de 4 lotes se perdieron completos/.test(txt(ef)),'dice cuántos lotes se perdieron completos');
  const filas=[...ef.querySelectorAll(':scope > .ef-et')];
  ok(filas.length===3,'una barra por etapa: túnel, endurecimiento y polisombra');
  ok(filas[0].classList.contains('max') && /−43 %/.test(txt(filas[0])) && /Entraron 140 · salieron 80/.test(txt(filas[0])),'túnel −43 %, marcado «Aquí se pierde más»');
  ok(/2 lotes siguen aquí con 37 vivas hoy/.test(txt(filas[0])),'dice cuántos lotes siguen en la etapa');
  ok(/−38 %/.test(txt(filas[1])) && /−10 %/.test(txt(filas[2])),'endurecimiento −38 % y polisombra −10 %');
  const cl=[...ef.querySelectorAll('details.ef-clon')];
  ok(cl.length===2 && /Clon 98/.test(txt(cl[0].querySelector('summary'))) && /68 %/.test(txt(cl[0].querySelector('summary'))),'una fila por clon con su porcentaje perdido (clon 98: 68 %)');
  ok(!cl[0].open,'las filas de clon arrancan cerradas');
  cl[0].open=true; cl[0].dispatchEvent(new w.Event('toggle'));
  const det=txt(cl[0].querySelector('.ef-det'));
  ok(/100 → 60 → 50 → 45 a campo/.test(det),'al desplegar se ve la cadena de cada lote');
  ok(/Perdido en endurecimiento · hongos/.test(det) && cl[0].querySelector('.ef-lote.perd'),'el lote perdido se resalta con su etapa y causa');
  ok(cl[0].querySelector('.ef-lote').dataset.eflote==='B','los lotes perdidos van primero');
  w.eval('renderInicio()');
  ok(d.querySelector('details.ef-clon[data-efclon="98"]').open,'el clon abierto sigue abierto al refrescar');
  const cl99=d.querySelector('details.ef-clon[data-efclon="99"]');
  ok(/revisar cifras/.test(txt(cl99)) && /25 vivas hoy en túnel/.test(txt(cl99)),'el clon 99 muestra el lote en curso y el que hay que revisar');
  cl99.querySelector('[data-eflote="C"]').dispatchEvent(new w.MouseEvent('click',{bubbles:true})); await esperar(30);
  ok(d.getElementById('loteDrawer').classList.contains('open') && w.eval('loteId')==='C','tocar un lote abre su ficha');
  w.eval('cerrarLote()');

  // filtro por mes de entrada al túnel
  const sel=d.getElementById('ef-periodo');
  ok([...sel.options].map(o=>o.value).join()==='todos,2026-11,2026-10','el periodo ofrece todos los lotes y los meses de entrada');
  sel.value='2026-11'; sel.dispatchEvent(new w.Event('change'));
  const ef2=d.querySelector('#inv-cuerpo .ef');
  ok(/de las 40 plantas/.test(txt(ef2.querySelector('.ef-big'))) && d.getElementById('ef-periodo').value==='2026-11','con noviembre solo cuenta los lotes que entraron en noviembre');
  ok(/Ningún lote ha salido aún de esta etapa/.test(txt(ef2.querySelector('.ef-et'))),'si ningún lote ha salido de la etapa, lo dice en vez de inventar un porcentaje');

  // muchos lotes: se muestran 6 y un botón para el resto
  w.eval(`for(let i=0;i<8;i++) data.lotes.push(Object.assign({},data.lotes.find(l=>l.id==='A'),{id:'X'+i,conteos:'[]'}))`);
  d.getElementById('ef-periodo').value='todos'; d.getElementById('ef-periodo').dispatchEvent(new w.Event('change'));
  const c98=d.querySelector('details.ef-clon[data-efclon="98"]');
  ok(c98.querySelectorAll('.ef-lote').length===6 && /Ver los 4 lotes restantes/.test(txt(c98)),'con muchos lotes muestra 6 y ofrece ver los demás');
  c98.querySelector('[data-efmas]').dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
  ok(d.querySelectorAll('details.ef-clon[data-efclon="98"] .ef-lote').length===10,'«Ver los restantes» muestra todos');

  // el informe PDF conserva su tabla por clon
  ok(/Endurecimiento/.test(w.eval("tablaPorClon(datosMes(hoyLocal().slice(0,7)))")),'el informe PDF sigue con su tabla por clon');
  ok(a.errores.filter(e=>!/reading 'set'/.test(e)).length===0,'sin errores en la página');
  w.close();
};
