// Inicio por etapas: seis recuadros por corte quincenal, resumen del corte e informe PDF de dos hojas.
const {abrir,esperar,base}=require('./abrir'); const rpcFake=require('./rpc-fake');
const lote=(id,o)=>Object.assign({id,clon:'98',tipo:'Clon élite',f_tunel:'',j_tunel:0,b_tunel:0,ini_bolsa:0,ini_j7c:0,ini_jc:0,
  f_ce:'',j_ce:'',ce_bolsa:0,ce_j7c:0,ce_jc:0,f_polis:'',p_polis:'',polis_bolsa:0,polis_j7c:0,polis_jc:0,
  f_campo:'',p_campo:'',campo_bolsa:0,campo_j7c:0,campo_jc:0,conteos:'[]',epj:2,epb:1},o);
const J=x=>JSON.stringify(x);
const punto=(p,estado,hist)=>({id:'1-'+p,surco:1,punto:p,clon:'98',num:1,estado,fecha:'',sembrada:'true',resiembras:0,resiembras_fechas:'[]',
  cosechas:'[]',ensayo:'',grupo:'',nota:'',hist:J(hist),frutos:'[]',lote_origen:''});
const siembra=f=>({ts:f.split('-').reverse().join('/').replace(/\/20(\d\d)$/,'/$1')+', 08:00 a. m.',txt:'Siembra registrada (fecha: '+f.split('-').reverse().join('/')+')'});
module.exports=async function(ok,P){
  const tablas=base();
  tablas.lotes=[
    // entra a túnel en el periodo (100 jiffis, 200 estacas), 60 pasan a endurecimiento y quedan 50
    lote('A',{f_tunel:'2026-10-03',j_tunel:100,ini_j7c:100,f_ce:'2026-10-10',j_ce:60,ce_j7c:60,
      conteos:J([{f:'2026-10-14',etapa:'ce',j7c:50,jc:0,bolsa:0}])}),
    // del periodo anterior: 40 a túnel, 30 a endurecimiento; en este periodo 25 a polisombra y 20 a campo
    lote('B',{f_tunel:'2026-09-20',j_tunel:40,ini_j7c:40,f_ce:'2026-09-28',j_ce:30,ce_j7c:30,f_polis:'2026-10-05',p_polis:25,polis_j7c:25,
      conteos:J([{f:'2026-10-12',tipo:'siembra',etapa:'campo',bolsa:0,j7c:20,jc:0,destino:'Investigación 6A'}])}),
    lote('APO',{clon:'Apodandra',tipo:'Apodandra (patrón)',f_tunel:'2026-10-02',j_tunel:500,ini_j7c:500})];
  const cfg=tablas.config.find(r=>r.id==='mapa'), mapa=JSON.parse(cfg.valor);
  mapa.surcos=[{n:1,total:4,asign:[{clon:'98',r:'1-4'}],lote:'6A'},{n:100,total:0,asign:[],lote:'6B'}]; cfg.valor=J(mapa);  // con 6B ya creado, la app no lo vuelve a armar
  tablas.puntos=[
    punto(1,'viva',[siembra('2026-09-01')]),
    punto(2,'desarrollo',[{ts:'10/10/26, 08:00 a. m.',txt:'Cambio de estado: Viva → En desarrollo (30 cm o más, 7 hojas o más, amarrada)'},siembra('2026-09-01')]),
    punto(3,'viva',[siembra('2026-10-05')]),
    punto(4,'muerta',[{ts:'12/10/26, 08:00 a. m.',txt:'Cambio de estado: Viva → Muerta (causa: No se sabe)'},siembra('2026-09-01')])];
  const rpc=rpcFake(); rpc._S['k']=rpc._R[1];
  const a=await abrir(P,{rpc,tablas,localStorage:{'biofabrica-usuario':JSON.stringify({id:2,nombre:'Persona Dos',token:'k'})}});
  const d=a.doc, w=a.w, txt=el=>(el?el.textContent:'').replace(/\s+/g,' ').trim();

  // cortes
  ok(w.eval("corteDe('2026-10-03')")==='2026-10-15' && w.eval("corteDe('2026-10-16')")==='2026-10-31' && w.eval("corteDe('2026-02-20')")==='2026-02-28','los cortes caen el 15 y el último día del mes');
  ok(w.eval("corteAnterior('2026-10-15')")==='2026-09-30' && w.eval("corteAnterior('2026-10-31')")==='2026-10-15','el corte anterior es la quincena de antes');

  // cálculo del periodo 1 al 15 de octubre
  const D=JSON.parse(w.eval("JSON.stringify(datosCorte('2026-10-15'))"));
  const e=k=>[D.E[k].ipa,D.E[k].ing,D.E[k].sal,D.E[k].hoy,D.E[k].perd].join();
  ok(D.est.total===200 && D.est.lotes===1 && D.est.jiffis===100,'clonación: 200 estacas de 1 lote, sin contar la Apodandra');
  ok(e('tunel')==='0,100,60,0,40' && Math.round(D.E.tunel.exito)===60,'túnel: ingresan 100, salen vivas 60, pérdida 40, éxito 60 %');
  ok(e('ce')==='30,60,25,50,15' && D.E.ce.exito.toFixed(1)==='83.3','endurecimiento: 30 del corte anterior + 60, salen 25, quedan 50, pérdida 15');
  ok(e('polis')==='0,25,20,5,0' && D.E.polis.exito===100,'polisombra: ingresan 25, salen 20 a campo, quedan 5');
  ok(e('campo')==='3,1,1,2,1' && D.E.campo.exito===75,'campo (mapa): 3 al corte anterior, 1 nueva, 1 pasa a desarrollo, 1 muerta');
  ok(e('des')==='0,1,0,1,0' && D.E.des.exito===100,'desarrollo y producción: recibe la planta que pasó de 30 cm');
  ok(D.vivas===58 && D.perdidas===56,'resumen: 58 plantas vivas en total y 56 perdidas en el periodo');
  ok(D.ant.est.total===80 && D.ant.E.tunel.perd===10 && D.ant.E.tunel.exito===75,'quincena anterior: 80 estacas, túnel con 75 % de éxito');

  // lo que se ve en Inicio
  w.eval('renderInicio()');
  const sel=d.getElementById('inv-mes');
  ok([...sel.options].some(o=>o.value==='2026-10-15') && sel.options[0].textContent.includes('en curso'),'el selector ofrece los cortes, con el que está en curso primero');
  sel.value='2026-10-15'; sel.dispatchEvent(new w.Event('change'));
  const cajas=[...d.querySelectorAll('#inv-cuerpo .inv-bx')];
  ok(cajas.length===6 && cajas.map(c=>txt(c.querySelector('.l'))).join('|')==='Clonación|Túnel|Endurecimiento|Polisombra|Campo|Desarrollo y producción','seis recuadros en orden: clonación a desarrollo y producción');
  ok(txt(cajas[0].querySelector('.n'))==='200' && txt(cajas[1].querySelector('.n'))==='0' && txt(cajas[2].querySelector('.n'))==='50','el número grande es el inventario de hoy (en clonación, las estacas clonadas)');
  ok(cajas.every(c=>w.getComputedStyle(c.querySelector('.n')).fontSize===w.getComputedStyle(cajas[0].querySelector('.n')).fontSize),'los seis números grandes tienen el mismo tamaño');
  ok([...cajas[2].querySelectorAll('dt')].map(x=>txt(x)).join('|')==='Inventario 30 sep|Ingreso a endurecimiento|Salida viva a polisombra|Pérdida','filas en orden: inventario anterior, ingreso, salida viva, pérdida');
  ok(/83,3 %/.test(txt(cajas[2].querySelector('.ex'))) && /−16,7 puntos/.test(txt(cajas[2].querySelector('.rd'))),'% éxito y rendimiento frente a la quincena anterior (100 % → 83,3 %)');
  ok(/\+150,0 %/.test(txt(cajas[0].querySelector('.rd'))),'clonación compara las estacas con la quincena anterior');
  ok(cajas[4].classList.contains('rev') && /Polisombra registró 20 salidas a campo/.test(txt(cajas[4])),'campo avisa cuando el mapa no cuadra con la salida de polisombra');
  const res=[...d.querySelectorAll('#inv-cuerpo .inv-res > div')].map(x=>txt(x.querySelector('b')));
  ok(res.join()==='200,58,1,56','resumen: estacas, vivas en total, exitosas en campo y perdidas');
  ok(/Corte 15 oct 2026 · periodo 1 al 15 oct · comparado con la quincena 16 al 30 sep/.test(txt(d.getElementById('inv-sub'))),'el subtítulo dice el periodo y con qué se compara');
  ok(!d.getElementById('inv-cerrar'),'ya no está el botón «Cerrar mes»');
  ok(/Campo por lote/.test(txt(d.getElementById('inv-cuerpo'))) && /Estacas clonadas por clon/.test(txt(d.getElementById('inv-cuerpo'))),'siguen los desplegables de campo por lote y estacas por clon');

  // informe PDF
  const h=w.eval("informeHTML(datosCorte('2026-10-15'))");
  const doc=new w.DOMParser().parseFromString(h,'text/html');
  ok(doc.querySelectorAll('section.pg').length===2,'el informe tiene dos hojas');
  ok(doc.querySelectorAll('.h6 .c').length===6 && doc.querySelectorAll('.r4 > div').length===4,'hoja 1: seis recuadros y los cuatro totales');
  const filas=[...doc.querySelectorAll('.cmp tr')].map(tr=>[...tr.children].map(c=>txt(c)).join('|'));
  ok(filas[0]==='|16 al 30 sep|1 al 15 oct|Diferencia' && filas.includes('Estacas clonadas|80|200|+120') && filas.includes('% éxito|100,0 %|83,3 %|−16,7 pts'),'hoja 2: compara quincena con quincena');
  ok(/la mitad del mes: septiembre clonó 80 estacas, 40 por quincena/.test(txt(doc.querySelectorAll('section.pg')[1])),'hoja 2: explica la mitad del mes anterior');
  ok(a.errores.filter(e=>!/reading 'set'/.test(e)).length===0,'sin errores en la página');
  w.close();
};
