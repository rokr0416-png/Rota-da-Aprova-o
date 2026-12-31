var CURR=null,ROUTES=/^#(matriz|plano|simulado|erros|dados|t-.+)$/;
function route(){var r=(CURR!==null?CURR:(location.hash||'#matriz')).slice(1)||'matriz';if(r.indexOf('t-')===0)return {v:'topic',k:r.slice(2)};return {v:r}}
function render(){
  if(!LOADED)return;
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
    rd.onload=function(){try{var o=JSON.parse(rd.result);if(isObj(o)&&o.backupVersion!==undefined){IMP=readBackup(o);IMPBAD=0}else{if(!isObj(o)||!isObj(o.top))throw 0;var cl=cleanState(o);IMP={state:cl.s};IMPBAD=cl.bad}IMPMSG=''}catch(err){IMP=null;IMPMSG='Esse arquivo não é um progresso válido do Matriz Mucambo.'}render()};
    rd.onerror=function(){IMP=null;IMPMSG='Não consegui ler o arquivo.';render()};
    rd.readAsText(f);return;
  }
  if(e.target.id==='cfgScope'){CFG.scope=e.target.value;render()}
  if(e.target.id==='cfgN'){CFG.n=parseInt(e.target.value,10)}
  if(e.target.id==='planDate')planDateCommit(e.target.value,true);
  if(e.target.id==='planGoal'){planSet({goal:parseInt(e.target.value,10)},false);render();var pg0=document.getElementById('planGoal');if(pg0)pg0.focus({preventScroll:true})}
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
    planSet({date:v||''},false);render();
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
document.addEventListener('click',function(e){
  var an=e.target.closest&&e.target.closest('a[href^="#"]');
  if(an&&!an.hasAttribute('data-act')&&e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&ROUTES.test(an.getAttribute('href'))){e.preventDefault();go(an.getAttribute('href'));return}
  var b=e.target.closest('[data-act]');if(!b)return;
  var a=b.getAttribute('data-act'),id=b.getAttribute('data-qid'),i=parseInt(b.getAttribute('data-i'),10),key=b.getAttribute('data-key');
  if(a==='theme'){var nt=TNEXT[themePref()];S.theme=nt;LSTHEME=nt;try{localStorage.setItem(TKEY,nt)}catch(err){}applyTheme();return}
  if(a==='plan-adjust'){ADJ=true;ADJMSG='';PLANMSG='';if(route().v!=='plano'){go('#plano')}else{render();window.scrollTo(0,0)}return}
  if(a==='adj-close'){ADJ=false;render();return}
  if(a==='adj-redo'){replan({},'Plano refeito a partir de hoje. Os tópicos que faltam foram redistribuídos.');return}
  if(a==='adj-date'){var ad=document.getElementById('adjDate'),av=ad&&ad.value,am=/^(\d{4})-(\d\d)-(\d\d)$/.exec(av||'');
    if(!am||+am[1]>2100||pdate(av)<=tdate()){ADJMSG='Escolha uma data de prova depois de hoje.';render();return}
    replan({date:av},'Plano refeito para a prova em '+pbr(pdate(av))+', a partir de hoje.');return}
  if(a==='adj-nodate'){var ag=document.getElementById('adjGoal');replan({date:'',goal:parseInt(ag&&ag.value,10)||3},'Plano refeito sem data da prova, com ritmo fixo, a partir de hoje.');return}
  if(a==='pday'){var w=parseInt(key,10),dl=PL().days.slice(),ix=dl.indexOf(w);if(ix>=0){if(dl.length>1)dl.splice(ix,1)}else dl.push(w);planSet({days:dl},false);var y1=window.scrollY;render();window.scrollTo(0,y1);var pb=document.querySelector('[data-act=pday][data-key="'+w+'"]');if(pb)pb.focus({preventScroll:true});return}
  if(a==='fchip'){FILT.s=key;render();return}
  if(a==='flag'){emit('question.flag_changed',id,{on:!S.flag[id]});var y0=window.scrollY;render();window.scrollTo(0,y0);var nb2=document.querySelector('.flagbtn[data-qid="'+id+'"]');if(nb2)nb2.focus({preventScroll:true});return}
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
    emit('topic.reviewed',key,{day:today(),fast:tq.a>=3&&tq.c/tq.a<0.6});render();
  }else if(a==='unrev'){
    emit('topic.unreviewed',key,{});render();
  }else if(a==='simstart'){
    ELIM={};var pool=shuffle(poolFor(CFG.scope)).slice(0,CFG.n);
    SIM={i:0,done:false,t0:Date.now(),qs:pool.map(function(p){
      var ord=shuffle([0,1,2,3]);
      var q={id:p.q.id,q:p.q.q,e:p.q.e,a:ord.map(function(k){return p.q.a[k]}),c:ord.indexOf(p.q.c)};
      return {q:q,o:p.o,ord:ord}})};
    SIM.sid=Store.uid();emit('simulation.started',SIM.sid,{sid:SIM.sid,t0:SIM.t0,qs:SIM.qs.map(function(c){return {id:c.q.id,ord:c.ord}})});render();window.scrollTo(0,0);
  }else if(a==='sans'){
    var c=SIM.qs[SIM.i];if(c.ch!==undefined)return;
    c.ch=i;emit('simulation.question_answered',SIM.sid,{sid:SIM.sid,i:SIM.i,ch:i});render();var nb=document.querySelector('[data-act=simnext]');if(nb)nb.focus({preventScroll:true});
  }else if(a==='simnext'){
    SIM.ask=false;
    if(SIM.i+1<SIM.qs.length){SIM.i++;emit('simulation.advanced',SIM.sid,{sid:SIM.sid,i:SIM.i})}else{
      SIM.ms=Date.now()-(SIM.t0||Date.now());SIM.done=true;
      emit('simulation.completed',SIM.sid,{sid:SIM.sid,day:today(),ms:SIM.ms,results:SIM.qs.map(function(c){return {id:c.q.id,ok:c.ch===c.q.c,d:c.o.d.id}})});
    }
    render();window.scrollTo(0,0);
  }else if(a==='simkeep'){SIM.ask=false;render()}
  else if(a==='simquit'&&SIM&&!SIM.done&&SIM.qs.some(function(c){return c.ch!==undefined})){SIM.ask=true;render();var sk=document.querySelector('[data-act=simkeep]');if(sk)sk.focus()}
  else if(a==='simquit'||a==='simdrop'||a==='simagain'){if(SIM&&!SIM.done)emit('simulation.abandoned',SIM.sid,{sid:SIM.sid});SIM=null;render();window.scrollTo(0,0)}
  else if(a==='export'){exportData()}
  else if(a==='import'){var fi=document.getElementById('impFile');if(fi){fi.value='';fi.click()}}
  else if(a==='snaprest'){var sl=snapList(),sn=sl[parseInt(key,10)];if(sn){snap('antes de restaurar uma cópia');IMPMSG='Cópia restaurada. O progresso que existia antes ficou guardado na lista.';replaceState(cleanState(sn.s).s);render()}}
  else if(a==='import2'&&IMP){snap('antes de importar um arquivo');var im=IMP;IMP=null;IMPMSG='Progresso importado.';
    (im.events?mergeEvents(im.events):Promise.resolve()).then(function(){replaceState(im.state);render()}).catch(function(){IMPMSG='Não consegui gravar o arquivo neste navegador.';render()})}
  else if(a==='import-merge'&&IMP&&IMP.events){snap('antes de juntar um backup');var ev=IMP.events;IMP=null;mergeEvents(ev).then(function(){IMPMSG='Backup juntado ao progresso atual.';render()}).catch(function(){IMPMSG='Não consegui gravar o arquivo neste navegador.';render()})}
  else if(a==='importno'){IMP=null;IMPMSG='';render()}
  else if(a==='bad-export'){var bo=badOriginal();if(bo!==null)dlFile('progresso-original-com-problema.json',bo)}
  else if(a==='bad-drop'){try{localStorage.removeItem(BADKEY)}catch(err){}render()}
  else if(a==='nv-in'){NV.msg='';Nuvem.signIn().catch(function(err){NV.msg=nvErr(err);nvRender()})}
  else if(a==='nv-out'){Nuvem.signOut()}
  else if(a==='nv-join'){NV.outra=false;nvSync(true)}
  else if(a==='nv-now'){nvSync(true)}
  else if(a==='sync-connect'){var te=document.getElementById('syncTok'),rp=document.getElementById('syncRepo');syncConnect(rp?rp.value:'',te?te.value:'')}
  else if(a==='sync-now'){syncNow(true)}
  else if(a==='sync-off'){syncOff()}
  else if(a==='gist-read'){var gt=document.getElementById('gistTok');gistRead(gt?gt.value:'')}
  else if(a==='gist-mine'){gistApply(false)}
  else if(a==='gist-theirs'){gistApply(true)}
  else if(a==='gist-no'){GIST=null;SYNCMSG='';render()}
  else if(a==='upd-go'){applyUpdate()}
  else if(a==='upd-check'){checkUpdate(true)}else if(a==='reset'){CONFIRM=true;render()}
  else if(a==='resetno'){CONFIRM=false;render()}
  else if(a==='reset2'){snap('antes de zerar o progresso');var pln=S.plan;CONFIRM=false;emit('progress.reset','progress',{});if(pln){var keep=Object.assign({},pln),au=!!keep.auto;delete keep.asg;delete keep.start;delete keep.auto;planSet(keep,au)}render()}
});
