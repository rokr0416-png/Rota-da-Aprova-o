/* ---------- Simulado ---------- */
var Simulado=(function(){
var SIM=null,CFG={scope:'all',n:20};
function poolFor(scope){
  var qs=[],fr=scope==='fracos'?fracos().map(function(x){return x.o.key}):[];
  T.forEach(function(o){
    var okScope=scope==='all'||fr.indexOf(o.key)>=0||scope==='due'&&isDue(o.key)||scope==='t:'+o.key||scope==='g1'&&o.d.grupo==='Conhecimentos gerais'||scope==='g2'&&o.d.grupo==='Conhecimentos específicos'||scope===o.d.id;
    allQ(o).forEach(function(q){if(scope==='err'){if(S.err[q.id])qs.push({q:q,o:o})}else if(scope==='flag'){if(S.flag[q.id])qs.push({q:q,o:o})}else if(okScope)qs.push({q:q,o:o})});
  });
  return qs;
}
function restoreRun(){
  var r=S.run;if(!r||!r.qs||!r.qs.length)return false;
  var qs=[];for(var k=0;k<r.qs.length;k++){var it=r.qs[k],m=QMAP[it.id];if(!m)return false;
    var q=m.q;qs.push({q:{id:q.id,q:q.q,e:q.e,a:it.ord.map(function(x){return q.a[x]}),c:it.ord.indexOf(q.c)},o:m.o,ord:it.ord,ch:it.ch===null||it.ch===undefined?undefined:it.ch})}
  SIM={sid:r.sid||'legacy-'+(r.t0||0),i:r.i,done:false,qs:qs,t0:r.t0};return true}
function fmtT(ms){var s=Math.round(ms/1000),m=Math.floor(s/60);return m+'min '+pad(s%60)+'s'}
function vSim(){
  if(SIM&&SIM.done)return vSimResult();
  if(SIM)return vSimRun();
  if(S.run&&restoreRun())return vSimRun();
  var tt=totals();
  var h='<h1 class="ttl">Simulado</h1><section class="panel"><h2>Montar prova</h2>';
  h+='<label class="f">Conteúdo<select id="cfgScope">';
  var opts=[['all','Todas as disciplinas'],['g1','Conhecimentos gerais'],['g2','Conhecimentos específicos']].concat(DISC.map(function(d){return [d.id,d.nome]}));
  var nfr=fracos().length;
  if(nfr)opts.push(['fracos','Só os meus pontos fracos ('+nfr+(nfr===1?' tópico':' tópicos')+')']);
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
function clique(a,i){
  if(a==='treinar-fracos'){CFG.scope='fracos';go('#simulado')}
  else if(a==='simstart'){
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
  else return false;
  return true;
}
function emProva(){return !!SIM&&!SIM.done}
return {
  tela:vSim,clique:clique,emProva:emProva,
  /* a questão na tela durante a prova, com as alternativas na ordem embaralhada */
  questao:function(id){var x=emProva()&&SIM.qs[SIM.i];return x&&x.q.id===id?x.q:null},
  mudou:function(t){if(t.id==='cfgScope'){CFG.scope=t.value;render()}if(t.id==='cfgN')CFG.n=parseInt(t.value,10)},
  aoNavegar:function(v){if(v!=='simulado'&&SIM&&SIM.done)SIM=null}
};
})();
