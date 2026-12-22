/* Codex Hive cohesion — header, mobile menu, progress, reveal, polish */
(function(){
  var d=document,b=d.body,t=d.querySelector('.menu-toggle'),nav=d.getElementById('site-nav'),p=d.querySelector('.progress span');
  var reduce=false;
  try{reduce=matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){}
  d.documentElement.classList.add('js');
  if(!reduce)d.documentElement.classList.add('motion-ok');

  var scrim=d.querySelector('.nav-scrim');
  if(!scrim){
    scrim=d.createElement('div');
    scrim.className='nav-scrim';
    scrim.setAttribute('aria-hidden','true');
    b.appendChild(scrim);
  }

  function setMenu(open){
    b.classList.toggle('menu-open',open);
    if(t){
      t.setAttribute('aria-expanded',open?'true':'false');
      t.setAttribute('aria-label',open?'Close menu':'Open menu');
      if(!reduce){
        t.classList.add('is-switching');
        setTimeout(function(){t.classList.remove('is-switching')},180);
      }
    }
    if(nav){
      nav.style.transform='';
      nav.classList.remove('is-rubber');
    }
  }
  if(t){t.addEventListener('click',function(){setMenu(!b.classList.contains('menu-open'))});}
  if(nav){nav.addEventListener('click',function(e){if(e.target.closest('a'))setMenu(false)});}
  if(scrim){scrim.addEventListener('click',function(){setMenu(false);t&&t.focus();});}
  d.addEventListener('keydown',function(e){if(e.key==='Escape'&&b.classList.contains('menu-open')){setMenu(false);t&&t.focus();}});
  try{
    matchMedia('(min-width:1101px)').addEventListener('change',function(m){if(m.matches)setMenu(false)});
  }catch(e){}

  /* Rubber-band the mobile drawer when a drag goes past the top or bottom edge. */
  if(nav&&!reduce){
    var startY=0,startScroll=0,dragging=false,rubber=0;
    nav.addEventListener('touchstart',function(e){
      if(!b.classList.contains('menu-open')||!e.touches[0])return;
      dragging=true;startY=e.touches[0].clientY;startScroll=nav.scrollTop;rubber=0;
    },{passive:true});
    nav.addEventListener('touchmove',function(e){
      if(!dragging||!e.touches[0])return;
      var dy=e.touches[0].clientY-startY;
      var atTop=nav.scrollTop<=0;
      var atBottom=nav.scrollTop+nav.clientHeight>=nav.scrollHeight-1;
      if((atTop&&dy>0)||(atBottom&&dy<0)){
        rubber=dy*0.28;
        if(rubber>36)rubber=36+(rubber-36)*0.2;
        if(rubber<-36)rubber=-36+(rubber+36)*0.2;
        nav.classList.add('is-rubber');
        nav.style.transform='translateY('+rubber+'px)';
      }else if(rubber){
        rubber=0;nav.style.transform='';nav.classList.remove('is-rubber');
      }
    },{passive:true});
    function endRubber(){
      if(!dragging)return;
      dragging=false;
      if(!rubber)return;
      nav.classList.remove('is-rubber');
      nav.style.transition='transform .28s cubic-bezier(.2,.8,.2,1)';
      nav.style.transform='';
      setTimeout(function(){nav.style.transition=''},300);
      rubber=0;
    }
    nav.addEventListener('touchend',endRubber,{passive:true});
    nav.addEventListener('touchcancel',endRubber,{passive:true});
  }

  var tick=false;function upd(){var m=Math.max(d.documentElement.scrollHeight-innerHeight,1);if(p)p.style.transform='scaleX('+Math.min(Math.max(scrollY/m,0),1)+')';tick=false;}
  addEventListener('scroll',function(){if(!tick){tick=true;requestAnimationFrame(upd)}},{passive:true});upd();
  var els=d.querySelectorAll('.reveal');
  if('IntersectionObserver' in window&&!reduce){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{rootMargin:'0px 0px -8% 0px'});
    els.forEach(function(el){io.observe(el)});
  }else{els.forEach(function(el){el.classList.add('in')})}
  var v=d.querySelector('.globe-stage video');
  if(v&&reduce){v.removeAttribute('autoplay');v.pause();}

  function pulse(el){
    if(!el)return;
    el.classList.add('is-confirmed');
    setTimeout(function(){el.classList.remove('is-confirmed')},reduce?0:900);
  }

  function copyText(value){
    if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(value);
    return new Promise(function(resolve,reject){
      try{
        var ta=d.createElement('textarea');
        ta.value=value;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.left='-9999px';
        d.body.appendChild(ta);ta.select();
        var ok=d.execCommand('copy');
        d.body.removeChild(ta);
        ok?resolve():reject();
      }catch(err){reject(err)}
    });
  }

  d.addEventListener('click',function(e){
    var btn=e.target.closest&&e.target.closest('[data-copy]');
    if(!btn)return;
    var value=btn.getAttribute('data-copy')||'';
    if(!value)return;
    copyText(value).then(function(){
      btn.classList.add('is-confirmed');
      var label=btn.querySelector('.copy-label');
      if(label)label.textContent='Copied';
      btn.setAttribute('aria-label','Copied');
      pulse(btn);
      setTimeout(function(){
        btn.classList.remove('is-confirmed');
        if(label)label.textContent=btn.getAttribute('data-copy-label')||'Copy';
        btn.setAttribute('aria-label',btn.getAttribute('data-copy-aria')||'Copy');
      },reduce?1200:1600);
    }).catch(function(){});
  });

  /* Cookie choice: confirm with a check + pulse, then dismiss. Capture so the inline hide waits. */
  d.addEventListener('click',function(e){
    var choice=e.target.closest&&e.target.closest('#ch-cookie [data-c]');
    if(!choice)return;
    var banner=d.getElementById('ch-cookie');
    if(!banner||banner.hidden)return;
    e.preventDefault();
    e.stopImmediatePropagation();
    var c=choice.getAttribute('data-c');
    try{localStorage.setItem('ch_cookie_consent',c)}catch(x){}
    if(c==='granted'&&typeof gtag==='function'){gtag('consent','update',{analytics_storage:'granted'});}
    if(!banner.querySelector('.ch-cookie-confirm')){
      var note=d.createElement('p');
      note.className='ch-cookie-confirm';
      note.innerHTML='<span class="copy-check" aria-hidden="true">✓</span><span>Preference saved</span>';
      banner.appendChild(note);
    }
    banner.classList.add('is-confirmed');
    setTimeout(function(){
      banner.hidden=true;
      banner.classList.remove('is-confirmed');
    },reduce?0:480);
  },true);

  var thanks=d.getElementById('audit-thanks');
  if(thanks&&'MutationObserver' in window){
    var seen=thanks.classList.contains('is-open');
    new MutationObserver(function(){
      if(thanks.classList.contains('is-open')&&!seen){
        seen=true;
        thanks.classList.add('is-confirmed');
      }
    }).observe(thanks,{attributes:true,attributeFilter:['class']});
  }
})();
/* same-origin embed frames (Daphnis Wake simulation, Hive Talks player): fit height to content */
(function(){
  var fr=[].slice.call(document.querySelectorAll('iframe[data-fit]'));
  function fit(i){try{var d=i.contentDocument;if(d&&d.body){var h=Math.max(d.documentElement.scrollHeight,d.body.scrollHeight);if(h>50)i.style.height=h+'px';}}catch(e){}}
  fr.forEach(function(i){i.addEventListener('load',function(){fit(i);setTimeout(function(){fit(i)},800);setTimeout(function(){fit(i)},2500)});});
  var t;addEventListener('resize',function(){clearTimeout(t);t=setTimeout(function(){fr.forEach(fit)},200)});
})();

