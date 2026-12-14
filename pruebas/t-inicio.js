const {abrir,esperar}=require('./abrir'); const rpcFake=require('./rpc-fake');
module.exports=async function(ok,P){
  let rpc=rpcFake();
  let a=await abrir(P,{rpc}); let d=a.doc, w=a.w;
  const clic=id=>d.getElementById(id).dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
  ok(!d.getElementById('login').hidden,'sin usuario guardado pide el inicio');
  ok(typeof w.__CLIENT_OPTS.global.fetch==='function'&&w.__CLIENT_OPTS.global.headers['x-app-ver']==='v4','el cliente conserva x-app-ver y añade quién registra');
  ok(d.querySelectorAll('#lg-nombre option').length===3,'la lista trae los responsables de la base');
  const sel=d.getElementById('lg-nombre'); sel.value='1'; sel.dispatchEvent(new w.Event('change'));
  ok(!d.getElementById('lg-pin2-w').hidden,'persona sin PIN: pide crearlo y repetirlo');
  d.getElementById('lg-pin').value='5678'; d.getElementById('lg-pin2').value='5679'; clic('lg-entrar'); await esperar(50);
  ok(/no coinciden/.test(d.getElementById('lg-err').textContent),'avisa si los dos PIN no coinciden');
  d.getElementById('lg-pin2').value='5678'; clic('lg-entrar'); await esperar(100);
  ok(d.getElementById('login').hidden,'crea el PIN y entra');
  const u=JSON.parse(w.localStorage.getItem('biofabrica-usuario'));
  ok(u&&u.nombre==='Persona Uno'&&u.token,'el teléfono recuerda a la persona');
  ok(d.getElementById('usuario-nombre').textContent==='Persona Uno','el encabezado muestra quién registra');
  ok(d.getElementById('n-resp').value==='Persona Uno','el responsable del lote nuevo sale con la persona que entró');
  ok([...d.querySelectorAll('#n-resp option')].map(o=>o.value).includes('Persona Dos'),'el responsable es una lista desplegable');
  let cab=null; w.fetch=(u,i)=>{ cab=i.headers; return Promise.resolve(); };
  w.eval("fetchConQuien('https://x/rest/v1/puntos',{headers:{'x-app-ver':'v4'}})");
  ok(cab&&cab.get('x-registra')===u.token&&cab.get('x-app-ver')==='v4','cada envío a la base lleva la llave de quien registra');
  w.eval("logEvent('ajuste',null,'prueba de nombre')"); await esperar(1500);
  ok(w.eval('data.log[0].registrado_por')==='Persona Uno','el movimiento queda con el nombre de quien registra');
  // ficha de un lote con responsable viejo escrito a mano
  const lid=w.eval("data.lotes.find(l=>l.resp)&&data.lotes.find(l=>l.resp).id");
  if(lid){ w.eval(`abrirLote('${lid}')`); await esperar(30); ok(d.getElementById('l-resp').value===w.eval(`data.lotes.find(l=>l.id==='${lid}').resp`),'un lote viejo conserva su responsable escrito'); }
  w.close();
  // PIN equivocado y PIN bueno de otra persona
  rpc=rpcFake(); a=await abrir(P,{rpc}); d=a.doc; w=a.w;
  const clic2=id=>d.getElementById(id).dispatchEvent(new w.MouseEvent('click',{bubbles:true}));
  const s2=d.getElementById('lg-nombre'); s2.value='2'; s2.dispatchEvent(new w.Event('change'));
  ok(d.getElementById('lg-pin2-w').hidden,'persona con PIN: solo pide el PIN');
  d.getElementById('lg-pin').value='0000'; clic2('lg-entrar'); await esperar(100);
  ok(!d.getElementById('login').hidden&&/equivocado/.test(d.getElementById('lg-err').textContent),'PIN equivocado no entra');
  d.getElementById('lg-pin').value='1234'; clic2('lg-entrar'); await esperar(100);
  ok(d.getElementById('login').hidden,'PIN correcto entra');
  // cambiar de usuario
  w.confirm=()=>true; clic2('usuario-pill'); await esperar(100);
  ok(!d.getElementById('login').hidden&&!w.localStorage.getItem('biofabrica-usuario'),'cambiar de usuario borra la sesión del teléfono');
  w.close();
  // sesión guardada que la base ya no reconoce
  rpc=rpcFake(); a=await abrir(P,{rpc,localStorage:{'biofabrica-usuario':JSON.stringify({id:1,nombre:'Persona Uno',token:'vieja'})}}); d=a.doc; w=a.w;
  ok(!d.getElementById('login').hidden,'si la llave guardada ya no vale, pide entrar otra vez');
  w.close();
  rpc=rpcFake(); rpc._S['buena']=rpc._R[1];
  a=await abrir(P,{rpc,localStorage:{'biofabrica-usuario':JSON.stringify({id:2,nombre:'Persona Dos',token:'buena'})}}); d=a.doc; w=a.w;
  ok(d.getElementById('login').hidden&&d.getElementById('usuario-nombre').textContent==='Persona Dos','con la llave vigente entra directo');
  w.close();
};
