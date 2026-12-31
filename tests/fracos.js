// Pontos fracos: aparecem com 3 respostas e menos de 70%, e o treino só usa esses tópicos.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const DIST=path.join(__dirname,'..','dist','site');
let fail=0;const ok=(c,m)=>{console.log((c?'  ok  ':' FALHA ')+m);if(!c)fail++};
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];const f=u==='/'?'index.html':u.slice(1);
  try{const b=fs.readFileSync(path.join(DIST,f));r.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':'text/html; charset=utf-8'});r.end(b)}catch(e){r.writeHead(404);r.end()}});
(async()=>{
  await new Promise(r=>srv.listen(0,r));const base='http://localhost:'+srv.address().port+'/';
  const b=await chromium.launch(),p=await (await b.newContext({serviceWorkers:'block'})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());
  const ans={};[0,1,2].forEach(i=>{ans['port-0-'+i]={ok:false,ch:0,t:1};ans['port-1-'+i]={ok:true,ch:0,t:1}});
  await p.goto(base);await p.evaluate(a=>localStorage.setItem('matriz-mucambo-v1',JSON.stringify({v:1,top:{},ans:a,err:{},fix:{},flag:{},sims:[],run:null,at:1})),ans);
  console.log('Pontos fracos');
  await p.goto(base+'#erros');await p.reload();await p.waitForSelector('#fracos');
  ok((await p.$$('#fracos tbody tr')).length===1&&(await p.textContent('#fracos')).includes('0/3'),'lista só o tópico com acerto baixo');
  await p.click('[data-act="treinar-fracos"]');await p.waitForSelector('#cfgScope');
  ok((await p.inputValue('#cfgScope'))==='fracos'&&/(5|10) questões disponíveis/.test(await p.textContent('#app')),'o treino usa só as questões desse tópico');
  await p.click('[data-act="simstart"]');await p.waitForSelector('.opt');
  ok((await p.textContent('#app')).includes('Portuguesa'),'e começa a prova');
  ok(!errs.length,'sem erros de JS '+errs.join(';'));
  await b.close();srv.close();console.log(fail?'\n'+fail+' falha(s)':'\nTudo certo');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
