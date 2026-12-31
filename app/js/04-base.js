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
function hasData(o){return !!(o&&(Object.keys(o.top||{}).length||Object.keys(o.ans||{}).length))}
function nRev(o){return Object.keys((o&&o.top)||{}).filter(function(k){return o.top[k]&&o.top[k].rev}).length}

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
/* pontos fracos: tópicos com pelo menos 3 questões respondidas e menos de 70% de acerto na última resposta de cada uma */
function fracos(){
  return T.map(function(o){var a=0,c=0;allQ(o).forEach(function(q){var r=S.ans[q.id];if(r){a++;if(r.ok)c++}});return {o:o,a:a,c:c}})
    .filter(function(x){return x.a>=3&&x.c/x.a<0.7}).sort(function(x,y){return x.c/x.a-y.c/y.a||y.a-x.a}).slice(0,8);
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
  var pc0=Plano.calc();if(pc0.phase!=='past'){if(pc0.late[0])return {o:pc0.late[0],why:'atrasado no plano'};var td0=pc0.tod.find(function(o){return !Plano.feito(o)});if(td0)return {o:td0,why:'plano de hoje'}}
  var nn=Plano.ordem.find(function(o){return status(o)===0});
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

