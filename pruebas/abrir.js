// Abre index.html en jsdom con la base simulada cargada desde el respaldo.
const fs=require('fs'), path=require('path'), {JSDOM, VirtualConsole}=require('jsdom');
// Ruta del respaldo JSON de la base (no se guarda en el repositorio). Se indica con la variable RESPALDO.
const RESP=process.env.RESPALDO||require('path').join(__dirname,'respaldo.json');
let BASE=null;
function base(){ if(!BASE) BASE=JSON.parse(fs.readFileSync(RESP,'utf8')).tablas; return JSON.parse(JSON.stringify(BASE)); }
async function abrir(htmlPath, opts={}){
  let html=fs.readFileSync(htmlPath,'utf8');
  const fake=fs.readFileSync(path.join(__dirname,'fake-supabase.js'),'utf8');
  html=html.replace(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2"><\/script>/,()=>'<script>'+fake+'</script>');
  const errores=[];
  const vc=new VirtualConsole();
  vc.on('jsdomError',e=>errores.push('jsdomError: '+(e.stack||e.message)));
  vc.on('error',(...a)=>errores.push('console.error: '+a.join(' ')));
  vc.on('warn',()=>{}); vc.on('log',()=>{}); vc.on('info',()=>{});
  const tablas=opts.tablas||base();
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://bledosacha-svg.github.io/biofabrica/',virtualConsole:vc,
    beforeParse(w){
      w.__DB=tablas; w.__RPC=opts.rpc||{};
      if(opts.localStorage) Object.entries(opts.localStorage).forEach(([k,v])=>w.localStorage.setItem(k,v));
      w.Element.prototype.scrollIntoView=function(){};
      w.matchMedia=w.matchMedia||(()=>({matches:false,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){}}));
      w.print=()=>{}; w.confirm=opts.confirm||(()=>true); w.alert=()=>{}; w.prompt=opts.prompt||(()=>null);
      w.URL.createObjectURL=()=>'blob:x'; w.open=()=>null;
    }});
  const w=dom.window;
  await new Promise(r=>setTimeout(r,opts.espera||1500));
  return {dom,w,doc:w.document,errores,DB:w.__DB,WR:w.__WRITES};
}
const esperar=ms=>new Promise(r=>setTimeout(r,ms));
module.exports={abrir,esperar,base};
