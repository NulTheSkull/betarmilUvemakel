const vm=require('vm'),fs=require('fs'),assert=require('assert');
const texts=[],labels=[],arcs=[],images=[],fills=[],boundaries=[],elements={},listeners={},strokeColors=[];
let dotStrokes=0,textStrokes=0;
const dotFills=[];
const context={globalAlpha:1,setTransform(){},fillRect(){},drawImage(...args){images.push(args)},beginPath(){},arc(x,y,r){arcs.push([r,this.globalAlpha])},fill(...a){if(a.length)fills.push(a);else dotFills.push(this.fillStyle)},stroke(...args){if(!args.length){dotStrokes++;strokeColors.push(this.strokeStyle)}else boundaries.push(...args)},strokeText(){textStrokes++},fillText(s,x,y){texts.push(s);labels.push([s,x,y,this.font,this.globalAlpha,this.fillStyle])},measureText(s){return {width:s.length*7}},save(){},restore(){},translate(){},scale(){},rotate(){},moveTo(){},lineTo(){}};
function el(k){return elements[k]??=( {clientWidth:1280,clientHeight:800,width:0,height:0,style:{},classList:{add(){},remove(){}},addEventListener(name,listener){listeners[name]=listener},setAttribute(){},setPointerCapture(){},getContext(){return context}})}
let now=1000;
const streakInk=fs.readFileSync('css/theme.css','utf8').match(/--streak-ink:(#[\da-f]{6})/i)[1];
const ctx={console,Math,Map,getComputedStyle:()=>({getPropertyValue:key=>key==='--streak-ink'?streakInk:''}),Path2D:class{constructor(path){this.path=path}},performance:{now:()=>now},Image:class{constructor(){this.complete=true;this.naturalWidth=100}},document:{querySelector:el},window:null,requestAnimationFrame:()=>1};ctx.window=ctx;ctx.devicePixelRatio=1;ctx.addEventListener=()=>{};vm.createContext(ctx);
for(const f of ['data/map-regions.js','data/raster-map.js','data/regions.js','js/map.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
const m=new ctx.AtlasMap(()=>{});const place={id:'x',name:'ירושלים',lat:31.768,lon:35.21,population:1000000,found:false};m.points([place],false,true);m.draw(1000);assert.ok(images.length>=2);assert.ok(texts.includes('ירושלים'));
texts.length=0;m.points([place],false,false);m.draw(1000);assert.equal(texts.length,0);const [x,y]=m.project(place);assert.equal(m.nearest(x*m.z+m.x,y*m.z+m.y).id,'x');place.found=true;m.found(place);m.draw(1000);assert.ok(texts.includes('ירושלים'));assert.equal(m.nearest(x*m.z+m.x,y*m.z+m.y),null);
m.x=-1e6;m.y=1e6;m.clamp();assert.ok(m.x>=m.el.clientWidth-ctx.ATLAS.width*m.z-1e-6);assert.ok(m.y<=0);console.log('PASS: canvas draw, spectator labels, hit test, found label, pan limits (mock context)');

for(const [settler,guide] of [[false,true],[false,false],[true,false]]){
 fills.length=boundaries.length=0;
 m.fit(settler,guide);m.draw(1000);
 assert.equal(fills.length,0);
 assert.equal(boundaries.length,Object.keys(ctx.ATLAS_REGIONS).length);
}
m.fit(false,false);const dense=Array.from({length:50},(_,i)=>({...place,id:'d'+i,name:'יישוב '+i,lon:35.21+i*.0001,population:1000-i}));m.points(dense,false,true);texts.length=0;m.draw(1000);assert.ok(texts.length>0&&texts.length<dense.length);
m.hover=m.items[49];texts.length=0;m.draw(1000);assert.ok(texts.includes('יישוב 49'));
console.log('PASS: no regional shading in any mode, boundary lines, collision-aware labels, hover reveal');

m.fit(false,false);m.points([place],false,true);m.hover=m.items[0];texts.length=0;m.draw(1000);assert.equal(texts.filter(x=>x==='ירושלים').length,1);
m.zoom(2);const before=m.z;m.zoom(.5);assert.ok(m.motion);m.draw(1090);assert.ok(m.z<before);m.draw(1200);assert.equal(m.motion,null);
console.log('PASS: single highlighted hover label and animated zoom-out');

m.fit(false,false);
m.active=true;
m.points([place],false,false);
const pointer={pointerId:1,clientX:m.items[0].xy[0]*m.z+m.x,clientY:m.items[0].xy[1]*m.z+m.y};
function capture(){
 arcs.length=0;labels.length=0;dotFills.length=0;dotStrokes=textStrokes=0;m.draw(1000);
 return {dot:arcs.at(-1),labels:[...labels],dotFill:dotFills.at(-1),dotStrokes,textStrokes};
}
const foundBefore=capture();
listeners.pointermove(pointer);
assert.equal(m.hover,null);
assert.deepStrictEqual(capture(),foundBefore);
assert.equal(foundBefore.dot[1],1);
assert.equal(foundBefore.dotFill,"#756D61");
assert.equal(foundBefore.dotStrokes,0);
assert.equal(foundBefore.labels.length,1);
assert.equal(foundBefore.labels[0][4],1);
assert.equal(foundBefore.labels[0][5],foundBefore.dotFill);
assert.equal(foundBefore.textStrokes,0);
place.found=false;
const unfoundBefore=capture();
listeners.pointermove(pointer);
const unfoundAfter=capture();
assert.ok(unfoundAfter.dot[0]>unfoundBefore.dot[0]);
assert.equal(unfoundAfter.dot[1],1);
assert.equal(unfoundAfter.dotFill,"#292820");
assert.equal(unfoundAfter.dotStrokes,1);
assert.equal(unfoundAfter.labels.length,0);
place.found=true;
m.points([place],false,true);
const spectatorBefore=capture();
listeners.pointermove(pointer);
const spectatorAfter=capture();
assert.ok(spectatorAfter.dot[0]>spectatorBefore.dot[0]);
assert.equal(spectatorAfter.labels.length,1);
assert.match(spectatorAfter.labels[0][3],/^bold /);
assert.equal(spectatorAfter.labels[0][4],1);
assert.equal(spectatorAfter.textStrokes,1);
console.log('PASS: found markers and labels stay static on hover, with normal unfound and spectator hover');

const target={...place,found:false};
const nearby={...target,id:'nearby',population:10000,lon:target.lon+.01};
m.fit(false,false);
m.points([target,nearby],false);
m.getTarget=()=>target;
// Simulate a target that was clicked as a wrong answer to the preceding question.
m.byId.get(target.id).wrongUntil=now+480;
m.wrong(nearby);
assert.equal(m.hint,null);
dotFills.length=0;
m.draw(now+100);
assert.deepStrictEqual(dotFills.slice(-2),['#292820','#994b3b']);

assert.equal(m.byId.get(target.id).reveal,false);
strokeColors.length=arcs.length=0;
assert.equal(m.drawHint(context,1280,800,now+100),false);
assert.deepStrictEqual(strokeColors,[]);
assert.deepStrictEqual(arcs,[]);
const screenPoint=m.screenPoint.bind(m);
now+=1000;
m.reveal(target);
assert.equal(m.byId.get(target.id).reveal,true);
m.screenPoint=()=>[640,400];
strokeColors.length=arcs.length=0;
m.drawHint(context,1280,800,now);
assert.deepStrictEqual(strokeColors,['#302e28']);
assert.equal(arcs[0][0],m.dot(target)*.66+9);
m.screenPoint=()=>[-80,400];
for(const reduced of [false,true]){
 ctx.matchMedia=()=>({matches:reduced});
 strokeColors.length=0;
 m.drawHint(context,1280,800,now+329);
 assert.ok(!strokeColors.includes('#f2e8d0'));
 strokeColors.length=0;
 m.drawHint(context,1280,800,now+330);
 assert.deepStrictEqual(strokeColors.slice(-2),['#f2e8d0','#302e28']);
}
m.screenPoint=()=>[640,400];
strokeColors.length=0;
m.drawHint(context,1280,800,now+700);
assert.ok(!strokeColors.includes('#f2e8d0'));
m.reveal(target,false);
m.screenPoint=screenPoint;
assert.equal(m.hint,null);
ctx.matchMedia=()=>({matches:false});
m.found(target,500,25);
labels.length=0;
m.drawCelebrations(context,1280,800,now+20);
assert.ok(labels.some(([text,,,,,fill])=>text==='+25'&&fill===streakInk));
console.log('PASS: wrong guesses give no target hints, reveal pulses and delayed ink arrow, sage score accent');

const nav=el('.game-controls');
assert.equal(m.navigationHeight(),0);
nav.getBoundingClientRect=()=>({bottom:m.el.clientHeight,height:72});
assert.equal(m.navigationHeight(),72);
m.fit(false,false);
m.active=true;
let picks=0;
m.onPick=()=>picks++;
const touch=(pointerId,clientX,type)=>({pointerId,clientX,clientY:400,pointerType:'touch',type});
const zoomBefore=m.z;
listeners.pointerdown(touch(1,580,'pointerdown'));
listeners.pointerdown(touch(2,700,'pointerdown'));
listeners.pointermove(touch(2,760,'pointermove'));
assert.ok(m.z>zoomBefore);
const zoomed=m.z;
listeners.pointermove(touch(2,720,'pointermove'));
assert.ok(m.z<zoomed);
listeners.pointerup(touch(2,720,'pointerup'));
listeners.pointerup(touch(1,580,'pointerup'));
assert.equal(m.pointers.size,0);
assert.equal(picks,0);
el('#reset').onclick();
assert.equal(m.motion.to.z,zoomBefore);
console.log('PASS: raised mobile bar inset, pinch zoom and map reset');
