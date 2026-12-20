// Cinematic accent layer: original Canvas effect, no tracking or remote resources.
// One animation loop per visible hero; pauses when hidden or reduced motion is requested.
export function mountHeroMotion(){
 const hero=document.querySelector('.hero-art');if(!hero)return;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 if(motion.matches)return;
 const canvas=document.createElement('canvas');canvas.className='hero-canvas';canvas.setAttribute('aria-hidden','true');hero.append(canvas);
 const context=canvas.getContext('2d');if(!context){canvas.remove();return}
 let width=0,height=0,visible=false,raf=0,last=0,elapsed=0,px=0,py=0,tx=0,ty=0;
 const rgb=getComputedStyle(document.body).getPropertyValue('--accent-rgb').trim()||'0,223,199';
 const points=Array.from({length:25},(_,i)=>({seed:i*37.37, speed:.12+(i%5)*.045, radius:.65+(i%3)*.55}));
 const draw=now=>{
  raf=0;if(document.hidden||!visible||motion.matches)return;
  const delta=last?Math.min((now-last)/1000,.05):0;
  if(last&&now-last<32){raf=requestAnimationFrame(draw);return}
  last=now;elapsed+=delta;px+=(tx-px)*.045;py+=(ty-py)*.045;
  context.clearRect(0,0,width,height);
  for(const p of points){const phase=elapsed*p.speed+p.seed;const x=width*(.49+.43*Math.sin(phase))+px*11;const y=height*(.62+.24*Math.cos(phase*.83+p.seed))+py*8;const alpha=.15+.27*(.5+.5*Math.sin(phase*1.8));context.fillStyle='rgba('+rgb+','+alpha+')';context.beginPath();context.arc(x,y,p.radius,0,Math.PI*2);context.fill()}
  const g=context.createRadialGradient(width*.56+px*12,height*.72+py*6,0,width*.56+px*12,height*.72+py*6,width*.30);g.addColorStop(0,'rgba('+rgb+',.055)');g.addColorStop(1,'rgba('+rgb+',0)');context.fillStyle=g;context.fillRect(0,0,width,height);raf=requestAnimationFrame(draw)
 };
 const wake=()=>{if(!raf&&!document.hidden&&visible&&!motion.matches){last=0;raf=requestAnimationFrame(draw)}else if((document.hidden||!visible||motion.matches)&&raf){cancelAnimationFrame(raf);raf=0}};
 const resize=()=>{const r=hero.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);width=r.width;height=r.height;canvas.width=Math.max(1,Math.round(width*d));canvas.height=Math.max(1,Math.round(height*d));context.setTransform(d,0,0,d,0,0)};
 new ResizeObserver(resize).observe(hero);new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;wake()},{threshold:.05}).observe(hero);
 document.addEventListener('visibilitychange',wake);motion.addEventListener('change',wake);
 document.querySelector('.hero')?.addEventListener('pointermove',event=>{if(event.pointerType==='touch')return;const r=hero.getBoundingClientRect();tx=Math.max(-1,Math.min(1,(event.clientX-r.left)/r.width*2-1));ty=Math.max(-1,Math.min(1,(event.clientY-r.top)/r.height*2-1));hero.style.setProperty('--shift-x',tx*7+'px');hero.style.setProperty('--shift-y',ty*5+'px')},{passive:true});
 document.querySelector('.hero')?.addEventListener('pointerleave',()=>{tx=ty=0;hero.style.setProperty('--shift-x','0px');hero.style.setProperty('--shift-y','0px')});
 resize();
}
