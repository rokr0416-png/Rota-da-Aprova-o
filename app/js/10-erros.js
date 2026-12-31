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
