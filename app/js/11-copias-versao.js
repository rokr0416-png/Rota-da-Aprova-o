var IMP=null,IMPBAD=0,IMPMSG='';
/* ---------- Backup v2 e substituição ---------- */
function exportData(){
  var at=Date.now();
  Promise.all([Store.all('events'),Store.all('legacy'),Store.get('meta','device')]).then(function(r){return r}).catch(function(){return [QUEUE,[],null]}).then(function(r){
    var body={state:S,events:r[0],legacy:r[1]};
    body=copy(body);
    dlFile('progresso-matriz-mucambo.json',JSON.stringify({backupVersion:2,deviceId:r[2]?r[2].deviceId:null,exportedAt:at,state:body.state,events:body.events,legacy:body.legacy,checksum:C.checksum(C.canon(body))},null,1));
    try{localStorage.setItem('rota-v2-bk',String(at))}catch(e){}
    S.bk=at;render();
  });
}
/* lança erro se qualquer parte estiver inválida: um arquivo ruim nunca é aplicado pela metade */
function readBackup(o){
  if(o.backupVersion!==2||!Array.isArray(o.events)||!Array.isArray(o.legacy))throw 0;
  if(C.checksum(C.canon({state:o.state,events:o.events,legacy:o.legacy}))!==o.checksum)throw 0;
  var st=cleanState(o.state);if(st.bad)throw 0;
  o.events.forEach(function(e){if(C.classify(e)==='invalid')throw 0});
  return {state:st.s,events:o.events};
}
function mergeEvents(events){
  return flush().then(function(){return Store.addRemote(events)}).then(function(r){return Store.verify(false).then(function(v){
    refresh({state:v.state,epoch:C.currentEpoch(v.events)});
    if(CH)try{CH.postMessage('mudou')}catch(x){}
    mirror();SyncRepo.agendar();SyncGoogle.agendar();
  })});
}
function replaceState(st){var p=copy(st);delete p.theme;delete p.bk;emit('progress.imported','progress',{state:p})}
var BUILD=window.__BUILD||{id:'local',at:'—'};
var CANUPD=!(window.claude&&window.claude.use)&&/^https?:$/.test(location.protocol),UPDMSG='',UPDNEW=null,UPDLAST=0;
function dlFile(name,text){
  if(DL){try{DL.save({filename:name,data:text}).catch(function(){});return}catch(e){}}
  try{var bl=new Blob([text],{type:'application/json'}),u=URL.createObjectURL(bl),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){a.remove();URL.revokeObjectURL(u)},800)}catch(e){}
}
function updBar(){
  var el=document.getElementById('upd');if(!el)return;
  if(UPDNEW){el.hidden=false;el.innerHTML='<span>Há uma versão nova do app.</span> <button type="button" class="btn pri" data-act="upd-go">Atualizar agora</button>'}
  else{el.hidden=true;el.innerHTML=''}
}
function checkUpdate(manual){
  if(!CANUPD)return;
  var now=Date.now();if(!manual&&now-UPDLAST<60000)return;UPDLAST=now;
  if(manual){UPDMSG='Verificando…';var m0=document.getElementById('updmsg');if(m0)m0.textContent=UPDMSG}
  fetch('version.json?t='+now,{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){
    if(j&&j.id&&j.id!==BUILD.id){UPDNEW=j;UPDMSG='Há uma versão nova ('+j.at+').'}
    else{UPDNEW=null;UPDMSG='Você está na versão mais recente.'}
    updBar();var m=document.getElementById('updmsg');if(m)m.textContent=UPDMSG;
  }).catch(function(){if(manual){UPDMSG='Não consegui verificar agora. Confira a conexão.';var m=document.getElementById('updmsg');if(m)m.textContent=UPDMSG}});
}
function applyUpdate(){
  var u=location.pathname+'?v='+encodeURIComponent((UPDNEW&&UPDNEW.id)||Date.now())+(location.hash||'');
  flush().then(function(){location.replace(u)});
}

/* ---------- Cópias de segurança automáticas ----------
   Antes de qualquer ação que substitui o progresso (importar arquivo, zerar, usar o da nuvem, restaurar) o app guarda
   uma cópia do que existia. Ficam até 6 neste aparelho; as de sincronização são limitadas a 1 a cada 6 horas. */
var SNAPK='matriz-mucambo-v1-snap';
function snapList(){
  try{var a=JSON.parse(localStorage.getItem(SNAPK)||'[]');return Array.isArray(a)?a.filter(function(x){return x&&x.t&&x.s&&typeof x.s.top==='object'&&x.s.top}):[]}catch(e){return []}
}
function snap(why,auto){
  if(!hasData(S))return;
  var l=snapList(),now=Date.now();
  if(auto&&l.some(function(x){return x.auto&&now-x.t<21600000}))return;
  l.unshift({t:now,why:why,auto:!!auto,s:S});
  while(l.length>6){var k=-1;for(var i=l.length-1;i>=0;i--){if(l[i].auto){k=i;break}}l.splice(k>=0?k:l.length-1,1)}
  try{localStorage.setItem(SNAPK,JSON.stringify(l))}catch(e){try{localStorage.setItem(SNAPK,JSON.stringify(l.slice(0,2)))}catch(e2){}}
}
function snapPanel(){
  var l=snapList();if(!l.length)return '';
  var h='<section class="panel"><h2>Cópias de segurança automáticas</h2><p class="muted">O app guarda neste aparelho uma cópia do progresso antes de importar, zerar ou trocar pelo da nuvem. Restaurar também guarda uma cópia do que existia agora, então dá para desfazer.</p><div class="tw"><table><thead><tr><th>Quando</th><th>Motivo</th><th>Conteúdo</th><th></th></tr></thead><tbody>';
  l.forEach(function(x,i){
    var a=Object.keys(x.s.ans||{}).length;
    h+='<tr><td>'+esc(new Date(x.t).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}))+'</td><td>'+esc(x.why||'')+'</td><td>'+nRev(x.s)+' revisados · '+a+' respostas</td><td><button class="btn flat" data-act="snaprest" data-key="'+i+'" aria-label="Restaurar a cópia de '+esc(new Date(x.t).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}))+'">Restaurar</button></td></tr>';
  });
  return h+'</tbody></table></div></section>';
}
function bkNote(){
  if(!hasData(S))return '';
  if(!S.bk)return '<p class="muted" style="margin:10px 0 0">Você ainda não baixou um arquivo de segurança. Baixe de vez em quando: é a cópia que fica fora do navegador.</p>';
  var d=Math.floor((Date.now()-S.bk)/86400000);
  return '<p class="muted" style="margin:10px 0 0">Último arquivo baixado em '+new Date(S.bk).toLocaleDateString('pt-BR')+(d>=14?' (há '+d+' dias). Vale baixar outro.':'.')+'</p>';
}

