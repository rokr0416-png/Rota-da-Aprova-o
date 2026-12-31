// IndexedDB real no Chromium e um repositório do GitHub simulado (Git Data API com atualização sem força).
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');const crypto=require('crypto');
const C=require('../app/core.js');
const DIST=path.join(__dirname,'..','dist','site');
let fail=0;const ok=(c,m)=>{console.log((c?'  ok  ':' FALHA ')+m);if(!c)fail++};
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];const f=u==='/'?'index.html':u.slice(1);
  const ct={'.json':'application/json','.js':'text/javascript','.png':'image/png'}[path.extname(f)]||'text/html; charset=utf-8';
  try{const b=fs.readFileSync(path.join(DIST,f));r.writeHead(200,{'content-type':ct});r.end(b)}catch(e){r.writeHead(404);r.end()}});
const sha=s=>crypto.createHash('sha1').update(s).digest('hex');
const TOKEN='github_pat_TESTE_nao_guardar';
function repo(){
  const R={private:true,blobs:{},trees:{t0:{}},commits:{c0:{tree:'t0',parents:[]}},head:'c0',rejected:0,failPatch:0,loseReply:0,barrier:0,waiting:[],calls:[],n:0};
  R.files=()=>Object.fromEntries(Object.entries(R.trees[R.commits[R.head].tree]).map(([p,s])=>[p,R.blobs[s]]));
  R.events=()=>Object.values(R.files()).flatMap(t=>C.fromJSONL(t).events);
  R.route=async route=>{
    const rq=route.request(),u=new URL(rq.url()),cors={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type,accept','access-control-allow-methods':'GET,POST,PATCH,OPTIONS'};
    const send=(st,body)=>route.fulfill({status:st,headers:Object.assign({'content-type':'application/json'},cors),body:JSON.stringify(body)});
    if(rq.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
    if(rq.headers()['authorization']!=='Bearer '+TOKEN)return send(401,{});
    const p=u.pathname.replace('/repos/eu/progresso',''),m=rq.method(),body=rq.postData()?JSON.parse(rq.postData()):null;R.calls.push(m+' '+p);
    if(p==='')return send(200,{private:R.private,default_branch:'main'});
    if(p==='/git/ref/heads/main'){
      const head=R.head;
      if(R.barrier){await new Promise(res=>{R.waiting.push(res);if(R.waiting.length>=R.barrier){R.barrier=0;R.waiting.splice(0).forEach(f=>f())}})}
      return send(200,{object:{sha:head}});
    }
    let x;
    if((x=p.match(/^\/git\/commits\/(\w+)$/)))return send(200,{tree:{sha:R.commits[x[1]].tree}});
    if((x=p.match(/^\/git\/trees\/(\w+)$/)))return send(200,{truncated:false,tree:Object.entries(R.trees[x[1]]).map(([path,s])=>({path,sha:s,type:'blob'}))});
    if((x=p.match(/^\/git\/blobs\/(\w+)$/)))return send(200,{content:Buffer.from(R.blobs[x[1]]).toString('base64')});
    if(p==='/git/trees'&&m==='POST'){const t=Object.assign({},R.trees[body.base_tree]);body.tree.forEach(f=>{const s=sha(f.content);R.blobs[s]=f.content;t[f.path]=s});const id='t'+(++R.n);R.trees[id]=t;return send(201,{sha:id})}
    if(p==='/git/commits'&&m==='POST'){const id='c'+(++R.n);R.commits[id]={tree:body.tree,parents:body.parents};return send(201,{sha:id})}
    if(p==='/git/refs/heads/main'&&m==='PATCH'){
      if(body.force!==false)return send(500,{message:'force proibido'});
      if(R.failPatch){R.failPatch--;return send(500,{})}
      if(R.commits[body.sha].parents[0]!==R.head){R.rejected++;return send(422,{message:'not a fast forward'})}
      R.head=body.sha;
      if(R.loseReply){R.loseReply--;return route.abort()}
      return send(200,{});
    }
    return send(404,{});
  };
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
    const c=await b.newContext(Object.assign({acceptDownloads:true,viewport:{width:390,height:800},serviceWorkers:'block'},opt));
    await c.addInitScript(HELPERS);
    if(R)await c.route('https://api.github.com/repos/**',R.route);
    const p=await c.newPage();await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());
    p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
    await p.goto(base+'#dados');await p.waitForSelector('h1');
    return [c,p];
  };
  const abrir=async(p,h)=>{await p.goto(base+'#'+h);await p.waitForSelector('#app h1');await p.waitForTimeout(250)};
  const responder=async(p,topico,j,i)=>{await abrir(p,'t-'+topico);await p.click('#q-'+topico+'-'+j+' .opt[data-i="'+i+'"]');await p.waitForTimeout(200)};
  const ler=p=>p.evaluate(()=>__ler()),eventos=p=>p.evaluate(()=>__todos('events'));
  const ligar=async p=>{await abrir(p,'dados');if(!(await p.$('#syncRepo')))return;await p.fill('#syncRepo','eu/progresso');await p.fill('#syncTok',TOKEN);await p.click('[data-act="sync-connect"]');await p.waitForTimeout(1200)};
  const sinc=async p=>{await abrir(p,'dados');await p.click('[data-act="sync-now"]');await p.waitForTimeout(1200)};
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
  console.log('Sincronização: dois aparelhos publicando ao mesmo tempo');
  {
    const R=repo(),[cA,pA]=await device(R),[cB,pB]=await device(R);
    await responder(pA,'port-0',0,0);await responder(pB,'port-0',1,0);
    await responder(pA,'port-0',2,1);await responder(pB,'port-0',2,2);
    await pA.click('.dock [data-act="rev"]');await pB.click('.dock [data-act="rev"]');await pA.click('.flagbtn[data-qid="port-0-0"]');await pA.click('.flagbtn[data-qid="port-0-0"]');await pB.click('.flagbtn[data-qid="port-0-1"]');await pA.waitForTimeout(500);await pB.waitForTimeout(500);
    for(const p of [pA,pB]){await abrir(p,'dados');await p.fill('#syncRepo','eu/progresso');await p.fill('#syncTok',TOKEN)}
    R.barrier=2;
    await Promise.all([pA.click('[data-act="sync-connect"]'),pB.click('[data-act="sync-connect"]')]);await pA.waitForTimeout(3000);
    ok(R.rejected>=1,'os dois leram a mesma versão e a segunda gravação foi recusada ('+R.rejected+')');
    const enviados=R.events(),ids=new Set(enviados.map(e=>e.eventId));
    const todos=(await eventos(pA)).concat(await eventos(pB));
    ok(todos.every(e=>ids.has(e.eventId))&&ids.size===enviados.length,'os eventos dos dois estão no repositório, sem duplicar');
    await sinc(pA);await sinc(pB);
    const sa=await ler(pA),sb=await ler(pB);
    ok(nucleo(sa)===nucleo(sb),'os dois aparelhos chegam ao mesmo estado');
    ok(['port-0-0','port-0-1','port-0-2'].every(k=>sa.ans[k]),'mesma questão e questões diferentes preservadas');
    ok(sa.top['port-0'].rev===2,'as duas revisões contam');
    ok(sa.flag['port-0-1']===1&&!sa.flag['port-0-0'],'marcação e desmarcação respeitadas');
    ok(Object.keys(R.files()).every(f=>/^devices\/\w+\/events\/\d{8}-\d{8}-[0-9a-f]+\.jsonl$/.test(f)),'um arquivo por aparelho e faixa de sequência');
    const antes=JSON.stringify(R.files());

    console.log('Sincronização: falhas');
    await responder(pA,'port-1',0,0);R.failPatch=1;await sinc(pA);
    ok((await pA.textContent('#syncmsg')).includes('continua salvo')&&!R.events().some(e=>e.entityId==='port-1-0'),'falha no envio: o registro fica pendente');
    R.loseReply=1;await sinc(pA);await sinc(pA);
    const ev2=R.events();
    ok(ev2.filter(e=>e.entityId==='port-1-0').length===1&&new Set(ev2.map(e=>e.eventId)).size===ev2.length,'resposta perdida depois de gravar: reenviar não duplica');
    ok(Object.entries(JSON.parse(antes)).every(([f,t])=>R.files()[f]===t),'arquivos já publicados não mudam');
    await cA.setOffline(true);await responder(pA,'port-1',1,0).catch(()=>{});
    await cA.setOffline(false);await pA.evaluate(()=>dispatchEvent(new Event('online')));await pA.waitForTimeout(1500);
    ok(R.events().some(e=>e.entityId==='port-1-1'),'estudo offline sobe quando a conexão volta, sem tocar em nada');
    await responder(pA,'port-1',2,0).catch(()=>{});await sinc(pB);

    console.log('Token');
    await ligar(pA);
    const vazou=await pA.evaluate(async t=>{const ls=JSON.stringify(Object.assign({},localStorage))+JSON.stringify(Object.assign({},sessionStorage));let db='';for(const s of ['meta','events','projections','legacy','sync'])db+=JSON.stringify(await __todos(s));let cache='';for(const k of await caches.keys())for(const r of await (await caches.open(k)).keys())cache+=r.url;return (ls+db+cache+location.href).includes(t)},TOKEN);
    ok(!vazou&&!Object.values(R.files()).join('').includes(TOKEN),'a chave não fica em armazenamento, cache, endereço nem nos arquivos enviados');
    await pA.reload();await pA.waitForSelector('#app h1');await abrir(pA,'dados');
    ok(!!(await pA.$('#syncTok'))&&await pA.inputValue('#syncRepo')==='eu/progresso','ao recarregar pede a chave de novo e lembra o repositório');
    await ligar(pA);
    await pA.click('[data-act="sync-off"]');const n=R.calls.length;await responder(pA,'port-1',3,0);await pA.waitForTimeout(3200);
    ok(R.calls.length===n,'desconectado não faz nenhuma chamada');

    console.log('Zerar entre aparelhos');
    await ligar(pA);await ligar(pB);await sinc(pA);
    await responder(pB,'port-4',0,0);
    await abrir(pB,'dados');await pB.click('[data-act="sync-off"]');await responder(pB,'port-4',1,0);
    await abrir(pA,'dados');await pA.click('[data-act="reset"]');await pA.click('[data-act="reset2"]');await pA.waitForTimeout(3500);
    await responder(pB,'port-4',2,0);
    await ligar(pB);await sinc(pA);
    const za=await ler(pA),zb=await ler(pB);
    ok(Object.keys(za.ans).length===0&&Object.keys(zb.ans).length===0,'aparelho que estava fora não restaura o que foi zerado');
    ok((await eventos(pB)).some(e=>e.entityId==='port-4-2'),'e nada é apagado do registro');
    await responder(pB,'port-5',0,0);await sinc(pB);await sinc(pA);
    ok(!!(await ler(pA)).ans['port-5-0'],'depois de saber do zerar, o estudo novo sincroniza');

    console.log('Nuvem adulterada e repositório público');
    R.blobs.ruim='{"schemaVersion":1,"eventId":"x","type":"<img src=x onerror=alert(1)>"}\n{cortado';
    R.trees[R.commits[R.head].tree]['devices/zz/events/00000001-00000002-0a.jsonl']='ruim';
    await sinc(pA);
    ok((await pA.textContent('#syncmsg')).includes('inválida')&&!(await pA.$('#app img')),'linhas inválidas são ignoradas e nada é executado');
    R.private=false;await pA.reload();await pA.waitForSelector('#app h1');await ligar(pA);
    ok((await pA.textContent('#syncmsg')).includes('público'),'recusa repositório público');
    ok(pA.errs.length+pB.errs.length===0,'sem erros de JS ('+[...pA.errs,...pB.errs].join(';').slice(0,200)+')');
    await cA.close();await cB.close();
  }
  console.log('Navegador clonado (mesmo identificador de aparelho)');
  {
    const R=repo(),[cA,pA]=await device(R),[cB,pB]=await device(R);
    await responder(pA,'port-0',0,0);await ligar(pA);
    const copia=await pA.evaluate(async()=>({meta:await __todos('meta'),events:await __todos('events')}));
    await pB.evaluate(async x=>{const d=await new Promise(res=>{const r=indexedDB.open('rota-v2');r.onsuccess=()=>res(r.result)});await new Promise(res=>{const t=d.transaction(['meta','events'],'readwrite');t.objectStore('meta').clear();t.objectStore('events').clear();x.meta.forEach(v=>t.objectStore('meta').put(v));x.events.forEach(v=>t.objectStore('events').put(v));t.oncomplete=res});d.close()},copia);
    await pB.reload();await pB.waitForSelector('#app h1');
    await responder(pA,'port-1',0,0);await pA.waitForTimeout(3200);
    await responder(pB,'port-2',0,0);await ligar(pB);await sinc(pA);
    const a=await ler(pA),z=await ler(pB);
    ok(['port-1-0','port-2-0'].every(k=>a.ans[k]&&z.ans[k]),'os dois continuam publicando sem perder nem sobrescrever');
    ok(nucleo(a)===nucleo(z),'e chegam ao mesmo estado');
    await cA.close();await cB.close();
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
  console.log('Importação do Gist antigo (só leitura)');
  {
    const [c,p]=await device();const metodos=[];
    let conteudo=JSON.stringify({v:1,top:{'mat-0':{rev:2,open:1}},ans:{'port-0-0':{ok:false,ch:2,t:99}},err:{'port-0-0':1},fix:{},flag:{},sims:[],run:null,plan:{date:'2099-03-03',start:'2026-01-01',asg:{}},at:9});
    await c.route('https://api.github.com/gists**',r=>{const q=r.request(),cors={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,accept'};if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:cors});metodos.push(q.method());const g={id:'g1',description:'Rota da Aprovação — progresso',files:{'progresso.json':{content:conteudo}}};return r.fulfill({status:200,headers:cors,contentType:'application/json',body:JSON.stringify(q.url().includes('per_page')?[g]:g)})});
    await p.evaluate(()=>localStorage.setItem('matriz-mucambo-sync',JSON.stringify({token:'ghp_antiga',gist:'g1',last:1})));
    await semear(p,JSON.stringify(completo));await abrir(p,'dados');
    ok(!(await p.evaluate(()=>localStorage.getItem('matriz-mucambo-sync'))).includes('ghp_'),'a chave antiga sai do navegador');
    await p.fill('#gistTok','ghp_antiga');await p.click('[data-act="gist-read"]');await p.waitForTimeout(600);
    ok((await p.textContent('#main')).includes('item(ns) diferente(s)'),'mostra as diferenças antes de aplicar');
    await p.click('[data-act="gist-mine"]');await p.waitForTimeout(600);
    const s=await ler(p);
    ok(!!s.top['mat-0']&&!!s.top['port-0']&&s.plan.date==='2099-02-02','junta sem descartar e respeita a prioridade no plano');
    ok(metodos.every(m=>m==='GET'),'o Gist não é alterado');
    conteudo='{"v":1,"top":{"port-0":{"rev":"<img src=x>"}}}';
    await abrir(p,'dados');await p.fill('#gistTok','ghp_antiga');await p.click('[data-act="gist-read"]');await p.waitForTimeout(600);
    ok((await p.textContent('#main')).includes('dados inválidos'),'Gist adulterado é recusado');
    ok(p.errs.length===0,'sem erros de JS ('+p.errs.join(';')+')');await c.close();
  }
  await b.close();srv.close();
  console.log(fail?'\n'+fail+' falha(s)':'\nTudo certo');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
