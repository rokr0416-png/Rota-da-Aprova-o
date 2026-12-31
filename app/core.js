/* Núcleo sem DOM e sem rede: validação, eventos, projeção determinística e compatibilidade com o formato v1.
   Usado pelo app no navegador (window.RotaCore) e pelos testes no Node (require). */
(function(root){
'use strict';
var IV=[1,3,7,14,30];
function blank(){return {v:1,top:{},ans:{},err:{},fix:{},flag:{},sims:[],run:null,at:0}}

/* ---------- Validação (formato v1 e conteúdo dos eventos) ----------
   O que não tem o formato esperado é descartado e contado. Campos desconhecidos com chave segura são mantidos. */
function isObj(x){return !!x&&typeof x==='object'&&!Array.isArray(x)}
function isKey(k){return typeof k==='string'&&/^[\w.-]{1,60}$/.test(k)&&!(k in {})}
function isInt(x){return typeof x==='number'&&x>=0&&x%1===0}
function isNum(x){return typeof x==='number'&&isFinite(x)}
function isDate(x){return typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)}
function isMark(x){return x===true||x===false||x===0||x===1}
function isChoice(x){return x===0||x===1||x===2||x===3}
function isAny(){return true}
function isOrd(o){return Array.isArray(o)&&o.length===4&&[0,1,2,3].every(function(n){return o.indexOf(n)>=0})}
function isRun(x){
  return isObj(x)&&isInt(x.i)&&(x.t0===undefined||isNum(x.t0))&&(x.sid===undefined||isKey(x.sid))&&Array.isArray(x.qs)&&x.i<x.qs.length&&x.qs.every(function(q){
    return isObj(q)&&isKey(q.id)&&isOrd(q.ord)&&(q.ch===undefined||q.ch===null||isChoice(q.ch))});
}
function cleanState(o){
  var bad=0,r=blank();
  if(!isObj(o))return {s:r,bad:1};
  function rec(v,rules){
    var out={};
    Object.keys(v).forEach(function(k){if(isKey(k)&&(!rules[k]||rules[k](v[k])))out[k]=v[k];else bad++});
    return out;
  }
  function map(v,one){
    var out={};
    if(v===undefined)return out;
    if(!isObj(v)){bad++;return out}
    Object.keys(v).forEach(function(k){var x=isKey(k)?one(v[k]):undefined;if(x===undefined)bad++;else out[k]=x});
    return out;
  }
  function only(test){return function(x){return test(x)?x:undefined}}
  var rest=rec(o,{top:isAny,ans:isAny,err:isAny,fix:isAny,flag:isAny,sims:isAny,run:isAny,plan:isAny,
    v:isInt,at:isNum,bk:isNum,theme:function(x){return x==='auto'||x==='dark'||x==='light'}});
  Object.keys(rest).forEach(function(k){r[k]=rest[k]});
  r.top=map(o.top,function(t){return isObj(t)?rec(t,{open:isMark,rev:isInt,fast:isMark,dom:isMark,set:function(x){return isInt(x)&&x<10},first:isDate,last:isDate,due:isDate}):undefined});
  r.ans=map(o.ans,function(a){if(!isObj(a)||typeof a.ok!=='boolean')return undefined;return rec(a,{ch:isChoice,t:isNum})});
  r.err=map(o.err,only(isInt));
  r.fix=map(o.fix,only(isDate));
  r.flag=map(o.flag,only(isMark));
  r.sims=[];
  if(Array.isArray(o.sims))o.sims.forEach(function(s){
    if(isObj(s)&&isDate(s.date)&&isInt(s.total)&&isInt(s.ok)&&s.ok<=s.total)r.sims.push(rec(s,{ms:isNum,by:isObj,sid:isKey}));else bad++});
  else if(o.sims!==undefined)bad++;
  r.run=null;
  if(isRun(o.run))r.run=o.run;else if(o.run!==undefined&&o.run!==null)bad++;
  if(o.plan!==undefined){
    if(isObj(o.plan)){
      r.plan=rec(o.plan,{date:function(x){return x===''||isDate(x)},days:function(x){return Array.isArray(x)&&x.every(function(d){return isInt(d)&&d<7})},
        goal:isInt,gu:isInt,nd:isInt,warn:function(x){return x===''||x==='short'||x==='fast'},start:isDate,asg:isObj,auto:isMark});
      if(r.plan.asg)r.plan.asg=map(r.plan.asg,only(isDate));
    }else{delete r.plan;bad++}
  }
  return {s:r,bad:bad};
}

/* ---------- União de estados v1 (só para o legado) ----------
   Vem da sincronização anterior. Sem base comum, soma os dois lados. Tem limites conhecidos (contadores
   concorrentes e campos do mesmo tópico), por isso não é usada entre eventos da v2. */
function canon(x){return JSON.stringify(x,function(k,v){return isObj(v)?Object.keys(v).sort().reduce(function(o,n){o[n]=v[n];return o},{}):v})}
function unionState(a,b){
  var out=Object.assign({},a,b);
  var BOTH={
    top:function(l,r){var w=(r.rev||0)>(l.rev||0)||(r.rev||0)===(l.rev||0)&&(r.last||'')>(l.last||'')?r:l,o=Object.assign({},w);if(l.dom||r.dom)o.dom=1;return o},
    ans:function(l,r){return (r.t||0)>(l.t||0)?r:l},
    err:function(l,r){return Math.max(l,r)},
    fix:function(l,r){return r>l?r:l},
    flag:function(l){return l}};
  Object.keys(BOTH).forEach(function(n){
    var o={},A=a[n]||{},B=b[n]||{};
    Object.keys(Object.assign({},A,B)).forEach(function(k){o[k]=!(k in A)?B[k]:!(k in B)?A[k]:BOTH[n](A[k],B[k])});
    out[n]=o;
  });
  var seen={},sims=[];(a.sims||[]).concat(b.sims||[]).forEach(function(s){var c=canon(s);if(!seen[c]){seen[c]=1;sims.push(s)}});
  out.sims=sims.sort(function(x,y){return x.date<y.date?-1:x.date>y.date?1:0}).slice(-60);
  if(!out.run)out.run=a.run||b.run||null;
  out.at=Math.max(a.at||0,b.at||0);
  return out;
}
/* campos em que dois estados v1 discordam (para a tela pedir uma decisão) */
function conflicts(a,b){
  var n=0;
  ['top','ans','err','fix'].forEach(function(f){var A=a[f]||{},B=b[f]||{};Object.keys(A).forEach(function(k){if(k in B&&canon(f==='ans'?A[k].ok:A[k])!==canon(f==='ans'?B[k].ok:B[k]))n++})});
  ['plan','run'].forEach(function(f){if(a[f]&&b[f]&&canon(a[f])!==canon(b[f]))n++});
  return n;
}

/* ---------- Eventos ---------- */
var SCHEMA=1;
function cleanPayloadState(s){var c=cleanState(s);return c.bad?null:c}
var TYPES={
  'question.answered':function(p){return typeof p.ok==='boolean'&&(p.ch===undefined||isChoice(p.ch))&&isDate(p.day)&&(p.mode==='topic'||p.mode==='errbook'||p.mode==='flag')},
  'question.flag_changed':function(p){return typeof p.on==='boolean'},
  'topic.opened':function(){return true},
  'topic.reviewed':function(p){return isDate(p.day)&&typeof p.fast==='boolean'},
  'topic.unreviewed':function(){return true},
  'topic.question_set_changed':function(p){return isInt(p.set)&&p.set<10&&typeof p.dom==='boolean'&&Array.isArray(p.clear)&&p.clear.every(isKey)},
  'plan.updated':function(p){return isObj(p.plan)&&typeof p.auto==='boolean'&&!!cleanPayloadState({plan:p.plan})},
  'simulation.started':function(p){return isKey(p.sid)&&isNum(p.t0)&&Array.isArray(p.qs)&&p.qs.length>0&&p.qs.length<=100&&p.qs.every(function(q){return isObj(q)&&isKey(q.id)&&isOrd(q.ord)})},
  'simulation.question_answered':function(p){return isKey(p.sid)&&isInt(p.i)&&isChoice(p.ch)},
  'simulation.advanced':function(p){return isKey(p.sid)&&isInt(p.i)},
  'simulation.completed':function(p){return isKey(p.sid)&&isDate(p.day)&&isNum(p.ms)&&Array.isArray(p.results)&&p.results.length<=100&&p.results.every(function(r){return isObj(r)&&isKey(r.id)&&typeof r.ok==='boolean'&&isKey(r.d)})},
  'simulation.abandoned':function(p){return isKey(p.sid)},
  'progress.reset':function(p){return p.plan===undefined||p.plan===null||!!cleanPayloadState({plan:p.plan})},
  'progress.imported':function(p){return isObj(p.state)&&!!cleanPayloadState(p.state)},
  'legacy.snapshot.imported':function(p){return isObj(p.state)&&!!cleanPayloadState(p.state)&&isKey(p.source)&&typeof p.prefer==='boolean'},
  'migration.completed':function(){return true}
};
function isEpochType(t){return t==='progress.reset'||t==='progress.imported'}
/* envelope: o que todo evento precisa ter, de qualquer versão */
function validEnvelope(e){
  return isObj(e)&&isInt(e.schemaVersion)&&isKey(e.eventId)&&isKey(e.deviceId)&&isInt(e.deviceSeq)&&e.deviceSeq>0&&isInt(e.lamport)&&isNum(e.occurredAt)&&
    typeof e.type==='string'&&e.type.length<80&&isKey(e.entityId)&&isKey(e.epoch)&&isObj(e.payload);
}
/* 'ok' aplica · 'unknown' guarda sem aplicar (versão mais nova do app) · 'invalid' rejeita */
function classify(e){
  if(!validEnvelope(e))return 'invalid';
  if(e.schemaVersion>SCHEMA||!Object.prototype.hasOwnProperty.call(TYPES,e.type))return 'unknown';
  try{return TYPES[e.type](e.payload)?'ok':'invalid'}catch(x){return 'invalid'}
}
/* ordem total igual em todos os aparelhos: contador lógico, depois aparelho, depois sequência */
function compare(a,b){
  return a.lamport-b.lamport||(a.deviceId<b.deviceId?-1:a.deviceId>b.deviceId?1:0)||a.deviceSeq-b.deviceSeq||(a.eventId<b.eventId?-1:a.eventId>b.eventId?1:0);
}
function clone(x){return JSON.parse(JSON.stringify(x))}
function addDays(day,n){var a=day.split('-'),d=new Date(Date.UTC(+a[0],+a[1]-1,+a[2]+n));return d.toISOString().slice(0,10)}
function top(S,k){return S.top[k]||(S.top[k]={})}
function answer(S,id,ok,ch,t,mode,day){
  var a={ok:ok,t:t};if(ch!==undefined)a.ch=ch;S.ans[id]=a;
  if(!ok){S.err[id]=(S.err[id]||0)+1;delete S.fix[id]}
  else if(mode==='errbook'){var f=S.fix[id];if(f&&f<day){delete S.err[id];delete S.fix[id]}else S.fix[id]=f||day}
}
function runId(r){return r.sid||'legacy-'+(r.t0||0)}
var APPLY={
  'question.answered':function(S,e,p){answer(S,e.entityId,p.ok,p.ch,e.occurredAt,p.mode,p.day)},
  'question.flag_changed':function(S,e,p){if(p.on)S.flag[e.entityId]=1;else delete S.flag[e.entityId]},
  'topic.opened':function(S,e){top(S,e.entityId).open=1},
  'topic.reviewed':function(S,e,p){
    var t=top(S,e.entityId);t.rev=(t.rev||0)+1;t.last=p.day;if(t.rev===1)t.first=p.day;t.fast=p.fast?1:0;
    t.due=addDays(p.day,p.fast?1:IV[Math.min(t.rev-1,IV.length-1)]);t.open=1;
  },
  'topic.unreviewed':function(S,e){S.top[e.entityId]={open:1,rev:0}},
  'topic.question_set_changed':function(S,e,p){
    var t=top(S,e.entityId);t.set=p.set;if(p.dom)t.dom=1;else delete t.dom;
    p.clear.forEach(function(id){delete S.ans[id]});
  },
  'plan.updated':function(S,e,p){
    /* o plano criado sozinho por um aparelho novo nunca passa por cima de um plano que você ajustou */
    if(p.auto&&S.plan&&!S.plan.auto)return;
    S.plan=clone(p.plan);if(p.auto)S.plan.auto=1;else delete S.plan.auto;
  },
  'simulation.started':function(S,e,p){S.run={sid:p.sid,i:0,t0:p.t0,qs:p.qs.map(function(q){return {id:q.id,ord:q.ord.slice(),ch:null}})}},
  'simulation.question_answered':function(S,e,p){var r=S.run;if(r&&runId(r)===p.sid&&r.qs[p.i]&&r.qs[p.i].ch===null)r.qs[p.i].ch=p.ch},
  'simulation.advanced':function(S,e,p){var r=S.run;if(r&&runId(r)===p.sid&&p.i<r.qs.length)r.i=Math.max(r.i,p.i)},
  'simulation.completed':function(S,e,p){
    if(S.run&&runId(S.run)===p.sid)S.run=null;
    if(S.sims.some(function(s){return s.sid===p.sid}))return;
    var by={},ok=0;
    p.results.forEach(function(r){answer(S,r.id,r.ok,undefined,e.occurredAt,'topic',p.day);if(r.ok)ok++;var b=by[r.d]||(by[r.d]=[0,0]);b[1]++;if(r.ok)b[0]++});
    S.sims.push({sid:p.sid,date:p.day,total:p.results.length,ok:ok,by:by,ms:p.ms});if(S.sims.length>60)S.sims.shift();
  },
  'simulation.abandoned':function(S,e,p){if(S.run&&runId(S.run)===p.sid)S.run=null},
  'migration.completed':function(){}
};
/* estado em que uma época começa */
function epochBase(e){
  if(e.type==='progress.imported'){var s=clone(cleanState(e.payload.state).s);s.at=e.occurredAt;return s}
  var b=blank();b.at=e.occurredAt;
  if(e.payload.plan)b.plan=clone(e.payload.plan);
  return b;
}
/* aplica um evento que é o mais novo da fila; devolve o estado (um zerar/importar troca o objeto) */
function apply(S,e){
  if(classify(e)!=='ok'||e.type==='legacy.snapshot.imported')return S;
  if(isEpochType(e.type))return epochBase(e);
  APPLY[e.type](S,e,e.payload);S.at=Math.max(S.at||0,e.occurredAt);
  return S;
}
function ordered(events){
  var seen={},out=[];
  events.forEach(function(e){if(classify(e)==='ok'&&!seen['$'+e.eventId]){seen['$'+e.eventId]=1;out.push(e)}});
  return out.sort(compare);
}
/* época atual = o último zerar/importar na ordem total; '0' se nunca houve */
function currentEpoch(events){
  var last=null;ordered(events).forEach(function(e){if(isEpochType(e.type))last=e});
  return last?last.eventId:'0';
}
/* reconstrução integral: mesmo conjunto de eventos, em qualquer ordem de entrada, dá o mesmo estado */
function project(events){
  var list=ordered(events),epochEv=null;
  list.forEach(function(e){if(isEpochType(e.type))epochEv=e});
  var epoch=epochEv?epochEv.eventId:'0',S;
  if(epochEv)S=epochBase(epochEv);
  else{
    /* camada de legado primeiro: um instantâneo antigo que chegue tarde não passa por cima de eventos novos */
    var leg=list.filter(function(e){return e.type==='legacy.snapshot.imported'});
    /* o Gist sem prioridade entra por baixo do aparelho; com prioridade, por cima */
    function rank(e){return e.payload.source==='gist'?(e.payload.prefer?2:0):1}
    leg.sort(function(a,b){return rank(a)-rank(b)||compare(a,b)});
    S=blank();
    leg.forEach(function(e,i){var s=clone(cleanState(e.payload.state).s);S=i?unionState(S,s):s});
  }
  list.forEach(function(e){
    if(e.type==='legacy.snapshot.imported'||isEpochType(e.type)||e.epoch!==epoch)return;
    S=apply(S,e);
  });
  return S;
}
/* Métricas de aprendizagem: só tentativas registradas como eventos da v2. O legado não entra. */
function metrics(events){
  var ep=currentEpoch(events),m={attempts:0,correct:0,byQuestion:{}};
  function add(id,ok){m.attempts++;if(ok)m.correct++;var q=m.byQuestion[id]||(m.byQuestion[id]=[]);q.push(ok)}
  ordered(events).forEach(function(e){
    if(e.epoch!==ep)return;
    if(e.type==='question.answered')add(e.entityId,e.payload.ok);
    else if(e.type==='simulation.completed')e.payload.results.forEach(function(r){add(r.id,r.ok)});
  });
  return m;
}
/* ---------- JSONL ---------- */
function toJSONL(events){return events.map(function(e){return JSON.stringify(e)}).join('\n')+'\n'}
function fromJSONL(text){
  var out={events:[],bad:0};
  String(text).split('\n').forEach(function(line){
    if(!line.trim())return;
    var e=null;try{e=JSON.parse(line)}catch(x){}
    if(classify(e)==='invalid')out.bad++;else out.events.push(e);
  });
  return out;
}
/* conferência de integridade do arquivo de backup (detecta corte ou alteração acidental; não é assinatura) */
function checksum(text){var h=0x811c9dc5;for(var i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16)}

var api={SCHEMA:SCHEMA,blank:blank,cleanState:cleanState,isObj:isObj,isKey:isKey,isDate:isDate,canon:canon,unionState:unionState,conflicts:conflicts,
  classify:classify,compare:compare,apply:apply,project:project,currentEpoch:currentEpoch,metrics:metrics,toJSONL:toJSONL,fromJSONL:fromJSONL,checksum:checksum,isEpochType:isEpochType};
if(typeof module==='object'&&module.exports)module.exports=api;else root.RotaCore=api;
})(this);
