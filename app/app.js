(function(){
'use strict';
var ORDER=['port','info','mat','adm','const','penal','gcm','extra','dh'];
var DISC=ORDER.map(function(id){return window.__D.find(function(d){return d.id===id})}).filter(Boolean);
var T=[],QMAP={},TOTALQ=0,N=0;
DISC.forEach(function(d){d.topicos.forEach(function(t,i){
  var key=t.k||d.id+'-'+i;t.key=key;
  var o={d:d,i:i,t:t,key:key,n:++N};T.push(o);
  o.sets=[t.q];if(t.q2)o.sets.push(t.q2);if(t.q3)o.sets.push(t.q3);
  o.sets.forEach(function(s,si){s.forEach(function(q,j){q.id=key+'-'+(si*5+j);QMAP[q.id]={q:q,o:o};TOTALQ++})});
})});
function curQ(o){var s=(S.top[o.key]||{}).set||0;return o.sets[s]||o.sets[0]}
function allQ(o){return [].concat.apply([],o.sets)}
var TBY={};T.forEach(function(o){TBY[o.key]=o});
var IV=[1,3,7,14,30];
var KEY='matriz-mucambo-v1';
function blank(){return {v:1,top:{},ans:{},err:{},fix:{},flag:{},sims:[],run:null,at:0}}
/* ---------- Dados de fora ----------
   A gravação do navegador, o arquivo importado, a nuvem e as cópias de segurança passam por aqui antes de virar progresso.
   O que não tem o formato esperado é descartado e contado. Campos que esta versão não conhece são mantidos. */
function isObj(x){return !!x&&typeof x==='object'&&!Array.isArray(x)}
function isKey(k){return typeof k==='string'&&/^[\w.-]{1,60}$/.test(k)&&!(k in {})}
function isInt(x){return typeof x==='number'&&x>=0&&x%1===0}
function isNum(x){return typeof x==='number'&&isFinite(x)}
function isDate(x){return typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)}
function isMark(x){return x===true||x===false||x===0||x===1}
function isChoice(x){return x===0||x===1||x===2||x===3}
function isRun(x){
  return isObj(x)&&isInt(x.i)&&(x.t0===undefined||isNum(x.t0))&&Array.isArray(x.qs)&&x.i<x.qs.length&&x.qs.every(function(q){
    return isObj(q)&&isKey(q.id)&&Array.isArray(q.ord)&&q.ord.length===4&&[0,1,2,3].every(function(n){return q.ord.indexOf(n)>=0})&&(q.ch===undefined||q.ch===null||isChoice(q.ch))});
}
function cleanState(o){
  var bad=0,r=blank();
  if(!isObj(o))return {s:r,bad:1};
  /* registro: mantém as chaves seguras; um campo conhecido com tipo errado sai */
  function rec(v,rules){
    var out={};
    Object.keys(v).forEach(function(k){if(isKey(k)&&(!rules[k]||rules[k](v[k])))out[k]=v[k];else bad++});
    return out;
  }
  /* dicionário chave -> valor: entrada inválida sai inteira */
  function map(v,one){
    var out={};
    if(v===undefined)return out;
    if(!isObj(v)){bad++;return out}
    Object.keys(v).forEach(function(k){var x=isKey(k)?one(v[k]):undefined;if(x===undefined)bad++;else out[k]=x});
    return out;
  }
  function only(test){return function(x){return test(x)?x:undefined}}
  var rest=rec(o,{top:isAny,ans:isAny,err:isAny,fix:isAny,flag:isAny,sims:isAny,run:isAny,plan:isAny,
    v:isInt,at:isNum,bk:isNum,theme:function(x){return x==='auto'||x==='dark'||x==='light'}});
  Object.keys(rest).forEach(function(k){r[k]=rest[k]});
  r.top=map(o.top,function(t){return isObj(t)?rec(t,{open:isMark,rev:isInt,fast:isMark,set:function(x){return isInt(x)&&x<10},dom:isMark,first:isDate,last:isDate,due:isDate}):undefined});
  r.ans=map(o.ans,function(a){if(!isObj(a)||typeof a.ok!=='boolean')return undefined;return rec(a,{ch:isChoice,t:isNum})});
  r.err=map(o.err,only(isInt));
  r.fix=map(o.fix,only(isDate));
  r.flag=map(o.flag,only(isMark));
  r.sims=[];
  if(Array.isArray(o.sims))o.sims.forEach(function(s){
    if(isObj(s)&&isDate(s.date)&&isInt(s.total)&&isInt(s.ok)&&s.ok<=s.total)r.sims.push(rec(s,{ms:isNum,by:isObj}));else bad++});
  else if(o.sims!==undefined)bad++;
  r.run=null;
  if(isRun(o.run))r.run=o.run;else if(o.run!==undefined&&o.run!==null)bad++;
  if(o.plan!==undefined){
    if(isObj(o.plan)){
      r.plan=rec(o.plan,{date:function(x){return x===''||isDate(x)},days:function(x){return Array.isArray(x)&&x.every(function(d){return isInt(d)&&d<7})},
        goal:isInt,gu:isInt,nd:isInt,warn:function(x){return x===''||x==='short'||x==='fast'},start:isDate,asg:isObj});
      if(r.plan.asg)r.plan.asg=map(r.plan.asg,only(isDate));
    }else{delete r.plan;bad++}
  }
  return {s:r,bad:bad};
}
function isAny(){return true}
/* ---------- Junção com a nuvem ----------
   "base" é o progresso como estava na última vez em que este aparelho e a nuvem ficaram iguais. Comparando os dois lados com ela,
   dá para saber quem mudou cada item, em vez de o aparelho que salvou por último apagar o outro. Sem base, soma os dois. */
var BASEKEY='matriz-mucambo-v1-base';
function canon(x){return JSON.stringify(x,function(k,v){return isObj(v)?Object.keys(v).sort().reduce(function(o,n){o[n]=v[n];return o},{}):v})}
function same(a,b){
  function core(o){var c=Object.assign({},o);delete c.at;delete c.theme;return canon(c)}
  return core(a)===core(b);
}
function copy(o){return JSON.parse(JSON.stringify(o))}
function readBase(id){try{var b=JSON.parse(localStorage.getItem(BASEKEY));if(b&&b.id===id)return cleanState(b.s).s}catch(e){}return null}
function writeBase(id,s){try{localStorage.setItem(BASEKEY,JSON.stringify({id:id,s:s}))}catch(e){dropBase()}}
function dropBase(){try{localStorage.removeItem(BASEKEY)}catch(e){}}
function m3(b,l,r,both){
  if(canon(l)===canon(r))return l;
  if(canon(l)===canon(b))return r;
  if(canon(r)===canon(b))return l;
  /* os dois mudaram: o que um apagou e o outro alterou fica */
  if(l===undefined||l===null)return r;
  if(r===undefined||r===null)return l;
  return both(l,r);
}
function mergeState(base,loc,rem){
  var b=base||{},out=Object.assign({},rem,loc);
  function mine(l){return l}
  function theirs(l,r){return r}
  var BOTH={
    top:function(l,r){var w=(r.rev||0)>(l.rev||0)||(r.rev||0)===(l.rev||0)&&(r.last||'')>(l.last||'')?r:l,o=Object.assign({},w);if(l.dom||r.dom)o.dom=1;return o},
    ans:function(l,r){return (r.t||0)>(l.t||0)?r:l},
    err:function(l,r){return Math.max(l,r)},
    fix:function(l,r){return r>l?r:l},
    flag:mine};
  Object.keys(BOTH).forEach(function(n){
    var o={},B=b[n]||{},L=loc[n]||{},R=rem[n]||{};
    Object.keys(Object.assign({},L,R)).forEach(function(k){var v=m3(B[k],L[k],R[k],BOTH[n]);if(v!==undefined)o[k]=v});
    out[n]=o;
  });
  ['v','bk','theme','plan','run'].forEach(function(n){var v=m3(b[n],loc[n],rem[n],base?mine:theirs);if(v===undefined)delete out[n];else out[n]=v});
  if(out.run===undefined)out.run=null;
  function keys(a){var o={};(a||[]).forEach(function(x){o[canon(x)]=x});return o}
  var SB=keys(b.sims),SL=keys(loc.sims),SR=keys(rem.sims),all=Object.assign({},SR,SL);
  out.sims=Object.keys(all).filter(function(k){return !(SB[k]&&(!SL[k]||!SR[k]))}).map(function(k){return all[k]})
    .sort(function(x,y){return x.date<y.date?-1:x.date>y.date?1:0}).slice(-60);
  out.at=Math.max(loc.at||0,rem.at||0);
  return out;
}
/* o original de uma gravação com problema fica guardado antes de qualquer nova gravação */
var BADKEY='matriz-mucambo-v1-invalido';
function keepOriginal(raw){try{localStorage.setItem(BADKEY,raw)}catch(e){}}
function badOriginal(){try{return localStorage.getItem(BADKEY)}catch(e){return null}}
var S=blank(),storeMode='local',dbDoc=null,DL=null,CLOUDBAD=false;var READY=!(window.claude&&window.claude.use);
try{var raw=localStorage.getItem(KEY);if(raw){var loaded=null;try{loaded=cleanState(JSON.parse(raw))}catch(e){}if(!loaded||loaded.bad)keepOriginal(raw);if(loaded)S=loaded.s}}catch(e){}
var HOSTTHEME=document.documentElement.getAttribute('data-theme'),TKEY='matriz-mucambo-theme',LSTHEME=null;
try{LSTHEME=localStorage.getItem(TKEY)}catch(e){}
var TICON={auto:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17" /><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/></svg>',
dark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>',
light:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>'};
var TNAME={auto:'automático (segue o aparelho)',dark:'escuro',light:'claro'},TNEXT={auto:'dark',dark:'light',light:'auto'};
function themePref(){var t=S.theme||LSTHEME||'auto';return Object.prototype.hasOwnProperty.call(TNAME,t)?t:'auto'}
function applyTheme(){
  var t=themePref(),el=document.documentElement;
  if(t==='auto'){if(HOSTTHEME)el.setAttribute('data-theme',HOSTTHEME);else el.removeAttribute('data-theme')}
  else el.setAttribute('data-theme',t);
  var b=document.getElementById('themeBtn');
  if(b){b.innerHTML=TICON[t];var lab='Tema '+TNAME[t]+'. Tocar para mudar para '+TNAME[TNEXT[t]].replace(' (segue o aparelho)','')+'.';b.setAttribute('aria-label',lab);b.title=lab}
}
var saveTimer=null,SAVEFAIL=false,PERSISTED=false;
/* Aviso quando o navegador não consegue gravar (espaço cheio, navegação privada): sem ele o progresso se perderia em silêncio */
function warnBar(){
  var el=document.getElementById('savewarn');
  if(SAVEFAIL){
    if(!el){el=document.createElement('div');el.id='savewarn';el.className='upd';el.setAttribute('role','alert');document.body.insertBefore(el,document.body.firstChild)}
    el.innerHTML='<span>Não consegui salvar o progresso neste navegador. Baixe uma cópia em <a class="lnk" href="#dados">Dados</a> para não perder.</span>';
  }else if(el)el.remove();
}
function askPersist(){
  /* pede ao navegador que não apague os dados do app quando faltar espaço; só depois de haver progresso */
  if(PERSISTED)return;PERSISTED=true;
  try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(function(){})}catch(e){}
}
function save(){
  S.at=Date.now();
  try{localStorage.setItem(KEY,JSON.stringify(S));if(SAVEFAIL){SAVEFAIL=false;warnBar()}}catch(e){if(!SAVEFAIL){SAVEFAIL=true;warnBar()}}
  if(!PERSISTED&&hasData(S))askPersist();
  if(syncOn())schedulePush();
  if(dbDoc){clearTimeout(saveTimer);saveTimer=setTimeout(function(){try{var sent=copy(S);Promise.resolve(dbDoc.set(sent)).then(function(){writeBase('claude',sent)}).catch(function(){})}catch(e){}},900)}
}
function lim(p){return Promise.race([Promise.resolve(p),new Promise(function(r){setTimeout(function(){r(null)},10000)})])}
function ready(){READY=true;render()}
function initStore(){
  if(!window.claude||!window.claude.use)return;
  (async function(){
    try{
      var db=await lim(window.claude.use('db')),user=await lim(window.claude.use('user'));
      try{DL=await lim(window.claude.use('downloads'))}catch(e){}
      if(!db||!user){ready();return}
      var id=await lim(user.id());if(!id){ready();return}
      var ref=db.doc('data/users/'+id+'/state');
      var snap=await lim(ref.get());if(!snap){ready();return}
      var rem=null;if(snap.exists&&snap.data()){rem=cleanState(JSON.parse(JSON.stringify(snap.data())));if(rem.bad){CLOUDBAD=true;ready();return}}
      dbDoc=ref;storeMode='cloud';
      if(rem){
        var m=mergeState(readBase('claude'),S,rem.s),mudou=!same(m,rem.s);
        if(!same(m,S)||m.at!==S.at){S=cleanState(m).s;try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
        if(mudou)save();else writeBase('claude',rem.s);
      }else{save()}
      ready();
    }catch(e){ready()}
  })();
}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function pad(n){return n<10?'0'+n:''+n}
function iso(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function today(){return iso(new Date())}
function addDays(n){var d=new Date();d.setDate(d.getDate()+n);return iso(d)}
function br(s){if(!isDate(s))return '—';var p=s.split('-');return p[2]+'/'+p[1]}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var x=a[i];a[i]=a[j];a[j]=x}return a}
function pct(a,b){return b?Math.round(100*a/b):0}
/* intervalo de Wilson (95%) para a taxa de acerto; as respostas não são totalmente independentes, então vale como faixa aproximada */
function wilson(c,n){
  if(!n)return null;var z=1.96,p=c/n,d=1+z*z/n,m=(p+z*z/(2*n))/d,h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;
  return [Math.max(0,Math.round(100*(m-h))),Math.min(100,Math.round(100*(m+h)))];
}
var L='ABCD';

/* estado derivado */
function topicAns(o){var a=0,c=0;curQ(o).forEach(function(q){var r=S.ans[q.id];if(r){a++;if(r.ok)c++}});return {a:a,c:c}}
function topicErr(o){return allQ(o).some(function(q){return S.err[q.id]})}
function isDue(k){var t=S.top[k];return !!(t&&t.due&&t.due<=today())}
function status(o){
  var t=S.top[o.key]||{},rev=t.rev||0,ta=topicAns(o);
  /* com 5 respostas no conjunto atual, elas decidem; antes disso, vale o domínio conquistado antes de trocar as questões */
  if(rev>=3&&(ta.a>=5?ta.c>=4:t.dom))return 3;
  if(rev>=1)return 2;
  if(t.open||ta.a>0)return 1;
  return 0;
}
var SN=['Novo','Em andamento','Revisado','Dominado'];
function totals(){
  var rev=0,due=0,a=0,c=0,dom=0;
  T.forEach(function(o){var s=status(o);if(s>=2)rev++;if(s===3)dom++;if(isDue(o.key))due++});
  Object.keys(S.ans).forEach(function(k){if(QMAP[k]){a++;if(S.ans[k].ok)c++}});
  return {rev:rev,due:due,a:a,c:c,dom:dom,err:Object.keys(S.err).filter(function(k){return QMAP[k]}).length};
}
function nextTopic(){
  var dues=T.filter(function(o){return isDue(o.key)}).sort(function(x,y){return S.top[x.key].due<S.top[y.key].due?-1:1});
  if(dues.length)return {o:dues[0],why:'revisão vencida'};
  var n0=T.find(function(o){return status(o)===1});
  if(n0)return {o:n0,why:'em andamento'};
  var pc0=planCalc();if(pc0.phase!=='past'){if(pc0.late[0])return {o:pc0.late[0],why:'atrasado no plano'};var td0=pc0.tod.find(function(o){return !doneT(o)});if(td0)return {o:td0,why:'plano de hoje'}}
  var nn=PLANORD.find(function(o){return status(o)===0});
  if(nn)return {o:nn,why:'novo'};
  return null;
}

/* Caderno de erros: alternativas embaralhadas a cada visita (a posição do gabarito muda) */
var SHUF={};
function canShuf(q){return !q.a.some(function(a){return /(todas|nenhuma|ambas)\s+(as\s+)?(anteriores|acima|abaixo|alternativas)|alternativas?\s+[A-D]\b|\b[A-D]\s+e\s+[A-D]\b/i.test(a)})&&!/(alternativa|letra)\s+[A-D]\b/i.test(q.e)}
function shufView(id){
  var q=QMAP[id].q;
  if(!SHUF[id]){var pm=[0,1,2,3];if(canShuf(q)){pm=shuffle(pm);if(pm.every(function(v,i){return v===i}))pm=[1,2,3,0]}SHUF[id]=pm}
  var pm2=SHUF[id];
  return {id:id,q:q.q,a:pm2.map(function(k){return q.a[k]}),c:pm2.indexOf(q.c),e:q.e};
}
function origI(id,i){return SHUF[id]?SHUF[id][i]:i}

/* sessão (não persistida) */
var OPEN={},TMP={},ELIM={},ERRLIST=[],FLAGLIST=[],SIM=null,CFG={scope:'all',n:20},CONFIRM=false,FILT={q:'',s:'all'},IDX=null;
function isMob(){return !!(window.matchMedia&&window.matchMedia('(max-width:520px)').matches)}
function norm(x){return String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')}
function filtActive(){return !!(FILT.q.trim()||FILT.s!=='all')}
function applyFilter(){
  var tiles=document.querySelectorAll('.tile');if(!tiles.length)return;
  if(!IDX){IDX={};T.forEach(function(o){IDX[o.key]=norm(pad(o.n)+' '+o.t.t+' '+o.d.nome+' '+o.t.r.join(' ')+' '+o.t.p.join(' ')+' '+(o.t.nc||[]).map(function(b){return b.t}).join(' '))})}
  var terms=norm(FILT.q.trim()).split(/\s+/).filter(Boolean),shown=0,st=FILT.s;
  tiles.forEach(function(t){
    var txt=IDX[t.getAttribute('data-k')]||'',ok=terms.every(function(w){return txt.indexOf(w)>=0}),sv=parseInt(t.getAttribute('data-s'),10);
    if(ok&&st!=='all'){
      if(st==='due')ok=t.classList.contains('due');else if(st==='err')ok=!!t.querySelector('.edot');
      else if(st==='rev')ok=sv>=2;else ok=String(sv)===st}
    t.hidden=!ok;if(ok)shown++});
  var act=filtActive();
  document.querySelectorAll('details.dd').forEach(function(d){var n=d.querySelectorAll('.tile:not([hidden])').length;d.hidden=!n;if(act&&n)d.open=true});
  document.querySelectorAll('.grp').forEach(function(g){var nx=g.nextElementSibling,any=false;while(nx&&nx.tagName==='DETAILS'){if(!nx.hidden)any=true;nx=nx.nextElementSibling}g.hidden=!any});
  var c=document.getElementById('fcount');if(c)c.textContent=act?(shown?shown+' de '+T.length+' tópicos':'Nenhum tópico encontrado. Tente outra palavra ou limpe o filtro.'):'';
}

/*RELSTART*/
/* Regra relacionada: ao lado da explicação, mostra o trecho das regras do próprio tópico que sustenta a resposta.
   Não cria conteúdo novo: só escolhe, entre as regras e pegadinhas já escritas, a que mais combina com a questão. */
var STOPW={};'de da do das dos a o as os e em um uma que para por com se ao na no nas nos ou como mais mas sua seu sao ser nao pela pelo entre sobre ate segundo art arts lei esta estao quando onde qual quais so apenas sempre pode podem deve'.split(' ').forEach(function(w){STOPW[w]=1});
function rtk(s){var m=norm(s).match(/[a-z0-9]{4,}/g)||[],o={};m.forEach(function(w){if(!STOPW[w])o[w.slice(0,6)]=1});return o}
function rart(s){var o={},re=/\barts?\.?\s*(\d+)(?:-([a-z]))?/gi,m;while((m=re.exec(s)))o[m[1]+(m[2]?m[2].toLowerCase():'')]=1;return o}
function rscore(x,A,Q,NA){
  var K=rtk(x),n=0,sc=0,w,RA=rart(x);
  for(w in K)n++;
  for(w in A)if(K[w])sc+=2;
  for(w in Q)if(K[w])sc+=1;
  for(w in NA)if(RA[w])sc+=8;
  return sc/(1+0.15*Math.log(1+n));
}
function rsent(x){
  var p=x.replace(/\b(arts?|dec|inc|nº|n)\.\s/gi,function(m){return m.slice(0,-1)+'\u0001'}),parts=p.split(/([.;])\s+(?=[A-ZÀ-Ú"“])/),out=[];
  for(var i=0;i<parts.length;i+=2)out.push((parts[i]+(parts[i+1]||'')).replace(/\u0001/g,' '));
  return out;
}
var RELC={};
function relRule(qid){
  if(Object.prototype.hasOwnProperty.call(RELC,qid))return RELC[qid];
  var m=QMAP[qid],best=null,bs=0,res=null;
  if(m){
    var t=m.o.t,A=rtk(m.q.a[m.q.c]+' '+m.q.e),Q=rtk(m.q.q),NA=rart(m.q.e);
    t.r.concat(t.p).forEach(function(x){var sc=rscore(x,A,Q,NA);if(sc>bs){bs=sc;best=x}});
    if(best&&bs>=4){
      res={full:best,best:best};
      if(best.length>320){
        var ss=rsent(best),bi=-1,bv=0;
        if(ss.length>1){ss.forEach(function(x,i){var v=rscore(x,A,Q,NA);if(v>bv){bv=v;bi=i}});if(bi>=0)res.best=ss[bi]}
      }
    }
  }
  return RELC[qid]=res;
}
/*RELEND*/
function relBody(r){
  return r.best===r.full?'<p>'+esc(r.full)+'</p>':'<p>'+esc(r.best)+'</p><details class="more"><summary>Ver a regra completa</summary><p>'+esc(r.full)+'</p></details>';
}
function relBlock(rid,q,chosen,ctx){
  var r=rid?relRule(rid):null,wrong=chosen!==q.c;
  if(wrong){
    return '<div class="rulebox"><b>Para recuperar: a regra do tópico</b>'+(r?relBody(r):'<p>Releia as regras e as pegadinhas deste tópico.</p>')+(ctx==='ans'?'<p class="tip">Esta questão foi para o Caderno de erros. Para sair de lá, acerte-a em dois dias diferentes.</p>':'')+'</div>';
  }
  if(r&&String(q.e).length<60)return '<details class="rulebox"><summary>Ver a regra relacionada</summary>'+relBody(r)+'</details>';
  return '';
}
function fmtE(t){var ls=String(t).split('\n');return esc(ls[0])+ls.slice(1).map(function(l){return '<span class="el'+(l.charAt(0)==='•'?' bl':'')+'">'+esc(l)+'</span>'}).join('')}
/* "O que é isso?": definições curtas dos conceitos citados nas alternativas (glossário d.g de cada disciplina) */
function terms(qid){
  var m=QMAP[qid];if(!m||!m.o.d.g)return [];
  var alts=m.q.a.map(function(a){return String(a).toLowerCase().replace(/[.“”"']/g,'').trim()}),all=' '+alts.join(' | ')+' ';
  return m.o.d.g.map(function(g){
    var names=g[0].split('|'),hit=names.some(function(n){
      if(n.charAt(0)==='=')return alts.indexOf(n.slice(1))>=0;
      return new RegExp('[^a-zà-ÿ-]'+n+'[^a-zà-ÿ-]').test(all);
    });
    if(!hit)return null;
    var t=names[0].replace('=','');return [t.charAt(0).toUpperCase()+t.slice(1),g[1]];
  }).filter(Boolean);
}
function termBlock(qid,open){
  var l=terms(qid);if(!l.length)return '';
  return '<details class="rulebox terms"'+(open?' open':'')+'><summary>O que é isso? · '+l.length+(l.length===1?' termo':' termos')+'</summary><dl>'+l.map(function(x){return '<dt>'+esc(x[0])+'</dt><dd>'+esc(x[1])+'</dd>'}).join('')+'</dl></details>';
}
function ncBody(list){
  return list.map(function(b){
    return '<div class="nc"><h3>'+esc(b.t)+'</h3><dl>'+b.i.map(function(x){return '<dt>'+esc(x[0])+'</dt><dd>'+esc(x[1])+'<em>'+esc(x[2])+'</em></dd>'}).join('')+'</dl><p class="key"><b>Para decidir:</b> '+esc(b.k)+'</p></div>';
  }).join('');
}
function qHTML(q,qid,chosen,ctx){
  var done=chosen!==undefined&&chosen!==null;
  var h='<article class="q" id="q-'+qid+'"><p class="qt">'+esc(q.q)+'</p><div class="opts" role="group" aria-label="Alternativas">';
  q.a.forEach(function(o,i){
    var cls='';
    if(done){if(i===q.c)cls=' ok';else if(i===chosen)cls=' bad'}
    var cut=!done&&ctx!=='noop'&&!!(ELIM[qid]&&ELIM[qid][o]);
    var ob='<button class="opt'+cls+'" data-act="'+ctx+'" data-qid="'+qid+'" data-i="'+i+'"'+(done?' aria-disabled="true"':'')+'><span class="L">'+L[i]+'</span><span>'+esc(o)+(done&&i===q.c?' (correta)':'')+(done&&i===chosen&&i!==q.c?' (sua resposta)':'')+(cut?'<span class="sr"> (cortada)</span>':'')+'</span></button>';
    if(done||ctx==='noop')h+=ob;
    else h+='<div class="orow'+(cut?' cut':'')+'">'+ob+'<button type="button" class="cutb" data-act="cut" data-qid="'+qid+'" data-i="'+i+'" aria-pressed="'+cut+'" aria-label="'+(cut?'Restaurar':'Cortar')+' alternativa '+L[i]+'" title="'+(cut?'Restaurar':'Cortar')+' alternativa">✂</button></div>';
  });
  h+='</div>';
  if(ctx!=='noop'&&QMAP[qid]){var fl=!!S.flag[qid];h+='<button type="button" class="flagbtn" data-act="flag" data-qid="'+qid+'" aria-pressed="'+fl+'">'+(fl?'★ Marcada para rever':'☆ Marcar para rever')+'</button>'}
  if(done)h+='<div class="exp '+(chosen===q.c?'ok':'bad')+'" role="status" tabindex="-1"><b>'+(chosen===q.c?'Correto.':'Errado. Gabarito: '+L[q.c]+'.')+'</b> '+fmtE(q.e)+'</div>';
  if(done){var rid=QMAP[qid]?qid:(q.id&&QMAP[q.id]?q.id:null);if(rid)h+=termBlock(rid,chosen!==q.c&&ctx!=='noop');h+=relBlock(rid,q,chosen,ctx)}
  return h+'</article>';
}

/* views */
/* plano e cronograma */
var WD=['dom','seg','ter','qua','qui','sex','sáb'],WDL=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'],FINAL=14;
var PLANORD=(function(){
  var q=DISC.map(function(d){var l=T.filter(function(o){return o.d===d});return {l:l,n:l.length,i:0}}),out=[];
  while(out.length<T.length){
    var best=null,bv=-1;
    q.forEach(function(x){if(x.i<x.n){var v=(x.n-x.i)/x.n;if(v>bv+1e-9){bv=v;best=x}}});
    out.push(best.l[best.i++]);
  }
  return out;
})();
function PL(){
  var p=S.plan||{},g=parseInt(p.goal,10),dy=Array.isArray(p.days)?p.days.filter(function(x){return x>=0&&x<=6}):[];
  if(!dy.length)dy=[1,2,3,4,5,6];
  return {date:/^\d{4}-\d\d-\d\d$/.test(p.date||'')?p.date:'',days:dy,goal:(g>=1&&g<=12)?g:3,set:!!(p.date||Array.isArray(p.days)||p.goal)};
}
function pdate(s){var a=s.split('-');return new Date(+a[0],+a[1]-1,+a[2])}
function addD(d,n){return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n)}
function dlabel(d){return WD[d.getDay()]+', '+pad(d.getDate())+'/'+pad(d.getMonth()+1)}
function dshort(d){return pad(d.getDate())+'/'+pad(d.getMonth()+1)}
function tshort(o,n){var t=o.t.t;return pad(o.n)+' · '+(t.length>n?t.slice(0,n-2)+'…':t)}
function doneT(o){return status(o)>=2}
function tdate(){var n=new Date();return new Date(n.getFullYear(),n.getMonth(),n.getDate())}
function pbr(d){return pad(d.getDate())+'/'+pad(d.getMonth()+1)+'/'+d.getFullYear()}
/* Plano fixo: cada tópico recebe um dia (S.plan.asg) e fica nele até ser revisado.
   planBuild() distribui o que falta a partir de hoje; só roda quando o plano é criado ou reajustado. */
function planBuild(){
  var p=PL(),t0=tdate(),exam=p.date?pdate(p.date):null,cut=exam?addD(exam,-FINAL):null;
  var pq=PLANORD.filter(function(o){return !doneT(o)}),R=pq.length,days=[],asg={},goal=p.goal,warn='',i,d;
  if(cut){
    for(i=0;i<900;i++){d=addD(t0,i);if(d>=cut)break;if(p.days.indexOf(d.getDay())>=0)days.push(d)}
    if(R===0)goal=0;
    else if(!days.length){goal=0;warn='short'}
    else{goal=Math.ceil(R/days.length);if(goal>12){goal=12;warn='fast'}}
  }else{
    for(i=0;i<1500&&days.length*goal<R;i++){d=addD(t0,i);if(p.days.indexOf(d.getDay())>=0)days.push(d)}
  }
  var nd=0;
  days.forEach(function(dd){if(!pq.length)return;var k=iso(dd);pq.splice(0,goal).forEach(function(o){asg[o.key]=k});nd++});
  S.plan=Object.assign({},S.plan,{asg:asg,start:iso(t0),gu:goal,warn:warn,nd:nd});
}
function replan(msg){planBuild();save();PLANMSG=msg||'';ADJ=false;render()}
function ensurePlan(){
  if(S.plan&&S.plan.asg&&S.plan.start)return;
  planBuild();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}
}
function planCalc(){
  var p=PL(),t0=tdate(),td=iso(t0),sp=S.plan||{},asg=sp.asg||{};
  var exam=p.date?pdate(p.date):null,cut=exam?addD(exam,-FINAL):null;
  var pend=PLANORD.filter(function(o){return !doneT(o)});
  var late=pend.filter(function(o){return asg[o.key]&&asg[o.key]<td}).sort(function(x,y){return asg[x.key]<asg[y.key]?-1:asg[x.key]>asg[y.key]?1:0});
  var tod=PLANORD.filter(function(o){return asg[o.key]===td});
  var unas=pend.filter(function(o){return !asg[o.key]});
  var end=null;Object.keys(asg).forEach(function(k){if(!end||asg[k]>end)end=asg[k]});
  var phase=exam&&t0>=cut?(t0>exam?'past':'final'):'content';
  return {p:p,t0:t0,td:td,exam:exam,cut:cut,asg:asg,pend:pend,R:pend.length,late:late,tod:tod,unas:unas,end:end?pdate(end):null,goal:sp.gu||p.goal,warn:sp.warn||'',nd:sp.nd||0,phase:phase,isStudy:p.days.indexOf(t0.getDay())>=0,start:sp.start||td};
}
function planSchedule(c){
  var OFF=[1,4,11,25,55],map={},rows=[],i,asg=c.asg;
  function slot(k){return map[k]||(map[k]={n:[],r:[]})}
  T.forEach(function(o){var t=S.top[o.key];if(t&&t.due){slot(t.due<c.td?c.td:t.due).r.push({o:o,p:false})}});
  PLANORD.forEach(function(o){
    var k=asg[o.key];if(!k)return;slot(k).n.push(o);
    if(!doneT(o)){var base=k<c.td?c.td:k;OFF.forEach(function(off){slot(iso(addD(pdate(base),off))).r.push({o:o,p:true})})}
  });
  var first=c.start<c.td?pdate(c.start):c.t0,back=Math.round((c.t0-first)/864e5);if(back>60){first=addD(c.t0,-60)}
  var last=c.exam?c.exam:(c.end?addD(c.end,14):addD(c.t0,14));
  if(c.end&&c.end>last)last=addD(c.end,14);
  var n=Math.min(900,Math.round((last-first)/864e5)+1);
  for(i=0;i<n;i++){
    var d=addD(first,i),k2=iso(d),s=map[k2]||{n:[],r:[]},past=k2<c.td;
    rows.push({d:d,k:k2,n:s.n,r:past?[]:s.r,past:past,study:c.p.days.indexOf(d.getDay())>=0,fin:!!(c.cut&&d>=c.cut&&d<c.exam),exam:!!(c.exam&&iso(c.exam)===k2),today:k2===c.td});
  }
  return {rows:rows};
}
function lateList(c){
  var item=function(o){return '<a class="ptask late" href="#t-'+o.key+'"><b>'+pad(o.n)+'</b><span>'+esc(o.t.t)+'<small>'+esc(o.d.curto)+' · era de '+dlabel(pdate(c.asg[o.key]))+'</small></span></a>'};
  var first=c.late.slice(0,4),rest=c.late.slice(4);
  return '<div class="latebox"><h3>Atrasados · '+c.late.length+'</h3><p class="muted">Tópicos de dias anteriores que ainda não foram revisados. Ficam aqui até você concluir.</p><div class="ptasks">'+first.map(item).join('')+'</div>'+(rest.length?'<details class="prev latemore"><summary>Ver mais '+rest.length+' atrasado'+(rest.length===1?'':'s')+'</summary><div class="ptasks" style="margin-top:8px">'+rest.map(item).join('')+'</div></details>':'')+'</div>';
}
function planCard(){
  var c=planCalc(),dues=T.filter(function(o){return isDue(o.key)}).length;
  var h='<section class="plan-box" aria-labelledby="ph1"><div class="ph"><h2 id="ph1">Plano de hoje</h2><span class="kick">'+dlabel(c.t0)+'</span></div>';
  if(c.phase==='past'){h+='<p class="muted">A data da prova que você informou já passou, então o plano não continua. Se foi engano, corrija a data em Reajustar plano.</p>'}
  else{
    var nl=c.late.length;
    if(nl)h+=lateList(c);
    if(c.phase==='final'){
      var dl=Math.round((c.exam-c.t0)/864e5);
      h+='<p>'+(dl===0?'Hoje é o dia da prova. Bom trabalho!':'Fase final: faltam '+dl+' dia'+(dl===1?'':'s')+' para a prova. Sem conteúdo novo: faça um simulado, zere o caderno de erros e refaça as revisões vencidas.')+'</p><div class="row"><a class="btn pri" href="#simulado">Fazer simulado</a><a class="btn flat" href="#erros">Caderno de erros</a></div>';
    }else if(c.tod.length){
      var nd=c.tod.filter(doneT).length;
      h+='<h3 class="todayh">Hoje</h3><p class="pcount"><b>'+nd+' de '+c.tod.length+'</b> tópicos de hoje concluídos'+(dues?' · '+dues+' revis'+(dues===1?'ão':'ões')+' vencida'+(dues===1?'':'s')+' abaixo':'')+'</p><div class="bar" aria-hidden="true"><i style="width:'+pct(nd,c.tod.length)+'%"></i></div><div class="ptasks">';
      c.tod.forEach(function(o){var d2=doneT(o);h+='<a class="ptask'+(d2?' done':'')+'" href="#t-'+o.key+'"><b>'+(d2?'✓':pad(o.n))+'</b><span>'+esc(o.t.t)+'<small>'+esc(o.d.curto)+(d2?' · concluído':'')+'</small></span></a>'});
      h+='</div>';
    }else if(!nl){
      h+='<p class="muted">'+(c.R===0?'Você já passou por todos os tópicos. Foque em revisões, erros e simulados.':(c.unas.length?'Há '+c.unas.length+' tópicos sem dia no plano. Toque em Reajustar plano.':(c.isStudy?'Não há tópicos marcados para hoje.':'Hoje é folga no seu plano.')+(dues?' As '+dues+' revisões vencidas continuam valendo.':'')))+'</p>';
    }else if(!c.isStudy){h+='<p class="muted">Hoje é folga no seu plano, mas os atrasados acima continuam valendo.</p>'}
  }
  h+='<div class="row plrow"><button type="button" class="btn'+((c.late.length||c.unas.length)&&c.phase!=='past'?' pri':'')+'" data-act="plan-adjust">Reajustar plano</button><a class="lnk plink" href="#plano">'+(c.p.set?'Ver cronograma →':'Definir a data da prova →')+'</a></div></section>';
  return h;
}
var ADJ=false,ADJMSG='',PLANMSG='';
function adjPanel(c){
  var h='<section class="panel adj" aria-labelledby="adjh"><h2 id="adjh">Reajustar plano</h2>';
  h+='<p class="muted">O plano é fixo: cada tópico fica no dia marcado até você revisá-lo, e os que passam do dia aparecem como atrasados. Reajustar redistribui tudo o que ainda falta a partir de hoje.</p>';
  h+='<p class="muted"><b>'+c.late.length+'</b> atrasado'+(c.late.length===1?'':'s')+' · <b>'+c.R+'</b> tópicos no total ainda por revisar'+(c.exam?' · prova em '+pbr(c.exam):'')+'.</p>';
  h+='<div class="row"><button type="button" class="btn pri" data-act="adj-redo">Refazer o plano a partir de hoje</button></div>';
  h+='<label class="f" for="adjDate">Ou refazer com uma nova data da prova<input type="date" id="adjDate" class="search" style="max-width:240px" min="'+iso(addD(c.t0,1))+'"></label><div class="row"><button type="button" class="btn" data-act="adj-date">Aplicar a nova data</button></div>';
  h+='<div class="f"><span>Ou, sem data da prova, um ritmo fixo</span><div class="row" style="align-items:center"><select id="adjGoal" aria-label="Tópicos novos por dia">'+[1,2,3,4,5,6,8,10,12].map(function(n){return '<option value="'+n+'"'+(c.p.goal===n?' selected':'')+'>'+n+(n===1?' tópico':' tópicos')+' por dia</option>'}).join('')+'</select><button type="button" class="btn" data-act="adj-nodate">Aplicar ritmo fixo</button></div></div>';
  if(ADJMSG)h+='<p class="muted" role="status">'+esc(ADJMSG)+'</p>';
  h+='<div class="row"><button type="button" class="btn flat" data-act="adj-close">Fechar</button></div></section>';
  return h;
}
function vPlano(){
  var c=planCalc(),p=c.p,h='<h1 class="ttl">Plano de estudos</h1>';
  if(PLANMSG)h+='<p class="plan-ok" role="status">'+esc(PLANMSG)+'</p>';
  if(ADJ)h+=adjPanel(c);
  else h+='<div class="row" style="margin:0 0 12px"><button type="button" class="btn'+((c.late.length||c.unas.length)?' pri':'')+'" data-act="plan-adjust">Reajustar plano</button></div>';
  if(c.late.length&&!ADJ&&c.phase!=='past')h+=lateList(c);
  h+='<section class="panel"><h2>Seu ritmo</h2>';
  h+='<label class="f" for="planDate">Data da prova (opcional)<input type="date" id="planDate" class="search" style="max-width:240px" value="'+esc(p.date)+'"></label>';
  h+='<div class="f"><span id="pdl">Dias de estudo na semana</span><div class="chips" role="group" aria-labelledby="pdl">'+[1,2,3,4,5,6,0].map(function(w){return '<button type="button" class="chip" data-act="pday" data-key="'+w+'" aria-pressed="'+(p.days.indexOf(w)>=0)+'">'+WDL[w].slice(0,3)+'</button>'}).join('')+'</div></div>';
  if(!p.date){h+='<label class="f" for="planGoal">Tópicos novos por dia<select id="planGoal">'+[1,2,3,4,5,6,8,10,12].map(function(n){return '<option value="'+n+'"'+(p.goal===n?' selected':'')+'>'+n+'</option>'}).join('')+'</select></label>'}
  var sum='',g=c.goal;
  if(c.phase==='past')sum='A data informada já passou, então o plano não continua. Use Reajustar plano para informar outra data.';
  else if(c.exam){
    sum='Faltam <b>'+c.R+'</b> tópicos para passar pelo menos uma vez. Conteúdo novo até <b>'+dshort(addD(c.cut,-1))+'</b>, e os últimos '+FINAL+' dias ficam para simulados, caderno de erros e revisões. ';
    if(c.phase==='final')sum='Você já está na fase final (últimos '+FINAL+' dias): simulados, caderno de erros e revisões. ';
    else if(c.warn==='short')sum+='Não há dias de estudo antes da fase final: priorize as disciplinas de maior peso e use as revisões.';
    else if(c.warn==='fast')sum+='Mesmo com 12 tópicos por dia, faltariam tópicos. Considere mais dias de estudo por semana.';
    else sum+='O plano fixo tem <b>'+g+' tópico'+(g===1?'':'s')+' novo'+(g===1?'':'s')+' por dia</b> em '+c.nd+' dias de estudo, terminando em <b>'+(c.end?dshort(c.end):'—')+'</b>.';
  }else sum='Faltam <b>'+c.R+'</b> tópicos. O plano fixo tem <b>'+g+' por dia</b>, em '+p.days.length+' dia'+(p.days.length===1?'':'s')+' por semana, e termina por volta de <b id="pend">…</b>. Informe a data da prova para o app calcular o ritmo sozinho.';
  if(c.late.length&&c.phase!=='past')sum+=' <b>'+c.late.length+' tópico'+(c.late.length===1?'':'s')+' atrasado'+(c.late.length===1?'':'s')+'</b>: estude-os ou use Reajustar plano.';
  h+='<p class="plan-sum" role="status">'+sum+'</p></section>';
  var sc=planSchedule(c);
  h+='<h2 class="grp">Cronograma</h2><p class="muted" style="margin:0 0 12px">Cada tópico fica no dia marcado até você revisá-lo. ✓ foi revisado, ⚠ está atrasado. Em ↻ ficam as revisões já agendadas e as projetadas, supondo que você conclua cada tópico no dia marcado.</p>';
  var weeks=[],cur=null;
  sc.rows.forEach(function(r){
    var wd=(r.d.getDay()+6)%7,ws=addD(r.d,-wd),wk=iso(ws);
    if(!cur||cur.k!==wk){cur={k:wk,ws:ws,rows:[]};weeks.push(cur)}
    cur.rows.push(r);
  });
  weeks.forEach(function(w){
    var nn=0,ll=0,isCur=false;w.rows.forEach(function(r){nn+=r.n.length;if(r.today)isCur=true;r.n.forEach(function(o){if(r.past&&!doneT(o))ll++})});
    h+='<details class="dr pweek" data-id="pw-'+w.k+'"'+((OPEN['pw-'+w.k]===undefined?(isCur||ll>0):OPEN['pw-'+w.k])?' open':'')+'><summary>Semana de '+dshort(w.ws)+'<span class="cnt"> · '+nn+' tópico'+(nn===1?'':'s')+' novo'+(nn===1?'':'s')+(ll?' · '+ll+' atrasado'+(ll===1?'':'s'):'')+'</span></summary><div class="dbody"><ul class="pdays">';
    w.rows.forEach(function(r){
      var miss=r.past?r.n.filter(function(o){return !doneT(o)}).length:0;
      h+='<li class="pday'+(r.today?' today':'')+(r.exam?' exam':'')+(miss?' late':'')+'"><div class="pd"><b>'+WD[r.d.getDay()]+'</b> '+dshort(r.d)+(r.today?'<em>hoje</em>':'')+'</div><div class="pc">';
      if(r.exam)h+='<p class="pnote"><b>Dia da prova</b></p>';
      else if(r.fin&&!r.n.length)h+='<p class="pnote">Fase final: simulado, caderno de erros e revisões.</p>';
      else if(r.n.length){
        if(r.past)h+='<p class="pnote'+(miss?' lt':'')+'">'+(miss?'⚠ Dia não cumprido: '+miss+' de '+r.n.length+' ainda sem revisar':'✓ Dia cumprido')+'</p>';
        r.n.forEach(function(o){var d3=doneT(o),lt=r.past&&!d3;h+='<a class="ptag'+(d3?' done':'')+(lt?' late':'')+'" href="#t-'+o.key+'">'+(d3?'✓ ':(lt?'⚠ ':''))+esc(tshort(o,46))+'<small>'+esc(o.d.curto)+'</small></a>'});
      }
      else if(!r.study)h+='<p class="pnote muted">Folga</p>';
      else if(!r.r.length&&!r.past)h+='<p class="pnote muted">Sem tópicos novos</p>';
      if(r.r.length){h+='<details class="prev"><summary>↻ '+r.r.length+' revis'+(r.r.length===1?'ão':'ões')+'</summary><ul>'+r.r.map(function(x){return '<li><a href="#t-'+x.o.key+'">'+esc(tshort(x.o,48))+'</a>'+(x.p?' <small class="muted">projetada</small>':'')+'</li>'}).join('')+'</ul></details>'}
      h+='</div></li>';
    });
    h+='</ul></div></details>';
  });
  if(!sc.rows.length)h+='<div class="empty">Sem dias no cronograma.</div>';
  PEND=c.end;
  return h;
}
var PEND=null;
function vMatriz(){
  var tt=totals(),nx=nextTopic();
  var h='<section class="hero"><h1>Matriz do edital</h1><p>O conteúdo programático do Anexo III em '+DISC.length+' disciplinas e '+T.length+' tópicos. Cada tópico traz as regras essenciais, as pegadinhas e 5 questões comentadas.</p>';
  h+='<div class="stats"><div class="stat"><b>'+tt.rev+'/'+T.length+'</b><span>tópicos revisados</span></div><div class="stat"><b>'+(tt.a>=10?pct(tt.c,tt.a)+'%':'—')+'</b><span>de acerto</span></div><div class="stat"><b>'+tt.due+'</b><span>revisões vencidas</span></div></div><p class="hnote">'+tt.a+' de '+TOTALQ+' questões respondidas'+(tt.a<10?' · o % de acerto aparece depois de 10 respostas':(function(){var w=wilson(tt.c,tt.a);return ' · faixa provável do acerto: '+w[0]+'% a '+w[1]+'% (aproximada)'})())+'.</p>';
  if(nx)h+='<div class="next"><span class="nk">Próximo passo · '+nx.why+'</span><a class="btn pri" href="#t-'+nx.o.key+'">Continuar: '+esc(nx.o.t.t.length>70?nx.o.t.t.slice(0,68)+'…':nx.o.t.t)+' →</a></div>';
  h+='</section>';
  h+=planCard();
  var dues=T.filter(function(o){return isDue(o.key)});
  if(dues.length){h+='<section class="due-box" aria-labelledby="dh1"><h2 id="dh1">Revisar hoje ('+dues.length+')</h2><ul class="due-list">';
    dues.forEach(function(o){h+='<li><a href="#t-'+o.key+'">'+pad(o.n)+' · '+esc(o.t.t.length>40?o.t.t.slice(0,38)+'…':o.t.t)+'</a></li>'});
    h+='</ul></section>'}
  h+='<div class="tools"><input type="search" id="fq" class="search" placeholder="Buscar tópico ou regra (ex.: crase, idosa)" aria-label="Buscar tópico" autocomplete="off" value="'+esc(FILT.q)+'"><div class="chips" role="group" aria-label="Filtrar por situação">';
  [['all','Todos'],['0','Novos'],['1','Em andamento'],['rev','Revisados'],['due','Revisão vencida'],['err','Com erro']].forEach(function(p){h+='<button type="button" class="chip" data-act="fchip" data-key="'+p[0]+'" aria-pressed="'+(FILT.s===p[0])+'">'+p[1]+'</button>'});
  h+='</div><p id="fcount" class="muted" role="status" aria-live="polite" style="margin:0"></p></div>';
  h+='<div class="legend" aria-label="Legenda"><span><i class="sw"></i>Novo</span><span><i class="sw s1"></i>Em andamento</span><span><i class="sw s2"></i>Revisado</span><span><i class="sw s3"></i>Dominado</span><span><i class="sw due"></i>Revisão vencida</span><span><i class="edot" style="position:static"></i>Tem erro no caderno</span></div>';
  var grp='';
  DISC.forEach(function(d){
    if(d.grupo!==grp){grp=d.grupo;h+='<h2 class="grp">'+esc(grp)+'</h2>'}
    var os=T.filter(function(o){return o.d===d}),rv=os.filter(function(o){return status(o)>=2}).length;
    var did='d-'+d.id,dopen=OPEN[did]===undefined?(!isMob()||(nx&&nx.o.d===d)||os.some(function(o){return status(o)===1||isDue(o.key)})):OPEN[did];
    h+='<details class="dd disc" data-id="'+did+'"'+(dopen?' open':'')+'><summary><div class="dh"><h3>'+esc(d.nome)+'</h3><span class="cnt">'+rv+' de '+os.length+' revisados</span></div><div class="bar" aria-hidden="true"><i style="width:'+pct(rv,os.length)+'%"></i></div></summary><div class="grid">';
    os.forEach(function(o){
      var s=status(o),du=isDue(o.key),er=topicErr(o);
      h+='<a class="tile s'+s+(du?' due':'')+'" data-k="'+o.key+'" data-s="'+s+'" title="'+esc(o.t.t)+'" href="#t-'+o.key+'" aria-label="Tópico '+o.n+': '+esc(o.t.t)+'. '+SN[s]+(du?', revisão vencida':'')+(er?', com erros no caderno':'')+'"><b>'+pad(o.n)+'</b><span>'+esc(o.t.t)+'</span>'+(du?'<em class="tag" style="font-style:normal">revisar</em>':'')+(er?'<i class="edot"></i>':'')+'</a>';
    });
    h+='</div></details>';
  });
  return h;
}
function drawer(id,title,body,def){
  var open=OPEN[id]===undefined?def:OPEN[id];
  return '<details class="dr" data-id="'+id+'"'+(open?' open':'')+'><summary>'+title+'</summary><div class="dbody">'+body+'</div></details>';
}
function vTopic(key){
  var o=TBY[key];if(!o)return vMatriz();
  var t=S.top[key]||{},ta=topicAns(o),du=isDue(key);
  if(!t.open){S.top[key]=Object.assign(t,{open:1});save()}
  var h='<a class="crumb" href="#matriz">← Matriz do edital</a><div class="kick">'+esc(o.d.nome)+' · tópico '+o.n+' de '+T.length+'</div><h1 class="ttl">'+esc(o.t.t)+'</h1>';
  h+=drawer(key+'-r','Regras essenciais','<ul class="rules">'+o.t.r.map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul><p class="note">Escrito por IA a partir do edital. Confira artigos, penas e prazos no texto oficial.</p>',true);
  h+=drawer(key+'-p','Pegadinhas · '+o.t.p.length,'<ul class="pit">'+o.t.p.map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul>',true);
  if(o.t.nc)h+=drawer(key+'-n','Não confunda · '+o.t.nc.length,ncBody(o.t.nc),true);
  var qs='<p class="cuthint">Use ✂ ao lado de uma alternativa para riscar as que você eliminou. Isso só ajuda na leitura: não conta como resposta.</p>';curQ(o).forEach(function(q){var r=S.ans[q.id];qs+=qHTML(q,q.id,r&&r.ch!==undefined?r.ch:undefined,'ans')});
  if(ta.a&&ta.a>=curQ(o).length){
    var wr=[];curQ(o).forEach(function(q,j){var r=S.ans[q.id];if(r&&!r.ok)wr.push([q.id,j+1])});
    var pc=pct(ta.c,ta.a),cls=pc>=80?'hi':(pc<60?'lo':''),msg=pc>=80?'Bom resultado. Se as regras estão firmes, marque o tópico como revisado na barra abaixo.':(pc>=60?'Quase lá. Releia as pegadinhas e refaça as que errou antes de marcar como revisado.':'Volte às regras e às pegadinhas antes de marcar como revisado. Se marcar assim mesmo, a próxima revisão é antecipada para amanhã.');
    qs+='<div class="sum '+cls+'" role="status"><b class="n">'+ta.c+' de '+ta.a+' · '+pc+'%</b><p>'+msg+'</p>'+(wr.length?'<p>Erradas: '+wr.map(function(w){return '<button type="button" class="lnk" data-act="goq" data-qid="'+w[0]+'">questão '+w[1]+'</button>'}).join(', ')+'.</p>':'')+'</div>';
  }
  qs+='<div class="row"><span class="score">'+(ta.a?ta.c+' de '+ta.a+' certa'+(ta.a===1?'':'s'):'Nenhuma respondida')+'</span>'+(ta.a?'<button class="btn flat" data-act="redo" data-key="'+key+'">'+(o.sets.length>1?'Trocar por outras 5 questões':'Refazer as questões')+'</button>':'')+'</div>';
  h+=drawer(key+'-q','Fixação · '+ta.a+' de '+curQ(o).length+' respondidas',qs,true);
  var rev=t.rev||0;
  h+='<div class="rev">';
  if(rev&&!du)h+='<p><b>Revisado em '+br(t.last)+'.</b> Próxima revisão em '+br(t.due)+(t.fast?', antecipada porque o acerto nas questões ficou abaixo de 60%':'')+'.</p><button class="btn flat" data-act="unrev" data-key="'+key+'">Desmarcar</button>';
  else if(rev&&du)h+='<p><b>Revisão vencida desde '+br(t.due)+'.</b> Releia as regras, refaça as questões e conclua a revisão na barra abaixo.</p>';
  else h+='<p>Terminou de estudar este tópico? Marcar como revisado (na barra abaixo) agenda a próxima revisão para amanhã.</p>';
  h+='</div>';
  var pv=T[o.n-2],nx=T[o.n];
  h+='<div class="pager">'+(pv?'<a class="btn flat" href="#t-'+pv.key+'">← '+pad(pv.n)+'</a>':'<span></span>')+(nx&&!(rev&&!du)?'<a class="btn" href="#t-'+nx.key+'">Próximo tópico '+pad(nx.n)+' →</a>':'')+'</div><div class="spacer"></div>';
  var tot=curQ(o).length;
  h+='<div class="dock" role="region" aria-label="Progresso do tópico"><div class="dk"><div class="dkt"><b>'+ta.a+'/'+tot+'</b> respondidas'+(ta.a?' · '+ta.c+' certa'+(ta.c===1?'':'s'):'')+'<div class="prog" aria-hidden="true"><i style="width:'+pct(ta.a,tot)+'%"></i></div></div>';
  if(rev&&!du)h+=(nx?'<a class="btn pri" href="#t-'+nx.key+'">Próximo tópico →</a>':'<a class="btn pri" href="#matriz">Voltar à Matriz</a>');
  else h+='<button class="btn pri" data-act="rev" data-key="'+key+'">'+(du?'Concluir revisão':'Marcar revisado')+'</button>';
  h+='</div></div>';
  return h;
}
function poolFor(scope){
  var qs=[];
  T.forEach(function(o){
    var okScope=scope==='all'||scope==='due'&&isDue(o.key)||scope==='t:'+o.key||scope==='g1'&&o.d.grupo==='Conhecimentos gerais'||scope==='g2'&&o.d.grupo==='Conhecimentos específicos'||scope===o.d.id;
    allQ(o).forEach(function(q){if(scope==='err'){if(S.err[q.id])qs.push({q:q,o:o})}else if(scope==='flag'){if(S.flag[q.id])qs.push({q:q,o:o})}else if(okScope)qs.push({q:q,o:o})});
  });
  return qs;
}
function restoreRun(){
  var r=S.run;if(!r||!r.qs||!r.qs.length)return false;
  var qs=[];for(var k=0;k<r.qs.length;k++){var it=r.qs[k],m=QMAP[it.id];if(!m)return false;
    var q=m.q;qs.push({q:{id:q.id,q:q.q,e:q.e,a:it.ord.map(function(x){return q.a[x]}),c:it.ord.indexOf(q.c)},o:m.o,ord:it.ord,ch:it.ch===null||it.ch===undefined?undefined:it.ch})}
  SIM={i:r.i,done:false,qs:qs,t0:r.t0};return true}
function saveRun(){
  if(!SIM||SIM.done){S.run=null;return}
  S.run={i:SIM.i,t0:SIM.t0,qs:SIM.qs.map(function(c){return {id:c.q.id,ord:c.ord,ch:c.ch===undefined?null:c.ch}})};save()}
function fmtT(ms){var s=Math.round(ms/1000),m=Math.floor(s/60);return m+'min '+pad(s%60)+'s'}
function vSim(){
  if(SIM&&SIM.done)return vSimResult();
  if(SIM)return vSimRun();
  if(S.run&&restoreRun())return vSimRun();
  var tt=totals();
  var h='<h1 class="ttl">Simulado</h1><section class="panel"><h2>Montar prova</h2>';
  h+='<label class="f">Conteúdo<select id="cfgScope">';
  var opts=[['all','Todas as disciplinas'],['g1','Conhecimentos gerais'],['g2','Conhecimentos específicos']].concat(DISC.map(function(d){return [d.id,d.nome]}));
  if(tt.err)opts.push(['err','Só o meu caderno de erros ('+tt.err+')']);
  var nflag=Object.keys(S.flag||{}).filter(function(k){return QMAP[k]&&S.flag[k]}).length;
  if(nflag)opts.push(['flag','Só as questões marcadas para rever ('+nflag+')']);
  if(tt.due)opts.push(['due','Só tópicos com revisão vencida ('+tt.due+')']);
  opts.forEach(function(p){h+='<option value="'+p[0]+'"'+(CFG.scope===p[0]?' selected':'')+'>'+esc(p[1])+'</option>'});
  DISC.forEach(function(d){h+='<optgroup label="Tópico a tópico · '+esc(d.curto)+'">';T.filter(function(o){return o.d===d}).forEach(function(o){var v='t:'+o.key;h+='<option value="'+v+'"'+(CFG.scope===v?' selected':'')+'>'+pad(o.n)+' · '+esc(o.t.t.length>60?o.t.t.slice(0,58)+'…':o.t.t)+'</option>'});h+='</optgroup>'});
  h+='</select></label><label class="f">Número de questões<select id="cfgN">';
  [5,10,20,30,50].forEach(function(n){h+='<option value="'+n+'"'+(CFG.n===n?' selected':'')+'>'+n+'</option>'});
  h+='</select></label>';
  var pool=poolFor(CFG.scope).length;
  h+='<p class="muted">'+pool+' questões disponíveis nesse conteúdo. Ordem e alternativas são embaralhadas a cada prova.</p><button class="btn pri" data-act="simstart"'+(pool?'':' disabled')+'>Começar simulado</button></section>';
  var last=S.sims.slice(-5).reverse();
  if(last.length){h+='<section class="panel"><h2>Últimos simulados</h2><div class="tw"><table><thead><tr><th>Data</th><th>Acertos</th><th>%</th></tr></thead><tbody>';
    last.forEach(function(s){h+='<tr><td>'+br(s.date)+'</td><td>'+s.ok+' de '+s.total+'</td><td>'+pct(s.ok,s.total)+'%</td></tr>'});
    h+='</tbody></table></div></section>'}
  return h;
}
function vSimRun(){
  var c=SIM.qs[SIM.i],n=SIM.qs.length;
  var h='<div class="kick">Simulado · '+esc(c.o.d.nome)+'</div><h1 class="ttl">Questão '+(SIM.i+1)+' de '+n+'</h1><div class="prog" aria-hidden="true"><i style="width:'+Math.round(100*(SIM.i+(c.ch!==undefined?1:0))/n)+'%"></i></div>';
  h+=qHTML(c.q,c.q.id,c.ch,'sans');
  h+='<div class="row">'+(c.ch!==undefined?'<button class="btn pri" data-act="simnext">'+(SIM.i+1===n?'Ver resultado':'Próxima questão')+'</button>':'')+'<button class="btn flat" data-act="simquit">Abandonar</button></div>'+(SIM.ask?'<div class="panel" role="alert" style="margin-top:16px"><p>Abandonar o simulado? As respostas desta prova serão descartadas.</p><div class="row"><button class="btn" data-act="simdrop">Sim, abandonar</button><button class="btn pri" data-act="simkeep">Continuar a prova</button></div></div>':'')+(c.ch===undefined?'<p class="cuthint">Use ✂ para riscar as alternativas eliminadas.</p><p class="kbd">Atalho: tecle A, B, C ou D para responder; Shift + letra corta a alternativa.</p>':'');
  return h;
}
function vSimResult(){
  var ok=SIM.qs.filter(function(c){return c.ch===c.q.c}).length,n=SIM.qs.length,by={};
  SIM.qs.forEach(function(c){var b=by[c.o.d.id]||(by[c.o.d.id]=[0,0]);b[1]++;if(c.ch===c.q.c)b[0]++});
  var h='<h1 class="ttl">Resultado</h1><section class="panel"><div class="big">'+ok+'/'+n+'</div><p class="muted">'+pct(ok,n)+'% de acerto'+(SIM.ms?' em '+fmtT(SIM.ms):'')+'.</p><h2>Por disciplina</h2>';
  DISC.forEach(function(d){var b=by[d.id];if(b)h+='<div class="drow"><span>'+esc(d.curto)+'</span><span class="bar"><i style="width:'+pct(b[0],b[1])+'%"></i></span><span>'+b[0]+'/'+b[1]+'</span></div>'});
  h+='</section><div class="row"><button class="btn pri" data-act="simagain">Novo simulado</button><a class="btn" href="#erros">Ver caderno de erros</a></div>';
  var rv='';SIM.qs.forEach(function(c,k){rv+='<div class="kick" style="margin-bottom:6px">'+(k+1)+'. '+esc(c.o.d.curto)+' · '+(c.ch===c.q.c?'acertou':'errou')+'</div>'+qHTML(c.q,'r'+k,c.ch,'noop')});
  h+='<div style="margin-top:22px">'+drawer('simrev','Revisar as '+n+' questões',rv,false)+'</div>';
  return h;
}
function vErros(){
  var h='<h1 class="ttl">Caderno de erros</h1><p class="muted">Aqui ficam as questões que você errou e as que marcou para rever. Para sair da lista de erros, acerte a questão em dois dias diferentes. As alternativas são embaralhadas a cada vez que você abre esta tela, para você não decorar a posição do gabarito.</p>';
  if(!ERRLIST.length&&!FLAGLIST.length)return h+'<div class="empty">Nada guardado ainda. Erre uma questão, ou toque em “Marcar para rever” numa questão, e ela aparece aqui.</div>';
  if(ERRLIST.length)h+='<h2 class="grp" style="margin-top:22px">Erros ('+ERRLIST.length+')</h2>';
  var lastD='';
  ERRLIST.forEach(function(id){
    var m=QMAP[id];if(!m)return;
    if(m.o.d.nome!==lastD){lastD=m.o.d.nome;h+='<h2 class="grp">'+esc(lastD)+'</h2>'}
    h+='<div class="kick" style="margin-bottom:6px"><a href="#t-'+m.o.key+'">Tópico '+pad(m.o.n)+': '+esc(m.o.t.t)+'</a>'+(S.fix[id]&&S.err[id]?' · acerto confirmado em '+br(S.fix[id])+'; acerte de novo em outro dia para sair do caderno':'')+'</div>'+qHTML(shufView(id),id,TMP[id],'eans');
  });
  if(FLAGLIST.length){
    h+='<h2 class="grp" style="margin-top:34px">Marcadas para rever ('+FLAGLIST.length+')</h2>';
    FLAGLIST.forEach(function(id){var m=QMAP[id];if(!m)return;
      h+='<div class="kick" style="margin-bottom:6px"><a href="#t-'+m.o.key+'">Tópico '+pad(m.o.n)+': '+esc(m.o.t.t)+'</a></div>'+qHTML(shufView(id),id,TMP[id],'fans')});
  }
  return h;
}
var IMP=null,IMPBAD=0,IMPMSG='';
var BUILD=window.__BUILD||{id:'local',at:'—'};
var CANUPD=!(window.claude&&window.claude.use)&&/^https?:$/.test(location.protocol),UPDMSG='',UPDNEW=null,UPDLAST=0;
function dlFile(name,text){
  if(DL){try{DL.save({filename:name,data:text}).catch(function(){});return}catch(e){}}
  try{var bl=new Blob([text],{type:'application/json'}),u=URL.createObjectURL(bl),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){a.remove();URL.revokeObjectURL(u)},800)}catch(e){}
}
function updBar(){
  var el=document.getElementById('upd');if(!el)return;
  if(UPDNEW){el.hidden=false;el.innerHTML='<span>Há uma versão nova do app.</span> <button type="button" class="btn pri" data-act="upd-go">Atualizar agora</button>'}
  else{el.hidden=true;el.innerHTML=''}
}
function checkUpdate(manual){
  if(!CANUPD)return;
  var now=Date.now();if(!manual&&now-UPDLAST<60000)return;UPDLAST=now;
  if(manual){UPDMSG='Verificando…';var m0=document.getElementById('updmsg');if(m0)m0.textContent=UPDMSG}
  fetch('version.json?t='+now,{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){
    if(j&&j.id&&j.id!==BUILD.id){UPDNEW=j;UPDMSG='Há uma versão nova ('+j.at+').'}
    else{UPDNEW=null;UPDMSG='Você está na versão mais recente.'}
    updBar();var m=document.getElementById('updmsg');if(m)m.textContent=UPDMSG;
  }).catch(function(){if(manual){UPDMSG='Não consegui verificar agora. Confira a conexão.';var m=document.getElementById('updmsg');if(m)m.textContent=UPDMSG}});
}
function applyUpdate(){
  save();
  var u=location.pathname+'?v='+encodeURIComponent((UPDNEW&&UPDNEW.id)||Date.now())+(location.hash||'');
  location.replace(u);
}

/* ---------- Cópias de segurança automáticas ----------
   Antes de qualquer ação que substitui o progresso (importar arquivo, zerar, usar o da nuvem, restaurar) o app guarda
   uma cópia do que existia. Ficam até 6 neste aparelho; as de sincronização são limitadas a 1 a cada 6 horas. */
var SNAPK='matriz-mucambo-v1-snap';
function snapList(){
  try{var a=JSON.parse(localStorage.getItem(SNAPK)||'[]');return Array.isArray(a)?a.filter(function(x){return x&&x.t&&x.s&&typeof x.s.top==='object'&&x.s.top}):[]}catch(e){return []}
}
function snap(why,auto){
  if(!hasData(S))return;
  var l=snapList(),now=Date.now();
  if(auto&&l.some(function(x){return x.auto&&now-x.t<21600000}))return;
  l.unshift({t:now,why:why,auto:!!auto,s:S});
  while(l.length>6){var k=-1;for(var i=l.length-1;i>=0;i--){if(l[i].auto){k=i;break}}l.splice(k>=0?k:l.length-1,1)}
  try{localStorage.setItem(SNAPK,JSON.stringify(l))}catch(e){try{localStorage.setItem(SNAPK,JSON.stringify(l.slice(0,2)))}catch(e2){}}
}
function snapPanel(){
  var l=snapList();if(!l.length)return '';
  var h='<section class="panel"><h2>Cópias de segurança automáticas</h2><p class="muted">O app guarda neste aparelho uma cópia do progresso antes de importar, zerar ou trocar pelo da nuvem. Restaurar também guarda uma cópia do que existia agora, então dá para desfazer.</p><div class="tw"><table><thead><tr><th>Quando</th><th>Motivo</th><th>Conteúdo</th><th></th></tr></thead><tbody>';
  l.forEach(function(x,i){
    var a=Object.keys(x.s.ans||{}).length;
    h+='<tr><td>'+esc(new Date(x.t).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}))+'</td><td>'+esc(x.why||'')+'</td><td>'+nRev(x.s)+' revisados · '+a+' respostas</td><td><button class="btn flat" data-act="snaprest" data-key="'+i+'" aria-label="Restaurar a cópia de '+esc(new Date(x.t).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}))+'">Restaurar</button></td></tr>';
  });
  return h+'</tbody></table></div></section>';
}
function bkNote(){
  if(!hasData(S))return '';
  if(!S.bk)return '<p class="muted" style="margin:10px 0 0">Você ainda não baixou um arquivo de segurança. Baixe de vez em quando: é a cópia que fica fora do navegador.</p>';
  var d=Math.floor((Date.now()-S.bk)/86400000);
  return '<p class="muted" style="margin:10px 0 0">Último arquivo baixado em '+new Date(S.bk).toLocaleDateString('pt-BR')+(d>=14?' (há '+d+' dias). Vale baixar outro.':'.')+'</p>';
}

/* ---------- Sincronização entre aparelhos (Gist secreto do GitHub) ---------- */
var SKEY='matriz-mucambo-sync',SYNC={token:'',gist:'',last:0},SYNCMSG='',SYNCASK=null,SYNCBUSY=false,SYNCDIRTY=false,SPT=null,SYNCPULL=0;
var GDESC='Rota da Aprovação — progresso',GFILE='progresso.json';
try{var sraw=localStorage.getItem(SKEY);if(sraw)SYNC=Object.assign(SYNC,JSON.parse(sraw))}catch(e){}
var CANSYNC=CANUPD;
function syncStore(){try{localStorage.setItem(SKEY,JSON.stringify(SYNC))}catch(e){}}
function syncOn(){return !!(CANSYNC&&SYNC.token&&SYNC.gist&&!SYNCASK)}
function hasData(o){return !!(o&&(Object.keys(o.top||{}).length||Object.keys(o.ans||{}).length))}
function nRev(o){return Object.keys((o&&o.top)||{}).filter(function(k){return o.top[k]&&o.top[k].rev}).length}
function gh(path,opt){
  opt=opt||{};var h={'Accept':'application/vnd.github+json','Authorization':'Bearer '+(opt.token||SYNC.token)};
  if(opt.body)h['Content-Type']='application/json';
  return fetch('https://api.github.com'+path,{method:opt.method||'GET',headers:h,body:opt.body,cache:'no-store',keepalive:!!opt.keep}).then(function(r){
    if(!r.ok){var e=new Error('http');e.status=r.status;throw e}return r.json()});
}
function parseRemote(g){
  var f=g&&g.files&&g.files[GFILE];if(!f||!f.content)return null;
  var o=null,c=null;try{o=JSON.parse(f.content);c=cleanState(o)}catch(e){}
  /* dado inválido na nuvem: nem aplica nem sobrescreve */
  if(!c||c.bad||!isObj(o.top)){var er=new Error('invalid');er.invalid=true;throw er}
  return c.s;
}
function syncMsg(m){SYNCMSG=m;if(route().v==='dados')render()}
function syncErr(e){
  if(e&&e.invalid)return 'O progresso guardado na nuvem está com dados inválidos. Não apliquei nem sobrescrevi nada. Para voltar a sincronizar, apague em gist.github.com o arquivo “'+GDESC+'” e conecte de novo.';
  if(e&&(e.status===401||e.status===403)){return 'A chave não funcionou. Confira se ela tem a permissão "gist" e não expirou.'}
  if(e&&e.status===404)return 'O arquivo de sincronização não foi encontrado. Desconecte e conecte de novo.';
  return 'Sem conexão com o GitHub agora. O progresso continua salvo neste aparelho e sincroniza depois.';
}
function adopt(rem,nosnap){
  if(!nosnap)snap('antes de receber da nuvem',true);
  var th=S.theme;S=cleanState(rem).s;if(th)S.theme=th;else delete S.theme;
  try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}
  SYNC.last=Date.now();syncStore();render();
}
function findGist(tok,page){
  return gh('/gists?per_page=100&page='+page,{token:tok}).then(function(list){
    for(var i=0;i<list.length;i++){if(list[i].description===GDESC&&list[i].files&&list[i].files[GFILE])return list[i]}
    if(list.length===100&&page<5)return findGist(tok,page+1);
    return null;
  });
}
function syncConnect(tok){
  tok=(tok||'').trim();
  if(!tok){syncMsg('Cole a chave primeiro.');return}
  if(SYNCBUSY)return;SYNCBUSY=true;syncMsg('Conectando…');
  findGist(tok,1).then(function(g){
    if(!g){
      return gh('/gists',{token:tok,method:'POST',body:JSON.stringify({description:GDESC,public:false,files:{'progresso.json':{content:JSON.stringify(S)}}})}).then(function(c){
        SYNC={token:tok,gist:c.id,last:Date.now()};syncStore();writeBase(c.id,copy(S));SYNCMSG='Conectado. Este aparelho enviou o progresso para a nuvem.';
      });
    }
    return gh('/gists/'+g.id,{token:tok}).then(function(full){
      var rem=parseRemote(full);
      if(rem&&hasData(rem)&&hasData(S)&&rem.at!==S.at){SYNCASK={rem:rem,gid:g.id,tok:tok};SYNCMSG='';return}
      SYNC={token:tok,gist:g.id,last:Date.now()};syncStore();dropBase();
      if(rem&&hasData(rem)&&!hasData(S)){adopt(rem);writeBase(g.id,rem);SYNCMSG='Conectado. O progresso da nuvem foi carregado.'}
      else{SYNCMSG='Conectado.';SYNCBUSY=false;return syncPush(true)}
    });
  }).catch(function(e){SYNC.token='';SYNC.gist='';SYNCMSG=syncErr(e)}).then(function(){SYNCBUSY=false;if(route().v==='dados')render()});
}
function syncAsk(use){
  var a=SYNCASK;if(!a)return;SYNCASK=null;
  SYNC={token:a.tok,gist:a.gid,last:Date.now()};syncStore();
  writeBase(a.gid,a.rem);
  if(use==='cloud'){snap('antes de usar o progresso da nuvem');adopt(a.rem,true);SYNCMSG='Pronto. Este aparelho agora usa o progresso da nuvem.'}
  else{S.at=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}SYNCMSG='Pronto. A nuvem agora usa o progresso deste aparelho.';syncPush(true)}
  if(route().v==='dados')render();
}
function schedulePush(){clearTimeout(SPT);SPT=setTimeout(function(){syncPush(false)},2500)}
/* uma rodada: lê a nuvem, junta com o que há aqui e envia só se a nuvem precisar */
function syncRound(manual){
  var id=SYNC.gist;
  return gh('/gists/'+id).then(function(full){
    var rem=parseRemote(full),m=rem?mergeState(readBase(id),S,rem):S,got=false;
    if(!same(m,S)){adopt(m);got=true}
    if(rem&&same(S,rem)){
      writeBase(id,rem);SYNC.last=Date.now();syncStore();
      if(manual)SYNCMSG=got?'Sincronizado. Carreguei o progresso mais novo da nuvem.':'Sincronizado. Tudo igual na nuvem.';
      return;
    }
    S.at=Math.max(Date.now(),(rem&&rem.at||0)+1);
    try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}
    var sent=copy(S);
    return gh('/gists/'+id,{method:'PATCH',keep:true,body:JSON.stringify({files:{'progresso.json':{content:JSON.stringify(sent)}}})}).then(function(){writeBase(id,sent);SYNC.last=Date.now();syncStore();if(manual)SYNCMSG='Sincronizado.'});
  });
}
function syncPush(manual){
  clearTimeout(SPT);SPT=null;
  if(!syncOn())return Promise.resolve();
  if(SYNCBUSY){SYNCDIRTY=true;return Promise.resolve()}
  SYNCBUSY=true;
  return syncRound(manual).catch(function(e){SYNCMSG=syncErr(e);if(e&&e.status===404){SYNC.gist='';syncStore()}}).then(function(){
    SYNCBUSY=false;
    if(SYNCDIRTY){SYNCDIRTY=false;schedulePush()}
    if(route().v==='dados')render();
  });
}
function syncPull(manual){
  if(!syncOn())return;
  var now=Date.now();if(!manual&&now-SYNCPULL<30000)return;SYNCPULL=now;
  if(SPT){return syncPush(manual)}
  if(SYNCBUSY)return;SYNCBUSY=true;if(manual)syncMsg('Sincronizando…');
  syncRound(manual).catch(function(e){SYNCMSG=syncErr(e);if(e&&e.status===404){SYNC.gist='';syncStore()}}).then(function(){SYNCBUSY=false;if(route().v==='dados')render()});
}
function syncOff(){clearTimeout(SPT);SPT=null;SYNC={token:'',gist:'',last:0};SYNCASK=null;dropBase();syncStore();SYNCMSG='Desconectado. O progresso continua salvo neste aparelho.';render()}
function syncPanel(){
  if(!CANSYNC)return '';
  var h='<section class="panel"><h2>Estudar em vários aparelhos</h2>';
  if(SYNCASK){
    h+='<p class="muted" role="status">Este aparelho e a nuvem têm progresso diferente. Qual deles você quer manter?</p><div class="row"><button class="btn pri" data-act="sync-cloud">Usar o da nuvem ('+nRev(SYNCASK.rem)+' tópicos revisados)</button><button class="btn" data-act="sync-local">Usar o deste aparelho ('+nRev(S)+')</button></div>';
  }else if(SYNC.token&&SYNC.gist){
    h+='<p class="muted">Conectado. O progresso sobe sozinho depois de cada resposta e desce quando você abre o app em outro aparelho.'+(SYNC.last?' Última sincronização: '+new Date(SYNC.last).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+'.':'')+'</p>';
    h+='<div class="row"><button class="btn" data-act="sync-now">Sincronizar agora</button><button class="btn flat" data-act="sync-off">Desconectar</button></div>';
    h+='<p class="muted" style="margin:10px 0 0">Zerar o progresso em um aparelho zera nos outros.</p>';
  }else{
    h+='<p class="muted">Para o progresso acompanhar você no celular e no computador, conecte este aparelho ao seu GitHub. É uma vez em cada aparelho.</p>';
    h+='<ol class="muted" style="margin:0 0 12px;padding-left:20px"><li><a class="lnk" href="https://github.com/settings/tokens/new?scopes=gist&description=Rota%20da%20Aprova%C3%A7%C3%A3o" target="_blank" rel="noopener">Criar a chave no GitHub</a> (só a permissão <b>gist</b> fica marcada; em validade, escolha <b>No expiration</b>).</li><li>Toque em <b>Generate token</b> e copie a chave (começa com <b>ghp_</b>).</li><li>Cole abaixo e toque em Conectar. Nos outros aparelhos, use a mesma chave.</li></ol>';
    h+='<label class="f" for="syncTok">Chave do GitHub<input type="password" id="syncTok" class="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="ghp_…"></label>';
    h+='<div class="row"><button class="btn pri" data-act="sync-connect">Conectar</button></div>';
  }
  if(SYNCMSG)h+='<p class="muted" id="syncmsg" role="status" style="margin:10px 0 0">'+esc(SYNCMSG)+'</p>';
  return h+'</section>';
}
function vDados(){
  var tt=totals();
  var h='<h1 class="ttl">Dados</h1><section class="panel"><h2>Por disciplina</h2><div class="tw"><table class="dt"><thead><tr><th>Disciplina</th><th>Tópicos revisados</th><th>Acerto</th></tr></thead><tbody>';
  DISC.forEach(function(d){
    var os=T.filter(function(o){return o.d===d}),rv=os.filter(function(o){return status(o)>=2}).length,a=0,c=0;
    os.forEach(function(o){var x=topicAns(o);a+=x.a;c+=x.c});
    h+='<tr><td>'+esc(d.curto)+'</td><td><div class="mini"><span class="bar" aria-hidden="true"><i style="width:'+pct(rv,os.length)+'%"></i></span><b>'+rv+'/'+os.length+'</b></div></td><td><b>'+(a?pct(c,a)+'%':'—')+'</b>'+(a?' <small class="muted">'+c+'/'+a+'</small>':'')+'</td></tr>';
  });
  h+='</tbody></table></div></section><section class="panel"><h2>Próximas revisões</h2>';
  var dl=T.filter(function(o){return S.top[o.key]&&S.top[o.key].due}).sort(function(x,y){return S.top[x.key].due<S.top[y.key].due?-1:1}).slice(0,10);
  if(!dl.length)h+='<p class="muted">Nada agendado. Marque tópicos como revisados para criar a agenda (1, 3, 7, 14 e 30 dias).</p>';
  else{h+='<div class="tw"><table><thead><tr><th>Quando</th><th>Tópico</th></tr></thead><tbody>';dl.forEach(function(o){h+='<tr><td>'+br(S.top[o.key].due)+(isDue(o.key)?' (vencida)':'')+'</td><td><a href="#t-'+o.key+'">'+pad(o.n)+' · '+esc(o.t.t)+'</a></td></tr>'});h+='</tbody></table></div>'}
  h+='</section><section class="panel"><h2>Seu progresso</h2><p class="muted">'+(storeMode==='cloud'?'Salvo na sua conta do Claude, disponível em qualquer dispositivo.':'Salvo neste navegador. Se abrir em outro dispositivo, o progresso não acompanha.')+'</p>';
  if(CLOUDBAD)h+='<p class="muted" role="alert">A cópia salva na sua conta do Claude está com dados inválidos. Ela não foi aplicada nem sobrescrita.</p>';
  if(badOriginal()!==null)h+='<p class="muted" role="alert">Parte do progresso salvo neste aparelho estava danificada e foi ignorada. O original ficou guardado.</p><div class="row" style="margin-bottom:16px"><button class="btn" data-act="bad-export">Baixar o original</button><button class="btn flat" data-act="bad-drop">Apagar o original</button></div>';
  h+='<div class="row">';
  h+='<button class="btn" data-act="export">Baixar progresso (JSON)</button><button class="btn" data-act="import">Importar progresso</button><input type="file" id="impFile" accept="application/json,.json" hidden>';
  if(IMP){var ik=Object.keys(IMP.top||{}).filter(function(k){return IMP.top[k]&&IMP.top[k].rev}).length;h+='</div><div class="row"><p class="muted" role="status" style="margin:6px 0 0">Arquivo lido: '+ik+' tópicos revisados. Isso substitui o progresso atual.'+(IMPBAD?' O arquivo tem itens inválidos ('+IMPBAD+'), que serão ignorados.':'')+'</p></div><div class="row"><button class="btn pri" data-act="import2">Substituir pelo arquivo</button><button class="btn flat" data-act="importno">Cancelar</button>'}
  else if(IMPMSG)h+='</div><div class="row"><p class="muted" role="status" style="margin:6px 0 0">'+esc(IMPMSG)+'</p>';
  if(!CONFIRM)h+='<button class="btn flat" data-act="reset">Zerar progresso</button>';
  else h+='<button class="btn" style="border-color:var(--bad);color:var(--bad)" data-act="reset2">Confirmar: apagar tudo</button><button class="btn flat" data-act="resetno">Cancelar</button>';
  h+='</div>'+bkNote()+'</section>'+snapPanel();
  h+=syncPanel();
  h+='<section class="panel"><h2>Versão do app</h2><p class="muted">Versão '+esc(BUILD.id)+' de '+esc(BUILD.at)+'.'+(CANUPD?'':' A atualização automática vale quando o app é aberto pelo link do repositório.')+'</p>';
  if(CANUPD)h+='<div class="row"><button class="btn" data-act="upd-check">Verificar atualização</button></div><p class="muted" id="updmsg" role="status" style="margin:8px 0 0">'+esc(UPDMSG)+'</p>';
  h+='</section>';
  return h;
}

