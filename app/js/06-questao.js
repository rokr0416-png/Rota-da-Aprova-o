/*RELSTART*/
/* Regra relacionada: ao lado da explicação, mostra o trecho das regras do próprio tópico que sustenta a resposta.
   Não cria conteúdo novo: só escolhe, entre as regras e pegadinhas já escritas, a que mais combina com a questão. */
var STOPW={};'de da do das dos a o as os e em um uma que para por com se ao na no nas nos ou como mais mas sua seu sao ser nao pela pelo entre sobre ate segundo art arts lei esta estao quando onde qual quais so apenas sempre pode podem deve'.split(' ').forEach(function(w){STOPW[w]=1});
function rtk(s){var m=norm(s).match(/[a-z0-9]{4,}/g)||[],o={};m.forEach(function(w){if(!STOPW[w])o[w.slice(0,6)]=1});return o}
function rart(s){var o={},re=/\barts?\.?\s*(\d+)(?:-([a-z]))?/gi,m;while((m=re.exec(s)))o[m[1]+(m[2]?m[2].toLowerCase():'')]=1;return o}
function rscore(x,A,Q,NA){
  var K=rtk(x),n=0,sc=0,w,RA=rart(x);
  for(w in K)n++;
  for(w in A)if(K[w])sc+=2;
  for(w in Q)if(K[w])sc+=1;
  for(w in NA)if(RA[w])sc+=8;
  return sc/(1+0.15*Math.log(1+n));
}
function rsent(x){
  var p=x.replace(/\b(arts?|dec|inc|nº|n)\.\s/gi,function(m){return m.slice(0,-1)+'\u0001'}),parts=p.split(/([.;])\s+(?=[A-ZÀ-Ú"“])/),out=[];
  for(var i=0;i<parts.length;i+=2)out.push((parts[i]+(parts[i+1]||'')).replace(/\u0001/g,' '));
  return out;
}
var RELC={};
function relRule(qid){
  if(Object.prototype.hasOwnProperty.call(RELC,qid))return RELC[qid];
  var m=QMAP[qid],best=null,bs=0,res=null;
  if(m){
    var t=m.o.t,A=rtk(m.q.a[m.q.c]+' '+m.q.e),Q=rtk(m.q.q),NA=rart(m.q.e);
    t.r.concat(t.p).forEach(function(x){var sc=rscore(x,A,Q,NA);if(sc>bs){bs=sc;best=x}});
    if(best&&bs>=4){
      res={full:best,best:best};
      if(best.length>320){
        var ss=rsent(best),bi=-1,bv=0;
        if(ss.length>1){ss.forEach(function(x,i){var v=rscore(x,A,Q,NA);if(v>bv){bv=v;bi=i}});if(bi>=0)res.best=ss[bi]}
      }
    }
  }
  return RELC[qid]=res;
}
/*RELEND*/
function relBody(r){
  return r.best===r.full?'<p>'+esc(r.full)+'</p>':'<p>'+esc(r.best)+'</p><details class="more"><summary>Ver a regra completa</summary><p>'+esc(r.full)+'</p></details>';
}
function relBlock(rid,q,chosen,ctx){
  var r=rid?relRule(rid):null,wrong=chosen!==q.c;
  if(wrong){
    return '<div class="rulebox"><b>Para recuperar: a regra do tópico</b>'+(r?relBody(r):'<p>Releia as regras e as pegadinhas deste tópico.</p>')+(ctx==='ans'?'<p class="tip">Esta questão foi para o Caderno de erros. Para sair de lá, acerte-a em dois dias diferentes.</p>':'')+'</div>';
  }
  if(r&&String(q.e).length<60)return '<details class="rulebox"><summary>Ver a regra relacionada</summary>'+relBody(r)+'</details>';
  return '';
}
function fmtE(t){var ls=String(t).split('\n');return esc(ls[0])+ls.slice(1).map(function(l){return '<span class="el'+(l.charAt(0)==='•'?' bl':'')+'">'+esc(l)+'</span>'}).join('')}
/* "O que é isso?": definições curtas dos conceitos citados nas alternativas (glossário d.g de cada disciplina) */
function terms(qid){
  var m=QMAP[qid];if(!m||!m.o.d.g)return [];
  var alts=m.q.a.map(function(a){return String(a).toLowerCase().replace(/[.“”"']/g,'').trim()}),all=' '+alts.join(' | ')+' ';
  return m.o.d.g.map(function(g){
    var names=g[0].split('|'),hit=names.some(function(n){
      if(n.charAt(0)==='=')return alts.indexOf(n.slice(1))>=0;
      return new RegExp('[^a-zà-ÿ-]'+n+'[^a-zà-ÿ-]').test(all);
    });
    if(!hit)return null;
    var t=names[0].replace('=','');return [t.charAt(0).toUpperCase()+t.slice(1),g[1]];
  }).filter(Boolean);
}
function termBlock(qid,open){
  var l=terms(qid);if(!l.length)return '';
  return '<details class="rulebox terms"'+(open?' open':'')+'><summary>O que é isso? · '+l.length+(l.length===1?' termo':' termos')+'</summary><dl>'+l.map(function(x){return '<dt>'+esc(x[0])+'</dt><dd>'+esc(x[1])+'</dd>'}).join('')+'</dl></details>';
}
function ncBody(list){
  return list.map(function(b){
    return '<div class="nc"><h3>'+esc(b.t)+'</h3><dl>'+b.i.map(function(x){return '<dt>'+esc(x[0])+'</dt><dd>'+esc(x[1])+'<em>'+esc(x[2])+'</em></dd>'}).join('')+'</dl><p class="key"><b>Para decidir:</b> '+esc(b.k)+'</p></div>';
  }).join('');
}
function qHTML(q,qid,chosen,ctx){
  var done=chosen!==undefined&&chosen!==null;
  var h='<article class="q" id="q-'+qid+'"><p class="qt">'+esc(q.q)+'</p><div class="opts" role="group" aria-label="Alternativas">';
  q.a.forEach(function(o,i){
    var cls='';
    if(done){if(i===q.c)cls=' ok';else if(i===chosen)cls=' bad'}
    var cut=!done&&ctx!=='noop'&&!!(ELIM[qid]&&ELIM[qid][o]);
    var ob='<button class="opt'+cls+'" data-act="'+ctx+'" data-qid="'+qid+'" data-i="'+i+'"'+(done?' aria-disabled="true"':'')+'><span class="L">'+L[i]+'</span><span>'+esc(o)+(done&&i===q.c?' (correta)':'')+(done&&i===chosen&&i!==q.c?' (sua resposta)':'')+(cut?'<span class="sr"> (cortada)</span>':'')+'</span></button>';
    if(done||ctx==='noop')h+=ob;
    else h+='<div class="orow'+(cut?' cut':'')+'">'+ob+'<button type="button" class="cutb" data-act="cut" data-qid="'+qid+'" data-i="'+i+'" aria-pressed="'+cut+'" aria-label="'+(cut?'Restaurar':'Cortar')+' alternativa '+L[i]+'" title="'+(cut?'Restaurar':'Cortar')+' alternativa">✂</button></div>';
  });
  h+='</div>';
  if(ctx!=='noop'&&QMAP[qid]){var fl=!!S.flag[qid];h+='<button type="button" class="flagbtn" data-act="flag" data-qid="'+qid+'" aria-pressed="'+fl+'">'+(fl?'★ Marcada para rever':'☆ Marcar para rever')+'</button>'}
  if(done)h+='<div class="exp '+(chosen===q.c?'ok':'bad')+'" role="status" tabindex="-1"><b>'+(chosen===q.c?'Correto.':'Errado. Gabarito: '+L[q.c]+'.')+'</b> '+fmtE(q.e)+'</div>';
  if(done){var rid=QMAP[qid]?qid:(q.id&&QMAP[q.id]?q.id:null);if(rid)h+=termBlock(rid,chosen!==q.c&&ctx!=='noop');h+=relBlock(rid,q,chosen,ctx)}
  return h+'</article>';
}

