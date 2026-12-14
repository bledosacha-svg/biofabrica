const {abrir,esperar}=require('./abrir'); const rpcFake=require('./rpc-fake');
module.exports=async function(ok,P){
  const rpc=rpcFake(); rpc._S['k']=rpc._R[1];
  const a=await abrir(P,{rpc,localStorage:{'biofabrica-usuario':JSON.stringify({id:2,nombre:'Persona Dos',token:'k'})}});
  const d=a.doc, w=a.w, ev=x=>w.eval(x);
  const clic=el=>(typeof el==='string'?d.getElementById(el):el).dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
  const val=(id,v)=>{ const e=d.getElementById(id); e.value=v; e.dispatchEvent(new w.Event('change',{bubbles:true})); };
  const toastTxt=()=>d.getElementById('toast').textContent;
  w.confirm=()=>true;
  ok(a.errores.filter(e=>!/reading 'set'/.test(e)).length===0,'abre sin errores');
  ok('lote_origen' in ev("serPunto('5-13',{estado:'viva',lote_origen:'L1'})"),'el punto guarda la columna lote_origen');
  // buscar un punto vacío por clon en todos los lotes del mapa
  const vacio=(clon,salta)=>ev(`(()=>{ const out=[]; surcoNumsTodos().forEach(s=>{ for(let p=1;p<=ptsDe(s);p++){ const pt=data.puntos[pkey(s,p)];
      if(pt&&pt.estado==='vacia'&&normClon(clonForPoint(s,p))==='${clon}') out.push([s,p,loteDelSurco(s)]); } }); return JSON.stringify(out.slice(0,${(salta||0)+6})); })()`);
  // 1) siembra desde el panel con lote de clon 5
  const L5=ev("lotesConSaldo('5')[0].l.id"), q5=ev(`estadoLote(loteViv('${L5}')).total`);
  const [s1,p1,lm1]=JSON.parse(vacio('5'))[0];
  val('modo-lote',lm1); await esperar(30);
  clic(d.querySelector(`#grid .pt[data-s="${s1}"][data-p="${p1}"]`)); await esperar(50);
  ok(d.getElementById('d-lote-origen').value===L5,'el panel propone el lote de vivero del mismo clon');
  ok([...d.querySelectorAll('#d-lote-origen option')].some(o=>o.value===''),'se puede elegir sembrar sin lote');
  d.getElementById('d-fecha').value='2026-12-14'; clic('d-siembra'); await esperar(1500);
  const id1=s1+'-'+p1;
  ok(ev(`data.puntos['${id1}'].lote_origen`)===L5 && ev(`esSembrado(data.puntos['${id1}'])`),'la planta queda sembrada con su lote de origen');
  ok(ev(`estadoLote(loteViv('${L5}')).total`)===q5-1,'el lote de vivero baja en 1');
  const evL=JSON.parse(ev(`JSON.stringify(conteosDe(loteViv('${L5}')).find(c=>c.desdeMapa))`)||'null');
  ok(evL&&evL.puntos[0]===id1&&evL.f==='2026-12-14','el lote registra la siembra con el punto del mapa');
  const filaP=(a.DB.puntos||[]).find(r=>r.id===id1), filaL=(a.DB.lotes||[]).find(r=>r.id===L5);
  ok(filaP&&filaP.lote_origen===L5,'el lote de origen llega a la base');
  ok(filaL&&String(filaL.conteos).indexOf(id1)>-1,'la siembra del lote llega a la base');
  ok((a.DB.historial||[]).some(h=>h.tipo==='siembra'&&/lote de vivero/.test(h.detalle)),'queda en el historial con el lote');
  // 2) deshacer devuelve la plántula al lote
  clic('btn-undo'); await esperar(1500);
  ok(ev(`estadoLote(loteViv('${L5}')).total`)===q5 && !ev(`data.puntos['${id1}'].lote_origen`),'deshacer devuelve la plántula al vivero');
  ok(!ev(`conteosDe(loteViv('${L5}')).some(c=>c.desdeMapa)`),'deshacer quita el registro del lote');
  // 3) modo sembrar desde un lote
  const L1=ev("lotesConSaldo('1').sort((a,b)=>b.s.total-a.s.total)[0].l.id"), q1=ev(`estadoLote(loteViv('${L1}')).total`);
  const vs=JSON.parse(vacio('1'));
  val('modo-lote',vs[0][2]); await esperar(30);
  clic('btn-sl'); await esperar(30);
  ok(d.getElementById('sl-bar').style.display!=='none','se abre la barra de sembrar desde un lote');
  val('sl-lote',L1); val('sl-f','2026-12-14'); await esperar(30);
  ok(d.querySelector('#grid .pt.atenuado')!==null,'el mapa atenúa los puntos de otros clones');
  const pto=(s,p)=>d.querySelector(`#grid .pt[data-s="${s}"][data-p="${p}"]`);
  [0,1,2].forEach(i=>clic(pto(vs[i][0],vs[i][1])));
  ok(ev('SL.sel.length')===3 && pto(vs[0][0],vs[0][1]).classList.contains('selsl'),'tocar puntos los marca en el mapa');
  clic(pto(vs[2][0],vs[2][1]));
  ok(ev('SL.sel.length')===2,'tocar otra vez un punto lo desmarca');
  const otro=ev(`(()=>{ for(const s of surcoNums()) for(let p=1;p<=ptsDe(s);p++){ const c=clonForPoint(s,p); if(c&&normClon(c)!=='1') return s+'|'+p; } })()`).split('|');
  clic(pto(otro[0],otro[1]));
  ok(ev('SL.sel.length')===2 && /clon/.test(toastTxt()),'no deja marcar un punto de otro clon');
  ok(/2 punto/.test(d.getElementById('sl-info').textContent),'la barra cuenta los puntos elegidos');
  clic('sl-ok'); await esperar(1500);
  const idsSL=[vs[0],vs[1]].map(x=>x[0]+'-'+x[1]);
  ok(idsSL.every(id=>ev(`data.puntos['${id}'].lote_origen`)===L1),'los puntos quedan sembrados con su lote');
  ok(ev(`estadoLote(loteViv('${L1}')).total`)===q1-2,'el lote baja en 2');
  const evs=JSON.parse(ev(`JSON.stringify(conteosDe(loteViv('${L1}')).filter(c=>c.desdeMapa))`));
  ok(evs.length===1&&evs[0].puntos.length===2,'las siembras del mismo día van en un solo registro del lote');
  ok(ev("data.log.filter(l=>/sembradas en campo desde el lote de vivero/.test(l.detalle)).length")===1 && ev("data.log[0].registrado_por")==='Persona Dos','deja una sola línea en el historial general, con quién registró');
  // 4) ficha del lote y cuadre
  ev(`loteId='${L1}'; pintarEstadoFicha(loteViv('${L1}'))`);
  ok(/Puntos del mapa/.test(d.getElementById('ls-lista').textContent),'la ficha del lote lista los puntos sembrados');
  ok(/2<\/b> planta\(s\) del mapa/.test(d.getElementById('ls-info').innerHTML),'la ficha dice cuántas plantas salieron del lote');
  val('cq-desde','2026-12-14'); await esperar(30);
  const c1=JSON.parse(ev("JSON.stringify(cuadreViveroCampo('2026-12-14').filas.find(r=>r.clon==='1'))"));
  ok(c1&&c1.viv===2&&c1.campo===2&&c1.dif===0,'el cuadre vivero–campo da cero con la siembra ligada');
  ok(/Cuadre|Salieron del vivero/.test(d.getElementById('cuadre-table').textContent),'el Resumen muestra el cuadre');
  // 5) borrar la siembra en el vivero quita el lote de origen
  const btns=[...d.querySelectorAll('#ls-lista [data-delsi]')], i=JSON.parse(ev(`JSON.stringify(siembrasDe(loteViv('${L1}')).slice().sort((a,b)=>String(b.f||'').localeCompare(String(a.f||''))).map(c=>!!c.desdeMapa))`)).indexOf(true);
  clic(btns[i]); await esperar(300);
  ok(ev(`estadoLote(loteViv('${L1}')).total`)===q1 && idsSL.every(id=>!ev(`data.puntos['${id}'].lote_origen`)&&ev(`esSembrado(data.puntos['${id}'])`)),'borrar la siembra del lote devuelve las plántulas y deja las plantas sin lote');
  clic('sl-cancel'); await esperar(20); ev('loteId=null');
  // 6) resiembra desde el panel con lote
  const muerta=ev(`(()=>{ for(const x of lotesConSaldo()){ const c=normClon(x.l.clon);
      for(const s of surcoNumsTodos()) for(let p=1;p<=ptsDe(s);p++){ const pt=data.puntos[pkey(s,p)];
        if(pt&&pt.estado==='muerta'&&normClon(clonForPoint(s,p))===c) return [s,p,loteDelSurco(s),x.l.id].join('|'); } } })()`).split('|');
  val('modo-lote',muerta[2]); await esperar(30);
  clic(pto(muerta[0],muerta[1])); await esperar(50);
  val('d-lote-origen',muerta[3]); const qm=ev(`estadoLote(loteViv('${muerta[3]}')).total`);
  clic('d-resiembra'); await esperar(300);
  const idm=muerta[0]+'-'+muerta[1];
  ok(ev(`data.puntos['${idm}'].estado`)==='resem'&&ev(`data.puntos['${idm}'].lote_origen`)===muerta[3],'la resiembra también guarda el lote de origen');
  ok(ev(`estadoLote(loteViv('${muerta[3]}')).total`)===qm-1,'la resiembra descuenta del lote');
  // 7) sin lote no descuenta
  w.eval('cerrarDrawer()');
  const [s7,p7,lm7]=JSON.parse(vacio('5'))[1]; val('modo-lote',lm7); await esperar(30);
  clic(pto(s7,p7)); await esperar(50); const q7=ev(`estadoLote(loteViv('${L5}')).total`);
  val('d-lote-origen',''); clic('d-siembra'); await esperar(300);
  ok(ev(`esSembrado(data.puntos['${s7}-${p7}'])`)&&!ev(`data.puntos['${s7}-${p7}'].lote_origen`)&&ev(`estadoLote(loteViv('${L5}')).total`)===q7,'sembrar sin lote no toca el vivero');
  w.close();
};
