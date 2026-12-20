// Studio preview: art-matched Canvas 2D particles, separate embedded video for the tubes.
const W=420,H=315,D=3.45, TAU=Math.PI*2;
export const specs={
 wallet:{title:'AtlasWallet',slug:'atlaswallet',accent:'#18D4FA',cool:[.025,.29,1],warm:[.03,.76,.98],center:[226,155],
 mask:'M115 218 Q153 154 193 94 Q209 77 244 81 Q262 84 271 116 L287 143 L301 140 Q307 140 308 149 L313 201 Q282 216 216 219 Q199 221 193 209 L177 191 L166 208 Q155 222 115 218 Z M180 190 Q219 157 263 151 L245 105 Z',
 tracks:[{p:[[-27,4,4],[47,112,-12],[98,64,-9],[161,160,10],[236,224,-17],[279,142,-10],[441,69,11]],r:3.6,s:.18,alpha:.78},{p:[[-22,22,9],[57,92,2],[102,79,-3],[166,162,3],[243,222,-5],[284,163,-4],[441,97,13]],r:1.6,s:.11,alpha:.57}]},
 depix:{title:'DePiX.Center',slug:'depix',accent:'#00D9C0',cool:[.04,.30,.99],warm:[0,.78,.66],center:[218,133],
 mask:'M151 65 L200 51 L281 96 L281 172 L201 221 L151 195 Z M200 107 L184 115 L184 176 L241 144 L241 130 Z',
 tracks:[{p:[[-18,168,5],[81,112,-8],[107,81,6],[204,90,-8],[272,98,-11],[357,68,-1],[440,110,7]],r:2.8,s:.16,alpha:.76},{p:[[-19,196,-2],[71,222,0],[137,162,-10],[226,173,3],[302,169,-12],[355,217,5],[442,178,-5]].reverse(),r:3.15,s:.15,alpha:.77}]},
 pagar:{title:'PagarPix',slug:'pagarpix',accent:'#18EC98',cool:[.015,.36,.24],warm:[.03,.9,.56],center:[227,151],
 mask:'M132 101 L213 50 L293 100 L293 148 L210 200 L210 226 L165 254 L132 227 Z M166 127 L212 94 L250 116 L166 154 Z',
 tracks:[{p:[[-15,300,-3],[59,274,-3],[94,231,-10],[175,202,5],[228,186,10],[335,120,-12],[440,48,6]],r:3.2,s:.17,alpha:.81}]}
};
const clamp=v=>Math.max(0,Math.min(v,1));
const smooth=v=>{const q=clamp(v);return q*q*(3-2*q)};
function layer(css){const el=document.createElement('canvas');el.setAttribute('aria-hidden','true');Object.assign(el.style,{display:'block',position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',...css});return el;}
function samples(img, mask){
 const src=document.createElement('canvas');src.width=W;src.height=H;
 const c=src.getContext('2d',{willReadFrequently:true});
 c.drawImage(img,0,0,W,H);const rgba=c.getImageData(0,0,W,H).data, pts=[];
 let seed=31801;const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 for(let y=46;y<256;y+=2.5)for(let x=111;x<315;x+=2.5){
  const xx=x+random()*1.8,yy=y+random()*1.8;if(!c.isPointInPath(mask,xx,yy,'evenodd'))continue;
  const k=(Math.floor(yy)*W+Math.floor(xx))*4;
  if(Math.max(rgba[k],rgba[k+1],rgba[k+2])<52)continue;
  const col='rgb('+[0,1,2].map(i=>Math.min(255,Math.round(20+rgba[k+i]*1.16))).join(',')+')';
  pts.push([xx,yy,col,22+random()*80,random()*TAU,.55+random()*1.24,random()*.19]);
 }
 return pts;
}
export function mountMotion(art,img,brand,{manual=false,interactive=true,unmasked=false}={}){
 const s=specs[brand];if(!s||!img?.naturalWidth)return null;
 const preference=matchMedia('(prefers-reduced-motion: reduce)');let visible=false,frame=0,epoch=0,burst=-1,origin=s.center,ctxLost=false,disposed=false,last=0;
 const wrap=document.createElement('div');Object.assign(wrap.style,{position:'absolute',pointerEvents:'none',isolation:'isolate'});
 wrap.dataset.atlasMotion='0.1.0-rc.3';wrap.dataset.atlasBrand=brand;
 const dust=layer({}), mask=new Path2D(s.mask);
 const c=dust.getContext('2d');if(!c)return null;

 const point=samples(img,mask);
 wrap.append(dust);art.append(wrap);
 const previousPosition=art.style.position, previousPointerEvents=art.style.pointerEvents;
 if(interactive)art.style.pointerEvents='auto';
 if(getComputedStyle(art).position==='static')art.style.position='relative';
 const trigger=document.createElement('button');trigger.type='button';trigger.textContent='↻';trigger.setAttribute('aria-label','Animar o símbolo '+s.title);
 Object.assign(trigger.style,{position:'absolute',right:'13%',bottom:'12%',width:'46px',height:'46px',borderRadius:'50%',background:'#071018e8',border:'1px solid '+s.accent+'75',color:s.accent,font:'22px system-ui',cursor:'pointer',pointerEvents:'auto',zIndex:'2'});
 if(interactive)art.append(trigger);
 const shade=(x,y,r,a)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,s.accent+Math.round(a*255).toString(16).padStart(2,'0'));g.addColorStop(1,s.accent+'00');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)};
 const render=(t,elapsed=-1)=>{
  if(disposed)return;

  c.setTransform(dust.width/W,0,0,dust.height/H,0,0);c.clearRect(0,0,W,H);
  if(elapsed>=0&&elapsed<D){
   const strength=smooth(elapsed/.83)*smooth((D-elapsed)/1.45);
   c.save();c.clip(mask,'evenodd');
   const wash=c.createRadialGradient(...origin,10,...origin,125);wash.addColorStop(0,'rgba(2,8,15,'+(strength*.97)+')');wash.addColorStop(.7,'rgba(2,8,15,'+(strength*.85)+')');wash.addColorStop(1,'rgba(2,8,15,'+(strength*.34)+')');c.fillStyle=wash;c.fillRect(0,0,W,H);c.restore();
   c.globalCompositeOperation='screen';
   for(const [x,y,col,f,phi,p,delay] of point){
    const dist=Math.hypot(x-origin[0],y-origin[1]), k=smooth((elapsed-delay-dist*.002)/.91)*smooth((D-elapsed)/1.34);
    if(k<.003)continue;
    const steer=brand==='wallet'?.48:brand==='depix'?(y<138?-.67:.68):-.31;
    const a=Math.atan2(y-origin[1],x-origin[0])+steer;
    const px=x+Math.cos(a)*f*k+Math.cos(phi+2*elapsed)*12*k+(brand==='pagar'?19*k:0),py=y+Math.sin(a)*f*k+Math.sin(phi+2*elapsed)*11*k-(brand==='pagar'?15*k:0);
    c.globalAlpha=Math.min(.91,smooth(k*3)*.89);c.fillStyle=col;c.fillRect(px,py,p,p);
   }
   c.globalAlpha=1;const finish=Math.max(0,1-Math.abs(elapsed-3)*5);
   if(finish)shade(...s.center,38,finish*.34);
   c.globalCompositeOperation='source-over';
  }
  wrap.dataset.phase=elapsed>=0&&elapsed<D?'burst':'idle';
 };
 const resize=()=>{
  const r=img.getBoundingClientRect(),p=art.getBoundingClientRect(), fit=getComputedStyle(img).objectFit, ratio=(fit==='cover'?Math.max:Math.min)(r.width/W,r.height/H);
  const w=W*ratio,h=H*ratio;
  Object.assign(wrap.style,{left:r.left-p.left+(r.width-w)/2+'px',top:r.top-p.top+(r.height-h)/2+'px',width:w+'px',height:h+'px'});
  const dpr=Math.min(1.75,devicePixelRatio||1);for(const el of [dust]){const dw=Math.max(1,Math.round(w*dpr)),dh=Math.max(1,Math.round(h*dpr));if(el.width!==dw||el.height!==dh){el.width=dw;el.height=dh}}
 };
 const tick=now=>{frame=0;if(disposed||preference.matches||!visible||document.hidden)return;if(!epoch)epoch=now;if(now-last>=26){last=now;render((now-epoch)/1000,burst<0?-1:(now-burst)/1000);}frame=requestAnimationFrame(tick);};
 function wake(){trigger.style.display=preference.matches?'none':'';dust.style.visibility=preference.matches?'hidden':'visible';if(preference.matches||!visible||document.hidden){cancelAnimationFrame(frame);frame=0;wrap.dataset.phase='still';burst=-1;}else if(!manual&&!frame)frame=requestAnimationFrame(tick);}
 const play=evt=>{if(preference.matches)return;const r=wrap.getBoundingClientRect();if(evt?.target===trigger||!evt?.detail)origin=s.center;else {const x=(evt.clientX-r.left)*W/r.width,y=(evt.clientY-r.top)*H/r.height;if(!c.isPointInPath(mask,x*dust.width/W,y*dust.height/H,'evenodd'))return;origin=[x,y];}burst=performance.now();wake();};
 const click=e=>{if(e.target===trigger){e.stopPropagation();play(e);}else play(e);};
 const rr=new ResizeObserver(()=>{resize();wake()});rr.observe(img);rr.observe(art);
 const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;wake()},{threshold:.04});io.observe(art);
 if(interactive)art.addEventListener('click',click);
 preference.addEventListener('change',wake);document.addEventListener('visibilitychange',wake);
 resize();wake();
 return {render,play,wrap,dispose(){disposed=true;cancelAnimationFrame(frame);rr.disconnect();io.disconnect();preference.removeEventListener('change',wake);document.removeEventListener('visibilitychange',wake);art.removeEventListener('click',click);trigger.removeEventListener('click',click);wrap.remove();trigger.remove();art.style.position=previousPosition;art.style.pointerEvents=previousPointerEvents;}};
}
// Official approved RC3. The captured Atlas-SI Studio tubes are served as local video.
// No WebGL, external requests, payment cues or changes to authenticated UI.
export function mountHeroMotion(){
 const art=document.querySelector('.hero-art'), poster=art?.querySelector('img');
 const brand=document.documentElement.dataset.brand;
 if(!poster||!specs[brand]||art.dataset.atlasMotionVersion)return;
 art.dataset.atlasMotionVersion='0.1.0-rc.3';
 art.dataset.tubesState='poster';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const video=document.createElement('video');
 video.muted=true;video.defaultMuted=true;video.playsInline=true;video.loop=true;
 video.preload='none';video.setAttribute('aria-hidden','true');
 if(!('disablePictureInPicture' in video))video.setAttribute('disablepictureinpicture','');
 else video.disablePictureInPicture=true;
 Object.assign(video.style,{display:'none',position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none'});
 poster.after(video);
 const style=()=>{
  const css=getComputedStyle(poster);
  for(const key of ['objectFit','objectPosition','maskImage','maskSize','maskPosition','maskRepeat','borderRadius','transform','transformOrigin'])video.style[key]=css[key];
 };
 let inView=false, particles=null;
 const videoFrame='/assets/studio-tubes-v0.1.0-rc.3.mp4';
 const allowed=()=>inView&&!document.hidden&&!reduced.matches&&!navigator.connection?.saveData;
 const reset=()=>{video.style.display='none';art.dataset.tubesState='poster';};
 const sync=()=>{
  if(reduced.matches){particles?.dispose();particles=null;art.setAttribute('aria-hidden','true');}
  else if(!particles&&poster.naturalWidth){art.removeAttribute('aria-hidden');particles=mountMotion(art,poster,brand);}
  if(!allowed()){video.pause();reset();return;}
  if(!video.getAttribute('src'))video.src=videoFrame;
  video.play().catch(reset);
 };
 video.addEventListener('playing',()=>{if(allowed()){style();video.style.display='block';art.dataset.tubesState='playing';}});
 video.addEventListener('error',reset);
 new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;sync();},{threshold:.08}).observe(art);
 new ResizeObserver(style).observe(art);
 reduced.addEventListener('change',sync);
 document.addEventListener('visibilitychange',sync);
 if(!poster.complete)poster.addEventListener('load',sync,{once:true});
 style();sync();
}
