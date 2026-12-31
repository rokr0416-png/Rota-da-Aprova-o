boot().then(function(){
  LOADED=true;
  return Store.get('sync','repo').then(function(r){if(r&&typeof r.repo==='string')GH.repo=r.repo}).catch(function(){});
}).then(function(){onRoute();initStore();nvStart()});
checkUpdate(false);
if(CANUPD&&'serviceWorker' in navigator){try{navigator.serviceWorker.register('sw.js').catch(function(){})}catch(e){}}
document.addEventListener('visibilitychange',function(){if(!document.hidden){checkUpdate(false);flush();syncPull();nvPull()}else{if(SPT)syncNow(false);if(NV.timer)nvSync(false)}});
window.addEventListener('focus',function(){checkUpdate(false);syncPull();nvPull()});
window.addEventListener('online',function(){syncNow(false);if(CANNUVEM&&!NV.pronto)nvStart();else nvSync(false)});