var CURR=null,ROUTES=/^#(matriz|plano|simulado|erros|dados|t-.+)$/;
function route(){var r=(CURR!==null?CURR:(location.hash||'#matriz')).slice(1)||'matriz';if(r.indexOf('t-')===0)return {v:'topic',k:r.slice(2)};return {v:r}}
function render(){
  applyTheme();if(READY)ensurePlan();
  var r=route(),v=r.v,h;
  if(v==='topic')h=vTopic(r.k);else if(v==='simulado')h=vSim();else if(v==='erros')h=vErros();else if(v==='dados')h=vDados();else if(v==='plano')h=vPlano();else{v='matriz';h=vMatriz()}
  var y=window.scrollY;
  document.getElementById('app').innerHTML=(v==='matriz'?h:'<div class="read">'+h+'</div>');
  if(v==='matriz')applyFilter();
  var pe=document.getElementById('pend');if(pe)pe.textContent=PEND?dshort(PEND):'—';
  var tt=totals(),pc=planCalc(),nlate=pc.phase==='past'?0:pc.late.length;
  var items=[['matriz','Matriz'],['plano','Plano'],['simulado','Simulado'],['erros','Erros'],['dados','Dados']];
  document.getElementById('nav').innerHTML=items.map(function(p){
    var cur=(v===p[0]||(v==='topic'&&p[0]==='matriz'));
    return '<a href="#'+p[0]+'"'+(cur?' aria-current="page"':'')+'>'+p[1]+(p[0]==='erros'&&tt.err?'<span class="pill" aria-label="'+tt.err+' erros">'+tt.err+'</span>':'')+(p[0]==='plano'&&nlate?'<span class="pill" aria-label="'+nlate+' tópicos atrasados">'+nlate+'</span>':'')+'</a>';
  }).join('');
  if(CANUPD){document.title=(nlate?'('+nlate+') ':'')+'Rota da Aprovação';try{if(nlate&&navigator.setAppBadge)navigator.setAppBadge(nlate);else if(navigator.clearAppBadge)navigator.clearAppBadge()}catch(e){}}
  window.scrollTo(0,y);
}
function onRoute(){
  var r=route();
  TMP={};CONFIRM=false;PLANMSG='';if(r.v==='erros')SHUF={};if(r.v!=='plano')ADJ=false;
  if(r.v==='erros'){ERRLIST=Object.keys(S.err).filter(function(k){return QMAP[k]}).sort(function(a,b){return QMAP[a].o.n-QMAP[b].o.n});
    FLAGLIST=Object.keys(S.flag||{}).filter(function(k){return QMAP[k]&&S.flag[k]&&!S.err[k]}).sort(function(a,b){return QMAP[a].o.n-QMAP[b].o.n})}
  if(r.v!=='simulado'&&SIM&&SIM.done)SIM=null;
  render();window.scrollTo(0,0);
  var m=document.getElementById('main');if(m)m.focus({preventScroll:true});
}
function go(h){CURR=h;try{if(location.hash!==h)location.hash=h}catch(err){}onRoute()}
window.addEventListener('hashchange',function(){var h=location.hash||'#matriz';if(CURR===h)return;CURR=h;onRoute()});
document.addEventListener('toggle',function(e){var d=e.target;if(d&&d.classList&&(d.classList.contains('dr')||d.classList.contains('dd'))){if(d.classList.contains('dd')&&filtActive())return;OPEN[d.getAttribute('data-id')]=d.open}},true);
document.addEventListener('change',function(e){
  if(e.target.id==='impFile'){
    var f=e.target.files&&e.target.files[0];if(!f)return;
    var rd=new FileReader();
    rd.onload=function(){try{var o=JSON.parse(rd.result);if(!isObj(o)||!isObj(o.top))throw 0;var cl=cleanState(o);IMP=cl.s;IMPBAD=cl.bad;IMPMSG=''}catch(err){IMP=null;IMPMSG='Esse arquivo não é um progresso válido do Matriz Mucambo.'}render()};
    rd.onerror=function(){IMP=null;IMPMSG='Não consegui ler o arquivo.';render()};
    rd.readAsText(f);return;
  }
  if(e.target.id==='cfgScope'){CFG.scope=e.target.value;render()}
  if(e.target.id==='cfgN'){CFG.n=parseInt(e.target.value,10)}
  if(e.target.id==='planDate')planDateCommit(e.target.value,true);
  if(e.target.id==='planGoal'){S.plan=Object.assign({},S.plan,{goal:parseInt(e.target.value,10)});planBuild();save();render();var pg0=document.getElementById('planGoal');if(pg0)pg0.focus({preventScroll:true})}
});
var PDT=null;
function planDateCommit(v,now){
  clearTimeout(PDT);
  var el=document.getElementById('planDate');
  var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');
  if(v&&(!m||+m[1]<new Date().getFullYear()||+m[1]>2100))return; /* data incompleta ou ano ainda sendo digitado */
  if((v||'')===(S.plan&&S.plan.date||''))return;
  var run=function(){
    var cur=document.getElementById('planDate'),had=cur&&document.activeElement===cur;
    S.plan=Object.assign({},S.plan,{date:v||''});planBuild();save();render();
    if(had){var n=document.getElementById('planDate');if(n)try{n.focus({preventScroll:true})}catch(err){}}
  };
  if(now&&el&&document.activeElement!==el)run();else PDT=setTimeout(run,now?900:1100);
}
document.addEventListener('input',function(e){if(e.target.id==='fq'){FILT.q=e.target.value;applyFilter()}if(e.target.id==='planDate')planDateCommit(e.target.value,false)});
document.addEventListener('focusout',function(e){if(e.target.id==='planDate'){clearTimeout(PDT);planDateCommit(e.target.value,true)}});
document.addEventListener('keydown',function(e){
  if(e.ctrlKey||e.metaKey||e.altKey)return;var t=e.target&&e.target.tagName;if(t==='INPUT'||t==='SELECT'||t==='TEXTAREA')return;
  if(route().v!=='simulado'||!SIM||SIM.done)return;
  var k=e.key.toLowerCase(),i='abcd'.indexOf(k);if(i<0&&k>='1'&&k<='4')i=parseInt(k,10)-1;if(i<0)return;
  if(e.shiftKey){var cb=document.querySelector('.cutb[data-i="'+i+'"]');if(cb){e.preventDefault();cb.click()}return}
  var b=document.querySelector('.opt[data-i="'+i+'"]');if(b&&b.getAttribute('aria-disabled')!=='true'){e.preventDefault();b.click()}
});
function focusExp(id){var e=document.querySelector('#q-'+id+' .exp');if(e)e.focus({preventScroll:true})}
function recordWrong(id){S.err[id]=(S.err[id]||0)+1;delete S.fix[id]} /* errar de novo zera o acerto confirmado */
document.addEventListener('click',function(e){
  var an=e.target.closest&&e.target.closest('a[href^="#"]');
  if(an&&!an.hasAttribute('data-act')&&e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&ROUTES.test(an.getAttribute('href'))){e.preventDefault();go(an.getAttribute('href'));return}
  var b=e.target.closest('[data-act]');if(!b)return;
  var a=b.getAttribute('data-act'),id=b.getAttribute('data-qid'),i=parseInt(b.getAttribute('data-i'),10),key=b.getAttribute('data-key');
  if(a==='theme'){var nt=TNEXT[themePref()];S.theme=nt;LSTHEME=nt;try{localStorage.setItem(TKEY,nt)}catch(err){}save();applyTheme();return}
  if(a==='plan-adjust'){ADJ=true;ADJMSG='';PLANMSG='';if(route().v!=='plano'){go('#plano')}else{render();window.scrollTo(0,0)}return}
  if(a==='adj-close'){ADJ=false;render();return}
  if(a==='adj-redo'){replan('Plano refeito a partir de hoje. Os tópicos que faltam foram redistribuídos.');return}
  if(a==='adj-date'){var ad=document.getElementById('adjDate'),av=ad&&ad.value,am=/^(\d{4})-(\d\d)-(\d\d)$/.exec(av||'');
    if(!am||+am[1]>2100||pdate(av)<=tdate()){ADJMSG='Escolha uma data de prova depois de hoje.';render();return}
    S.plan=Object.assign({},S.plan,{date:av});replan('Plano refeito para a prova em '+pbr(pdate(av))+', a partir de hoje.');return}
  if(a==='adj-nodate'){var ag=document.getElementById('adjGoal');S.plan=Object.assign({},S.plan,{date:'',goal:parseInt(ag&&ag.value,10)||3});replan('Plano refeito sem data da prova, com ritmo fixo, a partir de hoje.');return}
  if(a==='pday'){var w=parseInt(key,10),dl=PL().days.slice(),ix=dl.indexOf(w);if(ix>=0){if(dl.length>1)dl.splice(ix,1)}else dl.push(w);S.plan=Object.assign({},S.plan,{days:dl});planBuild();save();var y1=window.scrollY;render();window.scrollTo(0,y1);var pb=document.querySelector('[data-act=pday][data-key="'+w+'"]');if(pb)pb.focus({preventScroll:true});return}
  if(a==='fchip'){FILT.s=key;render();return}
  if(a==='flag'){S.flag=S.flag||{};if(S.flag[id])delete S.flag[id];else S.flag[id]=1;save();var y0=window.scrollY;render();window.scrollTo(0,y0);var nb2=document.querySelector('.flagbtn[data-qid="'+id+'"]');if(nb2)nb2.focus({preventScroll:true});return}
  if(a==='cut'){
    var insim=route().v==='simulado'&&SIM&&!SIM.done&&SIM.qs[SIM.i]&&SIM.qs[SIM.i].q.id===id,mq=insim?SIM.qs[SIM.i].q:(QMAP[id]?QMAP[id].q:null);if(!mq)return;
    var tx=(route().v==='erros'&&SHUF[id])?mq.a[SHUF[id][i]]:mq.a[i],eo=ELIM[id]||(ELIM[id]={}),row=b.closest('.orow');
    if(eo[tx])delete eo[tx];else eo[tx]=1;
    var on=!!eo[tx],lt=L[i];
    if(row){row.classList.toggle('cut',on);var ot=row.querySelector('.opt > span:last-child'),sr=ot&&ot.querySelector('.sr');if(sr)sr.remove();if(ot&&on){var sp=document.createElement('span');sp.className='sr';sp.textContent=' (cortada)';ot.appendChild(sp)}}
    b.setAttribute('aria-pressed',on);b.setAttribute('aria-label',(on?'Restaurar':'Cortar')+' alternativa '+lt);b.title=(on?'Restaurar':'Cortar')+' alternativa';return}
  if(a==='goq'){var qe=document.getElementById('q-'+id);if(qe){qe.scrollIntoView({block:'center'});qe.setAttribute('tabindex','-1');qe.focus({preventScroll:true})}return}
  if(a==='ans'){
    var m=QMAP[id];if(!m||(S.ans[id]&&S.ans[id].ch!==undefined))return;
    var ok=i===m.q.c;S.ans[id]={ok:ok,ch:i,t:Date.now()};if(!ok)recordWrong(id);save();render();focusExp(id);
  }else if(a==='eans'){
    var m2=QMAP[id];if(!m2||TMP[id]!==undefined)return;
    var oi2=origI(id,i);TMP[id]=i;var ok2=oi2===m2.q.c;S.ans[id]={ok:ok2,ch:oi2,t:Date.now()};
    if(ok2){var f=S.fix[id];if(f&&f<today()){delete S.err[id];delete S.fix[id]}else S.fix[id]=f||today()}else recordWrong(id);
    save();render();focusExp(id);
  }else if(a==='fans'){
    var m3=QMAP[id];if(!m3||TMP[id]!==undefined)return;
    var oi4=origI(id,i);TMP[id]=i;var ok4=oi4===m3.q.c;S.ans[id]={ok:ok4,ch:oi4,t:Date.now()};if(!ok4)recordWrong(id);
    save();render();focusExp(id);
  }else if(a==='redo'){
    var ob=TBY[key],tt=S.top[key]||(S.top[key]={});
    if(status(ob)===3)tt.dom=1;else delete tt.dom;
    if(ob.sets.length>1)tt.set=((tt.set||0)+1)%ob.sets.length;
    curQ(ob).forEach(function(q){delete S.ans[q.id];delete ELIM[q.id]});
    save();render();
  }else if(a==='rev'){
    var t=S.top[key]||{};t.rev=(t.rev||0)+1;t.last=today();var iv=IV[Math.min(t.rev-1,IV.length-1)],tq=topicAns(TBY[key]);
    if(t.rev===1)t.first=today();t.fast=0;if(tq.a>=3&&tq.c/tq.a<0.6){iv=1;t.fast=1}
    t.due=addDays(iv);t.open=1;S.top[key]=t;save();render();
  }else if(a==='unrev'){
    S.top[key]={open:1,rev:0};save();render();
  }else if(a==='simstart'){
    ELIM={};var pool=shuffle(poolFor(CFG.scope)).slice(0,CFG.n);
    SIM={i:0,done:false,t0:Date.now(),qs:pool.map(function(p){
      var ord=shuffle([0,1,2,3]);
      var q={id:p.q.id,q:p.q.q,e:p.q.e,a:ord.map(function(k){return p.q.a[k]}),c:ord.indexOf(p.q.c)};
      return {q:q,o:p.o,ord:ord}})};
    saveRun();render();window.scrollTo(0,0);
  }else if(a==='sans'){
    var c=SIM.qs[SIM.i];if(c.ch!==undefined)return;
    c.ch=i;saveRun();render();var nb=document.querySelector('[data-act=simnext]');if(nb)nb.focus({preventScroll:true});
  }else if(a==='simnext'){
    SIM.ask=false;
    if(SIM.i+1<SIM.qs.length){SIM.i++;saveRun()}else{
      var by={},ok3=0;
      SIM.qs.forEach(function(c){var good=c.ch===c.q.c;if(good)ok3++;S.ans[c.q.id]={ok:good,t:Date.now()};if(!good)recordWrong(c.q.id);var d=c.o.d.id;by[d]=by[d]||[0,0];by[d][1]++;if(good)by[d][0]++});
      SIM.ms=Date.now()-(SIM.t0||Date.now());S.run=null;S.sims.push({date:today(),total:SIM.qs.length,ok:ok3,by:by,ms:SIM.ms});if(S.sims.length>60)S.sims.shift();
      SIM.done=true;save();
    }
    render();window.scrollTo(0,0);
  }else if(a==='simkeep'){SIM.ask=false;render()}
  else if(a==='simquit'&&SIM&&!SIM.done&&SIM.qs.some(function(c){return c.ch!==undefined})){SIM.ask=true;render();var sk=document.querySelector('[data-act=simkeep]');if(sk)sk.focus()}
  else if(a==='simquit'||a==='simdrop'||a==='simagain'){SIM=null;S.run=null;save();render();window.scrollTo(0,0)}
  else if(a==='export'){dlFile('progresso-matriz-mucambo.json',JSON.stringify(S,null,2));S.bk=Date.now();save();render()}
  else if(a==='import'){var fi=document.getElementById('impFile');if(fi){fi.value='';fi.click()}}
  else if(a==='snaprest'){var sl=snapList(),sn=sl[parseInt(key,10)];if(sn){snap('antes de restaurar uma cópia');var thr=S.theme;S=cleanState(sn.s).s;if(thr)S.theme=thr;IMPMSG='Cópia restaurada. O progresso que existia antes ficou guardado na lista.';save();render()}}
  else if(a==='import2'&&IMP){snap('antes de importar um arquivo');S=IMP;IMP=null;IMPMSG='Progresso importado.';save();render()}
  else if(a==='importno'){IMP=null;IMPMSG='';render()}
  else if(a==='bad-export'){var bo=badOriginal();if(bo!==null)dlFile('progresso-original-com-problema.json',bo)}
  else if(a==='bad-drop'){try{localStorage.removeItem(BADKEY)}catch(err){}render()}
  else if(a==='sync-connect'){var te=document.getElementById('syncTok');syncConnect(te?te.value:'')}
  else if(a==='sync-now'){syncPull(true)}
  else if(a==='sync-off'){syncOff()}
  else if(a==='sync-cloud'){syncAsk('cloud')}
  else if(a==='sync-local'){syncAsk('local')}
  else if(a==='upd-go'){applyUpdate()}
  else if(a==='upd-check'){checkUpdate(true)}else if(a==='reset'){CONFIRM=true;render()}
  else if(a==='resetno'){CONFIRM=false;render()}
  else if(a==='reset2'){snap('antes de zerar o progresso');var th=S.theme,pln=S.plan;S=blank();if(th)S.theme=th;if(pln){S.plan=pln;planBuild()}CONFIRM=false;save();render()}
});
onRoute();
initStore();
checkUpdate(false);syncPull(false);
if(CANUPD&&'serviceWorker' in navigator){try{navigator.serviceWorker.register('sw.js').catch(function(){})}catch(e){}}
document.addEventListener('visibilitychange',function(){if(!document.hidden){checkUpdate(false);syncPull(false)}else if(SPT){syncPush(false)}});
window.addEventListener('focus',function(){checkUpdate(false);syncPull(false)});
window.addEventListener('pagehide',function(){if(SPT)syncPush(false)});
})();
