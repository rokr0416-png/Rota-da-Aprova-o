/* ---------- Sincronização entre aparelhos ----------
   Arquivos JSONL por aparelho num repositório privado. A chave fica só na memória desta aba. */
var SKEY='matriz-mucambo-sync',GH={repo:'',branch:'',token:'',last:0},OLD={gist:'',removed:false},SYNCMSG='',SYNCBUSY=false,SYNCDIRTY=false,SPT=null,SYNCPULL=0,GIST=null;
var GDESC='Rota da Aprovação — progresso',GFILE='progresso.json';
var CANSYNC=CANUPD;
/* a versão anterior guardava a chave no navegador: sai na primeira abertura */
function dropStoredToken(){
  try{var r=localStorage.getItem(SKEY);if(!r)return;var o=JSON.parse(r)||{};
    OLD.gist=typeof o.gist==='string'?o.gist:'';OLD.removed=!!(o.token||o.removed);
    localStorage.setItem(SKEY,JSON.stringify({gist:OLD.gist,removed:OLD.removed}));
  }catch(e){try{localStorage.removeItem(SKEY)}catch(x){}}
}
function hasData(o){return !!(o&&(Object.keys(o.top||{}).length||Object.keys(o.ans||{}).length))}
function nRev(o){return Object.keys((o&&o.top)||{}).filter(function(k){return o.top[k]&&o.top[k].rev}).length}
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
      if(r.received){mirror();nuvemPush()}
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
