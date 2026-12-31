/* ---------- Sincronização por repositório privado ----------
   Arquivos JSONL por aparelho num repositório privado. A chave fica só na memória desta aba. */
var CANSYNC=CANUPD;
var SyncRepo=(function(){
var SKEY='matriz-mucambo-sync',GH={repo:'',branch:'',token:'',last:0},OLD={gist:'',removed:false},SYNCMSG='',SYNCBUSY=false,SYNCDIRTY=false,SPT=null,SYNCPULL=0,GIST=null;
var GDESC='Rota da Aprovação — progresso',GFILE='progresso.json';
/* a versão anterior guardava a chave no navegador: sai na primeira abertura */
function dropStoredToken(){
  try{var r=localStorage.getItem(SKEY);if(!r)return;var o=JSON.parse(r)||{};
    OLD.gist=typeof o.gist==='string'?o.gist:'';OLD.removed=!!(o.token||o.removed);
    localStorage.setItem(SKEY,JSON.stringify({gist:OLD.gist,removed:OLD.removed}));
  }catch(e){try{localStorage.removeItem(SKEY)}catch(x){}}
}
function syncMsg(m){SYNCMSG=m;if(route().v==='dados')render()}
function syncErr(e){
  var c=e&&(e.code||''),st=e&&e.status;
  if(c==='public')return 'Esse repositório é público. Use um repositório privado.';
  if(st===401||st===403)return 'A chave não funcionou. Confira se ela dá acesso de leitura e escrita a Contents desse repositório e não expirou.';
  if(st===404||st===409)return 'Não encontrei o repositório ou a branch. Ele precisa existir, ser privado e ter pelo menos um arquivo (marque “Add a README” ao criar).';
  if(st===422)return 'O GitHub recusou a gravação várias vezes. Os registros continuam guardados aqui; tente de novo daqui a pouco.';
  return 'Sem conexão com o GitHub agora. O progresso continua salvo neste aparelho e sincroniza depois.';
}
function connected(){return !!(CANSYNC&&GH.token&&GH.repo&&GH.branch)}
function schedulePush(){if(!connected())return;clearTimeout(SPT);SPT=setTimeout(function(){syncNow(false)},2500)}
function syncNow(manual){
  clearTimeout(SPT);SPT=null;
  if(!connected())return Promise.resolve();
  if(SYNCBUSY){SYNCDIRTY=true;return Promise.resolve()}
  SYNCBUSY=true;SYNCPULL=Date.now();if(manual)syncMsg('Sincronizando…');
  var cfg={repo:GH.repo,branch:GH.branch,token:GH.token};
  return flush().then(function(){
    if(QUEUE.length)throw new Error('pendente');
    return Sync.round(cfg);
  }).then(function(r){
    return Store.verify(false).then(function(v){
      if(!QUEUE.length)refresh({state:v.state,epoch:C.currentEpoch(v.events)});
      if(CH&&r.received)try{CH.postMessage('mudou')}catch(x){}
      if(r.received){mirror();SyncGoogle.agendar()}
      GH.last=Date.now();
      SYNCMSG='Sincronizado: '+r.sent+' registro(s) enviado(s), '+r.received+' recebido(s).'+(r.bad?' Ignorei '+r.bad+' linha(s) inválida(s) na nuvem.':'')+(r.unknown?' Há registros de uma versão mais nova do app: atualize este aparelho.':'');
    });
  }).catch(function(e){SYNCMSG=syncErr(e)}).then(function(){
    SYNCBUSY=false;
    if(SYNCDIRTY){SYNCDIRTY=false;schedulePush()}
    if(route().v==='dados')render();
  });
}
function syncPull(){if(connected()&&Date.now()-SYNCPULL>30000)syncNow(false)}
function syncConnect(repo,tok){
  repo=(repo||'').trim().replace(/^https:\/\/github\.com\//,'').replace(/\.git$|\/$/g,'');tok=(tok||'').trim();
  if(!/^[\w.-]+\/[\w.-]+$/.test(repo)){syncMsg('Escreva o repositório no formato usuario/nome.');return}
  if(!tok){syncMsg('Cole a chave primeiro.');return}
  if(SYNCBUSY)return;SYNCBUSY=true;syncMsg('Conectando…');
  Sync.check({repo:repo,token:tok}).then(function(branch){
    GH={repo:repo,branch:branch,token:tok,last:0};
    return Store.put('sync',{k:'repo',repo:repo}).catch(function(){}).then(function(){SYNCBUSY=false;return syncNow(true)});
  }).catch(function(e){SYNCBUSY=false;syncMsg(syncErr(e))});
}
function syncOff(){clearTimeout(SPT);SPT=null;GH={repo:GH.repo,branch:'',token:'',last:0};SYNCMSG='Desconectado. A chave foi apagada da memória; o progresso continua salvo neste aparelho.';render()}
/* importação do Gist antigo: só leitura */
function gistApi(path,tok){return fetch('https://api.github.com'+path,{headers:{'Accept':'application/vnd.github+json','Authorization':'Bearer '+tok},cache:'no-store'}).then(function(r){if(!r.ok){var e=new Error('http');e.status=r.status;throw e}return r.json()})}
function findGist(tok,page){
  return gistApi('/gists?per_page=100&page='+page,tok).then(function(list){
    for(var i=0;i<list.length;i++){if(list[i].description===GDESC&&list[i].files&&list[i].files[GFILE])return list[i]}
    if(list.length===100&&page<5)return findGist(tok,page+1);
    return null;
  });
}
function parseRemote(g){
  var f=g&&g.files&&g.files[GFILE];if(!f||!f.content)return null;
  var o=null,c=null;try{o=JSON.parse(f.content);c=cleanState(o)}catch(e){}
  if(!c||c.bad||!isObj(o.top)){var er=new Error('invalid');er.invalid=true;throw er}
  return c.s;
}
function gistRead(tok){
  tok=(tok||'').trim();if(!tok){syncMsg('Cole a chave do Gist primeiro.');return}
  syncMsg('Lendo o Gist antigo…');
  findGist(tok,1).then(function(g){return g?gistApi('/gists/'+g.id,tok):null}).then(function(full){
    var rem=full&&parseRemote(full);
    if(!rem){syncMsg('Não encontrei progresso no Gist antigo.');return}
    GIST={state:rem,n:C.conflicts(S,rem)};SYNCMSG='';render();
  }).catch(function(e){syncMsg(e&&e.invalid?'O progresso no Gist está com dados inválidos. Não apliquei nada.':syncErr(e))});
}
function gistApply(theirs){
  if(!GIST)return;var g=GIST;GIST=null;snap('antes de importar o Gist antigo');
  if(EPOCH==='0')emit('legacy.snapshot.imported','progress',{state:g.state,source:'gist',prefer:theirs});
  else replaceState(g.state);
  SYNCMSG='Progresso do Gist importado. O Gist não foi alterado.';render();
}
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
function clique(a){
  if(a==='sync-connect'){var te=document.getElementById('syncTok'),rp=document.getElementById('syncRepo');syncConnect(rp?rp.value:'',te?te.value:'')}
  else if(a==='sync-now'){syncNow(true)}
  else if(a==='sync-off'){syncOff()}
  else if(a==='gist-read'){var gt=document.getElementById('gistTok');gistRead(gt?gt.value:'')}
  else if(a==='gist-mine'){gistApply(false)}
  else if(a==='gist-theirs'){gistApply(true)}
  else if(a==='gist-no'){GIST=null;SYNCMSG='';render()}
  else return false;
  return true;
}
return {
  painel:syncPanel,clique:clique,apagarChaveAntiga:dropStoredToken,agendar:schedulePush,puxar:syncPull,
  lembrar:function(){return Store.get('sync','repo').then(function(r){if(r&&typeof r.repo==='string')GH.repo=r.repo}).catch(function(){})},
  aoOcultar:function(){if(SPT)syncNow(false)},
  aoVoltarRede:function(){syncNow(false)}
};
})();
