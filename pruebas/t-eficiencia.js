// Eficiencia por lote: entraron y salieron por etapa, por clon y por lote (cálculo que usa la ficha del lote).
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

  // el panel ya no está en Inicio (se reemplazó por los seis recuadros por etapa); los cálculos siguen para la ficha del lote
  ok(!d.querySelector('#inv-cuerpo .ef') && !/Dónde se pierden las plantas/.test(txt(d.getElementById('inv-cuerpo'))),'el panel de eficiencia ya no aparece en Inicio');
  ok(a.errores.filter(e=>!/reading 'set'/.test(e)).length===0,'sin errores en la página');
  w.close();
};
