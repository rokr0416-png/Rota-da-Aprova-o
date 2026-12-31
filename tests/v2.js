// IndexedDB real no Chromium: migração, gravação, reconstrução e backup.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const C=require('../app/core.js');
const DIST=path.join(__dirname,'..','dist','site');
let fail=0;const ok=(c,m)=>{console.log((c?'  ok  ':' FALHA ')+m);if(!c)fail++};
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];const f=u==='/'?'index.html':u.slice(1);
  const ct={'.json':'application/json','.js':'text/javascript','.png':'image/png'}[path.extname(f)]||'text/html; charset=utf-8';
  try{const b=fs.readFileSync(path.join(DIST,f));r.writeHead(200,{'content-type':ct});r.end(b)}catch(e){r.writeHead(404);r.end()}});
const sha=s=>crypto.createHash('sha1').update(s).digest('hex');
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
  const device=async(opt={})=>{
    const c=await b.newContext(Object.assign({acceptDownloads:true,viewport:{width:390,height:800},serviceWorkers:'block'},opt));
    await c.addInitScript(HELPERS);
    const p=await c.newPage();await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());
    p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
    await p.goto(base+'#dados');await p.waitForSelector('h1');
    return [c,p];
  };
  const abrir=async(p,h)=>{await p.goto(base+'#'+h);await p.waitForSelector('#app h1');await p.waitForTimeout(250)};
  const responder=async(p,topico,j,i)=>{await abrir(p,'t-'+topico);await p.click('#q-'+topico+'-'+j+' .opt[data-i="'+i+'"]');await p.waitForTimeout(200)};
  const ler=p=>p.evaluate(()=>__ler()),eventos=p=>p.evaluate(()=>__todos('events'));
  const nucleo=s=>{const c=Object.assign({},s);delete c.at;delete c.theme;delete c.bk;return C.canon(c)};
  const semear=async(p,v1)=>{await p.evaluate(async v=>{await new Promise(res=>{const r=indexedDB.deleteDatabase('rota-v2');r.onsuccess=r.onerror=()=>res()});localStorage.removeItem('rota-v2-journal');localStorage.setItem('matriz-mucambo-v1',v)},v1);await p.reload();await p.waitForSelector('#app h1');await p.waitForTimeout(300)};

  console.log('Migração da v1');
  const completo={v:1,top:{'port-0':{rev:3,open:1,dom:1,set:1,first:'2026-01-01',last:'2026-01-09',due:'2099-01-01'}},ans:{'port-0-0':{ok:true,ch:0,t:1},'port-0-1':{ok:false,ch:1,t:2}},err:{'port-0-1':2},fix:{'port-0-1':'2026-01-03'},flag:{'port-0-0':1},
    sims:[{date:'2026-01-02',total:5,ok:3,ms:9}],run:{i:0,t0:5,qs:[{id:'port-0-0',ord:[0,1,2,3],ch:null}]},plan:{date:'2099-02-02',days:[1,2],goal:4,start:'2026-01-01',asg:{'port-0':'2099-01-01'}},at:7};
  {
    const [c,p]=await device();
    for(const [nome,v1] of [['vazio',{v:1,top:{},ans:{},err:{},fix:{},flag:{},sims:[],run:null,at:1}],['parcial',{v:1,top:{'mat-0':{open:1}},at:2}],['completo',completo]]){
      const raw=JSON.stringify(v1);await semear(p,raw);
      const s=await ler(p),want=C.cleanState(v1).s;
      const chaves=['ans','err','fix','flag','sims','run'].concat(v1.plan?['plan','top']:[]);
      ok(chaves.every(k=>C.canon(s[k])===C.canon(want[k])),nome+': todos os campos preservados');
      const n=(await eventos(p)).length;await p.reload();await p.waitForTimeout(500);await p.reload();await p.waitForTimeout(500);
      ok((await eventos(p)).length===n,nome+': abrir de novo não importa duas vezes');
      ok((await p.evaluate(()=>__todos('legacy'))).some(l=>l.raw===raw)&&await p.evaluate(()=>localStorage.getItem('matriz-mucambo-v1'))===raw,nome+': original guardado e v1 intacta no navegador');
    }
    ok(C.metrics(await eventos(p)).attempts===0,'histórico legado fora das métricas novas');
    await responder(p,'port-1',0,0);
    ok(C.metrics(await eventos(p)).attempts===1,'só a resposta nova entra nas métricas');
    ok(p.errs.length===0,'sem erros de JS ('+p.errs.join(';')+')');await c.close();
  }
  {
    const [c,p]=await device();
    await c.addInitScript(()=>{if(!sessionStorage.getItem('falhou')){const a=IDBObjectStore.prototype.add;IDBObjectStore.prototype.add=function(v){if(v&&v.type==='migration.completed'){sessionStorage.setItem('falhou','1');IDBObjectStore.prototype.add=a;throw new DOMException('cheio','QuotaExceededError')}return a.apply(this,arguments)}}});
    await p.evaluate(v=>{localStorage.setItem('matriz-mucambo-v1',v);sessionStorage.removeItem('falhou')},JSON.stringify(completo));
    await p.evaluate(async()=>{await new Promise(res=>{const r=indexedDB.deleteDatabase('rota-v2');r.onsuccess=r.onerror=()=>res()})});
    await p.reload();await p.waitForTimeout(600);
    ok((await eventos(p)).every(e=>e.type!=='legacy.snapshot.imported'),'migração interrompida não grava pela metade');
    ok((await p.textContent('#savewarn')||'').includes('Não consegui salvar'),'e avisa que não salvou');
    await p.reload();await p.waitForTimeout(800);
    const es=await eventos(p);
    ok(es.filter(e=>e.type==='legacy.snapshot.imported').length===1&&(await ler(p)).err['port-0-1']===2,'na abertura seguinte a migração termina, sem duplicar');
    await c.close();
  }
  console.log('IndexedDB');
  {
    const [c,p]=await device();
    await responder(p,'port-0',0,1);
    const es=await eventos(p);
    ok(es.length>2&&es.every((e,i)=>C.classify(e)==='ok')&&new Set(es.map(e=>e.deviceSeq)).size===es.length,'eventos numerados em sequência por aparelho');
    const p2=await c.newPage();await p2.route(/fonts\./,r=>r.abort());await abrir(p2,'t-port-2');
    await Promise.all([p.click('#q-port-0-1 .opt[data-i="0"]'),p2.click('#q-port-2-0 .opt[data-i="0"]')]);await p.waitForTimeout(900);
    const s=await ler(p);
    ok(!!s.ans['port-0-1']&&!!s.ans['port-2-0'],'duas abas ao mesmo tempo: as duas respostas ficam');
    ok(new Set((await eventos(p)).map(e=>e.deviceSeq)).size===(await eventos(p)).length,'sem número de sequência repetido entre abas');
    await p.evaluate(()=>__estragar());await p.reload();await p.waitForTimeout(600);
    const s2=await ler(p);
    ok(!s2.top.falso&&!!s2.ans['port-0-1'],'projeção corrompida é reconstruída pelos eventos');
    ok(C.canon(C.project(await eventos(p)))===C.canon(s2),'reconstrução integral igual à projeção guardada');
    /* gravação interrompida: o diário guarda e a próxima abertura completa */
    await abrir(p,'t-port-3');await p2.close();
    await p.evaluate(()=>{IDBObjectStore.prototype.add=function(){throw new DOMException('x','QuotaExceededError')}});
    await p.click('#q-port-3-0 .opt[data-i="0"]');await p.waitForTimeout(300);
    ok(!!(await p.$('#savewarn'))&&!(await ler(p)).ans['port-3-0'],'transação abortada: avisa e não finge que gravou');
    await p.reload();await p.waitForTimeout(700);
    ok(!!(await ler(p)).ans['port-3-0'],'recupera pelo diário na abertura seguinte');
    ok(p.errs.length===0,'sem erros de JS ('+p.errs.join(';')+')');await c.close();
  }
  console.log('Backup v2');
  {
    const [c,p]=await device();
    await semear(p,JSON.stringify(completo));await responder(p,'port-1',0,0);await abrir(p,'dados');
    const [dl]=await Promise.all([p.waitForEvent('download'),p.click('[data-act="export"]')]);
    const texto=fs.readFileSync(await dl.path(),'utf8'),bk=JSON.parse(texto);
    ok(bk.backupVersion===2&&bk.events.length>0&&bk.legacy.length===1&&!!bk.checksum,'traz estado, eventos, legado e conferência de integridade');
    const [c2,p2]=await device();await responder(p2,'port-2',0,0);
    const usar=async(t,acao)=>{await abrir(p2,'dados');await p2.setInputFiles('#impFile',{name:'b.json',mimeType:'application/json',buffer:Buffer.from(t)});await p2.waitForTimeout(400);if(acao){await p2.click('[data-act="'+acao+'"]');await p2.waitForTimeout(700)}};
    await usar(texto.replace('"port-0-1"','"port-0-3"'));
    ok((await p2.textContent('#main')).includes('não é um progresso válido'),'arquivo alterado é recusado inteiro');
    await usar(texto,'import-merge');
    let s=await ler(p2);const n=(await eventos(p2)).length;
    ok(!!s.ans['port-1-0']&&!!s.ans['port-2-0']&&s.err['port-0-1']===2,'juntar soma o backup ao que já havia');
    await usar(texto,'import-merge');
    ok((await eventos(p2)).length===n,'juntar o mesmo backup de novo não duplica');
    await usar(texto,'import2');s=await ler(p2);
    ok(!!s.ans['port-1-0']&&!s.ans['port-2-0'],'substituir deixa igual ao arquivo');
    ok(p.errs.length+p2.errs.length===0,'sem erros de JS ('+[...p.errs,...p2.errs].join(';').slice(0,200)+')');
    await c.close();await c2.close();
  }
  console.log('Sincronização antiga removida');
  {
    const [c,p]=await device();
    await p.evaluate(()=>localStorage.setItem('matriz-mucambo-sync',JSON.stringify({token:'ghp_antiga',gist:'g1'})));
    await p.reload();await p.waitForSelector('#app h1');await p.waitForTimeout(300);
    ok(await p.evaluate(()=>localStorage.getItem('matriz-mucambo-sync'))===null,'a chave antiga sai do navegador');
    ok(!(await p.$('#syncTok'))&&!(await p.$('#gistTok')),'sem os painéis de repositório e Gist');
    await c.close();
  }
  await b.close();srv.close();
  console.log(fail?'\n'+fail+' falha(s)':'\nTudo certo');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
