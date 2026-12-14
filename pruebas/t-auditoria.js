const {abrir,esperar}=require('./abrir');
const leer=(w,b)=>new Promise(r=>{ const fr=new w.FileReader(); fr.onload=()=>r(fr.result); fr.readAsText(b); }); const rpcFake=require('./rpc-fake');
module.exports=async function(ok,P){
  const rpc=rpcFake(); rpc._S['k']=rpc._R[1];
  const a=await abrir(P,{rpc,localStorage:{'biofabrica-usuario':JSON.stringify({id:2,nombre:'Persona Dos',token:'k'})}});
  const d=a.doc, w=a.w;
  ok(a.errores.filter(e=>!/reading 'set'/.test(e)).length===0,'abre sin errores');
  ok(!!d.getElementById('au-bajar'),'el Resumen tiene el botón de descarga de la auditoría');
  // auditoría simulada: 1.500 filas para probar la lectura por páginas
  const filas=[];
  for(let i=1;i<=1500;i++) filas.push({id:i,creado:'2026-12-1'+(i%3+1)+'T15:00:00Z',dia:'2026-12-1'+(i%3+1),registrado_por:'Persona Dos',modulo:'Vivero',
    movimiento:i===7?'Conteo; corregido':'Conteo',clon:String(10+i%2),lote_vivero:'Túnel 01/12/2026',lugar_campo:'',etapa:'Polisombra',recipiente:'Bolsa',
    cantidad:i===5?2.5:35,fecha_registro:'11/12/2026',detalle:i===9?'Dijo "hola"':''});
  a.DB.auditoria=filas;
  let blob=null; w.URL.createObjectURL=b=>{blob=b;return 'blob:x';};
  d.getElementById('au-bajar').dispatchEvent(new w.MouseEvent('click',{bubbles:true})); await esperar(300);
  ok(blob,'genera el archivo');
  const txt=blob?await leer(w,blob):'';
  const lin=txt.replace(/^﻿/,'').trim().split('\n');
  ok(lin.length===1501,'trae las 1.500 filas (lee por páginas)');
  ok(lin[0].startsWith('N.º;Fecha y hora;Día;Registró'),'encabezados en español, separados por punto y coma');
  ok(/;Conteo;/.test(lin[1])&&/;35;/.test(lin[1]),'cada fila trae movimiento y cantidad');
  ok(/;2,5;/.test(lin[5]),'decimales con coma para Excel en español');
  ok(lin[2].split(';')[2].match(/^\d{2}\/12\/2026$/),'el día sale como DD/MM/AAAA');
  ok(/"Conteo; corregido"/.test(txt)&&/"Dijo ""hola"""/.test(txt),'textos con punto y coma o comillas quedan bien encerrados');
  ok(/1500 registro/.test(d.getElementById('au-info').textContent),'avisa cuántos registros descargó');
  // filtro de fechas
  blob=null; d.getElementById('au-desde').value='2026-12-12'; d.getElementById('au-hasta').value='2026-12-12';
  d.getElementById('au-bajar').dispatchEvent(new w.MouseEvent('click',{bubbles:true})); await esperar(300);
  const t2=blob?(await leer(w,blob)).trim().split('\n'):[];
  ok(t2.length===501,'el filtro Desde/Hasta deja solo ese día');
  d.getElementById('au-desde').value='2026-12-13'; d.getElementById('au-hasta').value='2026-12-11';
  d.getElementById('au-bajar').dispatchEvent(new w.MouseEvent('click',{bubbles:true})); await esperar(100);
  ok(/posterior/.test(d.getElementById('toast').textContent),'avisa si las fechas están al revés');
  d.getElementById('au-desde').value='2027-01-01'; d.getElementById('au-hasta').value='';
  d.getElementById('au-bajar').dispatchEvent(new w.MouseEvent('click',{bubbles:true})); await esperar(200);
  ok(/No hay registros/.test(d.getElementById('au-info').textContent),'dice si no hay registros en esas fechas');
  // la app no escribe nunca en la auditoría
  ok(!(w.__WRITES||[]).some(x=>x.t==='auditoria'),'la app no escribe en la tabla de auditoría');
};