/* Divisions navigation: dropdowns on desktop (hover, click, keyboard), accordions in the mobile drawer. */
(function(){
  var d=document,nav=d.getElementById('site-nav');
  if(!nav)return;
  var groups=[].slice.call(nav.querySelectorAll('.nav-group[data-nav-group]'));
  if(!groups.length)return;
  var mq=matchMedia('(min-width:1101px)');
  var hoverOK=true;
  try{hoverOK=matchMedia('(hover: hover) and (pointer: fine)').matches}catch(e){}
  var openedByHover=null,closeTimer=null;

  function btn(g){return g.querySelector('.nav-group-toggle')}
  function isOpen(g){return g.classList.contains('is-open')}
  function setOpen(g,open){
    g.classList.toggle('is-open',open);
    var b=btn(g);if(b)b.setAttribute('aria-expanded',open?'true':'false');
    if(!open&&openedByHover===g)openedByHover=null;
  }
  function closeAll(except){groups.forEach(function(g){if(g!==except&&isOpen(g))setOpen(g,false)})}
  function openOnly(g){closeAll(g);setOpen(g,true)}

  groups.forEach(function(g){
    var b=btn(g);if(!b)return;
    b.addEventListener('click',function(){
      if(isOpen(g)&&openedByHover!==g){setOpen(g,false);return}
      openOnly(g);openedByHover=null;
    });
    b.addEventListener('keydown',function(e){
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        e.preventDefault();openOnly(g);
        var links=g.querySelectorAll('.nav-dropdown a');
        if(links.length)(e.key==='ArrowDown'?links[0]:links[links.length-1]).focus();
      }
    });
    g.addEventListener('mouseenter',function(){
      if(!mq.matches||!hoverOK)return;
      clearTimeout(closeTimer);
      if(!isOpen(g)){openOnly(g);openedByHover=g}
    });
    g.addEventListener('mouseleave',function(){
      if(!mq.matches||!hoverOK)return;
      clearTimeout(closeTimer);
      closeTimer=setTimeout(function(){
        /* Keep it open while keyboard focus is inside, so Tab users are not cut off. */
        if(g.contains(d.activeElement)&&d.activeElement!==b)return;
        if(d.activeElement===b&&openedByHover!==g)return;
        setOpen(g,false);
      },160);
    });
    g.addEventListener('focusout',function(e){
      if(!mq.matches)return;
      if(e.relatedTarget&&!g.contains(e.relatedTarget))setOpen(g,false);
    });
  });

  d.addEventListener('click',function(e){
    if(!nav.contains(e.target))closeAll();
  });
  d.addEventListener('keydown',function(e){
    if(e.key!=='Escape')return;
    var open=groups.filter(isOpen);
    if(!open.length)return;
    var g=open[0],inside=g.contains(d.activeElement);
    closeAll();
    if(inside||mq.matches){var b=btn(g);if(inside&&b)b.focus()}
    if(!mq.matches)e.stopImmediatePropagation();
  },true);

  /* Arrow keys move between items inside an open panel. */
  nav.addEventListener('keydown',function(e){
    if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
    var a=e.target.closest&&e.target.closest('.nav-dropdown a');
    if(!a)return;
    var g=a.closest('.nav-group'),links=[].slice.call(g.querySelectorAll('.nav-dropdown a')),i=links.indexOf(a);
    e.preventDefault();
    var n=e.key==='ArrowDown'?Math.min(i+1,links.length-1):Math.max(i-1,0);
    links[n].focus();
  });

  try{mq.addEventListener('change',function(){closeAll()})}catch(e){}
  var toggle=d.querySelector('.menu-toggle');
  if(toggle)toggle.addEventListener('click',function(){if(!d.body.classList.contains('menu-open'))closeAll()});
})();
