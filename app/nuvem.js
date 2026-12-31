/* Sincronização pela conta Google: login com o SDK de autenticação do Firebase (copiado para vendor/)
   e Firestore pela API REST. Cada lote é um documento imutável em users/<uid>/lotes, com eventos em JSONL. As permissões estão em firestore.rules. */
(function(root){
'use strict';
var C=root.RotaCore,Store=root.RotaStore;
var CHUNK=200,MAXB=300000,PAGE=100,FOLGA=120000;
var cfg=root.__NUVEM||null,auth=null,loading=null,enc=new TextEncoder();
function fail(code,status){var e=new Error(code);e.code=code;e.status=status;return e}
function script(src){return new Promise(function(res,rej){var s=document.createElement('script');s.src=src;s.onload=res;s.onerror=function(){s.remove();rej(fail('sdk'))};document.head.appendChild(s)})}
/* carrega o SDK e acompanha quem está conectado; o login fica salvo no aparelho */
function init(onUser){
  if(!cfg)return Promise.resolve();
  if(!loading)loading=script('vendor/firebase-app-compat.js').then(function(){return script('vendor/firebase-auth-compat.js')}).then(function(){
    var fb=root.firebase;if(!fb.apps.length)fb.initializeApp(cfg);
    auth=fb.auth();auth.languageCode='pt-BR';
    if(cfg.emulador)auth.useEmulator(cfg.emulador.auth,{disableWarnings:true});
    auth.onAuthStateChanged(onUser);
  }).catch(function(e){loading=null;throw e});
  return loading;
}
/* precisa ser chamado direto do toque, senão o navegador bloqueia a janela do Google */
function signIn(){var p=new root.firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});return auth.signInWithPopup(p)}
function signOut(){return auth.signOut()}

