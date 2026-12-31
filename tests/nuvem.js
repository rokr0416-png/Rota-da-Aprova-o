// Login e sincronização nos emuladores oficiais do Firebase, com as regras de firestore.rules.
// Rodar com: npm run test:nuvem (precisa de Java; baixa o emulador na primeira vez).
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const os=require('os');const path=require('path');const {execFileSync}=require('child_process');
const ROOT=path.join(__dirname,'..'),TMP=fs.mkdtempSync(path.join(os.tmpdir(),'nuvem-')),DIST=path.join(TMP,'site');
const PROJ='demo-rota',AUTH='http://127.0.0.1:9099',FS='http://127.0.0.1:8080';
let fail=0;const ok=(c,m)=>{console.log((c?'  ok  ':' FALHA ')+m);if(!c)fail++};
const conf=path.join(TMP,'nuvem.json');
fs.writeFileSync(conf,JSON.stringify({apiKey:'chave-de-teste',authDomain:PROJ+'.firebaseapp.com',projectId:PROJ,appId:'1:1:web:1',emulador:{auth:AUTH,firestore:FS}}));
execFileSync('python3',[path.join(ROOT,'tools','build.py')],{env:Object.assign({},process.env,{ROTA_NUVEM:conf,ROTA_DIST:TMP})});
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];const f=u==='/'?'index.html':u.slice(1);
  const ct={'.json':'application/json','.js':'text/javascript','.png':'image/png'}[path.extname(f)]||'text/html; charset=utf-8';
  try{const b=fs.readFileSync(path.join(DIST,f));r.writeHead(200,{'content-type':ct});r.end(b)}catch(e){r.writeHead(404);r.end()}});
const todos=p=>p.evaluate(async s=>{const d=await new Promise(res=>{const r=indexedDB.open('rota-v2');r.onsuccess=()=>res(r.result)});
  try{return await new Promise(res=>{const g=d.transaction(s).objectStore(s).getAll();g.onsuccess=()=>res(g.result)})}finally{d.close()}},'events');
