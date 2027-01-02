var CURR=null,ROUTES=/^#(matriz|plano|simulado|erros|dados|t-.+)$/;
function route(){var r=(CURR!==null?CURR:(location.hash||'#matriz')).slice(1)||'matriz';if(r.indexOf('t-')===0)return {v:'topic',k:r.slice(2)};return {v:r}}
function render(){
  if(!LOADED)return;
  applyTheme();if(READY)Plano.garantir();
  var r=route(),v=r.v,h;
  if(v==='topic')h=vTopic(r.k);else if(v==='simulado')h=Simulado.tela();else if(v==='erros')h=vErros();else if(v==='dados')h=vDados();else if(v==='plano')h=Plano.tela();else{v='matriz';h=vMatriz()}
  var y=window.scrollY;
  document.getElementById('app').innerHTML=(v==='matriz'?h:'<div class="read">'+h+'</div>');
  if(v==='matriz')applyFilter();
  Plano.depoisDeDesenhar();
  var tt=totals(),pc=Plano.calc(),nlate=pc.phase==='past'?0:pc.late.length;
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
  TMP={};CONFIRM=false;PREP=null;if(r.v==='erros')SHUF={};Plano.aoNavegar(r.v);
  if(r.v==='erros'){ERRLIST=Object.keys(S.err).filter(function(k){return QMAP[k]}).sort(function(a,b){return QMAP[a].o.n-QMAP[b].o.n});
    FLAGLIST=Object.keys(S.flag||{}).filter(function(k){return QMAP[k]&&S.flag[k]&&!S.err[k]}).sort(function(a,b){return QMAP[a].o.n-QMAP[b].o.n})}
  Simulado.aoNavegar(r.v);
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
    rd.onload=function(){try{var o=JSON.parse(rd.result);if(isObj(o)&&o.backupVersion!==undefined){IMP=readBackup(o);IMPBAD=0}else{if(!isObj(o)||!isObj(o.top))throw 0;var cl=cleanState(o);IMP={state:cl.s};IMPBAD=cl.bad}IMPMSG=''}catch(err){IMP=null;IMPMSG='Esse arquivo não é um progresso válido do Matriz Mucambo.'}render()};
    rd.onerror=function(){IMP=null;IMPMSG='Não consegui ler o arquivo.';render()};
    rd.readAsText(f);return;
  }
  Simulado.mudou(e.target);
  Plano.mudou(e.target);
});
document.addEventListener('input',function(e){if(e.target.id==='fq'){FILT.q=e.target.value;applyFilter()}Plano.digitou(e.target)});
document.addEventListener('focusout',function(e){Plano.saiu(e.target)});
document.addEventListener('keydown',function(e){
  if(e.ctrlKey||e.metaKey||e.altKey)return;var t=e.target&&e.target.tagName;if(t==='INPUT'||t==='SELECT'||t==='TEXTAREA')return;
  if(route().v!=='simulado'||!Simulado.emProva())return;
  var k=e.key.toLowerCase(),i='abcd'.indexOf(k);if(i<0&&k>='1'&&k<='4')i=parseInt(k,10)-1;if(i<0)return;
  if(e.shiftKey){var cb=document.querySelector('.cutb[data-i="'+i+'"]');if(cb){e.preventDefault();cb.click()}return}
  var b=document.querySelector('.opt[data-i="'+i+'"]');if(b&&b.getAttribute('aria-disabled')!=='true'){e.preventDefault();b.click()}
});
function focusExp(id){var e=document.querySelector('#q-'+id+' .exp');if(e)e.focus({preventScroll:true})}
document.addEventListener('click',function(e){
  var an=e.target.closest&&e.target.closest('a[href^="#"]');
  if(an&&!an.hasAttribute('data-act')&&e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&ROUTES.test(an.getAttribute('href'))){e.preventDefault();go(an.getAttribute('href'));return}
  var b=e.target.closest('[data-act]');if(!b)return;
  var a=b.getAttribute('data-act'),id=b.getAttribute('data-qid'),i=parseInt(b.getAttribute('data-i'),10),key=b.getAttribute('data-key');
  if(Plano.clique(a,key)||Simulado.clique(a,i)||SyncGoogle.clique(a))return;
  if(a==='theme'){var nt=TNEXT[themePref()];S.theme=nt;LSTHEME=nt;try{localStorage.setItem(TKEY,nt)}catch(err){}applyTheme();return}
  if(a==='fchip'){FILT.s=key;render();return}
  if(a==='flag'){emit('question.flag_changed',id,{on:!S.flag[id]});var y0=window.scrollY;render();window.scrollTo(0,y0);var nb2=document.querySelector('.flagbtn[data-qid="'+id+'"]');if(nb2)nb2.focus({preventScroll:true});return}
  if(a==='cut'){
    var sq=route().v==='simulado'?Simulado.questao(id):null,mq=sq||(QMAP[id]?QMAP[id].q:null);if(!mq)return;
    var tx=(route().v==='erros'&&SHUF[id])?mq.a[SHUF[id][i]]:mq.a[i],eo=ELIM[id]||(ELIM[id]={}),row=b.closest('.orow');
    if(eo[tx])delete eo[tx];else eo[tx]=1;
    var on=!!eo[tx],lt=L[i];
    if(row){row.classList.toggle('cut',on);var ot=row.querySelector('.opt > span:last-child'),sr=ot&&ot.querySelector('.sr');if(sr)sr.remove();if(ot&&on){var sp=document.createElement('span');sp.className='sr';sp.textContent=' (cortada)';ot.appendChild(sp)}}
    b.setAttribute('aria-pressed',on);b.setAttribute('aria-label',(on?'Restaurar':'Cortar')+' alternativa '+lt);b.title=(on?'Restaurar':'Cortar')+' alternativa';return}
  if(a==='goq'){var qe=document.getElementById('q-'+id);if(qe){qe.scrollIntoView({block:'center'});qe.setAttribute('tabindex','-1');qe.focus({preventScroll:true})}return}
  if(a==='ans'){
    var m=QMAP[id];if(!m||(S.ans[id]&&S.ans[id].ch!==undefined))return;
    emit('question.answered',id,{ok:i===m.q.c,ch:i,mode:'topic',day:today()});render();focusExp(id);
  }else if(a==='eans'){
    var m2=QMAP[id];if(!m2||TMP[id]!==undefined)return;
    var oi2=origI(id,i);TMP[id]=i;
    emit('question.answered',id,{ok:oi2===m2.q.c,ch:oi2,mode:'errbook',day:today()});render();focusExp(id);
  }else if(a==='fans'){
    var m3=QMAP[id];if(!m3||TMP[id]!==undefined)return;
    var oi4=origI(id,i);TMP[id]=i;
    emit('question.answered',id,{ok:oi4===m3.q.c,ch:oi4,mode:'flag',day:today()});render();focusExp(id);
  }else if(a==='redo'){
    var ob=TBY[key],cur=(S.top[key]||{}).set||0,nset=ob.sets.length>1?(cur+1)%ob.sets.length:cur,ids=(ob.sets[nset]||ob.sets[0]).map(function(q){return q.id});
    ids.forEach(function(x){delete ELIM[x]});
    emit('topic.question_set_changed',key,{set:nset,dom:status(ob)===3,clear:ids});render();
  }else if(a==='rev'){
    var tq=topicAns(TBY[key]);
    REVFEITA=isDue(key)?key:null;
    emit('topic.reviewed',key,{day:today(),fast:tq.a>=3&&tq.c/tq.a<0.6});render();
  }else if(a==='unrev'){
    emit('topic.unreviewed',key,{});render();
  }
  else if(a==='export'){exportData()}
  else if(a==='import'){var fi=document.getElementById('impFile');if(fi){fi.value='';fi.click()}}
  else if(a==='snaprest'){var sl=snapList(),sn=sl[parseInt(key,10)];if(sn){snap('antes de restaurar uma cópia');IMPMSG='Cópia restaurada. O progresso que existia antes ficou guardado na lista.';replaceState(cleanState(sn.s).s);render()}}
  else if(a==='import2'&&IMP){snap('antes de importar um arquivo');var im=IMP;IMP=null;IMPMSG='Progresso importado.';
    (im.events?mergeEvents(im.events):Promise.resolve()).then(function(){replaceState(im.state);render()}).catch(function(){IMPMSG='Não consegui gravar o arquivo neste navegador.';render()})}
  else if(a==='import-merge'&&IMP&&IMP.events){snap('antes de juntar um backup');var ev=IMP.events;IMP=null;mergeEvents(ev).then(function(){IMPMSG='Backup juntado ao progresso atual.';render()}).catch(function(){IMPMSG='Não consegui gravar o arquivo neste navegador.';render()})}
  else if(a==='importno'){IMP=null;IMPMSG='';render()}
  else if(a==='bad-export'){var bo=badOriginal();if(bo!==null)dlFile('progresso-original-com-problema.json',bo)}
  else if(a==='bad-drop'){try{localStorage.removeItem(BADKEY)}catch(err){}render()}
  else if(a==='upd-go'){applyUpdate()}
  else if(a==='upd-check'){checkUpdate(true)}else if(a==='reset'){CONFIRM=true;render()}
  else if(a==='resetno'){CONFIRM=false;render()}
  else if(a==='reset2'){snap('antes de zerar o progresso');var pln=S.plan;CONFIRM=false;emit('progress.reset','progress',{});if(pln){var keep=Object.assign({},pln),au=!!keep.auto;delete keep.asg;delete keep.start;delete keep.auto;Plano.salvar(keep,au)}render()}
});