function base(){return (cfg.emulador?cfg.emulador.firestore:'https://firestore.googleapis.com')+'/v1/'}
function raiz(){return 'projects/'+cfg.projectId+'/databases/(default)/documents'}
function call(token,path,body){
  return fetch(base()+path,{method:body?'POST':'GET',headers:Object.assign({'Authorization':'Bearer '+token},body?{'Content-Type':'application/json'}:{}),body:body?JSON.stringify(body):undefined,cache:'no-store'}).then(function(r){
    if(!r.ok)throw fail('http',r.status);
    return r.json();
  });
}
function pad(n){return ('0000000'+n).slice(-8)}
/* blocos JSONL por aparelho, em sequência */
function chunks(events){
  var byDev={},out=[];
  events.slice().sort(function(a,b){return a.deviceId<b.deviceId?-1:a.deviceId>b.deviceId?1:a.deviceSeq-b.deviceSeq}).forEach(function(e){(byDev[e.deviceId]=byDev[e.deviceId]||[]).push(e)});
  Object.keys(byDev).forEach(function(d){
    var cur=[];
    byDev[d].forEach(function(e){
      if(cur.length&&(cur.length>=CHUNK||e.deviceSeq!==cur[cur.length-1].deviceSeq+1)){out.push(cur);cur=[]}
      cur.push(e);
    });
    if(cur.length)out.push(cur);
  });
  /* o resumo no nome garante que um arquivo publicado nunca é substituído por outro conteúdo */
  return out.map(function(c){var t=C.toJSONL(c);return {path:'devices/'+c[0].deviceId+'/events/'+pad(c[0].deviceSeq)+'-'+pad(c[c.length-1].deviceSeq)+'-'+C.checksum(t)+'.jsonl',mode:'100644',type:'blob',content:t}});
}
/* divididos também por tamanho (um documento aceita até 1 MB) */
function lotes(events){
  var out=[];
  chunks(events).forEach(function(f){
    var parte=[],tam=0;
    function fecha(){if(parte.length){chunks(parte).forEach(function(x){out.push({id:x.path.replace(/\//g,'_'),dados:x.content,events:parte})});parte=[];tam=0}}
    C.fromJSONL(f.content).events.forEach(function(e){
      var n=enc.encode(JSON.stringify(e)).length+1;
      if(tam+n>MAXB)fecha();
      parte.push(e);tam+=n;
    });
    fecha();
  });
  return out;
}
function grava(token,pai,l){
  var nome=pai+'/lotes/'+l.id;
  return call(token,raiz()+':commit',{writes:[{update:{name:nome,fields:{dados:{stringValue:l.dados}}},currentDocument:{exists:false},
    updateTransforms:[{fieldPath:'criado',setToServerValue:'REQUEST_TIME'}]}]}).catch(function(e){
    /* a resposta de uma gravação anterior se perdeu: o lote já está lá com o mesmo conteúdo */
    if(e.status!==409&&e.status!==403&&e.status!==400)throw e;
    return call(token,nome).then(function(d){if(d.fields.dados.stringValue!==l.dados)throw e},function(){throw e});
  });
}
/* lotes gravados a partir de "desde", em ordem de chegada ao servidor */
function baixa(token,pai,desde){
  var docs=[];
  function pagina(depois){
    var q={from:[{collectionId:'lotes'}],orderBy:[{field:{fieldPath:'criado'},direction:'ASCENDING'},{field:{fieldPath:'__name__'},direction:'ASCENDING'}],limit:PAGE};
    if(desde)q.where={fieldFilter:{field:{fieldPath:'criado'},op:'GREATER_THAN_OR_EQUAL',value:{timestampValue:desde}}};
    if(depois)q.startAt={values:[depois.fields.criado,{referenceValue:depois.name}],before:false};
    return call(token,pai+':runQuery',{structuredQuery:q}).then(function(r){
      var d=r.filter(function(x){return x.document}).map(function(x){return x.document});
      docs=docs.concat(d);
      return d.length<PAGE?docs:pagina(d[d.length-1]);
    });
  }
  return pagina();
}
/* uma rodada: baixa o que há de novo, incorpora, envia o que falta. Devolve {state,received,sent,bad,unknown} */
function round(){
  var user=auth&&auth.currentUser;if(!user)return Promise.reject(fail('auth'));
  var token,pai=raiz()+'/users/'+user.uid,chave=cfg.projectId+'/'+user.uid,memo,out={state:null,received:0,sent:0,bad:0,unknown:0};
  function salva(){memo.dono=chave;return Store.put('sync',memo)}
  return user.getIdToken().then(function(t){token=t;return Store.get('sync','nuvem')}).then(function(m){
    memo=m&&m.dono===chave?m:{k:'nuvem',dono:chave,desde:'',vistos:{},ids:{}};
    /* folga para gravações simultâneas que aparecem fora de ordem */
    var desde=memo.desde?new Date(Date.parse(memo.desde)-FOLGA).toISOString():'';
    return baixa(token,pai,desde);
  }).then(function(docs){
    var incoming=[];
    docs.forEach(function(d){
      var criado=d.fields.criado.timestampValue;
      if(!memo.desde||Date.parse(criado)>Date.parse(memo.desde))memo.desde=criado;
      if(memo.vistos[d.name])return;
      var p=C.fromJSONL((d.fields.dados||{}).stringValue||'');
      p.events.forEach(function(e){if(C.classify(e)==='unknown')out.unknown++;incoming.push(e);memo.ids[e.eventId]=1});
      out.bad+=p.bad;memo.vistos[d.name]=Date.parse(criado);
    });
    Object.keys(memo.vistos).forEach(function(n){if(memo.vistos[n]<Date.parse(memo.desde)-FOLGA)delete memo.vistos[n]});
    return Store.addRemote(incoming);
  }).then(function(r){
    out.state=r.state;out.received=r.added;
    return salva().then(function(){return Store.all('events')});
  }).then(function(all){
    var pend=all.filter(function(e){return !memo.ids[e.eventId]}),i=0,todo=lotes(pend);
    function next(){
      if(i>=todo.length)return out;
      var l=todo[i++];
      return grava(token,pai,l).then(function(){
        l.events.forEach(function(e){memo.ids[e.eventId]=1});out.sent+=l.events.length;
        return salva().then(next);
      });
    }
    return next();
  });
}
/* o aparelho já sincronizou com outra conta? então pede confirmação antes de juntar */
function outraConta(){
  var u=auth&&auth.currentUser;if(!u)return Promise.resolve(false);
  return Store.get('sync','nuvem').then(function(m){return !!(m&&m.dono&&m.dono!==cfg.projectId+'/'+u.uid)});
}
root.RotaNuvem={ativa:!!cfg,init:init,signIn:signIn,signOut:signOut,round:round,lotes:lotes,outraConta:outraConta};
})(this);
