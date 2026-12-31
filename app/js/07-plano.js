/* ---------- Plano de estudos e cronograma ---------- */
var Plano=(function(){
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
/* muda o plano e registra o resultado como um evento */
function planSet(patch,auto){
  var before=S.plan;S.plan=Object.assign({},S.plan,patch);planBuild();
  var p=S.plan;delete p.auto;S.plan=before;
  emit('plan.updated','plan',{plan:p,auto:!!auto});
}
function replan(patch,msg){planSet(patch,false);PLANMSG=msg||'';ADJ=false;render()}
function ensurePlan(){
  if(S.plan&&S.plan.asg&&S.plan.start)return;
  planSet({},true);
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
function clique(a,key){
  if(a==='plan-adjust'){ADJ=true;ADJMSG='';PLANMSG='';if(route().v!=='plano'){go('#plano')}else{render();window.scrollTo(0,0)}return true}
  if(a==='adj-close'){ADJ=false;render();return true}
  if(a==='adj-redo'){replan({},'Plano refeito a partir de hoje. Os tópicos que faltam foram redistribuídos.');return true}
  if(a==='adj-date'){var ad=document.getElementById('adjDate'),av=ad&&ad.value,am=/^(\d{4})-(\d\d)-(\d\d)$/.exec(av||'');
    if(!am||+am[1]>2100||pdate(av)<=tdate()){ADJMSG='Escolha uma data de prova depois de hoje.';render();return true}
    replan({date:av},'Plano refeito para a prova em '+pbr(pdate(av))+', a partir de hoje.');return true}
  if(a==='adj-nodate'){var ag=document.getElementById('adjGoal');replan({date:'',goal:parseInt(ag&&ag.value,10)||3},'Plano refeito sem data da prova, com ritmo fixo, a partir de hoje.');return true}
  if(a==='pday'){var w=parseInt(key,10),dl=PL().days.slice(),ix=dl.indexOf(w);if(ix>=0){if(dl.length>1)dl.splice(ix,1)}else dl.push(w);planSet({days:dl},false);var y1=window.scrollY;render();window.scrollTo(0,y1);var pb=document.querySelector('[data-act=pday][data-key="'+w+'"]');if(pb)pb.focus({preventScroll:true});return true}
  return false;
}
return {
  ordem:PLANORD,feito:doneT,calc:planCalc,cartao:planCard,tela:vPlano,garantir:ensurePlan,salvar:planSet,clique:clique,
  aoNavegar:function(v){PLANMSG='';if(v!=='plano')ADJ=false},
  depoisDeDesenhar:function(){var pe=document.getElementById('pend');if(pe)pe.textContent=PEND?dshort(PEND):'—'},
  mudou:function(t){
    if(t.id==='planDate')planDateCommit(t.value,true);
    if(t.id==='planGoal'){planSet({goal:parseInt(t.value,10)},false);render();var pg0=document.getElementById('planGoal');if(pg0)pg0.focus({preventScroll:true})}
  },
  digitou:function(t){if(t.id==='planDate')planDateCommit(t.value,false)},
  saiu:function(t){if(t.id==='planDate'){clearTimeout(PDT);planDateCommit(t.value,true)}}
};
})();
