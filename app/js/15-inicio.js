boot().then(function(){
  LOADED=true;
}).then(function(){onRoute();initStore();SyncGoogle.iniciar()});
checkUpdate(false);
if(CANUPD&&'serviceWorker' in navigator){try{navigator.serviceWorker.register('sw.js').catch(function(){})}catch(e){}}
document.addEventListener('visibilitychange',function(){if(!document.hidden){checkUpdate(false);flush();SyncGoogle.puxar()}else{SyncGoogle.aoOcultar()}});
window.addEventListener('focus',function(){checkUpdate(false);SyncGoogle.puxar()});
window.addEventListener('online',function(){SyncGoogle.aoVoltarRede()});
