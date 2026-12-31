boot().then(function(){
  LOADED=true;
  return SyncRepo.lembrar();
}).then(function(){onRoute();initStore();SyncGoogle.iniciar()});
checkUpdate(false);
if(CANUPD&&'serviceWorker' in navigator){try{navigator.serviceWorker.register('sw.js').catch(function(){})}catch(e){}}
document.addEventListener('visibilitychange',function(){if(!document.hidden){checkUpdate(false);flush();SyncRepo.puxar();SyncGoogle.puxar()}else{SyncRepo.aoOcultar();SyncGoogle.aoOcultar()}});
window.addEventListener('focus',function(){checkUpdate(false);SyncRepo.puxar();SyncGoogle.puxar()});
window.addEventListener('online',function(){SyncRepo.aoVoltarRede();SyncGoogle.aoVoltarRede()});
