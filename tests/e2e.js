// Testes de ponta a ponta (Playwright). Uso: node tests/e2e.js  (antes: python3 tools/build.py)
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const DIST=path.join(__dirname,'..','dist','site');
let fail=0;const ok=(c,m)=>{console.log((c?'  ok  ':' FALHA ')+m);if(!c)fail++};
let versionOverride=null,pageDown=false;
const srv=http.createServer((q,r)=>{
  const u=q.url.split('?')[0];const f=u==='/'?'index.html':u.slice(1);const ct={'.json':'application/json','.webmanifest':'application/manifest+json','.js':'text/javascript','.png':'image/png'}[path.extname(f)]||'text/html; charset=utf-8';
  if(pageDown&&f==='index.html'){r.writeHead(503,{'content-type':'text/html; charset=utf-8'});return r.end('<h1>fora do ar</h1>')}
  if(f==='version.json'&&versionOverride){r.writeHead(200,{'content-type':'application/json'});return r.end(versionOverride)}
  try{const b=fs.readFileSync(path.join(DIST,f));r.writeHead(200,{'content-type':ct});r.end(b)}catch(e){r.writeHead(404);r.end()}
});
(async()=>{
  await new Promise(r=>srv.listen(0,r));const base='http://localhost:'+srv.address().port+'/';
  const b=await chromium.launch();
  const mk=async(opt)=>{const c=await b.newContext(Object.assign({acceptDownloads:true},opt));const p=await c.newPage();
    await p.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());const errs=[];p.on('pageerror',e=>errs.push(e.message));p.errs=errs;return [c,p]};

  console.log('Celular (390px)');
  let [c,p]=await mk({viewport:{width:390,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await p.goto(base);await p.waitForTimeout(400);
  ok(await p.evaluate(()=>innerWidth)===390,'viewport de 390px (meta viewport presente)');
  ok(await p.evaluate(()=>matchMedia('(max-width:520px)').matches),'CSS de celular ativo');
  ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'sem rolagem horizontal');
  console.log('Navegação');
  for(const [id,h1] of [['plano','Plano de estudos'],['dados','Dados']]){
    await p.click('#nav a[href="#'+id+'"]');await p.waitForTimeout(150);
    ok((await p.textContent('h1'))===h1,'abre '+id);
  }
  ok(p.errs.length===0,'sem erros de JS ('+p.errs.join(';')+')');
  await c.close();

  console.log('Data da prova (digitação)');
  [c,p]=await mk({viewport:{width:1000,height:800},locale:'pt-BR'});
  await p.goto(base+'#plano');await p.waitForTimeout(400);
  const prox=new Date().getFullYear()+1;
  await p.click('#planDate',{position:{x:12,y:10}});await p.keyboard.type('0221'+prox,{delay:120});await p.waitForTimeout(250);
  const stored=()=>p.evaluate(()=>{try{return JSON.parse(localStorage.getItem('matriz-mucambo-v1')).plan}catch(e){return null}});
  ok(!(await stored())||!(await stored()).date,'nada gravado enquanto digita');
  await p.waitForTimeout(1600);
  ok((await stored()||{}).date===prox+'-02-21','grava 21/02 do ano que vem ao terminar');
  ok(await p.evaluate(()=>document.activeElement.id)==='planDate','mantém o foco no campo');
  console.log('Tema');
  await p.click('#themeBtn');
  ok(await p.evaluate(()=>document.documentElement.getAttribute('data-theme'))==='dark','tema escuro');
  console.log('Exportar / importar progresso');
  await p.goto(base+'#dados');await p.waitForTimeout(300);
  const [dl]=await Promise.all([p.waitForEvent('download'),p.click('[data-act="export"]')]);
  ok(dl.suggestedFilename()==='progresso-matriz-mucambo.json','baixa progresso-matriz-mucambo.json');
  const tmp='/tmp/prog-teste.json';fs.writeFileSync(tmp,JSON.stringify({v:1,top:{'port-0':{rev:1,open:true}},ans:{},err:{},fix:{},flag:{},sims:[],run:null,at:1}));
  await p.setInputFiles('#impFile',tmp);await p.waitForTimeout(300);
  ok((await p.textContent('#main')).includes('1 tópicos revisados'),'lê o arquivo e pede confirmação');
  await p.click('[data-act="import2"]');await p.waitForTimeout(300);
  ok(await p.evaluate(()=>!!JSON.parse(localStorage.getItem('matriz-mucambo-v1')).top['port-0']),'importa o progresso');
  await p.setInputFiles('#impFile',{name:'x.json',mimeType:'application/json',buffer:Buffer.from('{"a":1}')});await p.waitForTimeout(300);
  ok((await p.textContent('#main')).includes('não é um progresso válido'),'recusa arquivo inválido');
  ok(p.errs.length===0,'sem erros de JS');
  await c.close();

  console.log('Atualização automática');
  [c,p]=await mk({viewport:{width:900,height:800}});
  await p.goto(base+'#plano');await p.waitForTimeout(500);
  ok(await p.evaluate(()=>document.getElementById('upd').hidden),'sem aviso quando está na versão atual');
  versionOverride=JSON.stringify({id:'novaversao',at:'01/01/2030 10:00'});
  await p.goto(base+'#dados');await p.waitForTimeout(300);
  await p.click('[data-act="upd-check"]');await p.waitForTimeout(500);
  ok(await p.evaluate(()=>!document.getElementById('upd').hidden),'mostra aviso de nova versão');
  await p.click('[data-act="upd-go"]');await p.waitForTimeout(800);
  ok(p.url().includes('?v=novaversao')&&p.url().endsWith('#dados'),'atualiza pulando o cache e mantém a tela ('+p.url().replace(base,'/')+')');
  versionOverride=null;
  await c.close();

  console.log('Plano fixo e atrasados');
  {
    const [cx,pg]=await mk({viewport:{width:390,height:800},isMobile:true,hasTouch:true});
    await pg.goto(base);await pg.waitForTimeout(500);
    const getS=()=>pg.evaluate(()=>JSON.parse(localStorage.getItem('matriz-mucambo-v1')));
    let st=await getS();
    ok(st.plan&&st.plan.asg&&Object.keys(st.plan.asg).length>100&&st.plan.start,'o plano fixo é criado e salvo (cada tópico ganha um dia)');
    const asg0=JSON.stringify(st.plan.asg);
    await pg.reload();await pg.waitForTimeout(400);
    ok(JSON.stringify((await getS()).plan.asg)===asg0,'o plano não muda ao reabrir o app');
    // simula 3 dias sem estudar: empurra todas as datas 3 dias para trás
    await pg.evaluate(()=>{const s=JSON.parse(localStorage.getItem('matriz-mucambo-v1'));const sh=v=>{const a=v.split('-').map(Number);const d=new Date(a[0],a[1]-1,a[2]-3);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};for(const k in s.plan.asg)s.plan.asg[k]=sh(s.plan.asg[k]);s.plan.start=sh(s.plan.start);localStorage.setItem('matriz-mucambo-v1',JSON.stringify(s))});
    await pg.reload();await pg.waitForTimeout(500);
    let txt=await pg.textContent('#main');
    ok(/Atrasados · \d+/.test(txt),'tópicos de dias anteriores aparecem como Atrasados');
    const n1=+(txt.match(/Atrasados · (\d+)/)[1]);
    ok(await pg.evaluate(()=>!!document.querySelector('#nav a[href="#plano"] .pill')),'aviso numérico na aba Plano');
    ok((await pg.textContent('.next')).includes('atrasado no plano'),'"Próximo passo" aponta para o atrasado');
    ok((await pg.title()).startsWith('('+n1+')'),'título da página mostra a contagem ('+await pg.title()+')');
    // concluir um atrasado
    const key=await pg.evaluate(()=>document.querySelector('.latebox .ptask').getAttribute('href').slice(3));
    await pg.evaluate((k)=>{const s=JSON.parse(localStorage.getItem('matriz-mucambo-v1'));s.top[k]={rev:1,open:true,first:'2026-01-01',last:'2026-01-01',due:'2099-01-01'};localStorage.setItem('matriz-mucambo-v1',JSON.stringify(s))},key);
    await pg.reload();await pg.waitForTimeout(400);
    const n2=+((await pg.textContent('#main')).match(/Atrasados · (\d+)/)||[0,0])[1];
    ok(n2===n1-1,'ao revisar um atrasado, ele sai da lista ('+n1+' → '+n2+')');
    // cronograma mostra dia não cumprido
    await pg.click('#nav a[href="#plano"]');await pg.waitForTimeout(300);
    ok((await pg.textContent('#main')).includes('Dia não cumprido'),'cronograma marca o dia não cumprido');
    // reajustar
    await pg.click('[data-act="plan-adjust"]');await pg.waitForTimeout(300);
    ok((await pg.textContent('#main')).includes('Refazer o plano a partir de hoje'),'painel Reajustar plano');
    await pg.click('[data-act="adj-redo"]');await pg.waitForTimeout(400);
    txt=await pg.textContent('#main');
    ok(!/Atrasados · \d+/.test(txt)&&txt.includes('Plano refeito'),'reajustar zera os atrasados e confirma');
    ok(await pg.evaluate(()=>!document.querySelector('#nav a[href="#plano"] .pill')),'aviso some da aba Plano');
    // nova data e ritmo fixo
    await pg.click('[data-act="plan-adjust"]');await pg.waitForTimeout(200);
    const y=await pg.evaluate(()=>new Date().getFullYear());
    await pg.fill('#adjDate',(y-1)+'-01-01');await pg.click('[data-act="adj-date"]');await pg.waitForTimeout(200);
    ok((await pg.textContent('#main')).includes('depois de hoje'),'recusa data passada');
    await pg.fill('#adjDate',(y+1)+'-06-15');await pg.click('[data-act="adj-date"]');await pg.waitForTimeout(300);
    ok((await getS()).plan.date===(y+1)+'-06-15','aplica nova data da prova');
    await pg.click('[data-act="plan-adjust"]');await pg.waitForTimeout(200);
    await pg.selectOption('#adjGoal','5');await pg.click('[data-act="adj-nodate"]');await pg.waitForTimeout(300);
    st=await getS();ok(st.plan.date===''&&st.plan.gu===5,'aplica ritmo fixo de 5 por dia');
    // prova já passou: plano não continua
    await pg.evaluate((y)=>{const s=JSON.parse(localStorage.getItem('matriz-mucambo-v1'));s.plan.date=(y-1)+'-02-21';localStorage.setItem('matriz-mucambo-v1',JSON.stringify(s))},y);
    await pg.reload();await pg.waitForTimeout(400);
    txt=await pg.textContent('#main');
    ok(txt.includes('já passou, então o plano não continua')&&!/Atrasados · \d+/.test(txt),'depois da prova o plano não continua');
    ok(pg.errs.length===0,'sem erros de JS ('+pg.errs.join(';')+')');
    await cx.close();
  }
  console.log('Caderno de erros: alternativas embaralhadas');
  {
    const [cx,pg]=await mk({viewport:{width:900,height:900}});
    await pg.goto(base);await pg.waitForTimeout(400);
    await pg.evaluate(()=>{const s=JSON.parse(localStorage.getItem('matriz-mucambo-v1'));s.err={'mat-0-2':1};localStorage.setItem('matriz-mucambo-v1',JSON.stringify(s))});
    await pg.reload();await pg.waitForTimeout(400);
    const ordens=new Set();
    for(let k=0;k<6;k++){
      await pg.goto(base+'#plano');await pg.waitForTimeout(100);
      await pg.goto(base+'#erros');await pg.waitForTimeout(250);
      ordens.add((await pg.$$eval('#q-mat-0-2 .opt',els=>els.map(e=>e.textContent.replace(/^[A-D]/,'').trim()))).join('|'));
    }
    ok(ordens.size>=2,'a ordem das alternativas muda a cada visita ('+ordens.size+' ordens em 6 visitas)');
    await pg.goto(base+'#plano');await pg.waitForTimeout(100);await pg.goto(base+'#erros');await pg.waitForTimeout(250);
    const textos=await pg.$$eval('#q-mat-0-2 .opt',els=>els.map(e=>e.textContent.replace(/^[A-D]/,'').trim()));
    const ix=textos.findIndex(t=>t.startsWith('Se não passo, então não estudo.'));
    await pg.click('#q-mat-0-2 .opt[data-i="'+ix+'"]');await pg.waitForTimeout(300);
    ok(await pg.evaluate(()=>!!document.querySelector('#q-mat-0-2 .exp.ok')),'acertar a alternativa certa na nova posição conta como correto');
    ok(await pg.evaluate(()=>JSON.parse(localStorage.getItem('matriz-mucambo-v1')).ans['mat-0-2'].ch)===3,'guarda a posição original da resposta (compatível com as outras telas)');
    ok(await pg.evaluate(()=>document.querySelectorAll('#q-mat-0-2 .exp .el').length>=3),'explicação mostra os passos em linhas separadas');
    ok(pg.errs.length===0,'sem erros de JS ('+pg.errs.join(';')+')');
    await cx.close();
  }
  console.log('Raciocínio lógico');
  {
    const [cx,pg]=await mk({viewport:{width:900,height:900}});
    await pg.goto(base+'#t-mat-0');await pg.waitForTimeout(400);
    const txt=await pg.textContent('#main');
    ok(txt.includes('Tabela-verdade')&&txt.includes('Argumento é um conjunto de premissas'),'tópico traz as regras ampliadas');
    const d=JSON.parse(fs.readFileSync(path.join(__dirname,'..','dist','data.json'),'utf8')).find(x=>x.id==='mat').topicos[0];
    ok(d.q.length===5&&d.q2.length===5&&d.q3.length===5,'três conjuntos de 5 questões (15)');
    ok([...d.q,...d.q2,...d.q3].every(q=>q.e.length>200),'todas as explicações são detalhadas');
    ok(pg.errs.length===0,'sem erros de JS');
    await cx.close();
  }
  console.log('Instalação como app (PWA)');
  {
    const [cx,pg]=await mk({viewport:{width:390,height:800}});
    await pg.goto(base);await pg.waitForTimeout(800);
    const mf=await pg.evaluate(async()=>{const l=document.querySelector('link[rel=manifest]');if(!l)return null;const r=await fetch(l.href);return r.ok?await r.json():null});
    ok(mf&&mf.display==='standalone'&&mf.name==='Rota da Aprovação','manifesto com nome e modo app');
    ok(mf&&mf.icons.some(i=>i.sizes==='192x192')&&mf.icons.some(i=>i.sizes==='512x512')&&mf.icons.some(i=>i.purpose==='maskable'),'ícones 192, 512 e maskable declarados');
    const okIcons=await pg.evaluate(async()=>{const l=document.querySelector('link[rel=manifest]');const m=await (await fetch(l.href)).json();const rs=await Promise.all(m.icons.map(i=>fetch(new URL(i.src,l.href))));return rs.every(r=>r.ok&&r.headers.get('content-type')==='image/png')});
    ok(okIcons,'ícones existem e são PNG');
    ok(await pg.evaluate(()=>!!document.querySelector('link[rel=apple-touch-icon]')),'ícone da tela inicial do iPhone');
    ok(await pg.title()==='Rota da Aprovação','título da página: Rota da Aprovação');
    await pg.evaluate(()=>navigator.serviceWorker.ready);
    ok(await pg.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();return !!(r&&r.active)}),'service worker registrado e ativo');
    await pg.reload();await pg.waitForTimeout(500);
    await cx.setOffline(true);
    await pg.reload();await pg.waitForTimeout(600);
    ok((await pg.textContent('#main')).length>200,'abre sem internet depois do primeiro acesso');
    await cx.setOffline(false);
    ok(pg.errs.length===0,'sem erros de JS ('+pg.errs.join(';')+')');
    await cx.close();
  }
  console.log('Sincronização entre aparelhos (GitHub Gist simulado)');
  const gists={};let nextId=1;const TOKEN='ghp_teste123';
  const mockGh=async(route)=>{
    const rq=route.request();const u=new URL(rq.url());const cors={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type,accept','access-control-allow-methods':'GET,POST,PATCH,OPTIONS'};
    const send=(st,body)=>route.fulfill({status:st,headers:Object.assign({'content-type':'application/json'},cors),body:JSON.stringify(body)});
    if(rq.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
    if(rq.headers()['authorization']!=='Bearer '+TOKEN)return send(401,{message:'Bad credentials'});
    const m=u.pathname.match(/^\/gists\/(\w+)$/);
    if(u.pathname==='/gists'&&rq.method()==='GET')return send(200,Object.values(gists).map(g=>({id:g.id,description:g.description,files:{'progresso.json':{filename:'progresso.json'}}})));
    if(u.pathname==='/gists'&&rq.method()==='POST'){const d=JSON.parse(rq.postData());const id='g'+(nextId++);gists[id]={id,description:d.description,files:{'progresso.json':{content:d.files['progresso.json'].content}}};return send(201,gists[id])}
    if(m&&gists[m[1]]){if(rq.method()==='PATCH'){gists[m[1]].files['progresso.json'].content=JSON.parse(rq.postData()).files['progresso.json'].content;return send(200,gists[m[1]])}return send(200,gists[m[1]])}
    return send(404,{message:'Not Found'});
  };
  const dev=async()=>{const [cx,pg]=await mk({viewport:{width:900,height:800}});await cx.route('https://api.github.com/**',mockGh);await pg.goto(base+'#dados');await pg.waitForTimeout(300);return [cx,pg]};
  const prog=(rev,at)=>JSON.stringify({v:1,top:Object.fromEntries(rev.map(k=>[k,{rev:1,open:true}])),ans:{},err:{},fix:{},flag:{},sims:[],run:null,at});
  const importar=async(pg,rev,at)=>{const f='/tmp/prog-sync-'+rev.join('_')+'.json';fs.writeFileSync(f,prog(rev,at));await pg.setInputFiles('#impFile',f);await pg.waitForTimeout(200);await pg.click('[data-act="import2"]');await pg.waitForTimeout(200)};
  const lsTop=(pg)=>pg.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('matriz-mucambo-v1')).top));
  let cA,pA,cB,pB;
  [cA,pA]=await dev();
  ok((await pA.textContent('#main')).includes('Estudar em vários aparelhos'),'painel de sincronização aparece');
  await pA.fill('#syncTok','ghp_errada');await pA.click('[data-act="sync-connect"]');await pA.waitForTimeout(500);
  ok((await pA.textContent('#main')).includes('A chave não funcionou'),'chave errada mostra erro');
  await pA.fill('#syncTok',TOKEN);await pA.click('[data-act="sync-connect"]');await pA.waitForTimeout(600);
  ok((await pA.textContent('#main')).includes('Conectado')&&Object.keys(gists).length===1,'aparelho A conecta e cria o gist secreto');
  await importar(pA,['port-0','port-1'],Date.now());await pA.waitForTimeout(3500);
  ok(JSON.parse(Object.values(gists)[0].files['progresso.json'].content).top['port-1']!==undefined,'progresso do A sobe sozinho');
  [cB,pB]=await dev();
  await pB.fill('#syncTok',TOKEN);await pB.click('[data-act="sync-connect"]');await pB.waitForTimeout(800);
  ok(Object.keys(gists).length===1,'aparelho B reaproveita o mesmo gist');
  ok((await lsTop(pB)).includes('port-1'),'aparelho B recebe o progresso do A');
  await importar(pB,['port-0','port-1','port-2'],Date.now()+5000);await pB.waitForTimeout(3500);
  await pA.click('[data-act="sync-now"]');await pA.waitForTimeout(800);
  ok((await lsTop(pA)).includes('port-2'),'A recebe o que o B estudou');
  console.log('  (conflito na primeira conexão)');
  const [cC,pC]=await dev();
  await importar(pC,['mat-0'],Date.now()-100000);
  await pC.fill('#syncTok',TOKEN);await pC.click('[data-act="sync-connect"]');await pC.waitForTimeout(800);
  ok((await pC.textContent('#main')).includes('Qual deles você quer manter'),'pergunta qual progresso manter');
  await pC.click('[data-act="sync-cloud"]');await pC.waitForTimeout(500);
  ok((await lsTop(pC)).includes('port-2')&&!(await lsTop(pC)).includes('mat-0'),'usa o da nuvem quando escolhido');
  await pC.click('[data-act="sync-off"]');await pC.waitForTimeout(300);
  ok((await pC.textContent('#main')).includes('Chave do GitHub'),'desconectar volta ao formulário');
  ok(pA.errs.length+pB.errs.length+pC.errs.length===0,'sem erros de JS ('+[...pA.errs,...pB.errs,...pC.errs].join(';')+')');
  await cA.close();await cB.close();await cC.close();
  console.log('Regra relacionada para recuperar o conteúdo errado');
  {
    const [cR,pR]=await mk({viewport:{width:390,height:800},isMobile:true,hasTouch:true});
    await pR.goto(base+'#t-dh-3');await pR.waitForTimeout(400);
    let wrongSeen=0,consist=true;
    for(let j=0;j<5;j++){
      await pR.click('#q-dh-3-'+j+' .opt[data-i="0"]');await pR.waitForTimeout(150);
      const bad=await pR.evaluate(id=>!!document.querySelector('#q-'+id+' .exp.bad'),'dh-3-'+j);
      const box=await pR.evaluate(id=>{const b=document.querySelector('#q-'+id+' .rulebox');return b?b.textContent:''},'dh-3-'+j);
      if(bad){wrongSeen++;if(!(box.includes('Para recuperar')&&box.includes('Caderno de erros')&&box.length>80))consist=false}
      else if(box&&!box.includes('regra relacionada'))consist=false;
    }
    ok(consist,'erro mostra "Para recuperar" com a regra do tópico; acerto com explicação curta mostra a regra recolhida');
    ok(wrongSeen>0,'ao menos um erro entre as 5 respostas ('+wrongSeen+' erros)');
    ok(await pR.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'sem rolagem horizontal com a regra aberta');
    await pR.click('#nav a[href="#erros"]');await pR.waitForTimeout(250);
    if(wrongSeen>0){
      await pR.click('.opt[data-i="0"]');await pR.waitForTimeout(200);
      const t=await pR.textContent('#main');
      ok(t.includes('Caderno de erros'),'caderno de erros abre');
      const boxes=await pR.evaluate(()=>[...document.querySelectorAll('.rulebox')].map(b=>b.textContent));
      ok(boxes.every(x=>!x.includes('foi para o Caderno de erros')),'no caderno de erros não repete que a questão foi para o caderno');
    }
    ok(pR.errs.length===0,'sem erros de JS ('+pR.errs.join(';')+')');
    await cR.close();
  }
  console.log('Cópias de segurança, aviso de falha ao salvar e faixa de acerto');
  {
    const [cS,pS]=await mk({viewport:{width:390,height:800}});
    await pS.goto(base);await pS.waitForTimeout(300);
    const ans={};for(const k of ['port-0','port-1']){for(let j=0;j<5;j++)ans[k+'-'+j]={ok:j!==4,ch:j===4?1:0,t:Date.now()}}
    await pS.evaluate(a=>{localStorage.setItem('matriz-mucambo-v1',JSON.stringify({v:1,top:{'port-0':{rev:1,open:true,first:'2026-01-01',last:'2026-01-01',due:'2099-01-01'}},ans:a,err:{},fix:{},flag:{},sims:[],run:null,at:5}))},ans);
    await pS.reload();await pS.waitForTimeout(300);
    ok((await pS.textContent('.hnote')).includes('faixa provável do acerto'),'faixa de acerto aparece com 10 ou mais respostas');
    ok(/faixa provável do acerto: (\d+)% a (\d+)%/.test(await pS.textContent('.hnote')),'faixa de acerto tem dois percentuais');
    await pS.click('#nav a[href="#dados"]');await pS.waitForTimeout(150);
    ok(!(await pS.textContent('#main')).includes('Cópias de segurança automáticas'),'sem cópias antes de qualquer ação destrutiva');
    ok((await pS.textContent('#main')).includes('ainda não baixou um arquivo de segurança'),'avisa que ainda não há arquivo de segurança baixado');
    const [dl]=await Promise.all([pS.waitForEvent('download'),pS.click('[data-act="export"]')]);await pS.waitForTimeout(250);
    ok(!!dl,'baixar progresso continua funcionando');
    ok(await pS.evaluate(()=>!!JSON.parse(localStorage.getItem('matriz-mucambo-v1')).bk),'baixar registra a data do último arquivo');
    ok((await pS.textContent('#main')).includes('Último arquivo baixado em'),'mostra a data do último arquivo baixado');
    await pS.click('[data-act="reset"]');await pS.click('[data-act="reset2"]');await pS.waitForTimeout(250);
    ok(await pS.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('matriz-mucambo-v1')).ans).length===0),'zerar apaga o progresso');
    ok((await pS.textContent('#main')).includes('Cópias de segurança automáticas')&&(await pS.textContent('#main')).includes('antes de zerar'),'zerar guarda uma cópia antes de apagar');
    await pS.click('[data-act="snaprest"][data-key="0"]');await pS.waitForTimeout(250);
    ok(await pS.evaluate(()=>{const s=JSON.parse(localStorage.getItem('matriz-mucambo-v1'));return Object.keys(s.ans).length===10&&s.top['port-0']&&s.top['port-0'].rev===1}),'restaurar devolve as 10 respostas e a revisão');
    const f='/tmp/prog-snap.json';fs.writeFileSync(f,JSON.stringify({v:1,top:{'mat-0':{rev:1,open:true}},ans:{},err:{},fix:{},flag:{},sims:[],run:null,at:9}));
    await pS.setInputFiles('#impFile',f);await pS.waitForTimeout(200);await pS.click('[data-act="import2"]');await pS.waitForTimeout(250);
    ok(await pS.evaluate(()=>{const l=JSON.parse(localStorage.getItem('matriz-mucambo-v1-snap'));return l.some(x=>/importar/.test(x.why)&&Object.keys(x.s.ans).length===10)}),'importar guarda uma cópia do progresso anterior');
    ok(await pS.evaluate(()=>JSON.parse(localStorage.getItem('matriz-mucambo-v1-snap')).length<=6),'no máximo 6 cópias');
    ok(pS.errs.length===0,'sem erros de JS ('+pS.errs.join(';')+')');
    await cS.close();
  }
  {
    const [cF,pF]=await mk({viewport:{width:390,height:800}});
    await pF.goto(base);await pF.waitForTimeout(300);
    await pF.click('#nav a[href="#matriz"]');await pF.waitForTimeout(100);
    await pF.goto(base+'#t-port-0');await pF.waitForTimeout(300);
    await pF.evaluate(()=>{window.__real=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new Error('cheio')}});
    await pF.click('.opt[data-i="0"]');await pF.waitForTimeout(250);
    ok(await pF.evaluate(()=>!!document.getElementById('savewarn')),'aviso aparece quando o navegador não consegue salvar');
    ok((await pF.textContent('#savewarn')).includes('Não consegui salvar'),'o aviso explica o que aconteceu');
    await pF.evaluate(()=>{Storage.prototype.setItem=window.__real});
    const opts=await pF.$$('.opt:not([aria-disabled="true"])');if(opts.length)await opts[0].click();await pF.waitForTimeout(250);
    ok(await pF.evaluate(()=>!document.getElementById('savewarn')),'aviso some quando volta a salvar');
    ok(pF.errs.length===0,'sem erros de JS ('+pF.errs.join(';')+')');
    await cF.close();
  }

  console.log('Dados de fora: arquivo adulterado não executa código');
  const X='<img src=x onerror="window.__xss=(window.__xss||0)+1">';
  const hostil=()=>({v:1,
    top:{'port-0':{rev:1,open:1,first:'2026-01-01',last:'a-b-'+X,due:'a-b-'+X},'port-1':{rev:1,open:1,last:'2026-01-01',due:'a-b-'+X}},
    ans:{'port-0-0':{ok:false,ch:1,t:1}},err:{'port-0-0':1},fix:{'port-0-0':'a-b-'+X},flag:{},
    sims:[{date:'2026-01-01',total:10,ok:X},{date:'a-b-'+X,total:10,ok:5},{date:'2026-01-02',total:X,ok:1},{date:'2026-01-03',total:10,ok:7}],
    plan:{asg:{'port-0':'2999-01-01'},start:'2026-01-01',gu:X,nd:X,days:[1,2,3],date:'2999-01-01'},
    theme:'constructor',run:null,at:1});
  const semImg=(pg)=>pg.evaluate(()=>!window.__xss&&!document.querySelector('#app img'));
  const telas=async(pg)=>{let limpo=true;for(const h of ['simulado','plano','dados','t-port-0','t-port-1','erros','matriz']){await pg.goto(base+'#'+h);await pg.waitForTimeout(200);if(!(await semImg(pg))){limpo=false;console.log('       código injetado na tela '+h);await pg.evaluate(()=>{window.__xss=0})}}return limpo};
  {
    const [cx,pg]=await mk({viewport:{width:900,height:800}});
    await pg.goto(base+'#dados');await pg.waitForTimeout(300);
    await pg.setInputFiles('#impFile',{name:'h.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(hostil()))});await pg.waitForTimeout(300);
    ok((await pg.textContent('#main')).includes('inválidos'),'a confirmação avisa que há itens inválidos');
    await pg.click('[data-act="import2"]').catch(()=>{});await pg.waitForTimeout(300);
    ok(await telas(pg),'nenhuma tela executa o conteúdo do arquivo');
    await pg.goto(base+'#simulado');await pg.waitForTimeout(200);
    ok((await pg.textContent('#main')).includes('7 de 10'),'o simulado válido do mesmo arquivo é mantido');
    ok(pg.errs.length===0,'sem erros de JS ('+pg.errs.join(';').slice(0,200)+')');
    await cx.close();
  }
  console.log('Dados de fora: arquivo ou gravação danificados não travam o app');
  for(const [nome,dados] of [['campos vazios',{v:1,top:{},ans:null,err:null}],['entradas nulas',{v:1,top:{'port-0':null},ans:{'port-0-0':null},err:{constructor:1},fix:null,flag:[],sims:{},run:{i:0,qs:[{id:'port-0-0'}]},at:'x',plan:7}],['listas no lugar de objetos',{v:1,top:{'port-0':{rev:1,set:'constructor'}},ans:[],err:[],sims:[null],plan:{asg:{'port-0':5},start:3,days:'seg'}}]]){
    const [cx,pg]=await mk({viewport:{width:390,height:800}});
    await pg.goto(base+'#dados');await pg.waitForTimeout(300);
    await pg.setInputFiles('#impFile',{name:'d.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(dados))});await pg.waitForTimeout(300);
    await pg.click('[data-act="import2"]').catch(()=>{});await pg.waitForTimeout(300);
    await pg.goto(base+'#matriz');await pg.reload();await pg.waitForTimeout(400);
    let inteiro=(await pg.textContent('#app')).length>200;
    for(const h of ['t-port-0','simulado','plano','erros','dados']){await pg.goto(base+'#'+h);await pg.waitForTimeout(150);if((await pg.textContent('#app')).length<40)inteiro=false}
    ok(inteiro&&pg.errs.length===0,'importar '+nome+': o app continua abrindo ('+pg.errs.join(';').slice(0,120)+')');
    await cx.close();
  }
  for(const [nome,bruto] of [['com campos nulos','{"v":1,"top":{"port-0":{"rev":1,"last":"2026-01-01","due":"2099-01-01"}},"ans":null,"err":null}'],['com texto cortado','{"v":1,"top":{"port-0":{"rev":1']]){
    const [cx,pg]=await mk({viewport:{width:390,height:800}});
    await pg.goto(base);await pg.waitForTimeout(300);
    await pg.evaluate(r=>localStorage.setItem('matriz-mucambo-v1',r),bruto);
    await pg.goto(base+'#dados');await pg.reload();await pg.waitForTimeout(400);
    const t=await pg.textContent('#app');
    ok(t.length>200&&pg.errs.length===0,'gravação '+nome+': o app abre ('+pg.errs.join(';').slice(0,120)+')');
    ok(await pg.evaluate(()=>localStorage.getItem('matriz-mucambo-v1-invalido'))===bruto,'gravação '+nome+': o original fica guardado sem alteração');
    ok(t.includes('danificada'),'gravação '+nome+': a tela Dados avisa');
    await cx.close();
  }
  console.log('Dados de fora: nuvem adulterada não é aplicada nem sobrescrita');
  {
    for(const k in gists)delete gists[k];
    gists.gx={id:'gx',description:'Rota da Aprovação — progresso',files:{'progresso.json':{content:JSON.stringify(hostil())}}};
    const conteudo=gists.gx.files['progresso.json'].content;
    const [cx,pg]=await dev();
    await pg.fill('#syncTok',TOKEN);await pg.click('[data-act="sync-connect"]');await pg.waitForTimeout(900);
    ok((await pg.textContent('#main')).includes('dados inválidos'),'ao conectar, recusa a nuvem com dados inválidos e explica');
    ok(await telas(pg),'nada da nuvem adulterada é executado');
    ok(gists.gx.files['progresso.json'].content===conteudo,'a nuvem não é sobrescrita');
    await cx.close();
  }
  {
    for(const k in gists)delete gists[k];
    const [cx,pg]=await dev();
    await pg.fill('#syncTok',TOKEN);await pg.click('[data-act="sync-connect"]');await pg.waitForTimeout(800);
    const g=Object.values(gists)[0];
    const ruim=JSON.stringify(Object.assign(hostil(),{at:Date.now()+100000}));g.files['progresso.json'].content=ruim;
    await pg.click('[data-act="sync-now"]');await pg.waitForTimeout(900);
    ok((await pg.textContent('#main')).includes('dados inválidos'),'aparelho já conectado recusa e explica');
    ok(await pg.evaluate(()=>!(localStorage.getItem('matriz-mucambo-v1')||'').includes('onerror')),'o progresso local não recebe o conteúdo adulterado');
    await pg.goto(base+'#t-port-3');await pg.waitForTimeout(3500);
    ok(g.files['progresso.json'].content===ruim,'estudar depois não sobrescreve a nuvem recusada');
    ok(pg.errs.length===0,'sem erros de JS ('+pg.errs.join(';').slice(0,200)+')');
    await cx.close();
  }
  console.log('Dados de fora: progresso legítimo passa sem perder nada');
  {
    const [cx,pg]=await mk({viewport:{width:900,height:900}});
    await pg.goto(base+'#t-port-0');await pg.waitForTimeout(400);
    for(let j=0;j<5;j++){await pg.click('#q-port-0-'+j+' .opt[data-i="0"]');await pg.waitForTimeout(80)}
    await pg.click('.flagbtn[data-qid="port-0-1"]');await pg.click('.dock [data-act="rev"]');await pg.waitForTimeout(150);
    await pg.click('[data-act="redo"]');await pg.waitForTimeout(150);
    await pg.click('#themeBtn');
    await pg.goto(base+'#plano');await pg.waitForTimeout(200);await pg.click('[data-act="pday"][data-key="0"]');await pg.waitForTimeout(200);
    await pg.goto(base+'#simulado');await pg.waitForTimeout(200);await pg.selectOption('#cfgN','5');await pg.click('[data-act="simstart"]');await pg.waitForTimeout(150);
    for(let j=0;j<5;j++){await pg.click('.opt[data-i="1"]');await pg.waitForTimeout(60);await pg.click('[data-act="simnext"]');await pg.waitForTimeout(80)}
    await pg.click('[data-act="simagain"]');await pg.waitForTimeout(150);
    await pg.selectOption('#cfgN','5');await pg.click('[data-act="simstart"]');await pg.waitForTimeout(150);await pg.click('.opt[data-i="2"]');await pg.waitForTimeout(150);
    const ler=()=>pg.evaluate(()=>JSON.parse(localStorage.getItem('matriz-mucambo-v1')));
    const antes=await ler();
    await pg.evaluate(()=>localStorage.removeItem('matriz-mucambo-v1'));
    await pg.goto(base+'#dados');await pg.reload();await pg.waitForTimeout(400);
    await pg.setInputFiles('#impFile',{name:'ok.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(antes))});await pg.waitForTimeout(300);
    ok(!(await pg.textContent('#main')).includes('inválid'),'arquivo legítimo não gera aviso');
    await pg.click('[data-act="import2"]');await pg.waitForTimeout(300);
    const canon=o=>JSON.stringify(o,(k,v)=>k==='at'?undefined:(v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(x=>[x,v[x]])):v));
    const depois=await ler();
    ok(canon(depois)===canon(antes),'todos os campos voltam iguais (respostas, revisões, erros, plano, simulados, prova em andamento, tema)');
    ok(antes.sims.length===1&&!!antes.run&&Object.keys(antes.err).length>0&&antes.top['port-0'].set===1,'o cenário cobre simulado, prova em andamento, erros e troca de questões');
    ok(pg.errs.length===0,'sem erros de JS ('+pg.errs.join(';').slice(0,200)+')');
    await cx.close();
  }
  console.log('Sincronização: aparelho atrasado não apaga o mais novo');
  {
    for(const k in gists)delete gists[k];
    let atraso=0;
    const lento=async(route)=>{if(atraso&&route.request().method()==='GET')await new Promise(r=>setTimeout(r,atraso));return mockGh(route)};
    const [cA,pA]=await dev();const [cB,pB]=await mk({viewport:{width:900,height:800}});await cB.route('https://api.github.com/**',lento);
    const nuvem=()=>JSON.parse(Object.values(gists)[0].files['progresso.json'].content);
    const ligar=async pg=>{await pg.fill('#syncTok',TOKEN);await pg.click('[data-act="sync-connect"]');await pg.waitForTimeout(900)};
    const mexer=async(pg,fn)=>{await pg.evaluate(fn)};
    await ligar(pA);await importar(pA,['port-0'],Date.now());await pA.waitForTimeout(3500);
    await pB.goto(base+'#dados');await pB.waitForTimeout(300);await ligar(pB);
    await importar(pA,['port-0','port-1','port-2'],Date.now());await pA.waitForTimeout(3500);
    atraso=1500;
    await pB.goto(base+'#t-port-5');await pB.reload();await pB.waitForTimeout(7000);
    ok(['port-0','port-1','port-2','port-5'].every(k=>nuvem().top[k]),'abrir um tópico antes de a nuvem carregar soma, não apaga ('+Object.keys(nuvem().top)+')');
    ok((await lsTop(pB)).includes('port-2'),'o aparelho atrasado recebe o que faltava');
    await pB.evaluate(()=>localStorage.removeItem('matriz-mucambo-v1-base'));
    await importar(pA,['port-0','port-1','port-2','port-5','port-6'],Date.now());await pA.waitForTimeout(3500);
    await pB.goto(base+'#t-port-7');await pB.reload();await pB.waitForTimeout(7000);
    ok(['port-6','port-7','port-1'].every(k=>nuvem().top[k]),'sem base guardada (conectado antes desta versão) também não apaga');
    atraso=0;
    await pA.click('[data-act="sync-now"]');await pA.waitForTimeout(900);
    await importar(pA,['port-0'],Date.now());await pA.waitForTimeout(3500);
    await pB.goto(base+'#dados');await pB.reload();await pB.waitForTimeout(1500);
    ok((await lsTop(pB)).join()==='port-0'&&Object.keys(nuvem().top).join()==='port-0','o que foi apagado de propósito continua apagado nos outros aparelhos');
    ok(pA.errs.length+pB.errs.length===0,'sem erros de JS ('+[...pA.errs,...pB.errs].join(';').slice(0,200)+')');
    await cA.close();await cB.close();
  }
  console.log('Modo Claude: nuvem carregando depois do estudo');
  {
    const [cx,pg]=await mk({viewport:{width:900,height:800}});
    const remoto={v:1,top:{'port-1':{rev:2,open:true}},ans:{},err:{},fix:{},flag:{},sims:[],run:null,at:5};
    await cx.addInitScript(r=>{window.__doc=r;window.claude={use:async n=>n==='db'?{doc:()=>({get:async()=>{await new Promise(z=>setTimeout(z,1200));return {exists:true,data:()=>window.__doc}},set:async v=>{window.__doc=v}})}:n==='user'?{id:async()=>'u1'}:null}},remoto);
    await pg.goto(base+'#t-port-3');await pg.waitForTimeout(3500);
    const d=await pg.evaluate(()=>window.__doc);
    ok(d.top['port-1']&&d.top['port-1'].rev===2&&!!d.top['port-3'],'junta a nuvem com o tópico aberto antes de ela chegar');
    await cx.close();
  }
  console.log('Coerência do estudo');
  {
    const [cx,pg]=await mk({viewport:{width:390,height:800}});
    const ler=()=>pg.evaluate(()=>JSON.parse(localStorage.getItem('matriz-mucambo-v1')));
    const por=async(fn)=>{await pg.evaluate(fn);await pg.reload();await pg.waitForTimeout(400)};
    await pg.goto(base+'#simulado');await pg.waitForTimeout(400);
    await por(()=>{const s=JSON.parse(localStorage.getItem('matriz-mucambo-v1'));const ids=[0,1,2,3,4].map(i=>'port-0-'+i);ids.forEach(i=>{s.err[i]=1;s.fix[i]='2020-01-01'});localStorage.setItem('matriz-mucambo-v1',JSON.stringify(s))});
    await pg.selectOption('#cfgScope','err');await pg.selectOption('#cfgN','5');await pg.click('[data-act="simstart"]');await pg.waitForTimeout(150);
    await pg.click('.opt[data-i="0"]');await pg.click('[data-act="simquit"]');await pg.waitForTimeout(150);
    ok((await pg.textContent('#main')).includes('serão descartadas'),'abandonar com respostas pede confirmação');
    await pg.click('[data-act="simkeep"]');await pg.waitForTimeout(150);
    ok(!!(await ler()).run&&!(await pg.textContent('#main')).includes('serão descartadas'),'continuar mantém a prova');
    await pg.click('[data-act="simnext"]');
    for(let j=1;j<5;j++){await pg.click('.opt[data-i="0"]');await pg.click('[data-act="simnext"]');await pg.waitForTimeout(80)}
    let s=await ler();const errou=Object.keys(s.ans).filter(k=>!s.ans[k].ok);
    ok(errou.every(k=>!s.fix[k]),'errar no simulado zera o acerto anterior ('+errou.length+' erradas)');
    await pg.click('[data-act="simagain"]');await pg.waitForTimeout(150);
    await pg.click('[data-act="simstart"]');await pg.click('.opt[data-i="0"]');await pg.click('[data-act="simquit"]');await pg.click('[data-act="simdrop"]');await pg.waitForTimeout(150);
    ok(!(await ler()).run,'confirmar o abandono descarta a prova');
    await pg.click('[data-act="simstart"]');await pg.click('[data-act="simquit"]');await pg.waitForTimeout(150);
    ok(!(await ler()).run,'sem nenhuma resposta, abandona direto');
    await pg.goto(base+'#t-port-0');await pg.waitForTimeout(200);
    await por(()=>{const s=JSON.parse(localStorage.getItem('matriz-mucambo-v1'));s.top['port-0']={rev:3,open:true,due:'2099-01-01'};s.ans={};for(let i=0;i<5;i++)s.ans['port-0-'+i]={ok:true,ch:0,t:1};localStorage.setItem('matriz-mucambo-v1',JSON.stringify(s))});
    await pg.click('[data-act="redo"]');await pg.waitForTimeout(200);await pg.reload();await pg.waitForTimeout(400);
    await pg.goto(base+'#matriz');await pg.waitForTimeout(300);
    ok((await ler()).top['port-0'].dom===1&&await pg.evaluate(()=>!!document.querySelector('a.tile.s3[data-k="port-0"]')),'trocar questões mantém o Dominado');
    ok(pg.errs.length===0,'sem erros de JS ('+pg.errs.join(';').slice(0,200)+')');
    await cx.close();
  }
  console.log('Offline: erro do servidor não substitui o app guardado');
  {
    const [cx,pg]=await mk({viewport:{width:390,height:800}});
    await pg.goto(base);await pg.waitForTimeout(500);await pg.evaluate(()=>navigator.serviceWorker.ready);
    await pg.reload();await pg.waitForTimeout(500);
    pageDown=true;
    await pg.reload();await pg.waitForTimeout(600);
    ok((await pg.textContent('body')).includes('Matriz do edital'),'com o site respondendo erro, abre a cópia guardada');
    pageDown=false;
    await cx.setOffline(true);await pg.reload();await pg.waitForTimeout(600);
    ok((await pg.textContent('body')).includes('Matriz do edital'),'depois do erro, continua abrindo sem internet');
    await cx.setOffline(false);
    await cx.close();
  }
  await b.close();srv.close();
  console.log(fail?'\n'+fail+' falha(s)':'\nTudo certo');process.exit(fail?1:0);
})();
