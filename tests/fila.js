// Fila de revisões: ao concluir uma revisão vencida, o botão leva à próxima do dia.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const DIST=path.join(__dirname,'..','dist','site');
let fail=0;const ok=(c,m)=>{console.log((c?'  ok  ':' FALHA ')+m);if(!c)fail++};
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];const f=u==='/'?'index.html':u.slice(1);
  const ct={'.json':'application/json','.js':'text/javascript','.png':'image/png'}[path.extname(f)]||'text/html; charset=utf-8';
  try{const b=fs.readFileSync(path.join(DIST,f));r.writeHead(200,{'content-type':ct});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
  await new Promise(r=>srv.listen(0,r));const base='http://localhost:'+srv.address().port+'/';
  const b=await chromium.launch();
  const c=await b.newContext({viewport:{width:390,height:800},serviceWorkers:'block'});
  const t=d=>({rev:1,open:1,first:'2020-01-01',last:'2020-01-01',due:d});
  await c.addInitScript(v=>{if(!sessionStorage.getItem('semeado')){localStorage.setItem('matriz-mucambo-v1',v);sessionStorage.setItem('semeado','1')}},
    JSON.stringify({v:1,top:{'port-0':t('2020-01-03'),'port-5':t('2020-01-02'),'mat-0':t('2020-01-04')},at:1}));
  const p=await c.newPage();await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(base+'#t-port-5');await p.waitForSelector('.dock [data-act="rev"]');
  const concluir=async()=>{await p.click('.dock [data-act="rev"]');await p.waitForSelector('.dock a.btn')};
  const proximo=()=>p.textContent('.dock a.btn'),destino=()=>p.getAttribute('.dock a.btn','href'),aviso=()=>p.textContent('.rev');
  await concluir();
  ok((await proximo()).startsWith('Próxima revisão')&&await destino()==='#t-port-0','vai para a revisão mais antiga que falta');
  ok((await aviso()).includes('Faltam 2 revisões'),'mostra quantas faltam');
  await p.click('.dock a.btn');await concluir();
  ok(await destino()==='#t-mat-0'&&(await aviso()).includes('Falta 1 revisão'),'segue para a última, de outra disciplina');
  await p.click('.dock a.btn');await concluir();
  ok(await destino()==='#matriz'&&(await aviso()).includes('concluiu as revisões de hoje'),'na última, avisa e volta à Matriz');
  await p.goto(base+'#t-port-0');await p.waitForSelector('.dock a.btn');
  ok((await proximo()).startsWith('Próximo tópico'),'sem revisões pendentes, o botão volta a ser Próximo tópico');
  // revisão vencida com respostas antigas: abre o outro grupo, em branco, e não troca de novo no meio
  await p.evaluate(()=>{sessionStorage.removeItem('semeado')});
  const c2=await b.newContext({viewport:{width:390,height:800},serviceWorkers:'block'});
  const velha={ok:true,ch:0,t:Date.UTC(2020,0,1,12)};
  await c2.addInitScript(v=>{if(!sessionStorage.getItem('semeado')){localStorage.setItem('matriz-mucambo-v1',v);sessionStorage.setItem('semeado','1')}},
    JSON.stringify({v:1,top:{'port-0':t('2020-01-03'),'port-5':t('2099-01-01')},ans:{'port-0-0':velha,'port-0-1':velha,'port-5-0':velha},at:1}));
  const p2=await c2.newPage();await p2.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());p2.on('pageerror',e=>errs.push(e.message));
  const placar=()=>p2.textContent('.dock .dkt'),tem=id=>p2.locator('#q-'+id).count();
  await p2.goto(base+'#t-port-0');await p2.waitForSelector('.dock .dkt');
  ok((await placar()).startsWith('0/5')&&await tem('port-0-5')===1&&await tem('port-0-0')===0,'revisão vencida abre as outras 5, em branco');
  await p2.click('#q-port-0-5 .opt[data-i="0"]');await p2.waitForTimeout(300);
  await p2.reload();await p2.waitForSelector('.dock .dkt');
  ok((await placar()).startsWith('1/5')&&await tem('port-0-5')===1,'reabrir mantém o grupo e a resposta dada na revisão');
  await p2.goto(base+'#t-port-5');await p2.waitForSelector('#q-port-5-0');
  ok((await placar()).startsWith('1/5'),'sem revisão vencida, nada muda');
  ok(errs.length===0,'sem erros de JS ('+errs.join(';')+')');
  await b.close();srv.close();console.log(fail?'\n'+fail+' falha(s)':'\nTudo certo');process.exit(fail?1:0);
})();
