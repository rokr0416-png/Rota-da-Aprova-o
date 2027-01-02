/* sessão (não persistida) */
var REVFEITA=null; /* tópico cuja revisão vencida acabou de ser concluída */
/* revisão vencida abre com o outro grupo de questões, em branco. Vale se o grupo atual tem resposta anterior ao dia da revisão;
   é conferido uma vez por visita (PREP), para não trocar as questões enquanto a pessoa responde */
var PREP=null;
function prepararRevisao(o){
  if(PREP===o.key)return;PREP=o.key;
  if(!isDue(o.key))return;
  var t=S.top[o.key],velha=curQ(o).some(function(q){var r=S.ans[q.id];return r&&(!r.t||iso(new Date(r.t))<t.due)});
  if(!velha)return;
  var nset=((t.set||0)+1)%o.sets.length,ids=(o.sets[nset]||o.sets[0]).map(function(q){return q.id});
  ids.forEach(function(x){delete ELIM[x]});
  emit('topic.question_set_changed',o.key,{set:nset,dom:status(o)===3,clear:ids});
}
var OPEN={},TMP={},ELIM={},ERRLIST=[],FLAGLIST=[],CONFIRM=false,FILT={q:'',s:'all'},IDX=null;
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

