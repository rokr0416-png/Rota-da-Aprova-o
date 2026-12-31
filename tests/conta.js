// Sincronização por conta: IndexedDB real, login e Firestore simulados (as regras são testadas à parte, em nuvem.js).
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');const crypto=require('crypto');
const C=require('../app/core.js');
const DIST=path.join(__dirname,'..','dist','site');
let fail=0;const ok=(c,m)=>{console.log((c?'  ok  ':' FALHA ')+m);if(!c)fail++};
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];const f=u==='/'?'index.html':u.slice(1);
  const ct={'.json':'application/json','.js':'text/javascript','.png':'image/png'}[path.extname(f)]||'text/html; charset=utf-8';
  try{const b=fs.readFileSync(path.join(DIST,f));r.writeHead(200,{'content-type':ct});r.end(b)}catch(e){r.writeHead(404);r.end()}});

const SDK=`window.firebase=(function(){var cb=null,u=null,apps=[];
  function mk(e){return {uid:'uid-'+e.split('@')[0],email:e,getIdToken:function(){return Promise.resolve('tok:uid-'+e.split('@')[0])}}}
  var auth={currentUser:null,onAuthStateChanged:function(f){cb=f;var e=localStorage.getItem('fake-login');auth.currentUser=e?mk(e):null;setTimeout(function(){f(auth.currentUser)},0)},
    signInWithPopup:function(){var e=window.__email||'eu@x.com';localStorage.setItem('fake-login',e);auth.currentUser=mk(e);cb(auth.currentUser);return Promise.resolve()},
    signOut:function(){localStorage.removeItem('fake-login');auth.currentUser=null;cb(null);return Promise.resolve()}};
  function f(){return auth}f.GoogleAuthProvider=function(){this.setCustomParameters=function(){}};
  return {apps:apps,initializeApp:function(){apps.push(1)},auth:f}})();`;
