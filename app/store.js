/* Persistência local principal: IndexedDB.
   meta        dispositivo, contadores (sequência e relógio lógico), marcadores de migração
   events      registro só de acréscimo (chave: eventId; nunca há put nem delete aqui)
   projections estado derivado, regenerável a qualquer momento
   legacy      cópias originais da v1
   sync        repositório escolhido, arquivos remotos já lidos (nunca o token)
   O diário em localStorage cobre o intervalo entre o toque e o fim da transação, ou um IndexedDB indisponível. */
(function(root){
'use strict';
var C=root.RotaCore;
var DBNAME='rota-v2',VERSION=1,JOURNAL='rota-v2-journal';
var db=null,chain=Promise.resolve();
function uid(){
  var a=new Uint8Array(12);(root.crypto||root.msCrypto).getRandomValues(a);
  return Array.prototype.map.call(a,function(x){return (x<16?'0':'')+x.toString(16)}).join('');
}
function open(){
  return new Promise(function(res,rej){
    if(!root.indexedDB){rej(new Error('sem IndexedDB'));return}
    var rq=root.indexedDB.open(DBNAME,VERSION);
    rq.onupgradeneeded=function(){
      var d=rq.result,ev;
      if(!d.objectStoreNames.contains('meta'))d.createObjectStore('meta',{keyPath:'k'});
      if(!d.objectStoreNames.contains('events')){
        ev=d.createObjectStore('events',{keyPath:'eventId'});
        ev.createIndex('device_seq',['deviceId','deviceSeq']); /* não é único: um navegador clonado repete número */
        ev.createIndex('occurredAt','occurredAt');ev.createIndex('type','type');ev.createIndex('entityId','entityId');
      }
      if(!d.objectStoreNames.contains('projections'))d.createObjectStore('projections',{keyPath:'k'});
      if(!d.objectStoreNames.contains('legacy'))d.createObjectStore('legacy',{keyPath:'id'});
      if(!d.objectStoreNames.contains('sync'))d.createObjectStore('sync',{keyPath:'k'});
    };
    rq.onsuccess=function(){
      db=rq.result;
      db.onversionchange=function(){db.close();db=null};
      db.onclose=function(){db=null};
      res(db);
    };
    rq.onerror=function(){rej(rq.error)};
  });
}
function req(r){return new Promise(function(res,rej){r.onsuccess=function(){res(r.result)};r.onerror=function(){rej(r.error)}})}
/* roda fn dentro de UMA transação; só resolve quando ela é confirmada no disco */
function tx(stores,mode,fn){
  return (db?Promise.resolve(db):open()).then(function(d){
    return new Promise(function(res,rej){
      var t=d.transaction(stores,mode),out;
      t.oncomplete=function(){res(out)};
      t.onabort=function(){rej(t.error||new Error('transação abortada'))};
      /* um erro dentro de um retorno da transação também a cancela, em vez de escapar solto */
      function safe(f){return function(){try{return f.apply(this,arguments)}catch(e){try{t.abort()}catch(x){}rej(e)}}}
      try{fn(t,function(v){out=v},safe)}catch(e){try{t.abort()}catch(x){}rej(e)}
    });
  });
}
function serial(fn){var p=chain.then(fn);chain=p.catch(function(){});return p}
function journal(){try{var a=JSON.parse(root.localStorage.getItem(JOURNAL)||'[]');return Array.isArray(a)?a:[]}catch(e){return []}}
function journalSet(a){if(a.length)root.localStorage.setItem(JOURNAL,JSON.stringify(a));else root.localStorage.removeItem(JOURNAL)}

/* grava eventos locais: numera e acrescenta na mesma transação que atualiza a projeção */
function commit(drafts){
  var result;
  return tx(['meta','events','projections'],'readwrite',function(t,done,safe){
    var meta=t.objectStore('meta'),evs=t.objectStore('events'),proj=t.objectStore('projections');
    meta.get('device').onsuccess=safe(function(){
      var m=this.result;
      if(!m){m={k:'device',deviceId:uid(),seq:0,lamport:0}}
      evs.getAllKeys().onsuccess=safe(function(){
        var have={};this.result.forEach(function(k){have['$'+k]=1});
        var added=[];
        drafts.forEach(function(d){
          if(have['$'+d.eventId])return; /* já gravado (reexecução do diário) */
          have['$'+d.eventId]=1;
          var e=Object.assign({},d,{deviceId:m.deviceId,deviceSeq:++m.seq,lamport:++m.lamport});
          evs.add(e);added.push(e);
        });
        meta.put(m);
        evs.getAll().onsuccess=safe(function(){
          var all=this.result,state=C.project(all);
          proj.put({k:'state',state:state,count:all.length,version:C.SCHEMA});
          result={state:state,epoch:C.currentEpoch(all),count:all.length,added:added};done(result);
        });
      });
    });
  });
}
/* acrescenta eventos vindos de fora (nuvem ou backup): deduplica por eventId e reconstrói */
function addRemote(events){
  return serial(function(){
    return tx(['meta','events','projections'],'readwrite',function(t,done,safe){
      var meta=t.objectStore('meta'),evs=t.objectStore('events'),proj=t.objectStore('projections');
      meta.get('device').onsuccess=safe(function(){
        var m=this.result||{k:'device',deviceId:uid(),seq:0,lamport:0};
        evs.getAll().onsuccess=safe(function(){
          var all=this.result,have={},added=0;
          all.forEach(function(e){have['$'+e.eventId]=1});
          events.forEach(function(e){
            if(C.classify(e)==='invalid'||have['$'+e.eventId])return; /* a identidade é o eventId */
            have['$'+e.eventId]=1;
            evs.add(e);all.push(e);added++;
            m.lamport=Math.max(m.lamport,e.lamport);
            if(e.deviceId===m.deviceId)m.seq=Math.max(m.seq,e.deviceSeq);
          });
          meta.put(m);
          var state=C.project(all);
          proj.put({k:'state',state:state,count:all.length,version:C.SCHEMA});
          done({state:state,added:added,count:all.length});
        });
      });
    });
  });
}
function all(store){return tx([store],'readonly',function(t,done,safe){t.objectStore(store).getAll().onsuccess=function(){done(this.result)}})}
function get(store,key){return tx([store],'readonly',function(t,done,safe){t.objectStore(store).get(key).onsuccess=function(){done(this.result)}})}
function put(store,val){if(store==='events')return Promise.reject(new Error('eventos só por acréscimo'));return tx([store],'readwrite',function(t){t.objectStore(store).put(val)})}
/* compara a projeção guardada com a reconstrução a partir dos eventos; se divergir, regrava */
function verify(repair){
  return serial(function(){
    return Promise.all([all('events'),get('projections','state')]).then(function(r){
      var state=C.project(r[0]),same=!!r[1]&&C.canon(r[1].state)===C.canon(state);
      if(same||!repair)return {same:same,state:state,events:r[0]};
      return put('projections',{k:'state',state:state,count:r[0].length,version:C.SCHEMA}).then(function(){return {same:false,state:state,events:r[0]}});
    });
  });
}
/* Primeira abertura: preserva o original e cria o evento de legado, tudo na mesma transação (ou tudo ou nada). */
function migrate(raw,state,now){
  var hash=raw?C.checksum(raw):'';
  return serial(function(){
    return tx(['meta','events','legacy','projections'],'readwrite',function(t,done,safe){
      var meta=t.objectStore('meta'),evs=t.objectStore('events'),leg=t.objectStore('legacy'),proj=t.objectStore('projections');
      meta.get('migration').onsuccess=function(){
        var mg=this.result;
        if(mg&&(mg.hashes.indexOf(hash)>=0||!raw)){done(false);return}
        meta.get('device').onsuccess=function(){
          var m=this.result||{k:'device',deviceId:uid(),seq:0,lamport:0};
          function add(id,type,payload){
            var e={schemaVersion:C.SCHEMA,eventId:id,deviceId:m.deviceId,deviceSeq:++m.seq,lamport:++m.lamport,occurredAt:now,type:type,entityId:'progress',epoch:'0',payload:payload};
            evs.add(e);
          }
          if(raw){
            leg.put({id:'v1-'+hash,at:now,raw:raw});
            if(state)add('legacy-'+m.deviceId+'-'+hash,'legacy.snapshot.imported',{state:state,source:'local',prefer:false});
          }
          if(!mg){add('migration-'+m.deviceId,'migration.completed',{});mg={k:'migration',at:now,hashes:[]}}
          mg.hashes.push(hash);meta.put(mg);meta.put(m);
          evs.getAll().onsuccess=function(){proj.put({k:'state',state:C.project(this.result),count:this.result.length,version:C.SCHEMA});done(true)};
        };
      };
    });
  });
}
root.RotaStore={uid:uid,open:open,commit:function(d){return serial(function(){return commit(d)})},addRemote:addRemote,all:all,get:get,put:put,verify:verify,migrate:migrate,
  journal:journal,journalSet:journalSet};
})(this);
