const P=process.argv[2]||require('path').join(__dirname,'..','index.html');
const files=process.argv.slice(3).length?process.argv.slice(3):['t-frutos'];
let okn=0,mal=0;
function ok(c,msg){ if(c){okn++;console.log('  ✓ '+msg);} else {mal++;console.log('  ✗ '+msg);} }
(async()=>{ for(const f of files){ console.log(f); try{ await require('./'+f)(ok,P); }catch(e){ mal++; console.log('  ✗ error: '+(e.stack||e).toString().slice(0,500)); } }
  console.log(`\n${okn} correctas, ${mal} fallidas`); process.exit(mal?1:0); })();
