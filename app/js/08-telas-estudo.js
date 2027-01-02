function vMatriz(){
  var tt=totals(),nx=nextTopic();
  var h='<section class="hero"><h1>Matriz do edital</h1><p>O conteúdo programático do Anexo III em '+DISC.length+' disciplinas e '+T.length+' tópicos. Cada tópico traz as regras essenciais, as pegadinhas e 5 questões comentadas.</p>';
  h+='<div class="stats"><div class="stat"><b>'+tt.rev+'/'+T.length+'</b><span>tópicos revisados</span></div><div class="stat"><b>'+(tt.a>=10?pct(tt.c,tt.a)+'%':'—')+'</b><span>de acerto</span></div><div class="stat"><b>'+tt.due+'</b><span>revisões vencidas</span></div></div><p class="hnote">'+tt.a+' de '+TOTALQ+' questões respondidas'+(tt.a<10?' · o % de acerto aparece depois de 10 respostas':(function(){var w=wilson(tt.c,tt.a);return ' · faixa provável do acerto: '+w[0]+'% a '+w[1]+'% (aproximada)'})())+'.</p>';
  if(nx)h+='<div class="next"><span class="nk">Próximo passo · '+nx.why+'</span><a class="btn pri" href="#t-'+nx.o.key+'">Continuar: '+esc(nx.o.t.t.length>70?nx.o.t.t.slice(0,68)+'…':nx.o.t.t)+' →</a></div>';
  h+='</section>';
  h+=Plano.cartao();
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
  if(!(S.top[key]||{}).open)emit('topic.opened',key,{});
  prepararRevisao(o);
  var t=S.top[key]||{},ta=topicAns(o),du=isDue(key);
  var h='<a class="crumb" href="#matriz">← Matriz do edital</a><div class="kick">'+esc(o.d.nome)+' · tópico '+o.n+' de '+T.length+'</div><h1 class="ttl">'+esc(o.t.t)+'</h1>';
  h+=drawer(key+'-r','Regras essenciais','<ul class="rules">'+o.t.r.map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+'</ul><p class="note">'+(o.t.conf_nota?esc(o.t.conf_nota):o.t.conf?'Artigos, penas e prazos comparados com o texto oficial da lei em '+esc(o.t.conf)+'. A conferência foi feita por IA, sem revisão humana, e não inclui jurisprudência nem doutrina.':'Escrito por IA a partir do edital. Confira artigos, penas e prazos no texto oficial.')+'</p>',true);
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
  /* revisões vencidas que ainda faltam, a mais antiga primeiro */
  var fila=T.filter(function(x){return x.key!==key&&isDue(x.key)}).sort(function(x,y){return S.top[x.key].due<S.top[y.key].due?-1:S.top[x.key].due>S.top[y.key].due?1:0});
  var acabou=REVFEITA===key&&!fila.length;
  h+='<div class="rev">';
  if(rev&&!du)h+='<p><b>Revisado em '+br(t.last)+'.</b> Próxima revisão em '+br(t.due)+(t.fast?', antecipada porque o acerto nas questões ficou abaixo de 60%':'')+'.</p><button class="btn flat" data-act="unrev" data-key="'+key+'">Desmarcar</button>'+(fila.length?'<p>'+(fila.length===1?'Falta 1 revisão':'Faltam '+fila.length+' revisões')+' para hoje.</p>':acabou?'<p role="status"><b>Você concluiu as revisões de hoje.</b></p>':'');
  else if(rev&&du)h+='<p><b>Revisão vencida desde '+br(t.due)+'.</b> Releia as regras, responda as questões e conclua a revisão na barra abaixo.</p>';
  else h+='<p>Terminou de estudar este tópico? Marcar como revisado (na barra abaixo) agenda a próxima revisão para amanhã.</p>';
  h+='</div>';
  var pv=T[o.n-2],nx=T[o.n];
  h+='<div class="pager">'+(pv?'<a class="btn flat" href="#t-'+pv.key+'">← '+pad(pv.n)+'</a>':'<span></span>')+(nx&&!(rev&&!du)?'<a class="btn" href="#t-'+nx.key+'">Próximo tópico '+pad(nx.n)+' →</a>':'')+'</div><div class="spacer"></div>';
  var tot=curQ(o).length;
  h+='<div class="dock" role="region" aria-label="Progresso do tópico"><div class="dk"><div class="dkt"><b>'+ta.a+'/'+tot+'</b> respondidas'+(ta.a?' · '+ta.c+' certa'+(ta.c===1?'':'s'):'')+'<div class="prog" aria-hidden="true"><i style="width:'+pct(ta.a,tot)+'%"></i></div></div>';
  if(rev&&!du)h+=fila.length?'<a class="btn pri" href="#t-'+fila[0].key+'">Próxima revisão →</a>':acabou?'<a class="btn pri" href="#matriz">Voltar à Matriz</a>':(nx?'<a class="btn pri" href="#t-'+nx.key+'">Próximo tópico →</a>':'<a class="btn pri" href="#matriz">Voltar à Matriz</a>');
  else h+='<button class="btn pri" data-act="rev" data-key="'+key+'">'+(du?'Concluir revisão':'Marcar revisado')+'</button>';
  h+='</div></div>';
  return h;
}
