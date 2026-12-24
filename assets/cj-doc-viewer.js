/* Abre PDF e imagem do atendimento por cima da conversa, sem sair da pagina.
   Celular: folha que sobe e pode ser minimizada. Computador: janela flutuante que arrasta.
   Mesmo arquivo no site do paciente e no painel medico (manter os dois iguais).
   Se algo falhar, oferece o link original em outra aba. */
(function(){
  'use strict';
  if(window.CJDoc)return;
  var LIB='/assets/pdfjs/';
  var ROTAS=/\/api\/(arquivo\?|especialistas\/v4\/arquivo\/)/;
  var CSS=[
  '.cjd{--b:#fbfcfa;--f:#e9eee7;--t:#123d2d;--s:#45614f;--h:rgba(18,61,45,.08);position:fixed;z-index:2147482000;display:flex;flex-direction:column;overflow:hidden;background:var(--b);color:var(--t);font-family:Outfit,system-ui,sans-serif;box-sizing:border-box}',
  '.cjd *{box-sizing:border-box}',
  '.cjd[data-tema=dark]{--b:#10211a;--f:#0a1712;--t:#eef5ef;--s:#a9bfb1;--h:rgba(255,255,255,.1)}',
  '.cjd-fundo{position:fixed;inset:0;z-index:2147481999;background:rgba(0,20,14,.5);touch-action:none}',
  '.cjd-topo{flex:none;display:flex;align-items:center;gap:6px;padding:10px 10px 10px 16px;user-select:none;-webkit-user-select:none}',
  '.cjd-nome{flex:1;min-width:0;margin:0;font-size:15px;line-height:1.25;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
  '.cjd-b{flex:none;width:40px;height:40px;padding:0;margin:0;border:0;border-radius:50%;background:var(--h);color:inherit;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent}',
  '.cjd-b[hidden]{display:none}.cjd-b svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}',
  '.cjd :focus-visible{outline:3px solid #35a566;outline-offset:2px}',
  '.cjd-corpo{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-x pan-y;background:var(--f);padding:10px}',
  '.cjd-pags{width:calc(100% * var(--z,1));margin:0 auto}',
  '.cjd-pag{position:relative;margin:0 0 10px;background:#fff;border-radius:4px;overflow:hidden;box-shadow:0 1px 4px rgba(0,20,14,.18)}',
  '.cjd-pag canvas,.cjd-pag img{display:block;width:100%;height:auto}',
  '.cjd-aviso{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center;font-size:15px;line-height:1.45;color:var(--s)}',
  '.cjd-aviso a{display:inline-flex;align-items:center;min-height:46px;padding:0 20px;border-radius:14px;background:#1d6a43;color:#fff;font-weight:600;text-decoration:none}',
  '.cjd-gira{width:28px;height:28px;border:3px solid var(--h);border-top-color:#35a566;border-radius:50%;animation:cjdgira .8s linear infinite}',
  '@keyframes cjdgira{to{transform:rotate(360deg)}}@keyframes cjdsobe{from{transform:translateY(100%)}}@keyframes cjdsurge{from{opacity:0;transform:scale(.97)}}',
  '.cjd-pilula{position:fixed;z-index:2147482000;top:calc(72px + env(safe-area-inset-top,0px));right:12px;max-width:min(230px,64vw);display:flex;align-items:center;gap:8px;min-height:44px;padding:0 16px 0 12px;border:0;border-radius:22px;background:#123d2d;color:#f4f1ea;font:600 14px/1.2 Outfit,system-ui,sans-serif;box-shadow:0 10px 26px -8px rgba(0,20,14,.6);cursor:pointer}',
  '.cjd-pilula svg{flex:none;width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.cjd-pilula span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
  '@media(max-width:899px){.cjd{left:0;right:0;bottom:0;height:90vh;height:90dvh;border-radius:24px 24px 0 0;padding-bottom:env(safe-area-inset-bottom,0px);animation:cjdsobe .26s cubic-bezier(.2,.8,.2,1)}}',
  '@media(min-width:900px){.cjd{width:460px;height:min(680px,calc(100vh - 48px));min-width:320px;min-height:280px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);resize:both;border-radius:18px;border:1px solid var(--h);box-shadow:0 30px 80px -20px rgba(0,20,14,.6);animation:cjdsurge .16s ease-out}.cjd-topo{cursor:move}.cjd-fundo{display:none}.cjd-b{width:34px;height:34px}}',
  '.cjd[hidden],.cjd-fundo[hidden],.cjd-pilula[hidden]{display:none!important}',
  '@media(prefers-reduced-motion:reduce){.cjd{animation:none}}'
  ].join('\n');
  var I={
    menos:'<path d="M5 12h14"/>',mais:'<path d="M5 12h14M12 5v14"/>',min:'<path d="M6 9l6 6 6-6"/>',
    baixar:'<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',fechar:'<path d="M6 6l12 12M18 6L6 18"/>',
    doc:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>'
  };
  function ico(n){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+I[n]+'</svg>'}
  function celular(){return window.innerWidth<900}
  function tema(){
    var r=document.documentElement,t=r.getAttribute('data-cjv-theme')||r.getAttribute('data-theme');
    return t==='dark'?'dark':'light';
  }

  var atual=null,seq=0,libP=null,ignorarVolta=false;

  function lib(){
    if(!libP)libP=import(LIB+'pdf.min.mjs').then(function(m){m.GlobalWorkerOptions.workerSrc=LIB+'pdf.worker.min.mjs';return m})
      .catch(function(e){libP=null;throw e});
    return libP;
  }
  function estilo(){
    if(document.getElementById('cjd-css'))return;
    var s=document.createElement('style');s.id='cjd-css';s.textContent=CSS;document.head.appendChild(s);
  }
  function botao(acao,rotulo,icone){return '<button type="button" class="cjd-b" data-a="'+acao+'" aria-label="'+rotulo+'" title="'+rotulo+'">'+ico(icone)+'</button>'}

  function abrir(url,nome,origem){
    if(atual&&atual.url===url){mostrar(atual);return}
    if(atual)fechar(true);
    estilo();
    var v=atual={id:++seq,url:url,nome:nome||'Documento',z:1,pags:[],origem:origem||null};
    var fundo=v.fundo=document.createElement('div');fundo.className='cjd-fundo';
    var el=v.el=document.createElement('section');el.className='cjd';el.setAttribute('role','dialog');el.setAttribute('data-tema',tema());
    el.innerHTML='<div class="cjd-topo"><h2 class="cjd-nome"></h2>'+botao('menos','Diminuir','menos')+botao('mais','Aumentar','mais')+botao('min','Minimizar','min')+botao('baixar','Salvar ou compartilhar','baixar')+botao('fechar','Fechar documento','fechar')+'</div><div class="cjd-corpo" tabindex="0"><div class="cjd-aviso" role="status"><i class="cjd-gira"></i>Abrindo documento</div></div>';
    el.querySelector('.cjd-nome').textContent=v.nome;el.setAttribute('aria-label',v.nome);
    v.corpo=el.querySelector('.cjd-corpo');
    var p=v.pilula=document.createElement('button');p.type='button';p.className='cjd-pilula';p.hidden=true;
    p.innerHTML=ico('doc')+'<span></span>';p.lastChild.textContent=v.nome;p.setAttribute('aria-label','Voltar ao documento '+v.nome);
    document.body.appendChild(fundo);document.body.appendChild(el);document.body.appendChild(p);
    ferramentas(v,false);
    el.addEventListener('click',function(e){
      var b=e.target.closest&&e.target.closest('[data-a]');if(!b)return;var a=b.getAttribute('data-a');
      if(a==='fechar')fechar();else if(a==='min')minimizar(v);else if(a==='baixar')baixar(v);
      else zoom(v,v.z*(a==='mais'?1.35:1/1.35));
    });
    fundo.addEventListener('click',function(){minimizar(v)});
    p.addEventListener('click',function(){mostrar(v)});
    arrastar(v);pinca(v);posicionar(v);
    if(celular()&&!ignorarVolta){try{history.pushState({cjDoc:v.id},'');v.hist=true}catch(e){}}
    el.querySelector('[data-a=fechar]').focus({preventScroll:true});
    carregar(v);
  }
  function ferramentas(v,ok){['menos','mais','baixar'].forEach(function(a){v.el.querySelector('[data-a='+a+']').hidden=!ok})}
  function vivo(v){return atual===v}
  function minimizar(v){v.el.hidden=true;v.fundo.hidden=true;v.pilula.hidden=false;v.pilula.focus({preventScroll:true})}
  function mostrar(v){v.el.setAttribute('data-tema',tema());v.el.hidden=false;v.fundo.hidden=false;v.pilula.hidden=true;v.el.querySelector('[data-a=fechar]').focus({preventScroll:true})}
  function fechar(semVoltar){
    var v=atual;if(!v)return;atual=null;
    if(v.obs)v.obs.disconnect();if(v.ro)v.ro.disconnect();if(v.abort)v.abort.abort();if(v.pdf)v.pdf.destroy();if(v.img)URL.revokeObjectURL(v.img);
    v.el.remove();v.fundo.remove();v.pilula.remove();
    if(v.hist&&semVoltar!=='popstate'){try{if(history.state&&history.state.cjDoc===v.id){ignorarVolta=true;history.back()}}catch(e){}}
    if(v.origem&&v.origem.isConnected&&semVoltar!==true)v.origem.focus({preventScroll:true});
  }
  window.addEventListener('popstate',function(){if(ignorarVolta){ignorarVolta=false;return}if(atual&&atual.hist)fechar('popstate')});
  window.addEventListener('keydown',function(e){if(e.key==='Escape'&&atual&&!atual.el.hidden){e.stopPropagation();fechar()}},true);

  function falhou(v){
    ferramentas(v,false);
    v.corpo.innerHTML='<div class="cjd-aviso" role="alert"><span>Não foi possível mostrar o documento aqui.</span></div>';
    var a=document.createElement('a');a.href=v.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Abrir em outra aba';a.setAttribute('data-cjd-externo','');
    v.corpo.firstChild.appendChild(a);
  }
  function carregar(v){
    var u=v.url+(/\/api\/arquivo\?/.test(v.url)?'&ver=1':'');
    v.abort=window.AbortController?new AbortController():null;
    var relogio=setTimeout(function(){if(v.abort)v.abort.abort()},45000);
    fetch(u,{credentials:'omit',referrerPolicy:'no-referrer',signal:v.abort?v.abort.signal:undefined}).then(function(r){
      if(!r.ok)throw new Error('http '+r.status);return r.blob();
    }).then(function(b){return b.slice(0,5).text().then(function(ini){
      clearTimeout(relogio);if(!vivo(v))return;
      if(ini==='%PDF-'){v.blob=new Blob([b],{type:'application/pdf'});return pdf(v)}
      if(/^image\//.test(b.type)){v.blob=b;return imagem(v)}
      throw new Error('tipo');
    })}).catch(function(){clearTimeout(relogio);if(vivo(v))falhou(v)});
  }
  function imagem(v){
    v.img=URL.createObjectURL(v.blob);
    var i=new Image();i.alt=v.nome;
    return new Promise(function(ok,erro){i.onload=ok;i.onerror=erro;i.src=v.img}).then(function(){
      if(!vivo(v))return;var c=palco(v),d=document.createElement('div');d.className='cjd-pag';d.appendChild(i);c.appendChild(d);ferramentas(v,true);
    });
  }
  function palco(v){v.corpo.innerHTML='<div class="cjd-pags"></div>';v.palco=v.corpo.firstChild;return v.palco}
  function pdf(v){
    return Promise.all([lib(),v.blob.arrayBuffer()]).then(function(r){
      var t=r[0].getDocument({data:r[1],isEvalSupported:false,standardFontDataUrl:LIB+'standard_fonts/'});
      return t.promise;
    }).then(function(doc){
      if(!vivo(v)){doc.destroy();return}
      v.pdf=doc;
      return doc.getPage(1).then(function(p1){
        if(!vivo(v))return;
        var vp=p1.getViewport({scale:1}),c=palco(v);
        v.obs=new IntersectionObserver(function(es){es.forEach(function(e){var g=e.target._g;g.perto=e.isIntersecting;if(g.perto)desenhar(v,g);else soltar(g)})},{root:v.corpo,rootMargin:'600px 0px'});
        for(var n=1;n<=doc.numPages;n++){
          var d=document.createElement('div');d.className='cjd-pag';d.style.aspectRatio=vp.width+' / '+vp.height;
          d.setAttribute('role','img');d.setAttribute('aria-label','Página '+n+' de '+doc.numPages);
          var g={n:n,el:d,w:0};d._g=g;v.pags.push(g);c.appendChild(d);v.obs.observe(d);
        }
        if(window.ResizeObserver){v.ro=new ResizeObserver(function(){redesenhar(v)});v.ro.observe(v.corpo)}
        ferramentas(v,true);
      });
    });
  }
  function soltar(g){if(g.canvas){g.canvas.width=g.canvas.height=0;g.canvas.remove();g.canvas=null}g.w=0}
  function desenhar(v,g){
    var larg=Math.round(g.el.clientWidth);
    if(!larg||g.ocupada||Math.abs(larg-g.w)<2)return;
    g.ocupada=true;
    v.pdf.getPage(g.n).then(function(p){
      var b=p.getViewport({scale:1}),e=larg/b.width*Math.min(3,Math.max(2,window.devicePixelRatio||1));
      e=Math.min(e,Math.sqrt(12e6/(b.width*b.height))); /* limite de canvas do iPhone */
      var vp=p.getViewport({scale:e}),c=document.createElement('canvas');c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);
      return p.render({canvasContext:c.getContext('2d'),viewport:vp}).promise.then(function(){
        g.ocupada=false;if(!vivo(v)){c.width=0;return}
        g.el.style.aspectRatio=b.width+' / '+b.height;
        soltar(g);if(!g.perto){c.width=0;return}
        g.canvas=c;g.w=larg;g.el.appendChild(c);desenhar(v,g);
      });
    }).catch(function(){g.ocupada=false;if(vivo(v)&&!v.pags.some(function(x){return x.canvas}))falhou(v)});
  }
  function redesenhar(v){clearTimeout(v.rt);v.rt=setTimeout(function(){if(vivo(v))v.pags.forEach(function(g){if(g.perto)desenhar(v,g)})},160)}
  function zoom(v,z,x,y){
    if(!v.palco)return;z=Math.min(4,Math.max(1,z));var c=v.corpo,r=c.getBoundingClientRect();
    if(x==null){x=c.clientWidth/2;y=c.clientHeight/2}else{x-=r.left;y-=r.top}
    var k=z/v.z,sx=(c.scrollLeft+x)*k-x,sy=(c.scrollTop+y)*k-y;
    v.z=z;v.palco.style.setProperty('--z',z);c.scrollLeft=sx;c.scrollTop=sy;redesenhar(v);
  }
  function pinca(v){
    var ini=null;
    function dist(t){return Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)}
    v.corpo.addEventListener('touchstart',function(e){if(e.touches.length===2)ini={d:dist(e.touches),z:v.z}},{passive:true});
    v.corpo.addEventListener('touchmove',function(e){
      if(!ini||e.touches.length!==2)return;e.preventDefault();var t=e.touches;
      zoom(v,ini.z*dist(t)/ini.d,(t[0].clientX+t[1].clientX)/2,(t[0].clientY+t[1].clientY)/2);
    },{passive:false});
    v.corpo.addEventListener('touchend',function(e){if(e.touches.length<2)ini=null});
    v.corpo.addEventListener('gesturestart',function(e){e.preventDefault()});
  }
  function posicionar(v){
    if(celular())return;var s=null;try{s=JSON.parse(localStorage.getItem('cj_doc_pos')||'null')}catch(e){}
    var w=v.el.offsetWidth,h=v.el.offsetHeight;
    mover(v,s?s.x:innerWidth-w-24,s?s.y:innerHeight-h-24);
  }
  function mover(v,x,y){
    x=Math.max(8,Math.min(x,innerWidth-v.el.offsetWidth-8));y=Math.max(8,Math.min(y,innerHeight-60));
    v.el.style.left=x+'px';v.el.style.top=y+'px';v.x=x;v.y=y;
  }
  function arrastar(v){
    var t=v.el.querySelector('.cjd-topo'),d=null;
    t.addEventListener('pointerdown',function(e){
      if(celular()||e.button!==0||e.target.closest('button'))return;
      d={x:e.clientX-v.el.offsetLeft,y:e.clientY-v.el.offsetTop};t.setPointerCapture(e.pointerId);
    });
    t.addEventListener('pointermove',function(e){if(d)mover(v,e.clientX-d.x,e.clientY-d.y)});
    function fim(){if(!d)return;d=null;try{localStorage.setItem('cj_doc_pos',JSON.stringify({x:v.x,y:v.y}))}catch(e){}}
    t.addEventListener('pointerup',fim);t.addEventListener('pointercancel',fim);
  }
  window.addEventListener('resize',function(){
    var v=atual;if(!v)return;
    if(celular()){['left','top','width','height'].forEach(function(p){v.el.style[p]=''})}
    else if(!v.el.hidden)mover(v,v.x==null?innerWidth:v.x,v.y==null?24:v.y);
  });
  function baixar(v){
    if(!v.blob)return;
    var ext={'application/pdf':'.pdf','image/png':'.png','image/webp':'.webp','image/gif':'.gif'}[v.blob.type]||'.jpg';
    var n=v.nome.replace(/[\\/:*?"<>|]+/g,' ').trim().slice(0,90)||'Documento';if(!/\.[a-z0-9]{3,4}$/i.test(n))n+=ext;
    if(celular()&&navigator.canShare&&window.File){
      try{var f=new File([v.blob],n,{type:v.blob.type});
        if(navigator.canShare({files:[f]})){navigator.share({files:[f]}).catch(function(e){if(e&&e.name!=='AbortError')salvar(v,n)});return}
      }catch(e){}
    }
    salvar(v,n);
  }
  function salvar(v,n){var a=document.createElement('a'),u=URL.createObjectURL(v.blob);a.href=u;a.download=n;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},60000)}

  function nomeDe(a){
    var n=a.querySelector('.pdf-nome,.enc-documento__nome'),t=n?n.textContent:(a.querySelector('img')?'Imagem':a.textContent);
    return String(t||'').replace(/^[^\wÀ-ÿ]+/,'').replace(/\s+/g,' ').trim().slice(0,100)||'Documento';
  }
  window.addEventListener('click',function(e){
    if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!e.target.closest)return;
    var a=e.target.closest('a[href]');
    if(!a||a.hasAttribute('data-cjd-externo')||a.hasAttribute('download')||!ROTAS.test(a.href)||!window.fetch||!window.IntersectionObserver)return;
    e.preventDefault();e.stopPropagation();abrir(a.href,nomeDe(a),a);
  },true);
  window.CJDoc={abrir:abrir,fechar:function(){fechar()}};
})();
