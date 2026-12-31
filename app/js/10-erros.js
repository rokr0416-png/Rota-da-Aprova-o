function fracosPanel(){
  var l=fracos();if(!l.length)return '';
  var h='<section class="panel" id="fracos"><h2>Pontos fracos</h2><div class="tw"><table><thead><tr><th>Tópico</th><th>Acerto</th></tr></thead><tbody>';
  l.forEach(function(x){h+='<tr><td><a href="#t-'+x.o.key+'">'+esc(x.o.d.curto)+' · '+pad(x.o.n)+' · '+esc(x.o.t.t)+'</a></td><td><b>'+pct(x.c,x.a)+'%</b> <small class="muted">'+x.c+'/'+x.a+'</small></td></tr>'});
  return h+'</tbody></table></div><div class="row"><button type="button" class="btn pri" data-act="treinar-fracos">Treinar estes tópicos</button></div></section>';
}
function vErros(){
  var h='<h1 class="ttl">Caderno de erros</h1><p class="muted">Aqui ficam as questões que você errou e as que marcou para rever. Para sair da lista de erros, acerte a questão em dois dias diferentes. As alternativas são embaralhadas a cada vez que você abre esta tela, para você não decorar a posição do gabarito.</p>';
  h+=fracosPanel();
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
