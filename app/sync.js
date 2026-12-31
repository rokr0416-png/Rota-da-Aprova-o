/* Sincronização por arquivos JSONL imutáveis num repositório PRIVADO do GitHub:
   devices/<aparelho>/events/<primeira>-<última>-<resumo do conteúdo>.jsonl
   Grava com a Git Data API: blob -> árvore (sobre a atual) -> commit -> atualização da branch SEM força.
   Se outro aparelho publicou no meio do caminho, a atualização é recusada e a rodada recomeça.
   O token vem como argumento e nunca é guardado aqui. */
(function(root){
'use strict';
var C=root.RotaCore,Store=root.RotaStore;
var CHUNK=200,PATH=/^devices\/([\w.-]{1,60})\/events\/(\d{8})-(\d{8})-[0-9a-f]{1,8}\.jsonl$/;
function fail(code,status){var e=new Error(code);e.code=code;e.status=status;return e}
function api(cfg,path,opt){
  opt=opt||{};
  var h={'Accept':'application/vnd.github+json','Authorization':'Bearer '+cfg.token};
  if(opt.body)h['Content-Type']='application/json';
  return fetch('https://api.github.com/repos/'+cfg.repo+path,{method:opt.method||'GET',headers:h,body:opt.body?JSON.stringify(opt.body):undefined,cache:'no-store'}).then(function(r){
    if(!r.ok)throw fail('http',r.status);
    return r.json();
  });
}
function b64utf8(s){var bin=atob(String(s).replace(/\s/g,'')),a=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return new TextDecoder().decode(a)}
function pad(n){return ('0000000'+n).slice(-8)}
/* só aceita repositório privado */
function check(cfg){
  return api(cfg,'').then(function(r){
    if(r.private!==true)throw fail('public');
    return r.default_branch||'main';
  });
}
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
/* uma rodada: lê o que há de novo, incorpora, publica o que falta. Devolve {state,received,sent,bad,unknown} */
function round(cfg,attempt){
  attempt=attempt||1;
  var ref='/git/ref/heads/'+encodeURIComponent(cfg.branch),head,tree,files,seen,ids,out={state:null,received:0,sent:0,bad:0,unknown:0};
  return api(cfg,ref).then(function(r){
    head=r.object.sha;return api(cfg,'/git/commits/'+head);
  }).then(function(c){
    tree=c.tree.sha;return api(cfg,'/git/trees/'+tree+'?recursive=1');
  }).then(function(t){
    if(t.truncated)throw fail('truncated');
    files=(t.tree||[]).filter(function(f){return f.type==='blob'&&PATH.test(f.path)});
    return Store.get('sync','seen');
  }).then(function(s){
    seen=(s&&s.repo===cfg.repo&&s.shas)||{};ids=(s&&s.repo===cfg.repo&&s.ids)||{};
    /* sumiu um arquivo já lido (repositório recriado): confere tudo de novo */
    var there={};files.forEach(function(f){there[f.sha]=1});
    if(Object.keys(seen).some(function(k){return !there[k]})){seen={};ids={}}
    var todo=files.filter(function(f){return !seen[f.sha]}),incoming=[],i=0;
    function next(){
      if(i>=todo.length)return incoming;
      var f=todo[i++],dev=PATH.exec(f.path)[1];
      return api(cfg,'/git/blobs/'+f.sha).then(function(b){
        var p=C.fromJSONL(b64utf8(b.content)),badFile=p.bad;
        p.events.forEach(function(e){
          if(e.deviceId!==dev){badFile++;return}
          if(C.classify(e)==='unknown')out.unknown++;
          incoming.push(e);ids[e.eventId]=1;
        });
        out.bad+=badFile;
        if(!badFile)seen[f.sha]=1; /* arquivo com linha ruim é relido na próxima vez */
        return next();
      });
    }
    return next();
  }).then(function(incoming){
    return Store.addRemote(incoming);
  }).then(function(r){
    out.state=r.state;out.received=r.added;
    return Store.put('sync',{k:'seen',repo:cfg.repo,shas:seen,ids:ids}).then(function(){return Store.all('events')});
  }).then(function(all){
    /* pendente = o que ainda não vi publicado, pelo identificador do evento */
    var pending=all.filter(function(e){return !ids[e.eventId]});
    if(!pending.length)return out;
    return api(cfg,'/git/trees',{method:'POST',body:{base_tree:tree,tree:chunks(pending)}}).then(function(t){
      return api(cfg,'/git/commits',{method:'POST',body:{message:'progresso: '+pending.length+' evento(s)',tree:t.sha,parents:[head]}});
    }).then(function(c){
      return api(cfg,'/git/refs/heads/'+encodeURIComponent(cfg.branch),{method:'PATCH',body:{sha:c.sha,force:false}}).catch(function(e){
        if((e.status===422||e.status===409)&&attempt<6){
          return new Promise(function(res){setTimeout(res,150*attempt+Math.random()*250)}).then(function(){
            return round(cfg,attempt+1).then(function(again){again.received+=out.received;again.retried=true;return again});
          });
        }
        throw e;
      });
    }).then(function(r){
      if(r&&r.retried!==undefined)return r;
      out.sent=pending.length;return out;
    });
  });
}
root.RotaSync={check:check,round:round,chunks:chunks};
})(this);
