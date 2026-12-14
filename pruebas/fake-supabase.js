// Base simulada en memoria con la forma mínima de supabase-js que usa la app.
(function(){
  const DB = window.__DB = window.__DB || {};
  const LOG = window.__WRITES = [];
  const RPC = window.__RPC = window.__RPC || {};
  const keyOf = {puntos:'id',lotes:'id',config:'id',historial:'row_id',clones_madres:'codigo',ensayos_vivero:'nombre',ensayos_campo:'nombre'};
  function tbl(n){ return DB[n]=DB[n]||[]; }
  function Q(name){ this.n=name; this.f=[]; this.op='select'; this._ord=null; this._rng=null; this._lim=null; this._single=false; }
  Q.prototype.select=function(){ return this; };
  Q.prototype.order=function(c,o){ this._ord=[c,!(o&&o.ascending===false)]; return this; };
  Q.prototype.range=function(a,b){ this._rng=[a,b]; return this; };
  Q.prototype.limit=function(n){ this._lim=n; return this; };
  Q.prototype.eq=function(c,v){ this.f.push(r=>String(r[c])===String(v)); return this; };
  Q.prototype.gte=function(c,v){ this.f.push(r=>String(r[c])>=String(v)); return this; };
  Q.prototype.lte=function(c,v){ this.f.push(r=>String(r[c])<=String(v)); return this; };
  Q.prototype.like=function(c,p){ const re=new RegExp('^'+p.replace(/%/g,'.*')+'$'); this.f.push(r=>re.test(String(r[c]))); return this; };
  Q.prototype.in=function(c,vs){ this.f.push(r=>vs.map(String).includes(String(r[c]))); return this; };
  Q.prototype.maybeSingle=function(){ this._single=true; return this; };
  Q.prototype.upsert=function(rows,o){ this.op='upsert'; this.rows=[].concat(rows); this.opt=o||{}; return this; };
  Q.prototype.insert=function(rows){ this.op='insert'; this.rows=[].concat(rows); return this; };
  Q.prototype.update=function(v){ this.op='update'; this.val=v; return this; };
  Q.prototype.delete=function(){ this.op='delete'; return this; };
  Q.prototype.then=function(res,rej){ try{ res(this._run()); }catch(e){ rej?rej(e):res({error:{message:String(e)}}); } };
  Q.prototype._run=function(){
    const t=tbl(this.n), pass=r=>this.f.every(fn=>fn(r));
    if(window.__FAIL && window.__FAIL(this)) return {data:null,error:{message:'falla simulada'}};
    if(this.op==='select'){
      let out=t.filter(pass).map(r=>({...r}));
      if(this._ord){ const [c,asc]=this._ord; out.sort((a,b)=>(a[c]>b[c]?1:a[c]<b[c]?-1:0)*(asc?1:-1)); }
      if(this._rng) out=out.slice(this._rng[0],this._rng[1]+1);
      if(this._lim!=null) out=out.slice(0,this._lim);
      if(this._single) return {data:out[0]||null,error:null};
      return {data:out,error:null};
    }
    LOG.push({t:this.n,op:this.op,rows:this.rows,val:this.val});
    if(this.op==='upsert'){
      const k=(this.opt.onConflict)||keyOf[this.n]||'id';
      this.rows.forEach(r=>{ const i=t.findIndex(x=>String(x[k])===String(r[k]));
        if(i<0) t.push({...r}); else if(!this.opt.ignoreDuplicates) t[i]={...t[i],...r}; });
      return {data:null,error:null};
    }
    if(this.op==='insert'){ this.rows.forEach(r=>{ const x={...r}; if(this.n==='historial'&&x.row_id==null) x.row_id=(t.reduce((m,y)=>Math.max(m,+y.row_id||0),0)+1); t.push(x); }); return {data:null,error:null}; }
    if(this.op==='update'){ t.forEach((r,i)=>{ if(pass(r)) t[i]={...r,...this.val}; }); return {data:null,error:null}; }
    if(this.op==='delete'){ DB[this.n]=t.filter(r=>!pass(r)); return {data:null,error:null}; }
  };
  window.supabase={createClient:function(url,key,opts){
    window.__CLIENT_OPTS=opts;
    return {from:n=>new Q(n), rpc:async(n,a)=>{ LOG.push({rpc:n,args:a}); return RPC[n]?RPC[n](a):{data:null,error:{message:'rpc no simulada: '+n}}; }};
  }};
})();
