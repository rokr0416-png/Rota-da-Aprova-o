var S=blank(),storeMode='local',dbDoc=null,DL=null,CLOUDBAD=false;var READY=!(window.claude&&window.claude.use);
var HOSTTHEME=document.documentElement.getAttribute('data-theme'),TKEY='matriz-mucambo-theme',LSTHEME=null;
try{LSTHEME=localStorage.getItem(TKEY)}catch(e){}
var TICON={auto:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17" /><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/></svg>',
dark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>',
light:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>'};
var TNAME={auto:'automático (segue o aparelho)',dark:'escuro',light:'claro'},TNEXT={auto:'dark',dark:'light',light:'auto'};
function themePref(){var t=S.theme||LSTHEME||'auto';return Object.prototype.hasOwnProperty.call(TNAME,t)?t:'auto'}
function applyTheme(){
  var t=themePref(),el=document.documentElement;
  if(t==='auto'){if(HOSTTHEME)el.setAttribute('data-theme',HOSTTHEME);else el.removeAttribute('data-theme')}
  else el.setAttribute('data-theme',t);
  var b=document.getElementById('themeBtn');
  if(b){b.innerHTML=TICON[t];var lab='Tema '+TNAME[t]+'. Tocar para mudar para '+TNAME[TNEXT[t]].replace(' (segue o aparelho)','')+'.';b.setAttribute('aria-label',lab);b.title=lab}
}
