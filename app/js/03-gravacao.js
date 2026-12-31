var saveTimer=null,SAVEFAIL=false,PERSISTED=false;
/* Aviso quando o navegador não consegue gravar (espaço cheio, navegação privada): sem ele o progresso se perderia em silêncio */
function warnBar(){
  var el=document.getElementById('savewarn');
  if(SAVEFAIL){
    if(!el){el=document.createElement('div');el.id='savewarn';el.className='upd';el.setAttribute('role','alert');document.body.insertBefore(el,document.body.firstChild)}
    el.innerHTML='<span>Não consegui salvar o progresso neste navegador. Baixe uma cópia em <a class="lnk" href="#dados">Dados</a> para não perder.</span>';
  }else if(el)el.remove();
}
function askPersist(){
  /* pede ao navegador que não apague os dados do app quando faltar espaço; só depois de haver progresso */
  if(PERSISTED)return;PERSISTED=true;
  try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(function(){})}catch(e){}
}
/* ---------- Gravação: cada ação vira um evento ----------
   O evento muda a tela na hora, entra num diário e é gravado no IndexedDB junto com a projeção.
   Só sai do diário depois que a transação é confirmada. */
var QUEUE=[],EPOCH='0',FLUSHING=false,LOADED=false,CH=null;
try{CH=new BroadcastChannel('rota-v2')}catch(e){}
function setFail(v){if(SAVEFAIL!==v){SAVEFAIL=v;warnBar()}}
function local(s){
  if(LSTHEME)s.theme=LSTHEME;
  try{var bk=+localStorage.getItem('rota-v2-bk');if(bk)s.bk=bk}catch(e){}
  return s;
}
function copy(o){return JSON.parse(JSON.stringify(o))}
function emit(type,entityId,payload){
  var e={schemaVersion:C.SCHEMA,eventId:Store.uid(),deviceId:'pendente',deviceSeq:1,lamport:0,occurredAt:Date.now(),type:type,entityId:entityId,epoch:EPOCH,payload:copy(payload)};
  if(C.classify(e)!=='ok'){if(window.console)console.error('evento inválido',type);return}
  S=local(C.apply(S,e));
  if(C.isEpochType(type))EPOCH=e.eventId;
  QUEUE.push(e);
  try{Store.journalSet(Store.journal().concat([e]))}catch(x){}
  flush();
  if(!PERSISTED&&hasData(S))askPersist();
}
function flush(){
  if(FLUSHING||!QUEUE.length)return Promise.resolve();
  FLUSHING=true;var batch=QUEUE.slice();
  return Store.commit(batch).then(function(r){
    var ids={};batch.forEach(function(e){ids[e.eventId]=1});
    QUEUE=QUEUE.filter(function(e){return !ids[e.eventId]});
    try{Store.journalSet(Store.journal().filter(function(e){return !ids[e.eventId]}))}catch(x){}
    FLUSHING=false;setFail(false);
    if(QUEUE.length)return flush();
    refresh(r);
    if(CH)try{CH.postMessage('mudou')}catch(x){}
    mirror();SyncRepo.agendar();SyncGoogle.agendar();
  }).catch(function(err){FLUSHING=false;setFail(true)});
}
/* troca o estado em memória pelo reconstruído do banco; redesenha só se mudou algo (outra aba, nuvem, backup) */
function refresh(r){
  var next=local(r.state),mudou=C.canon(core(next))!==C.canon(core(S));
  S=next;EPOCH=r.epoch;
  if(mudou&&LOADED)render();
}
function core(o){var c=Object.assign({},o);delete c.at;delete c.theme;delete c.bk;return c}
function reload(){
  if(QUEUE.length)return Promise.resolve();
  return Store.verify(false).then(function(v){if(!QUEUE.length)refresh({state:v.state,epoch:C.currentEpoch(v.events)})}).catch(function(){});
}
if(CH)CH.onmessage=function(){reload()};
/* primeira abertura migra a v1; as próximas reconstroem o estado a partir dos eventos */
function boot(){
  var raw=null,v1=null;
  try{raw=localStorage.getItem(KEY)}catch(e){}
  if(raw){var loaded=null;try{loaded=cleanState(JSON.parse(raw))}catch(e){}if(!loaded||loaded.bad)keepOriginal(raw);if(loaded)v1=loaded.s}
  if(v1&&v1.theme&&!LSTHEME){LSTHEME=v1.theme;try{localStorage.setItem(TKEY,LSTHEME)}catch(e){}}
  try{if(v1&&v1.bk&&!localStorage.getItem('rota-v2-bk'))localStorage.setItem('rota-v2-bk',String(v1.bk))}catch(e){}
  SyncRepo.apagarChaveAntiga();
  QUEUE=Store.journal().filter(function(e){return C.classify(e)==='ok'});
  if(v1)S=local(copy(v1));
  return Store.open().then(function(){return Store.migrate(raw,v1,Date.now())}).then(flush)
    .then(function(){return Store.verify(true)})
    .then(function(v){S=local(v.state);EPOCH=C.currentEpoch(v.events);QUEUE.forEach(function(e){S=local(C.apply(S,e))})})
    .catch(function(){QUEUE.forEach(function(e){S=local(C.apply(S,e))});setFail(true)});
}
/* modo artefato do Claude: a conta guarda uma cópia; o que vier de outro aparelho entra como legado (só soma) */
function mirror(){
  if(!dbDoc)return;
  clearTimeout(saveTimer);saveTimer=setTimeout(function(){
    var sent=copy(S);
    try{Promise.resolve(dbDoc.set(sent)).then(function(){return Store.put('sync',{k:'claude',hash:C.checksum(C.canon(core(sent)))})}).catch(function(){})}catch(e){}
  },900);
}
function lim(p){return Promise.race([Promise.resolve(p),new Promise(function(r){setTimeout(function(){r(null)},10000)})])}
function ready(){READY=true;render()}
function initStore(){
  if(!window.claude||!window.claude.use)return;
  (async function(){
    try{
      var db=await lim(window.claude.use('db')),user=await lim(window.claude.use('user'));
      try{DL=await lim(window.claude.use('downloads'))}catch(e){}
      if(!db||!user){ready();return}
      var id=await lim(user.id());if(!id){ready();return}
      var ref=db.doc('data/users/'+id+'/state');
      var snap=await lim(ref.get());if(!snap){ready();return}
      var rem=null;if(snap.exists&&snap.data()){rem=cleanState(JSON.parse(JSON.stringify(snap.data())));if(rem.bad){CLOUDBAD=true;ready();return}}
      dbDoc=ref;storeMode='cloud';
      if(rem&&hasData(rem.s)){
        var last=null;try{last=await Store.get('sync','claude')}catch(e){}
        var h=C.checksum(C.canon(core(rem.s)));
        if((!last||last.hash!==h)&&C.canon(core(rem.s))!==C.canon(core(S))){
          emit('legacy.snapshot.imported','progress',{state:rem.s,source:'claude',prefer:false});
          try{await Store.put('sync',{k:'claude',hash:h})}catch(e){}
        }else mirror();
      }else mirror();
      ready();
    }catch(e){ready()}
  })();
}
