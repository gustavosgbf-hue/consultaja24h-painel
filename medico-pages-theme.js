/* Shared light/dark preference for CJ24 physician-facing public pages. */
(function(){
  var key='cj24-medico-public-theme';
  var query=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)');
  function saved(){try{return localStorage.getItem(key)}catch(_){return null}}
  function paint(v){document.documentElement.setAttribute('data-theme',v);document.querySelectorAll('[data-theme-toggle]').forEach(function(b){var el=b.querySelector('[data-theme-icon]');if(el)el.textContent=v==='dark'?'☀':'☾';b.setAttribute('aria-label',v==='dark'?'Ativar modo claro':'Ativar modo escuro');b.setAttribute('title',v==='dark'?'Ativar modo claro':'Ativar modo escuro')})}
  function sync(){paint(saved()||((query&&query.matches)?'dark':'light'))}
  sync();
  document.querySelectorAll('[data-theme-toggle]').forEach(function(b){b.addEventListener('click',function(){var v=document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark';try{localStorage.setItem(key,v)}catch(_){}paint(v)})});
  if(query){if(query.addEventListener)query.addEventListener('change',function(){if(!saved())sync()});else if(query.addListener)query.addListener(function(){if(!saved())sync()})}
})();
