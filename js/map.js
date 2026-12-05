// Fast atlas renderer: pre-rendered local raster backgrounds + screen-space points.
const ATLAS_ANSWERED_INK='#756D61';
const ATLAS_HINT_INK='#302e28';
const ATLAS_ARROW_DELAY=330;
window.AtlasMap=class{
 constructor(onPick){
  this.el=document.querySelector('#map');this.canvas=document.querySelector('#atlasCanvas');this.ctx=this.canvas.getContext('2d',{alpha:false});this.onPick=onPick;
  this.streakInk=getComputedStyle(this.el).getPropertyValue('--streak-ink').trim();
  this.z=1;this.x=0;this.y=0;this.items=[];this.byId=new Map();this.pointers=new Map();this.active=false;this.moved=false;this.spectator=false;this.same=false;this.frame=0;this.keyIndex=-1;this.settler=false;
  this.images={};this.tileCache=new Map();this.labelMetrics=new Map();this.hover=null;this.guide=false;this.motion=null;this.hint=null;this.celebrations=[];
  const img=new Image();img.onload=()=>this.render();img.src='assets/atlas-context.webp';this.images.context=img;
  this.regionPaths={};if(typeof Path2D!=='undefined')for(const [key,path] of Object.entries(window.ATLAS_REGIONS||{}))this.regionPaths[key]=new Path2D(path);
  this.bind();this.fit(false);document.fonts?.load('14px Sigalit').then(()=>{this.labelMetrics.clear();this.render()}).catch(()=>{});
 }
 project(s){return [(s.lon-ATLAS.left)*ATLAS.xscale,(ATLAS.top-s.lat)*ATLAS.yscale]}
 fit(settler=this.settler,guide=this.guide,animate=false){
  const from={x:this.x,y:this.y,z:this.z};this.motion=null;
  const w=this.el.clientWidth,h=this.el.clientHeight;this.settler=settler;this.guide=guide;
  this.viewport={w,h};
  const b=settler?{n:32.62,s:31.15,w:34.08,e:35.68}:{n:33.40,s:29.42,w:34.15,e:35.86};
  const [l,t]=this.project({lon:b.w,lat:b.n}),[r,bot]=this.project({lon:b.e,lat:b.s});
  const mt=w<=640?116:100,mb=90+this.navigationHeight();
  this.z=Math.max(.18,Math.min(Math.max(80,h-mt-mb)/(bot-t),Math.max(80,w-65)/(r-l)));
  this.minZ=Math.max(w/ATLAS.width,h/ATLAS.height,this.z*.75);this.z=Math.max(this.z,this.minZ);this.maxZ=Math.max(this.minZ,20);
  this.x=w/2-(l+r)/2*this.z;this.y=(h+mt-mb)/2-(t+bot)/2*this.z;this.clamp();const to={x:this.x,y:this.y,z:this.z};if(animate)this.moveView(from,to,420);else this.render();
 }
 clamp(){
  const w=this.el.clientWidth,h=this.el.clientHeight,m=ATLAS_RASTER;
  const axis=(p,a,b,view,world)=>{const lo=view-b*this.z,hi=-a*this.z;const v=lo>hi?(lo+hi)/2:Math.max(lo,Math.min(hi,p));return world*this.z<=view?(view-world*this.z)/2:Math.max(view-world*this.z,Math.min(0,v))};
  this.x=axis(this.x,m.x,m.x+m.width,w,ATLAS.width);this.y=axis(this.y,m.y,m.y+m.height,h,ATLAS.height);
 }
 render(){this.clamp();if(!this.frame)this.frame=requestAnimationFrame(t=>{this.frame=0;this.draw(t)})}
 draw(t){
  if(this.motion){const m=this.motion,p=Math.max(0,Math.min(1,(t-m.start)/m.duration)),k=1-Math.pow(1-p,3);for(const axis of ['x','y','z'])this[axis]=m.from[axis]+(m.to[axis]-m.from[axis])*k;this.clamp();if(p>=1)this.motion=null}
  const w=this.el.clientWidth,h=this.el.clientHeight,dpr=Math.min(1.5,window.devicePixelRatio||1),cw=Math.round(w*dpr),ch=Math.round(h*dpr),c=this.ctx;
  if(this.canvas.width!==cw||this.canvas.height!==ch){this.canvas.width=cw;this.canvas.height=ch}
  c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#8da5a4';c.fillRect(0,0,w,h);c.imageSmoothingEnabled=true;
  const image=(img,x,y,ww,hh)=>{if(img?.complete&&img.naturalWidth)c.drawImage(img,x,y,ww,hh)};
  c.filter='saturate(1.23)';
  image(this.images.context,this.x,this.y,ATLAS.width*this.z,ATLAS.height*this.z);
  this.drawTiles(c,w,h,dpr);
  c.filter='none';
  // Keep boundary lines visible in every journey without overlaying a regional tint.
  if(Object.keys(this.regionPaths).length){
   c.save();c.translate(this.x,this.y);c.scale(this.z,this.z);
   c.strokeStyle='rgba(91,82,66,.67)';c.lineWidth=.65/this.z;c.lineJoin='round';
   for(const path of Object.values(this.regionPaths))c.stroke(path);
   c.restore();
  }
  c.textBaseline='middle';c.textAlign='left';c.direction='rtl';c.font='14px Sigalit, David, Arial, sans-serif';
  let animate=this.drawHint(c,w,h,t);
  // Draw only visible points. No individual DOM positioning, filters or SVG paths per frame.
  const reduced=this.reducedMotion(),targetId=this.getTarget?.()?.id;
  const markers=[];
  for(const it of this.items){
   const [x,y]=this.screenPoint(it);
   if(x<-20||x>w+20||y<-20||y>h+20)continue;
   let r=this.dot(it.s)/2;
   if(this.isHovered(it))r*=1.32;
   const wrong=it.s.id!==targetId&&it.wrongUntil>t;
   if(!reduced&&it.celebrateAt!==undefined){
    const jump=Math.max(0,1-(t-it.celebrateAt)/340);
    r*=1+.55*Math.sin(Math.PI*Math.min(1,jump));
   }
   markers.push({it,x,y,r,wrong});
   // Paint halos under every dot, so a nearby wrong guess cannot tint another marker.
   if(it.reveal||wrong){
    animate=animate||wrong||!reduced;
    c.beginPath();c.arc(x,y,r+3+(reduced?0:2*Math.sin(t/100)),0,Math.PI*2);
    c.fillStyle='#994b3b55';c.fill();
   }
  }
  for(const {it,x,y,r,wrong} of markers){
   const answered=it.s.found&&!this.spectator;
   c.beginPath();c.arc(x,y,r,0,Math.PI*2);
   c.fillStyle=answered?ATLAS_ANSWERED_INK:wrong||it.reveal&&(reduced||Math.sin(t/125)>.1)?'#994b3b':'#292820';
   c.fill();
   if(!answered){c.strokeStyle='#f0e6cc';c.lineWidth=.6;c.stroke()}
   if(this.active&&this.items[this.keyIndex]===it){c.beginPath();c.arc(x,y,r+5,0,Math.PI*2);c.strokeStyle='#994b3b';c.lineWidth=1.3;c.stroke()}
  }
  if(this.drawLabels(c,w,h,t))animate=true;
  if(this.drawCelebrations(c,w,h,t))animate=true;
  const pxKm=this.z*ATLAS.yscale/111.2,target=75/pxKm,choices=[.5,1,2,5,10,20,50,100,200,500],km=choices.reduce((best,n)=>Math.abs(n-target)<Math.abs(best-target)?n:best,choices[0]);
  if(this.scalePx!==Math.round(km*pxKm)||this.scaleKm!==km){this.scalePx=Math.round(km*pxKm);this.scaleKm=km;document.querySelector('#scale span').style.width=this.scalePx+'px';document.querySelector('#scale b').textContent=km+' ק״מ'}
  if(animate||this.motion)this.render();
 }
 reducedMotion(){return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches}
 screenPoint(item){return [item.xy[0]*this.z+this.x,item.xy[1]*this.z+this.y]}
 navigationHeight(){
  const nav=document.querySelector('.hud-right');
  const bounds=nav?.getBoundingClientRect?.();
  return bounds?.bottom>=this.el.clientHeight-1?bounds.height:0;
 }
 ring(c,x,y,radius,alpha,width){
  c.globalAlpha=alpha;
  c.strokeStyle=ATLAS_HINT_INK;
  c.lineWidth=width;
  c.beginPath();
  c.arc(x,y,radius,0,Math.PI*2);
  c.stroke();
 }
 drawHint(c,w,h,t){
  const hint=this.hint;
  if(!hint)return false;
  const [x,y]=this.screenPoint(hint.item);
  const age=t-hint.start;
  const reduced=this.reducedMotion(),revealed=hint.item.reveal;
  const bottom=h-this.navigationHeight();
  if(!revealed){
   // Start the broad arcs inside the viewport, away from the answer marker.
   const near=Math.hypot(Math.max(0,-x,x-w),Math.max(0,-y,y-bottom));
   const far=Math.hypot(Math.max(Math.abs(x),Math.abs(x-w)),Math.max(Math.abs(y),Math.abs(y-bottom)));
   const start=near+Math.min(w,bottom)*.24;
   c.save();
   if(reduced){
    if(age<850)this.ring(c,x,y,start,.34,5);
   }else{
    for(let i=0;i<2;i++){
     const progress=(age-i*120)/900;
     if(progress>=0&&progress<1)this.ring(c,x,y,start+(far-start)*progress,.34*(1-progress),7-5*progress);
    }
   }
   c.restore();
   return age<(reduced?850:1020);
  }
  const visible=x>=0&&x<=w&&y>=0&&y<=bottom;
  const ringStart=this.dot(hint.item.s)*.66+9;
  c.save();
  if(reduced&&visible&&age<850)this.ring(c,x,y,ringStart,.85,2);
  if(!reduced){
   for(let i=0;i<3;i++){
    const p=(age-i*130)/720;
    if(p>=0&&p<1)this.ring(c,x,y,ringStart+78*p,.92*(1-p),2.8-p*1.6);
   }
   const echo=(age-160)/1150;
   if(echo>=0&&echo<1){
    const reach=Math.max(Math.hypot(w,h),this.z*ATLAS.yscale*4.1);
    this.ring(c,x,y,ringStart+12+reach*echo,Math.sin(Math.PI*echo)*.34,10*(1-echo)+1);
   }
  }
  c.restore();
  if(!visible&&age>=ATLAS_ARROW_DELAY)this.drawOffscreenArrow(c,x,y,w,bottom,age,reduced);
  return reduced?age<850:age<1310||!visible;
 }
 drawOffscreenArrow(c,x,y,w,h,age,reduced){
  const centerX=w/2,centerY=h/2,dx=x-centerX,dy=y-centerY;
  const t=Math.min((centerX-28)/Math.abs(dx),(centerY-34)/Math.abs(dy));
  const angle=Math.atan2(dy,dx);
  c.save();
  c.translate(centerX+dx*t,centerY+dy*t);
  c.rotate(angle);
  c.globalAlpha=reduced?1:.77+.19*Math.sin((age-ATLAS_ARROW_DELAY)/180);
  c.lineCap='round';
  c.lineJoin='round';
  c.beginPath();
  c.moveTo(-14,0);c.lineTo(9,0);
  c.moveTo(1,-7);c.lineTo(9,0);c.lineTo(1,7);
  c.strokeStyle='#f2e8d0';
  c.lineWidth=5;
  c.stroke();
  c.strokeStyle=ATLAS_HINT_INK;
  c.lineWidth=2.1;
  c.stroke();
  c.restore();
 }
 drawCelebrations(c,w,h,t){
  this.celebrations=this.celebrations.filter(effect=>t<effect.start+860);
  if(!this.celebrations.length)return false;
  const bottom=h-this.navigationHeight();
  for(const effect of this.celebrations){
   const [x,y]=this.screenPoint(effect.item),p=Math.max(0,(t-effect.start)/860);
   if(x<-45||x>w+45||y<-45||y>bottom+45)continue;
   c.save();
   this.ring(c,x,y,this.dot(effect.item.s)/2+4+p*23,(1-p)*.76,1.8);
   if(effect.points!==null){
    c.globalAlpha=Math.min(1,(1-p)*2.2);
    c.font='bold 17px Sigalit, David, Arial, sans-serif';
    c.textAlign='center';
    c.direction='ltr';
    c.strokeStyle='#eee6cd';
    c.lineWidth=3;
    const tx=Math.max(27,Math.min(w-27,x)),ty=Math.max(14,y-15-34*p);
    c.strokeText('+'+effect.points,tx,ty);
    c.fillStyle=this.streakInk;
    c.fillText('+'+effect.points,tx,ty);
   }
   c.restore();
  }
  return true;
 }
 // Draw only visible 512px tiles. Keep lower-resolution imagery behind newly loading tiles.
 drawTiles(c,w,h,dpr){
  const m=ATLAS_RASTER,levels=m.levels,need=1/(this.z*dpr);
  const index=Math.max(0,levels.findIndex(l=>Math.max(l.stepX,l.stepY)<=need));
  const desired=levels.some(l=>Math.max(l.stepX,l.stepY)<=need)?index:levels.length-1;
  const drawLevel=(l,request)=>{
   const tw=l.stepX*m.tileSize,th=l.stepY*m.tileSize;
   const x0=Math.max(0,Math.floor((-this.x/this.z-m.x)/tw)),x1=Math.min(l.cols-1,Math.floor(((w-this.x)/this.z-m.x)/tw));
   const y0=Math.max(0,Math.floor((-this.y/this.z-m.y)/th)),y1=Math.min(l.rows-1,Math.floor(((h-this.y)/this.z-m.y)/th));
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const key=l.meters+'/'+x+'_'+y;let entry=this.tileCache.get(key);
    if(!entry&&request){const img=new Image();entry={img,used:performance.now()};this.tileCache.set(key,entry);img.onload=()=>this.render();img.src='assets/tiles/'+key+'.webp?v=beta-1.4-ports'}
    if(!entry)continue;entry.used=performance.now();const img=entry.img;if(!img.complete||!img.naturalWidth)continue;
    const ww=Math.min(m.tileSize,l.nx-x*m.tileSize)*l.stepX*this.z,hh=Math.min(m.tileSize,l.ny-y*m.tileSize)*l.stepY*this.z;
    c.drawImage(img,(m.x+x*tw)*this.z+this.x,(m.y+y*th)*this.z+this.y,ww+.25,hh+.25);
   }
  };
  for(let i=0;i<=desired;i++)drawLevel(levels[i],i===0||i===desired);
  if(this.tileCache.size>96){const old=[...this.tileCache].sort((a,b)=>a[1].used-b[1].used);for(const [key] of old.slice(0,this.tileCache.size-96))this.tileCache.delete(key)}
 }
 // Classical atlas label hierarchy: population, settlement type, then free space.
 drawLabels(c,w,h,t=performance.now()){
  let animate=false;
  if(!this.spectator&&!this.items.some(it=>it.s.found))return;
  const cell=32,grid=new Map(),visible=[];
  const keys=(a)=>{let ks=[];for(let y=Math.floor(a.y/cell);y<=Math.floor((a.y+a.h)/cell);y++)for(let x=Math.floor(a.x/cell);x<=Math.floor((a.x+a.w)/cell);x++)ks.push(x+','+y);return ks};
  const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
  const reserve=(a)=>{for(const k of keys(a)){if(!grid.has(k))grid.set(k,[]);grid.get(k).push(a)}};
  const free=(a)=>a.x>=4&&a.y>=4&&a.x+a.w<=w-4&&a.y+a.h<=h-4&&!keys(a).some(k=>(grid.get(k)||[]).some(b=>overlap(a,b)));
  for(const it of this.items){const x=it.xy[0]*this.z+this.x,y=it.xy[1]*this.z+this.y;if(x<-5||x>w+5||y<-5||y>h+5)continue;
   const radius=this.dot(it.s)/2*(this.isHovered(it)?1.32:1)+1;reserve({x:x-radius,y:y-radius,w:2*radius,h:2*radius});
   if(this.spectator||it.s.found)visible.push({it,x,y,rank:it.s.population||({'עיר':45000,'עיירה':12000,'מועצה מקומית':7000,'אתר היסטורי':2000}[it.s.type]||100)});
  }
  // Leave the HUD and bottom map instruments clear.
  reserve({x:0,y:0,w:w<=640?90:260,h:w<=640?100:135});
  reserve({x:w-150,y:0,w:150,h:80});
  reserve({x:w/2-150,y:0,w:300,h:75});
  const inset=this.navigationHeight();
  if(inset)reserve({x:0,y:h-inset-11,w,h:inset+11});
  reserve({x:0,y:h-115-inset,w:100,h:115});reserve({x:w-58,y:h-125-inset,w:58,h:125});
  visible.sort((a,b)=>this.isHovered(b.it)-this.isHovered(a.it)||(b.it.writeUntil>t)-(a.it.writeUntil>t)||b.rank-a.rank||a.it.s.id.localeCompare(b.it.s.id));
  for(const {it,x,y,rank} of visible){
   const highlighted=this.isHovered(it);const text=it.s.name,size=(this.spectator?(rank>=100000?16:rank>=20000?14:12):14)+(highlighted?4:0);
   const font=`${highlighted?"bold ":""}${size}px Sigalit, David, Arial, sans-serif`;c.font=font;
   const key=font+'|'+text;let width=this.labelMetrics.get(key);if(width===undefined){width=Math.ceil(c.measureText(text).width);this.labelMetrics.set(key,width)}
   const hh=size+5,ww=width+5,r=this.dot(it.s)/2*(highlighted?1.32:1)+4;
   const positions=[[x+r,y-hh/2],[x-r-ww,y-hh/2],[x-ww/2,y+r],[x-ww/2,y-r-hh],[x+r,y+r],[x-r-ww,y-r-hh],[x+r,y-r-hh],[x-r-ww,y+r]];
   const fresh=it.writeUntil>t;let box=positions.map(([xx,yy])=>({x:xx,y:yy,w:ww,h:hh})).find(free);if(!box&&(fresh||highlighted)){box={x:Math.max(4,Math.min(w-ww-4,x+r)),y:Math.max(4,Math.min(h-hh-4,y-hh/2)),w:ww,h:hh}}if(!box)continue;reserve(box);
   if(fresh&&typeof c.clip==='function'){animate=true;const frac=Math.max(.06,Math.min(1,(t-it.writeStart)/(it.writeUntil-it.writeStart)));c.save();c.beginPath();c.rect(box.x+ww*(1-frac)-2,box.y-3,ww*frac+4,hh+6);c.clip();}
   const answered=it.s.found&&!this.spectator;
   if(!answered){c.lineWidth=highlighted?3:2;c.strokeStyle='#eee6cde8';c.strokeText(text,box.x+2,box.y+hh/2)}
   c.fillStyle=answered?ATLAS_ANSWERED_INK:'#292820';
   c.fillText(text,box.x+2,box.y+hh/2);
   if(fresh&&typeof c.clip==='function')c.restore();
  }
  return animate;
 }
 isHovered(it){return this.hover===it&&(this.spectator||(this.active&&!it.s.found))}
 dot(s){return this.same?11:7+16.1*Math.pow(Math.max(0,Math.min(1,Math.log10(Math.max(100,s.population||100)/100)/4)),2.2)}
 moveView(from,to,duration=180){
  if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||Math.abs(from.z-to.z)<1e-7&&Math.abs(from.x-to.x)<.1&&Math.abs(from.y-to.y)<.1){Object.assign(this,to);this.motion=null;this.render();return}
  Object.assign(this,from);this.motion={from,to,start:performance.now(),duration};this.render()
 }
 finishMotion(){
  if(!this.motion)return;
  Object.assign(this,this.motion.to);
  this.motion=null;
  this.render();
 }
 restoreView(view){
  this.motion=null;
  Object.assign(this,view);
  this.render();
 }
 resizeView(){
  const {w,h}=this.viewport;
  const {x,y,z}=this.motion?.to||this;
  const centerX=(w/2-x)/z,centerY=(h/2-y)/z;
  this.fit();
  this.z=Math.max(this.minZ,Math.min(this.maxZ,z));
  this.x=this.viewport.w/2-centerX*this.z;
  this.y=this.viewport.h/2-centerY*this.z;
  this.render();
 }
 zoom(f,cx=this.el.clientWidth/2,cy=this.el.clientHeight/2,animate=f<1){
  const from={x:this.x,y:this.y,z:this.z},base=this.motion?.to||from,n=Math.max(this.minZ,Math.min(this.maxZ,base.z*f)),r=n/base.z;
  this.motion=null;this.x=cx-(cx-base.x)*r;this.y=cy-(cy-base.y)*r;this.z=n;this.clamp();const to={x:this.x,y:this.y,z:this.z};
  if(animate)this.moveView(from,to);else this.render()
 }
 points(pool,same,spectator=false){this.same=same;this.spectator=spectator;this.hover=null;this.keyIndex=-1;this.hint=null;this.celebrations=[];this.items=pool.map(s=>({s,xy:this.project(s),wrongUntil:0,reveal:false})).sort((a,b)=>(b.s.population||0)-(a.s.population||0));this.byId=new Map(this.items.map(it=>[it.s.id,it]));this.render()}
 updateSizes(same){this.same=same;this.render()}
 found(s,duration=0,points=null){
  const item=this.byId.get(s.id);
  if(item){
   item.reveal=false;
   item.wrongUntil=0;
   item.writeStart=performance.now();
   item.writeUntil=item.writeStart+(this.reducedMotion()?0:duration);
   if(!this.reducedMotion()&&duration>0){
    item.celebrateAt=item.writeStart;
    this.celebrations.push({item,start:item.writeStart,points});
   }
  }
  this.hint=null;this.hover=null;this.keyIndex=-1;this.render();
 }
 wrong(s,hintTarget){
  const now=performance.now(),item=this.byId.get(s.id),hintItem=this.byId.get(hintTarget?.id);
  if(item)item.wrongUntil=now+480;
  if(hintItem)this.hint={item:hintItem,start:now};
  this.render();
 }
 clearHint(){this.hint=null;this.render()}
 reveal(s,visible=true){
  const item=this.byId.get(s.id);
  if(!item||item.reveal===visible)return;
  item.reveal=visible;
  if(visible)this.hint={item,start:performance.now()};
  else if(this.hint?.item===item)this.hint=null;
  this.render();
 }
 nearest(x,y,target=null,touch=false,includeFound=false){
  let direct=null,near=null,targetNear=null;
  for(const it of this.items){
   if(it.s.found&&!this.spectator&&!includeFound)continue;
   const d=Math.hypot(it.xy[0]*this.z+this.x-x,it.xy[1]*this.z+this.y-y),r=this.dot(it.s)/2;
   const hit=Math.max(touch?24:18,r+(touch?12:9));
   if(d<=r&&(!direct||d<direct.d))direct={s:it.s,d};
   if(d<=hit&&(!near||d<near.d))near={s:it.s,d};
   if(d<=hit&&it.s.id===target?.id)targetNear=it.s;
  }
  return direct?.s||targetNear||near?.s||null;
 }
 cycle(direction){if(!this.items.length)return;let idx=this.keyIndex;for(let n=0;n<this.items.length;n++){idx=(idx+direction+this.items.length)%this.items.length;const it=this.items[idx],x=it.xy[0]*this.z+this.x,y=it.xy[1]*this.z+this.y;if(!it.s.found&&x>=0&&x<=this.el.clientWidth&&y>=0&&y<=this.el.clientHeight){this.keyIndex=idx;this.el.setAttribute('aria-label','נקודה אנונימית במפה; Enter לבחירה');this.render();return}}}
 bind(){
  const e=this.el;
  e.addEventListener('wheel',ev=>{
   ev.preventDefault();
   const delta=ev.deltaY;
   const trackpad=ev.deltaMode===0&&(ev.ctrlKey||Math.abs(delta)<30||!Number.isInteger(delta));
   const factor=Math.exp(-delta*(trackpad ? .006 : .002));
   this.zoom(factor,ev.clientX,ev.clientY,!trackpad&&factor<1);
  },{passive:false});
  e.addEventListener('pointerdown',ev=>{if(ev.button!==0&&ev.pointerType==='mouse')return;this.motion=null;this.hover=null;if(!this.pointers.size){this.moved=false;this.start={x:ev.clientX,y:ev.clientY}}else this.moved=true;this.pointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});e.setPointerCapture(ev.pointerId)});
  e.addEventListener('pointermove',ev=>{if(!this.pointers.has(ev.pointerId)){if(this.spectator||this.active){const hit=this.nearest(ev.clientX,ev.clientY,null,false,true);const best=hit&&(this.spectator||!hit.found)?this.byId.get(hit.id):null;if(best!==this.hover){this.hover=best;this.render()}}return;}const old=this.pointers.get(ev.pointerId),now={x:ev.clientX,y:ev.clientY};if(this.pointers.size===2){const other=[...this.pointers].find(([id])=>id!==ev.pointerId)[1],a=Math.hypot(old.x-other.x,old.y-other.y),b=Math.hypot(now.x-other.x,now.y-other.y);if(a>2)this.zoom(b/a,(now.x+other.x)/2,(now.y+other.y)/2,false);this.moved=true}else{if(Math.hypot(now.x-this.start.x,now.y-this.start.y)>4)this.moved=true;if(this.moved){this.x+=now.x-old.x;this.y+=now.y-old.y;this.render();e.classList.add('dragging')}}this.pointers.set(ev.pointerId,now)});
  const end=ev=>{if(!this.pointers.has(ev.pointerId))return;const click=ev.type==='pointerup'&&!this.moved&&this.pointers.size===1;this.pointers.delete(ev.pointerId);if(!this.pointers.size)e.classList.remove('dragging');if(click&&this.active){const s=this.nearest(ev.clientX,ev.clientY,this.getTarget?.(),ev.pointerType==='touch');if(s)this.onPick(s)}else if(click&&this.spectator){const s=this.nearest(ev.clientX,ev.clientY,null,ev.pointerType==='touch');if(s)this.onInspect?.(s)}};
  e.addEventListener('pointerup',end);e.addEventListener('pointercancel',end);e.addEventListener('pointerleave',()=>{if(this.hover){this.hover=null;this.render()}});
  e.addEventListener('keydown',ev=>{if(ev.target!==e)return;const steps={ArrowLeft:[35,0],ArrowRight:[-35,0],ArrowUp:[0,35],ArrowDown:[0,-35]};if(steps[ev.key]){ev.preventDefault();this.x+=steps[ev.key][0];this.y+=steps[ev.key][1];this.render()}else if(ev.key==='+')this.zoom(1.4);else if(ev.key==='-')this.zoom(1/1.4);else if(this.active&&(ev.key==='['||ev.key===']')){ev.preventDefault();this.cycle(ev.key===']'?1:-1)}else if(this.active&&ev.key==='Enter'&&this.keyIndex>=0){ev.preventDefault();this.onPick(this.items[this.keyIndex].s)}});
  window.addEventListener('resize',()=>this.resizeView());document.querySelector('#plus').onclick=()=>this.zoom(1.5);document.querySelector('#minus').onclick=()=>this.zoom(1/1.5);document.querySelector('#reset').onclick=()=>{this.fit(this.settler,this.guide,true);this.onReset?.()};
 }
};
