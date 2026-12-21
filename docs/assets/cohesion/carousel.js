/* Codex Hive depth carousel — snap, depth, rubber-band, keyboard */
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

    slides.forEach(function(slide,i){
      slide.addEventListener('click',function(e){
        if(slide.classList.contains('is-active'))return;
        e.preventDefault();
        goTo(root,i);
      });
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