(async()=>{
  await fetch(FS+'/emulator/v1/projects/'+PROJ+'/databases/(default)/documents',{method:'DELETE'});
  await fetch(AUTH+'/emulator/v1/projects/'+PROJ+'/accounts',{method:'DELETE'});
  await new Promise(r=>srv.listen(0,r));const base='http://localhost:'+srv.address().port+'/';
  const b=await chromium.launch();
  const aparelho=async()=>{
    const c=await b.newContext({viewport:{width:390,height:800},serviceWorkers:'block'});
    const p=await c.newPage();await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());
    p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
    await p.goto(base+'#dados');await p.waitForSelector('[data-act="nv-in"]:not([disabled])');
    return [c,p];
  };
  const abrir=async(p,h)=>{await p.goto(base+'#'+h);await p.waitForSelector('#app h1');await p.waitForTimeout(300)};
  const esperar=p=>p.waitForTimeout(2000);
  /* o emulador aceita uma identidade do Google de teste, sem abrir a janela */
  const entrar=async(p,quem)=>{await p.evaluate(q=>firebase.auth().signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({sub:q,email:q+'@exemplo.com',email_verified:true}))),quem);await esperar(p)};
  const responder=async(p,topico,j)=>{await abrir(p,'t-'+topico);await p.click('#q-'+topico+'-'+j+' .opt[data-i="0"]');await p.waitForTimeout(3500)};
  const sinc=async p=>{await abrir(p,'dados');await p.click('[data-act="nv-now"]');await esperar(p)};
  const ids=async p=>(await todos(p)).map(e=>e.eventId).sort().join();

  console.log('Login Google e sincronização');
  const [ca,a]=await aparelho(),[cb,z]=await aparelho();
  /* a janela do Google depende de apis.google.com; aqui só se confere que o botão a pede */
  await a.evaluate(()=>{window.__real=RotaNuvem.signIn;RotaNuvem.signIn=()=>{window.__pediu=true;return Promise.reject({code:'auth/popup-closed-by-user'})}});
  await a.click('[data-act="nv-in"]');await a.waitForSelector('#nvmsg');
  ok(await a.evaluate(()=>window.__pediu)&&(await a.textContent('#nvmsg'))==='Login cancelado.','o botão pede o login e avisa se for cancelado');
  await a.evaluate(()=>{RotaNuvem.signIn=window.__real});
  await entrar(a,'aluna');
  ok((await a.textContent('#nuvem')).includes('aluna@exemplo.com'),'mostra quem está conectado');
  await responder(a,'port-0',0);
  await entrar(z,'aluna');
  ok((await todos(z)).some(e=>e.type==='question.answered'&&e.entityId==='port-0-0'),'a resposta do aparelho A chega ao B sozinha');
  await responder(z,'port-1',0);await sinc(a);await sinc(z);
  ok(await ids(a)===await ids(z),'os dois ficam com os mesmos eventos');
  await abrir(a,'dados');await a.click('[data-act="nv-now"]');await esperar(a);
  ok((await a.textContent('#nvmsg')).includes('0 registro(s) enviado(s), 0 recebido(s)'),'sem novidade, não envia nem repete nada');
  await a.reload();await a.waitForSelector('[data-act="nv-now"]');
  ok(true,'ao reabrir continua conectada');
  await a.click('[data-act="nv-out"]');await a.waitForSelector('[data-act="nv-in"]');
  await responder(a,'port-2',0);await sinc(z);
  ok(!(await todos(z)).some(e=>e.entityId==='port-2-0'),'depois de Sair nada é enviado');

  console.log('Regras e isolamento');
  const [cc,o]=await aparelho();await entrar(o,'outra');
  ok((await todos(o)).every(e=>e.entityId!=='port-0-0'),'outra conta não recebe o progresso');
  const r=await o.evaluate(async([fsUrl,proj])=>{
    const meu=firebase.auth().currentUser.uid,t=await firebase.auth().currentUser.getIdToken();
    await firebase.auth().signOut();
    await firebase.auth().signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({sub:'aluna',email:'aluna@exemplo.com',email_verified:true})));
    const dona=firebase.auth().currentUser.uid,td=await firebase.auth().currentUser.getIdToken();
    const raiz=fsUrl+'/v1/projects/'+proj+'/databases/(default)/documents';
    const h=x=>x?{Authorization:'Bearer '+x,'Content-Type':'application/json'}:{};
    const lista=await (await fetch(raiz+'/users/'+dona+'/lotes',{headers:h(td)})).json();
    const doc=fsUrl+'/v1/'+lista.documents[0].name;
    return {meu:meu,n:lista.documents.length,
      ler:(await fetch(raiz+'/users/'+dona+'/lotes',{headers:h(t)})).status,
      anon:(await fetch(raiz+'/users/'+dona+'/lotes')).status,
      alterar:(await fetch(doc+'?updateMask.fieldPaths=dados',{method:'PATCH',headers:h(td),body:JSON.stringify({fields:{dados:{stringValue:'x'}}})})).status,
      apagar:(await fetch(doc,{method:'DELETE',headers:h(td)})).status,
      semData:(await fetch(raiz+'/users/'+dona+'/lotes',{method:'POST',headers:h(td),body:JSON.stringify({fields:{dados:{stringValue:'x'}}})})).status,
      fora:(await fetch(raiz+'/outros',{method:'POST',headers:h(td),body:JSON.stringify({fields:{}})})).status};
  },[FS,PROJ]);
  ok(r.n>0&&r.ler===403&&r.anon===403,'só a própria pessoa lê os lotes');
  ok(r.alterar===403&&r.apagar===403,'ninguém altera nem apaga um lote');
  ok(r.semData===403&&r.fora===403,'gravação fora do formato ou do lugar é recusada');

  console.log('Troca de conta no mesmo aparelho');
  await abrir(z,'dados');await z.click('[data-act="nv-out"]');
  await z.waitForSelector('[data-act="nv-in"]');await entrar(z,'terceira');await abrir(z,'dados');
  ok(!!(await z.$('[data-act="nv-join"]')),'pede confirmação antes de juntar em outra conta');
  const na3=()=>z.evaluate(async([u,p])=>{const t=await firebase.auth().currentUser.getIdToken();
    const r=await (await fetch(u+'/v1/projects/'+p+'/databases/(default)/documents/users/'+firebase.auth().currentUser.uid+'/lotes',{headers:{Authorization:'Bearer '+t}})).json();return (r.documents||[]).length},[FS,PROJ]);
  ok(await na3()===0,'e não envia nada antes da resposta');
  await z.click('[data-act="nv-join"]');await esperar(z);
  ok(await na3()>0,'depois de confirmar, envia');
  console.log('Falhas e casos de borda');
  {
    const [c1,p1]=await aparelho(),[c2,p2]=await aparelho();await entrar(p1,'dois');await entrar(p2,'dois');
    const vivos=async p=>Object.keys(await p.evaluate(async()=>{const d=await new Promise(res=>{const r=indexedDB.open('rota-v2');r.onsuccess=()=>res(r.result)});return new Promise(res=>{const g=d.transaction('projections').objectStore('projections').get('state');g.onsuccess=()=>{d.close();res(g.result.state.ans)}})}));
    await abrir(p1,'t-port-0');await abrir(p2,'t-port-0');
    await Promise.all([p1.click('#q-port-0-1 .opt[data-i="0"]'),p2.click('#q-port-0-2 .opt[data-i="0"]')]);await p1.waitForTimeout(3500);await sinc(p1);await sinc(p2);await sinc(p1);
    ok(await ids(p1)===await ids(p2)&&(await vivos(p1)).length===2,'dois aparelhos gravando juntos: nada se perde');
    await c1.setOffline(true);await p1.evaluate(()=>{location.hash='#t-port-1'});await p1.waitForSelector('#q-port-1-0');await p1.click('#q-port-1-0 .opt[data-i="0"]');await p1.waitForTimeout(3500);
    await c1.setOffline(false);await p1.evaluate(()=>dispatchEvent(new Event('online')));await p1.waitForTimeout(3000);await sinc(p2);
    ok((await vivos(p2)).includes('port-1-0'),'estudo offline sobe quando a conexão volta');
    await c2.setOffline(true);await p2.evaluate(()=>{location.hash='#dados'});await p2.waitForSelector('[data-act="reset"]');await c2.setOffline(false);
    await abrir(p1,'dados');await p1.click('[data-act="reset"]');await p1.click('[data-act="reset2"]');await p1.waitForTimeout(3500);await sinc(p2);
    ok((await vivos(p2)).length===0&&(await todos(p2)).some(e=>e.entityId==='port-1-0'),'zerar vale para os dois e nada é apagado do registro');
    await p1.evaluate(async([u,pj])=>{const t=await firebase.auth().currentUser.getIdToken(),raiz='projects/'+pj+'/databases/(default)/documents';
      await fetch(u+'/v1/'+raiz+':commit',{method:'POST',headers:{Authorization:'Bearer '+t,'Content-Type':'application/json'},body:JSON.stringify({writes:[{update:{name:raiz+'/users/'+firebase.auth().currentUser.uid+'/lotes/ruim',fields:{dados:{stringValue:'{"schemaVersion":1,"eventId":"x","type":"<img src=x onerror=alert(1)>"}\n{cortado'}}},updateTransforms:[{fieldPath:'criado',setToServerValue:'REQUEST_TIME'}]}]})})},[FS,PROJ]);
    await sinc(p2);
    ok((await p2.textContent('#nvmsg')).includes('inválida')&&!(await p2.$('#app img')),'linhas inválidas são ignoradas e nada é executado');
    ok(!p1.errs.length&&!p2.errs.length,'sem erros de JS');await c1.close();await c2.close();
  }
  console.log('Volume');
  const lotes=await a.evaluate(()=>{const ev=[];for(let i=1;i<=450;i++)ev.push({schemaVersion:1,eventId:'e'+i,deviceId:'d',deviceSeq:i,lamport:i,occurredAt:1,type:'topic.opened',entityId:'x',epoch:'0',payload:{enche:'é'.repeat(2000)}});
    return RotaNuvem.lotes(ev).map(l=>({n:l.events.length,b:new TextEncoder().encode(l.dados).length}))});
  ok(lotes.reduce((s,l)=>s+l.n,0)===450&&lotes.every(l=>l.n<=200&&l.b<=300000),'lotes grandes são divididos sem perder eventos');
  ok(!a.errs.length&&!z.errs.length&&!o.errs.length,'sem erros de JS ('+a.errs.concat(z.errs,o.errs).join(';')+')');
  await b.close();srv.close();
  console.log(fail?'\n'+fail+' falha(s)':'\nTudo certo');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
