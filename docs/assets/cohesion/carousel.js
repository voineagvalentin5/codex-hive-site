/* Codex Hive depth carousel — snap, depth, rubber-band, keyboard, click/tap to open */
(function(){
  var reduce=false;
  try{reduce=matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){}

  function slidesOf(track){
    return [].slice.call(track.querySelectorAll('.depth-carousel-slide'));
  }

  function nearestIndex(track, slides){
    var mid=track.scrollLeft+track.clientWidth/2;
    var best=0,bestDist=Infinity;
    slides.forEach(function(slide,i){
      var center=slide.offsetLeft+slide.offsetWidth/2;
      var dist=Math.abs(center-mid);
      if(dist<bestDist){bestDist=dist;best=i;}
    });
    return best;
  }

  function setActive(root, index){
    var track=root.querySelector('.depth-carousel-track');
    var slides=slidesOf(track);
    var status=root.querySelector('.depth-carousel-status');
    var dots=[].slice.call(root.querySelectorAll('.depth-carousel-dot'));
    slides.forEach(function(slide,i){
      var delta=Math.abs(i-index);
      slide.classList.toggle('is-active',i===index);
      slide.classList.toggle('is-near',delta===1);
      slide.classList.toggle('is-far',delta>1);
      slide.setAttribute('aria-current',i===index?'true':'false');
    });
    if(status)status.textContent=(index+1)+' / '+slides.length;
    dots.forEach(function(dot,i){
      dot.setAttribute('aria-current',i===index?'true':'false');
    });
    root.setAttribute('data-active',String(index));
  }

  function goTo(root, index, instant){
    var track=root.querySelector('.depth-carousel-track');
    var slides=slidesOf(track);
    if(!slides.length)return;
    index=Math.max(0,Math.min(slides.length-1,index));
    var slide=slides[index];
    var left=slide.offsetLeft-(track.clientWidth-slide.offsetWidth)/2;
    track.scrollTo({left:left,behavior:(instant||reduce)?'auto':'smooth'});
    setActive(root,index);
  }

  function rubber(root, dir){
    if(reduce)return;
    var track=root.querySelector('.depth-carousel-track');
    root.classList.add('is-rubber');
    track.style.transform='translateX('+(dir*18)+'px)';
    setTimeout(function(){
      track.style.transition='transform .28s cubic-bezier(.2,.8,.2,1)';
      track.style.transform='';
      setTimeout(function(){
        track.style.transition='';
        root.classList.remove('is-rubber');
      },300);
    },40);
  }

  /* Open the active slide: follow its link, or scroll to the same-page card it points at. */
  function openSlide(slide){
    var link=slide.querySelector('a[href]');
    if(!link)return;
    var href=link.getAttribute('href')||'';
    slide.classList.remove('is-pressed');
    void slide.offsetWidth;
    slide.classList.add('is-pressed');
    setTimeout(function(){slide.classList.remove('is-pressed')},420);
    if(href.charAt(0)==='#'){
      var target=null;
      try{target=document.getElementById(decodeURIComponent(href.slice(1)))}catch(e){}
      if(!target)return;
      target.scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'});
      try{history.replaceState(null,'',href)}catch(e){}
      target.classList.remove('depth-carousel-target');
      void target.offsetWidth;
      target.classList.add('depth-carousel-target');
      setTimeout(function(){target.classList.remove('depth-carousel-target')},1400);
      if(!target.hasAttribute('tabindex'))target.setAttribute('tabindex','-1');
      try{target.focus({preventScroll:true})}catch(e){}
      return;
    }
    if(link.target==='_blank'){window.open(link.href,'_blank','noopener');return;}
    window.location.href=link.href;
  }

  function bind(root){
    var track=root.querySelector('.depth-carousel-track');
    var slides=slidesOf(track);
    if(!track||!slides.length)return;

    var dotsWrap=root.querySelector('.depth-carousel-dots');
    if(dotsWrap&&!dotsWrap.children.length){
      slides.forEach(function(slide,i){
        var btn=document.createElement('button');
        btn.type='button';
        btn.className='depth-carousel-dot';
        btn.setAttribute('aria-label','Go to slide '+(i+1));
        btn.innerHTML='<span aria-hidden="true"></span>';
        btn.addEventListener('click',function(){goTo(root,i)});
        dotsWrap.appendChild(btn);
      });
    }

    var prev=root.querySelector('[data-carousel-prev]');
    var next=root.querySelector('[data-carousel-next]');
    if(prev)prev.addEventListener('click',function(){
      var i=Number(root.getAttribute('data-active')||0);
      if(i<=0){rubber(root,1);return;}
      goTo(root,i-1);
    });
    if(next)next.addEventListener('click',function(){
      var i=Number(root.getAttribute('data-active')||0);
      if(i>=slides.length-1){rubber(root,-1);return;}
      goTo(root,i+1);
    });

    /* Tell a tap/click apart from a swipe or drag. */
    var downX=0,downY=0,moved=false,mouseDrag=false,dragStartScroll=0,suppressClick=false;
    track.addEventListener('pointerdown',function(e){
      downX=e.clientX;downY=e.clientY;moved=false;suppressClick=false;
      if(e.pointerType==='mouse'&&e.button===0){mouseDrag=true;dragStartScroll=track.scrollLeft;}
    },{passive:true});
    track.addEventListener('pointermove',function(e){
      var dx=e.clientX-downX,dy=e.clientY-downY;
      if(Math.abs(dx)>8||Math.abs(dy)>8)moved=true;
      if(mouseDrag&&Math.abs(dx)>6){
        if(!track.classList.contains('is-dragging')){
          track.classList.add('is-dragging');
          try{track.setPointerCapture(e.pointerId)}catch(err){}
        }
        track.scrollLeft=dragStartScroll-dx;
      }
    },{passive:true});
    function endPointer(e){
      if(mouseDrag){
        mouseDrag=false;
        if(track.classList.contains('is-dragging')){
          track.classList.remove('is-dragging');
          suppressClick=true;
          try{track.releasePointerCapture(e.pointerId)}catch(err){}
          goTo(root,nearestIndex(track,slides));
        }
      }
    }
    track.addEventListener('pointerup',endPointer,{passive:true});
    track.addEventListener('pointercancel',function(e){endPointer(e);moved=true;},{passive:true});
    track.addEventListener('dragstart',function(e){e.preventDefault();});

    track.addEventListener('click',function(e){
      var slide=e.target.closest?e.target.closest('.depth-carousel-slide'):null;
      if(!slide||!track.contains(slide))return;
      var i=slides.indexOf(slide);
      if(i<0)return;
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button>0)return;
      if(e.detail===0){moved=false;suppressClick=false;} /* keyboard activation */
      if(moved||suppressClick){
        /* A swipe/drag ended on a slide: never treat it as a tap. */
        e.preventDefault();
        suppressClick=false;
        return;
      }
      var active=nearestIndex(track,slides);
      if(i!==active){
        /* Side slide: bring it into focus. A second tap opens it. */
        e.preventDefault();
        goTo(root,i);
        return;
      }
      /* Active slide: open it, whether the tap landed on its link, image, title or body. */
      if(!slide.querySelector('a[href]'))return;
      e.preventDefault();
      setActive(root,i);
      openSlide(slide);
    });

    var ticking=false;
    track.addEventListener('scroll',function(){
      if(ticking)return;
      ticking=true;
      requestAnimationFrame(function(){
        setActive(root,nearestIndex(track,slides));
        ticking=false;
      });
    },{passive:true});

    track.addEventListener('keydown',function(e){
      var i=Number(root.getAttribute('data-active')||0);
      if(e.key==='ArrowRight'){
        e.preventDefault();
        if(i>=slides.length-1)rubber(root,-1);else goTo(root,i+1);
      }else if(e.key==='ArrowLeft'){
        e.preventDefault();
        if(i<=0)rubber(root,1);else goTo(root,i-1);
      }else if(e.key==='Home'){
        e.preventDefault();goTo(root,0);
      }else if(e.key==='End'){
        e.preventDefault();goTo(root,slides.length-1);
      }
    });

    var startX=0,startScroll=0,dragging=false,pulled=0;
    track.addEventListener('touchstart',function(e){
      if(!e.touches[0])return;
      dragging=true;startX=e.touches[0].clientX;startScroll=track.scrollLeft;pulled=0;
    },{passive:true});
    track.addEventListener('touchmove',function(e){
      if(!dragging||!e.touches[0]||reduce)return;
      var dx=e.touches[0].clientX-startX;
      var atStart=track.scrollLeft<=0;
      var atEnd=track.scrollLeft+track.clientWidth>=track.scrollWidth-1;
      if((atStart&&dx>0)||(atEnd&&dx<0)){
        pulled=dx*0.28;
        if(pulled>32)pulled=32+(pulled-32)*0.2;
        if(pulled<-32)pulled=-32+(pulled+32)*0.2;
        root.classList.add('is-rubber');
        track.style.transform='translateX('+pulled+'px)';
      }else if(pulled){
        pulled=0;track.style.transform='';root.classList.remove('is-rubber');
      }
    },{passive:true});
    function endTouch(){
      if(!dragging)return;
      dragging=false;
      if(!pulled)return;
      track.style.transition='transform .28s cubic-bezier(.2,.8,.2,1)';
      track.style.transform='';
      setTimeout(function(){track.style.transition='';root.classList.remove('is-rubber')},300);
      pulled=0;
    }
    track.addEventListener('touchend',endTouch,{passive:true});
    track.addEventListener('touchcancel',endTouch,{passive:true});

    track.addEventListener('wheel',function(e){
      if(Math.abs(e.deltaX)<=Math.abs(e.deltaY))return;
      var atStart=track.scrollLeft<=0;
      var atEnd=track.scrollLeft+track.clientWidth>=track.scrollWidth-1;
      if((atStart&&e.deltaX<0)||(atEnd&&e.deltaX>0)){
        rubber(root,e.deltaX<0?1:-1);
      }
    },{passive:true});

    setActive(root,0);
    goTo(root,0,true);
    addEventListener('resize',function(){
      goTo(root,Number(root.getAttribute('data-active')||0),true);
    });
  }

  function init(){
    [].slice.call(document.querySelectorAll('[data-depth-carousel]')).forEach(bind);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);
  else init();
})();
