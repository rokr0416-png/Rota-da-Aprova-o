function syncPanel(){
  if(!CANSYNC)return '';
  var h='<section class="panel"><h2>Estudar em vários aparelhos</h2>';
  if(connected()){
    h+='<p class="muted">Conectado a <b>'+esc(GH.repo)+'</b>. Os registros sobem sozinhos enquanto esta aba estiver aberta.'+(GH.last?' Última sincronização: '+new Date(GH.last).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+'.':'')+'</p>';
    h+='<div class="row"><button class="btn" data-act="sync-now">Sincronizar agora</button><button class="btn flat" data-act="sync-off">Desconectar</button></div>';
    h+='<p class="muted" style="margin:10px 0 0">Zerar ou substituir o progresso vale para todos os aparelhos.</p>';
  }else{
    if(OLD.removed)h+='<p class="muted" role="alert">A sincronização mudou. A chave antiga foi removida deste navegador; apague-a também no GitHub.</p>';
    h+='<p class="muted">Use um repositório <b>privado</b> só para isso (crie com “Add a README”) e uma chave <b>fine-grained</b> limitada a ele, com a permissão <b>Contents: Read and write</b>. A chave não é guardada: cole de novo sempre que abrir o app.</p>';
    h+='<p class="muted"><a class="lnk" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">Criar a chave no GitHub</a></p>';
    h+='<label class="f" for="syncRepo">Repositório<input type="text" id="syncRepo" class="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="usuario/rota-progresso" value="'+esc(GH.repo)+'"></label>';
    h+='<label class="f" for="syncTok">Chave do GitHub<input type="password" id="syncTok" class="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…"></label>';
    h+='<div class="row"><button class="btn pri" data-act="sync-connect">Conectar</button></div>';
  }
  if(GIST){
    h+='<p class="muted" role="status">Gist antigo: '+nRev(GIST.state)+' tópicos revisados; '+GIST.n+' item(ns) diferente(s) deste aparelho.'+(EPOCH!=='0'?' Como o progresso já foi zerado ou substituído, importar agora substitui o atual.':' Nada é descartado; onde os dois diferem, vale o mais recente, e em plano e prova em andamento vale o que você priorizar.')+'</p><div class="row">'+(EPOCH==='0'?'<button class="btn pri" data-act="gist-mine">Juntar, priorizando este aparelho</button>':'')+'<button class="btn" data-act="gist-theirs">'+(EPOCH==='0'?'Juntar, priorizando o Gist':'Substituir pelo Gist')+'</button><button class="btn flat" data-act="gist-no">Cancelar</button></div>';
  }else{
    h+='<details class="prev"'+(OLD.gist?' open':'')+'><summary>Importar da sincronização antiga (Gist)</summary><label class="f" for="gistTok">Chave antiga, com permissão gist (usada só nesta leitura)<input type="password" id="gistTok" class="search" autocomplete="off"></label><div class="row"><button class="btn" data-act="gist-read">Ler o Gist</button></div></details>';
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
  h+='</section><section class="panel"><h2>Seu progresso</h2><p class="muted">'+(storeMode==='cloud'?'Salvo na sua conta do Claude, disponível em qualquer dispositivo.':nvOn()?'Salvo neste navegador e sincronizado com sua conta Google.':'Salvo neste navegador. Se abrir em outro dispositivo, o progresso não acompanha.')+'</p>';
  if(CLOUDBAD)h+='<p class="muted" role="alert">A cópia salva na sua conta do Claude está com dados inválidos. Ela não foi aplicada nem sobrescrita.</p>';
  if(badOriginal()!==null)h+='<p class="muted" role="alert">Parte do progresso salvo neste aparelho estava danificada e foi ignorada. O original ficou guardado.</p><div class="row" style="margin-bottom:16px"><button class="btn" data-act="bad-export">Baixar o original</button><button class="btn flat" data-act="bad-drop">Apagar o original</button></div>';
  h+='<div class="row">';
  h+='<button class="btn" data-act="export">Baixar progresso (JSON)</button><button class="btn" data-act="import">Importar progresso</button><input type="file" id="impFile" accept="application/json,.json" hidden>';
  if(IMP){var ik=nRev(IMP.state);h+='</div><div class="row"><p class="muted" role="status" style="margin:6px 0 0">Arquivo lido: '+ik+' tópicos revisados. Isso substitui o progresso atual.'+(IMP.events?' Ou junte, para somar o que o arquivo tem sem apagar nada.':'')+(IMPBAD?' O arquivo tem itens inválidos ('+IMPBAD+'), que serão ignorados.':'')+'</p></div><div class="row">'+(IMP.events?'<button class="btn pri" data-act="import-merge">Juntar ao atual</button>':'')+'<button class="btn'+(IMP.events?'':' pri')+'" data-act="import2">Substituir pelo arquivo</button><button class="btn flat" data-act="importno">Cancelar</button>'}
  else if(IMPMSG)h+='</div><div class="row"><p class="muted" role="status" style="margin:6px 0 0">'+esc(IMPMSG)+'</p>';
  if(!CONFIRM)h+='<button class="btn flat" data-act="reset">Zerar progresso</button>';
  else h+='<button class="btn" style="border-color:var(--bad);color:var(--bad)" data-act="reset2">Confirmar: apagar tudo</button><button class="btn flat" data-act="resetno">Cancelar</button>';
  h+='</div>'+bkNote()+'</section>'+snapPanel();
  h+=nvPanel()+syncPanel();
  h+='<section class="panel"><h2>Versão do app</h2><p class="muted">Versão '+esc(BUILD.id)+' de '+esc(BUILD.at)+'.'+(CANUPD?'':' A atualização automática vale quando o app é aberto pelo link do repositório.')+'</p>';
  if(CANUPD)h+='<div class="row"><button class="btn" data-act="upd-check">Verificar atualização</button></div><p class="muted" id="updmsg" role="status" style="margin:8px 0 0">'+esc(UPDMSG)+'</p>';
  h+='</section>';
  return h;
}