function store(){
  const R={docs:{},t:Date.parse('2026-12-31T00:00:00Z'),fail:0,loseReply:0};
  R.route=async route=>{
    const rq=route.request(),u=decodeURIComponent(new URL(rq.url()).pathname),cors={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'};
    const send=(st,body)=>route.fulfill({status:st,headers:Object.assign({'content-type':'application/json'},cors),body:JSON.stringify(body)});
    if(rq.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
    const uid=(rq.headers()['authorization']||'').replace('Bearer tok:','');
    if(!uid||(u.includes('/users/')&&!u.includes('/users/'+uid)))return send(403,{});
    if(rq.method()==='GET'){const d=R.docs[u.replace('/v1/','')];return d?send(200,d):send(404,{})}
    const body=JSON.parse(rq.postData());
    if(u.endsWith(':runQuery')){
      const q=body.structuredQuery,key=d=>d.fields.criado.timestampValue+'|'+d.name;
      let l=Object.values(R.docs).filter(d=>d.name.includes('/users/'+uid+'/')).sort((a,b)=>key(a)<key(b)?-1:1);
      if(q.where)l=l.filter(d=>d.fields.criado.timestampValue>=q.where.fieldFilter.value.timestampValue);
      if(q.startAt){const [a,n]=q.startAt.values;l=l.filter(d=>key(d)>a.timestampValue+'|'+n.referenceValue)}
      return send(200,l.slice(0,q.limit).map(document=>({document})));
    }
    if(u.endsWith('/documents:commit')){
      if(R.fail){R.fail--;return send(500,{})}
      const w=body.writes[0];
      if(!w.update.name.includes('/users/'+uid+'/'))return send(403,{});
      if(R.docs[w.update.name])return send(409,{});
      R.docs[w.update.name]={name:w.update.name,fields:{dados:w.update.fields.dados,criado:{timestampValue:new Date(R.t+=1000).toISOString()}}};
      if(R.loseReply){R.loseReply--;return route.abort()}
      return send(200,{});
    }
    return send(404,{});
  };
  R.ids=uid=>Object.values(R.docs).filter(d=>d.name.includes('/users/'+uid+'/')).flatMap(d=>C.fromJSONL(d.fields.dados.stringValue).events.map(e=>e.eventId));
  return R;
}
const HELPERS=()=>{
  const abre=()=>new Promise((res,rej)=>{const r=indexedDB.open('rota-v2');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
  const todos=async s=>{const d=await abre();try{return await new Promise(res=>{const g=d.transaction(s).objectStore(s).getAll();g.onsuccess=()=>res(g.result)})}finally{d.close()}};
  window.__todos=todos;
  window.__ler=async()=>(await todos('projections'))[0].state;
  window.__estragar=async()=>{const d=await abre();await new Promise(res=>{const t=d.transaction('projections','readwrite');t.objectStore('projections').put({k:'state',state:{v:1,top:{falso:{rev:9}}},count:0,version:1});t.oncomplete=res});d.close()};
};
(async()=>{
  await new Promise(r=>srv.listen(0,r));const base='http://localhost:'+srv.address().port+'/';
  const b=await chromium.launch();
  const device=async(R,opt={})=>{
    const c=await b.newContext({acceptDownloads:true,viewport:{width:390,height:800},serviceWorkers:'block'});
    await c.addInitScript(HELPERS);
    if(!opt.real){await c.route('**/vendor/firebase-app-compat.js',r=>r.fulfill({contentType:'application/javascript',body:SDK}));await c.route('**/vendor/firebase-auth-compat.js',r=>r.fulfill({contentType:'application/javascript',body:''}))}
    if(R)await c.route('https://firestore.googleapis.com/**',R.route);
    const p=await c.newPage();await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());
    p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
    await p.goto(base+'#dados');await p.waitForSelector('h1');await p.waitForTimeout(400);
    return [c,p];
  };
  const abrir=async(p,h)=>{await p.goto(base+'#'+h);await p.waitForSelector('#app h1');await p.waitForTimeout(250)};
  const responder=async(p,topico,j,i)=>{await abrir(p,'t-'+topico);await p.click('#q-'+topico+'-'+j+' .opt[data-i="'+i+'"]');await p.waitForTimeout(200)};
  const eventos=p=>p.evaluate(()=>__todos('events')),ids=async p=>(await eventos(p)).map(e=>e.eventId).sort().join();
  const entrar=async(p,email)=>{await abrir(p,'dados');await p.evaluate(e=>{window.__email=e},email||'eu@x.com');await p.click('[data-act="nv-in"]');await p.waitForTimeout(1200)};
  const sinc=async p=>{await abrir(p,'dados');await p.click('[data-act="nv-now"]');await p.waitForTimeout(1200)};
  const texto=p=>p.textContent('#app');
  const topico=await (async()=>{const [c,p]=await device();await abrir(p,'matriz');const h=await p.$eval('a[href^="#t-"]',a=>a.getAttribute('href').slice(3));await c.close();return h})();

  const ler=p=>p.evaluate(()=>__ler()),sair=async p=>{await abrir(p,'dados');await p.click('[data-act="nv-out"]');await p.waitForTimeout(400)};
  const subiu=async(R,p)=>{const n=new Set(R.ids('uid-eu'));return (await eventos(p)).every(e=>n.has(e.eventId))};
  console.log('— dois aparelhos —');
  const R=store(),[c1,a]=await device(R),[c2,z]=await device(R);
  ok(!!(await a.$('[data-act="nv-in"]'))&&!(await a.$('#syncRepo'))&&!(await a.$('#gistTok')),'só o login Google: nenhum campo de chave do GitHub');
  await responder(a,topico,0,0);ok(!Object.keys(R.docs).length,'sem login nada sobe');
  await entrar(a);ok(await subiu(R,a),'entrar envia o que já havia');
  await entrar(z);await sinc(a);ok(await ids(a)===await ids(z),'os dois ficam com os mesmos eventos');
  R.loseReply=1;await responder(a,topico,1,0);await a.waitForTimeout(3200);await sinc(a);
  ok(await subiu(R,a)&&new Set(R.ids('uid-eu')).size===R.ids('uid-eu').length,'resposta perdida não duplica');
  R.fail=1;await responder(z,topico,2,0);await z.waitForTimeout(3200);ok(!R.fail,'a falha simulada atingiu um envio');
  await sinc(z);await sinc(a);ok(await subiu(R,z)&&await ids(a)===await ids(z),'falha do servidor é recuperada depois');

  console.log('— zerar entre aparelhos —');
  const t2=topico.replace(/\d+$/,'4');
  await sair(z);await responder(z,t2,1,0);
  await abrir(a,'dados');await a.click('[data-act="reset"]');await a.click('[data-act="reset2"]');await a.waitForTimeout(3500);
  await responder(z,t2,2,0);await entrar(z);await sinc(a);
  ok(!Object.keys((await ler(a)).ans).length&&!Object.keys((await ler(z)).ans).length,'aparelho que estava fora não restaura o que foi zerado');
  ok((await eventos(z)).some(e=>e.entityId===t2+'-2'),'e nada é apagado do registro');
  await responder(z,t2,3,0);await z.waitForTimeout(3200);await sinc(z);await sinc(a);
  ok(!!(await ler(a)).ans[t2+'-3'],'o estudo feito depois sincroniza');
  ok(!a.errs.length&&!z.errs.length,'sem erros de página '+a.errs.concat(z.errs).join('|'));
  await b.close();srv.close();
  console.log(fail?fail+' FALHA(S)':'Tudo certo');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
