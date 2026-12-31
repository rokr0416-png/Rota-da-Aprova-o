/* ---------- Sincronização pela conta Google (nuvem.js) ---------- */
/* a sincronização antiga (GitHub/Gist) guardava dados de acesso no navegador: apaga */
function apagarChaveAntiga(){try{localStorage.removeItem('matriz-mucambo-sync')}catch(e){}}
var CANSYNC=CANUPD;
var SyncGoogle=(function(){
var NV={user:null,pronto:false,outra:false,busy:false,dirty:false,timer:null,pull:0,last:0,msg:''};
var CANNUVEM=CANSYNC&&Nuvem.ativa;
function nvRender(){if(LOADED&&route().v==='dados')render()}
function nvErr(e){
  var st=e&&e.status,c=String((e&&e.code)||'');
  if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request')return 'Login cancelado.';
  if(c==='auth/popup-blocked')return 'O navegador bloqueou a janela do Google. Permita pop-ups para este site e tente de novo.';
  if(c==='auth/unauthorized-domain')return 'Este endereço não está autorizado no projeto Firebase.';
  if(st===401||st===403)return 'O servidor recusou o acesso. Saia e entre de novo.';
  if(st===429)return 'O limite diário gratuito do servidor acabou. O progresso continua neste aparelho e sincroniza depois.';
  return 'Sem conexão agora. O progresso continua salvo neste aparelho e sincroniza depois.';
}
function nvOn(){return !!(CANNUVEM&&NV.user&&!NV.outra)}
function nvUser(u){
  NV.user=u;NV.pronto=true;NV.outra=false;NV.msg='';
  if(!u){clearTimeout(NV.timer);NV.timer=null;nvRender();return}
  NV.outra=true;
  Nuvem.outraConta().then(function(o){NV.outra=o;nvRender();if(!o)nvSync(false)}).catch(function(e){NV.msg=nvErr(e);nvRender()});
}
function nvStart(){if(CANNUVEM)Nuvem.init(nvUser).catch(function(){NV.msg='Não consegui carregar o login. Verifique a internet.';nvRender()})}
function nuvemPush(){if(!nvOn())return;clearTimeout(NV.timer);NV.timer=setTimeout(function(){nvSync(false)},2500)}
function nvSync(manual){
  clearTimeout(NV.timer);NV.timer=null;
  if(!nvOn())return;
  if(NV.busy){NV.dirty=true;return}
  NV.busy=true;NV.pull=Date.now();if(manual){NV.msg='Sincronizando…';nvRender()}
  flush().then(function(){
    if(QUEUE.length)throw new Error('pendente');
    return Nuvem.round();
  }).then(function(r){
    return Store.verify(false).then(function(v){
      if(!QUEUE.length)refresh({state:v.state,epoch:C.currentEpoch(v.events)});
      if(r.received){if(CH)try{CH.postMessage('mudou')}catch(x){}mirror()}
      NV.last=Date.now();
      NV.msg='Sincronizado: '+r.sent+' registro(s) enviado(s), '+r.received+' recebido(s).'+(r.bad?' Ignorei '+r.bad+' linha(s) inválida(s) na nuvem.':'')+(r.unknown?' Há registros de uma versão mais nova do app: atualize este aparelho.':'');
    });
  }).catch(function(e){NV.msg=nvErr(e)}).then(function(){
    NV.busy=false;
    if(NV.dirty){NV.dirty=false;nuvemPush()}
    nvRender();
  });
}
function nvPull(){if(nvOn()&&Date.now()-NV.pull>30000)nvSync(false)}
function nvPanel(){
  if(!CANNUVEM)return '';
  var h='<section class="panel" id="nuvem"><h2>Sincronizar com sua conta Google</h2>';
  if(!NV.user){
    h+='<p class="muted">Entre uma vez em cada aparelho e o progresso passa a ir e voltar sozinho. O login fica salvo: em aparelho que não é seu, toque em Sair.</p>';
    h+='<div class="row"><button class="btn pri" data-act="nv-in"'+(NV.pronto?'':' disabled')+'>Entrar com Google</button></div>';
  }else if(NV.outra){
    h+='<p class="muted" role="alert">Este aparelho já sincronizou com outra conta. Juntar o progresso daqui à conta <b>'+esc(NV.user.email||'')+'</b>?</p>';
    h+='<div class="row"><button class="btn" data-act="nv-join">Juntar e sincronizar</button><button class="btn flat" data-act="nv-out">Sair</button></div>';
  }else{
    h+='<p class="muted">Conectado como <b>'+esc(NV.user.email||'')+'</b>.'+(NV.last?' Última sincronização: '+new Date(NV.last).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+'.':'')+'</p>';
    h+='<div class="row"><button class="btn" data-act="nv-now">Sincronizar agora</button><button class="btn flat" data-act="nv-out">Sair</button></div>';
    h+='<p class="muted" style="margin:10px 0 0">Zerar ou substituir o progresso vale para todos os aparelhos. Sair não apaga o progresso deste aparelho.</p>';
  }
  if(NV.msg)h+='<p class="muted" id="nvmsg" role="status" style="margin:10px 0 0">'+esc(NV.msg)+'</p>';
  return h+'</section>';
}
function clique(a){
  if(a==='nv-in'){NV.msg='';Nuvem.signIn().catch(function(err){NV.msg=nvErr(err);nvRender()})}
  else if(a==='nv-out'){Nuvem.signOut()}
  else if(a==='nv-join'){NV.outra=false;nvSync(true)}
  else if(a==='nv-now'){nvSync(true)}
  else return false;
  return true;
}
return {
  painel:nvPanel,clique:clique,ligada:nvOn,iniciar:nvStart,agendar:nuvemPush,puxar:nvPull,
  aoOcultar:function(){if(NV.timer)nvSync(false)},
  aoVoltarRede:function(){if(CANNUVEM&&!NV.pronto)nvStart();else nvSync(false)}
};
})();
