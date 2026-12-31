'use strict';
var ORDER=['port','info','mat','adm','const','penal','gcm','extra','dh'];
var DISC=ORDER.map(function(id){return window.__D.find(function(d){return d.id===id})}).filter(Boolean);
var T=[],QMAP={},TOTALQ=0,N=0;
DISC.forEach(function(d){d.topicos.forEach(function(t,i){
  var key=t.k||d.id+'-'+i;t.key=key;
  var o={d:d,i:i,t:t,key:key,n:++N};T.push(o);
  o.sets=[t.q];if(t.q2)o.sets.push(t.q2);if(t.q3)o.sets.push(t.q3);
  o.sets.forEach(function(s,si){s.forEach(function(q,j){q.id=key+'-'+(si*5+j);QMAP[q.id]={q:q,o:o};TOTALQ++})});
})});
function curQ(o){var s=(S.top[o.key]||{}).set||0;return o.sets[s]||o.sets[0]}
function allQ(o){return [].concat.apply([],o.sets)}
var TBY={};T.forEach(function(o){TBY[o.key]=o});
var IV=[1,3,7,14,30];
var KEY='matriz-mucambo-v1';
/* validação, eventos e projeção ficam em core.js; o banco em store.js; a rede em sync.js */
var C=window.RotaCore,Store=window.RotaStore,Sync=window.RotaSync,Nuvem=window.RotaNuvem;
var cleanState=C.cleanState,blank=C.blank,isObj=C.isObj,isDate=C.isDate;
/* o original de uma gravação com problema fica guardado antes de qualquer nova gravação */
var BADKEY='matriz-mucambo-v1-invalido';
function keepOriginal(raw){try{localStorage.setItem(BADKEY,raw)}catch(e){}}
function badOriginal(){try{return localStorage.getItem(BADKEY)}catch(e){return null}}
