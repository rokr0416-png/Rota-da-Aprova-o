// Testes de ponta a ponta (Playwright). Uso: node tests/e2e.js  (antes: python3 tools/build.py)
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const DIST=path.join(__dirname,'..','dist');
let fail=0;const ok=(c,m)=>{console.log((c?'  ok  ':' FALHA ')+m);if(!c)fail++};
let versionOverride=null;
const srv=http.createServer((q,r)=>{
  const u=q.url.split('?')[0];const f=u==='/'?'index.html':u.slice(1);
  if(f==='version.json'&&versionOverride){r.writeHead(200,{'content-type':'application/json'});return r.end(versionOverride)}
  try{const b=fs.readFileSync(path.join(DIST,f));r.writeHead(200,{'content-type':f.endsWith('.json')?'application/json':'text/html; charset=utf-8'});r.end(b)}catch(e){r.writeHead(404);r.end()}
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
  await p.click('#planDate',{position:{x:12,y:10}});await p.keyboard.type('02212027',{delay:120});await p.waitForTimeout(250);
  const stored=()=>p.evaluate(()=>{try{return JSON.parse(localStorage.getItem('matriz-mucambo-v1')).plan}catch(e){return null}});
  ok(!(await stored())||!(await stored()).date,'nada gravado enquanto digita');
  await p.waitForTimeout(1600);
  ok((await stored()||{}).date==='2027-02-21','grava 21/02/2027 ao terminar');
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
  await b.close();srv.close();
  console.log(fail?'\n'+fail+' falha(s)':'\nTudo certo');process.exit(fail?1:0);
})();
