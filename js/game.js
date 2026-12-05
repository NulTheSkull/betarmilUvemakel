'use strict';
const $=id=>document.getElementById(id);
const LEVELS=[['easy',"שלום כיתה א'",50000],['big','עורך דיווחי תנועה',20000],['medium','מדריך טיולים',5000],['hard','חנון גיאוגרפיה',100]];
const INTRO_CITY_COUNT=10;
const COUNTS={easy:[INTRO_CITY_COUNT,20,30],big:[10,25,50,75],medium:[25,50,75,100],hard:[25,50,100,250],guide:[10,25,50,75],settler:[25,50,75,100]};
let settings={difficulty:'easy',settler:false,guide:false,spectator:false,relaxed:false,sameSize:false,sound:true,music:true,showClock:true,counts:{},...Store.get('settings',{})};
delete settings.hintRipples;
// Migrate settings saved when guide was a normal level.
if(settings.difficulty==='guide'){settings.difficulty='easy';settings.guide=!settings.settler}
if(settings.settler)settings.guide=false;
if(!LEVELS.some(x=>x[0]===settings.difficulty))settings.difficulty='easy';
const savedJournal=Store.get('journal',null);
let journeyStarted=Store.get('journeyStarted',false)||Store.get('records',[]).length>0||
 !!savedJournal?.sessions||Object.keys(savedJournal?.seen??{}).length>0;
let game=null,feedbackTimer,questionPointer=false,draftCounts={},draftAudio={},pendingAnswer;
const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const map=new AtlasMap(pick);
map.getTarget=()=>game&&!game.done&&!game.locked?game.pool[game.index]:null;
map.onInspect=place=>{play('click');showOverview(place)};map.onReset=()=>play("zoomOut");
function levelName(s=settings){return s.settler?'מצב מתנחל':s.guide?'מצב מורה לשל"ח':LEVELS.find(x=>x[0]===s.difficulty)?.[1]||LEVELS[0][1]}
function levelNameForRecord(record){const id=Journal.modeId(record.modeId||record.mode);return id==='guide'||id==='settler'||LEVELS.some(x=>x[0]===id)?levelName({difficulty:id,guide:id==='guide',settler:id==='settler'}):record.mode}
function pool(settings){
 const [level,,minimum]=LEVELS.find(item=>item[0]===settings.difficulty)||LEVELS[0];
 return SETTLEMENTS.filter(place=>{
  const historic=place.type==='אתר היסטורי';
  if(settings.settler)return place.region==='territories'&&!historic;
  if(settings.guide)return historic;
  if(historic)return false;
  if(place.region==='territories')return (place.regularJourney||!!place.cbsCode&&place.population>5000)&&place.population>minimum;
  if(place.region!=='israel')return false;
  if(place.type==='קיבוץ')return level==='hard'&&place.iconic;
  return place.population>minimum;
 }).map(place=>({...place,found:false}));
}
function modeKey(s){return s.settler?'settler':s.guide?'guide':s.difficulty}
function countOptions(s){const n=pool(s).length;return [...(COUNTS[modeKey(s)]||[]).filter(x=>x<n),'all']}
function isIntroJourney(s){
 return !journeyStarted&&!Store.get('journeyStarted',false)&&modeKey(s)==='easy'&&!s.relaxed&&!s.spectator&&s.counts?.easy===undefined;
}
function countChoice(s){
 const options=countOptions(s),value=s.counts?.[modeKey(s)];
 if(options.includes(value))return value;
 return isIntroJourney(s)?INTRO_CITY_COUNT:'all';
}
function sessionCount(s){const v=countChoice(s);return v==='all'?pool(s).length:v}
function samplePool(s){
 const places=pool(s);
 if(isIntroJourney(s)){
  const cities=places.filter(place=>place.region==='israel'&&place.type==='עיר');
  cities.sort((a,b)=>b.population-a.population);
  return shuffled(cities.slice(0,INTRO_CITY_COUNT));
 }
 return shuffled(places).slice(0,sessionCount(s));
}
function unit(s){return !s.settler&&s.guide?'אתרים היסטוריים':'יישובים'}
function journeyDraft(){
 return {...settings,difficulty:document.querySelector('[name=difficulty]:checked')?.value||settings.difficulty,
  settler:$('settler').checked,guide:$('guide').checked,spectator:$('spectator').checked,
  relaxed:$('relaxed').checked,counts:{...draftCounts}};
}
function renderCount(){
 const draft=journeyDraft(),key=modeKey(draft),options=countOptions(draft),chosen=countChoice(draft);
 const total=pool(draft).length,placeUnit=unit(draft);
 const box=$('countPicker'),host=$('countHost-'+key),slider=$('countRange'),labels=$('countLabels');
 box.hidden=draft.spectator;
 if(box.parentNode!==host)host.append(box);
 slider.min=0;
 slider.max=options.length-1;
 slider.step=1;
 slider.value=options.indexOf(chosen);
 slider.disabled=options.length<2;
 const describe=value=>value==='all'?`הכל (${total} ${placeUnit})`:`${value} ${placeUnit}`;
 slider.setAttribute('aria-valuetext',describe(chosen));
 labels.replaceChildren();
 for(const [i,value] of options.entries()){
  const button=document.createElement('button');
  button.type='button';
  button.className='count-stop';
  button.style.left=(options.length===1?50:100*(1-i/(options.length-1)))+'%';
  button.textContent=value==='all'?`הכל (${total})`:String(value);
  button.setAttribute('aria-label',describe(value));
  button.setAttribute('aria-pressed',String(value===chosen));
  button.onclick=()=>{if(value!==chosen){draftCounts[key]=value;renderCount()}};
  labels.append(button);
 }
 $('countUnit').textContent=placeUnit;
 slider.oninput=()=>{
  const value=options[Number(slider.value)];
  if(value===chosen)return;
  play('click');
  draftCounts[key]=value;
  renderCount();
 };
}
function shuffled(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function fmt(ms){let sec=Math.floor(Math.max(0,ms)/1000);return `${String(Math.floor(sec/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}`}
function play(kind){AtlasAudio.play(kind,settings.sound)}
function persist(){Store.set('settings',settings)}
function syncJourney(){
 document.querySelectorAll('[name=difficulty]').forEach(el=>{
  el.checked=el.value===settings.difficulty;
  el.disabled=settings.settler||settings.guide;
 });
 for(const key of ['settler','guide','spectator','relaxed'])$(key).checked=settings[key];
 draftCounts={...settings.counts};
 renderCount();
}
function syncSettings(){
 $('sameSize').checked=settings.sameSize;
 $('showClock').checked=settings.showClock;
 $('showClock').disabled=settings.relaxed||settings.spectator;
 draftAudio={sound:settings.sound,music:settings.music};
 syncSound();
}
function syncSound(audio=settings){
 for(const [key,label] of [['sound','צלילים'],['music','מוזיקה']]){
  const el=$(key);
  el.setAttribute('aria-pressed',String(!audio[key]));
  el.setAttribute('aria-label',(audio[key]?'השתקת ':'הפעלת ')+label);
 }
 AtlasAudio.setMusic?.(audio.music);
 AtlasAudio.setEffects?.(audio.sound);
}
function showDialog(id){$('cursorQuestion').hidden=true;const el=$(id);if(el.open)return;el.showModal();play('menuOpen');if(el.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)el.animate([{opacity:0,transform:'translate(4vw,65vh) rotate(7deg) scale(.83,.22)'},{opacity:1,transform:'translate(0,0) rotate(-1deg) scale(1,1.02)',offset:.82},{opacity:1,transform:'none'}],{duration:430,easing:'cubic-bezier(.19,1,.32,1)'});moveToast()}
function closeDialog(id,after){const el=$(id);if(!el.open||el.closing)return;el.closing=true;play('menuClose');const done=()=>{el.close();el.closing=false;moveToast();after?.()};if(el.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const a=el.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translate(-3vw,65vh) rotate(-5deg) scale(.88,.18)'}],{duration:280,easing:'cubic-bezier(.55,.05,.8,.5)',fill:'forwards'});a.onfinish=()=>{a.cancel();done()};}else done()}
function moveToast(){
 const el=$('achievementToast');
 if(!el||!document.body)return;
 const host=Array.from(document.querySelectorAll('dialog[open]')).at(-1)||document.body;
 if(el.parentNode!==host)host.append(el);
 // Keep the notice anchored to the viewport even while its dialog folds.
 if(!el.hidden&&el.showPopover&&!el.matches(':popover-open'))el.showPopover();
}
document.addEventListener('close',moveToast,true);
let toastQueue=[],toastBusy=false;
function notifyAchievement(a){if(!a)return;toastQueue.push(a);if(!toastBusy)showNextToast()}
function notifyJournal(outcome){
 if(!outcome)return;
 for(const achievement of outcome.achievements)notifyAchievement(achievement);
 if(outcome.levelUp){
  const {from,to}=outcome.levelUp;
  notifyAchievement({name:`עליתם לרמה ${to}!`,desc:to-from>1?`קפצתם ${to-from} רמות`:'התקדמתם רמה אחת',icon:'↑'});
 }
}
function showNextToast(){
 const a=toastQueue.shift(),el=$('achievementToast');
 if(!a){toastBusy=false;return}
 toastBusy=true;
 const icon=document.createElement('span'),text=document.createElement('div');
 const title=document.createElement('strong'),desc=document.createElement('small');
 icon.className='achievement-icon';
 icon.textContent=a.icon;
 title.textContent=a.name;
 desc.textContent=a.desc;
 text.append(title,desc);
 el.replaceChildren();
 el.append(icon,text);
 el.hidden=false;
 moveToast();
 if(el.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const mobile=matchMedia('(max-width: 640px)').matches;
  const frames=mobile?[
   {opacity:0,transform:'translateY(calc(-100% - var(--mobile-toast-top, 4px) - 4px))'},
   {opacity:1,transform:'none'}
  ]:[
   {opacity:0,transform:'translate(calc(100% + 48px), -14px) perspective(620px) rotate(-7deg) rotateY(-48deg) scaleY(.6)'},
   {opacity:1,transform:'translate(-3px, 2px) perspective(620px) rotate(1deg) rotateY(4deg) scaleY(1.02)',offset:.8},
   {opacity:1,transform:'none'}
  ];
  el.animate(frames,{duration:mobile?340:480,easing:'cubic-bezier(.2,.8,.3,1)'});
 }
 play('achievement');
 setTimeout(()=>{
  const hide=()=>{
   if(el.hidePopover&&el.matches(':popover-open'))el.hidePopover();
   el.hidden=true;
   showNextToast();
  };
  if(!el.animate||matchMedia('(prefers-reduced-motion: reduce)').matches){hide();return}
  const mobile=matchMedia('(max-width: 640px)').matches;
  const exit=mobile?'translateY(calc(-100% - var(--mobile-toast-top, 4px) - 4px))':'translateX(calc(100% + 48px))';
  el.animate([
   {transform:'none'},
   {transform:exit}
  ],{duration:320,easing:'cubic-bezier(.4,0,.72,1)'}).finished.then(hide,hide);
 },3700);
}
function showFeedback(text){clearTimeout(feedbackTimer);$('feedback').textContent=text;$('feedback').hidden=false;feedbackTimer=setTimeout(()=>$('feedback').hidden=true,1700)}
function updateClockVisibility(){$('timeStat').hidden=!settings.showClock||settings.relaxed||settings.spectator}
function updateJourneyControls(){
 const journeyName=levelName()+(settings.relaxed?' · למידה רגועה':'');
 $('startModeName').textContent=journeyName;
 $('startMode').title=journeyName;
 $('startMode').disabled=activeJourney();
 const start=$('start');
 start.hidden=settings.spectator||activeJourney();
 if(!start.hidden){
  const placeUnit=isIntroJourney(settings)?'ערים':unit(settings);
  $('startDetails').textContent=`(${journeyName} · ${sessionCount(settings)} ${placeUnit})`;
 }
 $('spectatorBadge').hidden=!settings.spectator;
 $('retireJourney').hidden=!canRetire();
}
function preview({recenter=false,animate=false}={}){
 game=null;map.active=false;
 pendingAnswer=null;
 const places=settings.spectator?pool(settings):samplePool(settings);
 if(recenter)map.fit(settings.settler,settings.guide,animate);
 map.points(places,settings.sameSize,settings.spectator);
 $('stats').hidden=settings.spectator;
 $('progress').textContent='0/'+places.length;
 $('timer').textContent='00:00';
 updateClockVisibility();
 updateJourneyControls();
 renderStreak();
 $('question').hidden=true;
 $('cursorQuestion').hidden=true;
 $('feedback').hidden=true;
}
function start(){
 if(settings.spectator||activeJourney())return;
 $('stats').hidden=false;
 const places=samplePool(settings);
 if(!places.length){showFeedback('אין מיקומים בדרגה הזאת.');return}
 if(!journeyStarted){
  journeyStarted=true;
  Store.set('journeyStarted',true);
 }
 game={pool:places,index:0,wrong:[],mistakes:0,first:0,streak:0,longestStreak:0,
  discoveries:new Set(),buckets:[0,0,0,0],points:0,streakPoints:0,hard:[],revealed:0,
  elapsed:0,clock:settings.relaxed?null:performance.now(),locked:false,done:false,mode:{...settings}};
 map.points(places,settings.sameSize);
 updateJourneyControls();
 renderStreak();
 updateClockVisibility();
 $('timer').textContent='00:00';
 next();
}
function elapsed(){return game&&game.clock!==null?game.elapsed+performance.now()-game.clock:game?.elapsed||0}
function pause(){if(game&&game.clock!==null){game.elapsed=elapsed();game.clock=null}}
function resume(){if(!document.querySelector('dialog[open]')&&game&&!game.done&&!game.locked&&!game.mode.relaxed&&game.clock===null)game.clock=performance.now()}
function next(){if(!game||game.done)return;if(game.index===game.pool.length){finish();return}game.wrong=[];game.locked=false;map.active=true;const s=game.pool[game.index];$('question').textContent=s.name;$('question').hidden=false;$('cursorQuestion').textContent=s.name;$('progress').textContent=`${game.index}/${game.pool.length}`;if(questionPointer&&!matchMedia('(pointer:coarse)').matches)$('cursorQuestion').hidden=false}
function km(a,b){const rad=Math.PI/180,dlat=(b.lat-a.lat)*rad,dlon=(b.lon-a.lon)*rad;const q=Math.sin(dlat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dlon/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.min(1,q)))}
function streakBonus(streak){
 if(streak>=10)return 15;
 if(streak>=7)return 10;
 if(streak>=5)return 6;
 return streak>=3?3:0;
}
let streakMotion;
function renderStreak(bounce=false){
 const el=$('journeyStreak'),count=game?.streak||0;
 streakMotion?.cancel();
 el.hidden=count<2||game.done||game.mode.relaxed;
 if(el.hidden)return;
 el.textContent=count+' ברצף';
 el.dataset.tier=count>=8?'3':count>=5?'2':'1';
 if(bounce&&!reducedMotion())streakMotion=el.animate?.([
  {transform:'translateY(4px) rotate(5deg) scale(.91)'},
  {transform:'translateY(-4px) rotate(-10deg) scale(1.08)',offset:.45},
  {transform:'rotate(-5deg)'}
 ],{duration:300,easing:'ease-out'});
}
function pick(s){
 if(!game||game.done||game.locked||s.found)return;
 const target=game.pool[game.index];
 if(!target||game.wrong.length>=3&&s.id!==target.id)return;
 play('click');
 if(s.id!==target.id){
  game.mistakes++;
  game.streak=0;
  renderStreak();
  game.wrong.push(km(s,target));
  map.wrong(s);
  if(game.wrong.length===3){
   game.revealed++;
   map.reveal(target);
   showFeedback('הנקודה הנכונה מהבהבת. לחצו עליה כדי להמשיך.');
  }else showFeedback('לא כאן. נסו שוב.');
  return;
 }
 const attempts=game.wrong.length;
 game.buckets[Math.min(3,attempts)]++;
 if(attempts===0){
  game.first++;
  game.streak++;
  game.longestStreak=Math.max(game.longestStreak,game.streak);
  renderStreak(true);
 }else game.hard.push({name:target.name,attempts,km:Math.round(Math.max(...game.wrong))});
 const factor=[1,.65,.3,0][Math.min(attempts,3)];
 const distanceFactor=attempts?1-.65*(1-Math.exp(-Math.max(...game.wrong)/35)):1;
 const points=100*factor*distanceFactor;
 const bonus=streakBonus(game.streak);
 game.points+=points;
 game.streakPoints+=bonus;
 s.found=true;
 $('feedback').hidden=true;
 const duration=AtlasAudio.write?.(s.name,settings.sound)||0;
 map.found(s,duration,game.mode.relaxed?null:Math.round(points+bonus));
 notifyJournal(Journal.answer(s,attempts,game.streak,game.discoveries));
 game.index++;
 $('progress').textContent=game.index+'/'+game.pool.length;
 if(game.index===game.pool.length)$('retireJourney').hidden=true;
 if(game.mode.relaxed||game.index===game.pool.length){
  game.locked=true;
  map.active=false;
  if(!game.mode.relaxed)pause();
  const current=game;
  const proceed=()=>{
   if(game!==current||game.done)return;
   if(document.querySelector('dialog[open]')){pendingAnswer=proceed;return}
   pendingAnswer=null;
   if(game.mode.relaxed)showFact(s);
   else finish();
  };
  if(map.canvas&&!reducedMotion())setTimeout(proceed,Math.max(duration,720));
  else proceed();
 }else next();
}
function showFact(s){
 $('retireFact').hidden=!canRetire();
 $('factName').textContent=s.name;
 $('factMeta').textContent=s.type==='אתר היסטורי'?s.type:`${s.type} · ${s.founded?'שנת התיישבות יהודית לפי הלמ״ס: '+s.founded:s.foundedStatus==='ותיק'?'יישוב ותיק; לא צוינה שנה':'שנת הקמה: לא נקבעה במאגר'}`;
 const site=s.type==='אתר היסטורי';$('factHeading').textContent=site?'על המקום':'הידעתם?';
 const facts=site?[window.ATLAS_LEARNING?.sites?.[s.id]].filter(Boolean):(window.ATLAS_FACTS?.[s.id]?.length>=2?[...window.ATLAS_FACTS[s.id]]:[...(window.ATLAS_FACTS?.[s.id]||[]),...(window.ATLAS_LEARNING?.facts?.[s.id]||[])]);
 if(s.populationSource){
  facts.unshift({text:`במפקד האוכלוסין של 2017 נמנו ביישוב ${s.population.toLocaleString('he-IL')} תושבים.`,source:s.populationSource.label,url:s.populationSource.url});
 }
 const prev=Store.get('lastVerifiedFacts',{});let options=facts.map((_,i)=>i).filter(i=>i!==prev[s.id]);if(!options.length)options=facts.map((_,i)=>i);
 const i=options[Math.floor(Math.random()*options.length)],fact=facts[i];
 $('factText').textContent=fact?.text||'טרם נוספה עובדה ממקור מאומת על המקום.';
 $('factSource').hidden=!fact;const link=$('factSourceLink');link.textContent=fact?(fact.kind==='draft'?fact.source:'מקור: '+fact.source):'';if(fact)link.href=fact.url;
 if(fact){prev[s.id]=i;Store.set('lastVerifiedFacts',prev)}showDialog('factDialog');
}
function canRetire(){
 return activeJourney()&&game.index<game.pool.length;
}
function retire(){
 if(!canRetire())return;
 if($('factDialog').open)closeDialog('factDialog',finish);
 else finish();
}
let finishAnimation=0,finishPresentation;
function finish(){
 if(!game||game.done)return;
 const g=game,early=g.index<g.pool.length;
 pause();
 g.done=true;
 map.active=false;
 if(early)map.reveal(g.pool[g.index],false);
 updateJourneyControls();
 renderStreak();
 $('feedback').hidden=true;
 $('cursorQuestion').hidden=true;
 $('question').hidden=true;
 $('resultsTitle').textContent=early?'סיכום המסע עד כה':'תם המסע!';

 const accuracy=g.points/g.pool.length;
 const streakPoints=g.streakPoints/g.pool.length;
 const threshold=g.pool.length*12*1000;
 const timeBonus=g.mode.relaxed?0:5*Math.max(0,Math.min(1,(threshold*3-g.elapsed)/(threshold*2)));
 const score=early||g.mode.relaxed?null:Math.min(g.mistakes?99:100,Math.floor(accuracy*.95+timeBonus+streakPoints+1e-8));
 $('resultTotals').hidden=score===null;
 $('elapsed').textContent=score===null?'':fmt(g.elapsed);
 $('longestStreak').textContent=score===null?'':String(g.longestStreak);
 renderResults(g,accuracy,timeBonus,streakPoints,score!==null);
 setDetails($('detailToggle'),early);

 let outcome;
 if(!early){
  const record={date:new Date().toISOString(),mode:levelName(g.mode),modeId:modeKey(g.mode),relaxed:g.mode.relaxed,score,time:g.mode.relaxed?null:g.elapsed,count:g.pool.length,unit:unit(g.mode),longestStreak:g.longestStreak};
  outcome=Journal.finish(record,g.longestStreak);
  Store.add(record);
 }
 renderJourneyXp(outcome);
 const awards=[];
 $('recordStamp').hidden=!outcome?.best;
 $('streakStamp').hidden=!outcome?.streakBest;
 $('perfectJourney').hidden=score!==100;
 $('scoreBox').classList.toggle('perfect',score===100);
 if(score===100)awards.push($('perfectJourney'));
 if(outcome?.best)awards.push($('recordStamp'));
 if(outcome?.streakBest)awards.push($('streakStamp'));
 const list=$('resultAchievements');
 list.replaceChildren();
 for(const achievement of outcome?.achievements||[]){
  const item=document.createElement('li'),icon=document.createElement('span'),label=document.createElement('span');
  icon.className='achievement-icon';
  icon.setAttribute('aria-hidden','true');
  icon.textContent=achievement.icon;
  label.textContent=achievement.name;
  item.append(icon,label);
  list.append(item);
  awards.push(item);
 }
 if(outcome?.levelUp){
  const item=document.createElement('li');
  item.textContent='עליתם לרמה '+outcome.levelUp.to+'!';
  list.append(item);
  awards.push(item);
 }
 list.hidden=!list.children.length;
 finishPresentation={score,awards,view:{x:map.x,y:map.y,z:map.z},early};
 playFinishPresentation();
}
function settleFinishPresentation(){
 const presentation=finishPresentation;
 if(!presentation)return;
 if(finishAnimation)cancelAnimationFrame(finishAnimation);
 finishAnimation=0;
 $('resultsDialog').classList.remove('celebrating');
 $('score').textContent=presentation.score===null?'':presentation.score+'%';
 presentation.awards.forEach(el=>{delete el.dataset.pending});
 map.finishMotion?.();
}
function playFinishPresentation(){
 const presentation=finishPresentation;
 if(!presentation)return;
 if(finishAnimation)settleFinishPresentation();
 const {score,awards,early}=presentation;
 const animated=!!map.canvas&&!early&&!reducedMotion();
 if(!early)map.fit(settings.settler,settings.guide,animated);
 play('finish');
 showDialog('resultsDialog');
 if(!animated){
  settleFinishPresentation();
  if(awards.length)play('achievement');
  return;
 }
 $('resultsDialog').classList.add('celebrating');
 $('score').textContent=score===null?'':'0%';
 awards.forEach(el=>{el.dataset.pending=''});
 const start=performance.now();
 let revealed=0;
 const tick=now=>{
  const elapsed=now-start;
  if(score!==null){
   const progress=Math.min(1,Math.max(0,(elapsed-250)/850));
   $('score').textContent=Math.round(score*(1-(1-progress)**2))+'%';
  }
  const interval=Math.min(210,750/Math.max(1,awards.length-1));
  while(revealed<awards.length&&elapsed>=1120+revealed*interval){
   const item=awards[revealed++];
   delete item.dataset.pending;
   item.animate?.([
    {opacity:0,scale:'1.18',translate:'0 5px'},
    {opacity:1,scale:'1',translate:'0 0'}
   ],{duration:160,easing:'ease-out'});
   if(revealed===1)play('achievement');
  }
  if(elapsed<2000)finishAnimation=requestAnimationFrame(tick);
  else settleFinishPresentation();
 };
 finishAnimation=requestAnimationFrame(tick);
}
function renderJourneyXp(outcome){
 const xp=outcome?.xp;
 $('resultXp').hidden=!xp;
 if(!xp)return;
 $('xpEarned').textContent=(xp.base+xp.special).toLocaleString('he-IL');
 $('xpStreak').textContent=xp.streak?'+'+xp.streak.toLocaleString('he-IL'):'';
 $('xpStreak').hidden=!xp.streak;
 $('xpStreak').title=`בונוס רצף של ${xp.streakRate}%`;
 $('xpSpecial').textContent=xp.special?`כולל בונוס מצב מיוחד של 10% (+${xp.special})`:'';
 $('xpSpecial').hidden=!xp.special;
}
const RESULT_TIPS={
 'נקודות שנחשפו':'מספר המקומות שבהם טעיתם שלוש פעמים והמשחק חשף את הנקודה הנכונה. על מקום כזה לא מתקבל ניקוד.',
 'בונוס זמן':'עד 5 נקודות אחוז לציון הסופי. למשל 3.5 / 5 פירושו שקיבלתם 3.5 מתוך 5 נקודות אפשריות. עד 12 שניות בממוצע למקום מקבלים את מלוא הבונוס; מ-36 שניות ומעלה אין בונוס, וביניהן הוא יורד בהדרגה.',
 'בונוס רצף':'כל תשובה נכונה בניסיון ראשון מוסיפה נקודות לפי הרצף באותו רגע. סכום הבונוסים מתחלק במספר המקומות במסע.',
 'דיוק משוקלל':'ממוצע ניקוד המקומות: 100 בניסיון ראשון, עד 65 בשני, עד 30 בשלישי ו-0 לאחר חשיפה. מרחק הטעות הגדולה ביותר מפחית עוד את הניקוד. הציון הסופי הוא 95% מהדיוק המשוקלל ועוד בונוס זמן ובונוס רצף, בעיגול מטה. אם הייתה טעות, הציון המרבי הוא 99%.'
};
function showOverview(s){
 if(!settings.spectator)return;
 $('overviewName').textContent=s.name;
 const list=$('overviewFields');list.replaceChildren();
 const pairs=[['סוג המקום',s.type],['רשות מקומית',s.municipal],['מחוז',s.district],['אוכלוסייה',Number.isFinite(s.population)?s.population.toLocaleString('he-IL')+(s.year?' ('+s.year+')':''):s.type==='אתר היסטורי'?null:'אין נתון מאומת'],['מקור נתוני האוכלוסייה',s.populationSource?.label],['שנת התיישבות יהודית לפי הלמ״ס',s.founded],['שם במקור',s.sourceName],['מקור נתונים',s.source]];
 for(const [k,v] of pairs){if(v==null||v==='')continue;const d=document.createElement('div'),a=document.createElement('dt'),b=document.createElement('dd');a.textContent=k;b.textContent=String(v);d.append(a,b);list.append(d)}
 const facts=$('overviewFacts');facts.replaceChildren();const overview=window.ATLAS_OVERVIEWS?.[s.id]||window.ATLAS_LEARNING?.sites?.[s.id]||window.ATLAS_LEARNING?.overviews?.[s.id];const p=document.createElement('p');
 if(overview){p.textContent=overview.text;const link=document.createElement('a');link.textContent=overview.kind==='draft'?overview.source:'מקור: '+overview.source;link.href=overview.url;link.target='_blank';link.rel='noopener noreferrer';facts.append(p,link)}else{const clauses=[];if(s.type==='אתר היסטורי')clauses.push(`${s.name} הוא אתר היסטורי במאגר האתרים של המשחק.`);else{clauses.push(`${s.name} — ${s.type||'יישוב'}${s.district?' במחוז '+s.district:''}.`);if(Number.isFinite(s.population))clauses.push(`ביישוב ${s.population.toLocaleString('he-IL')} תושבים לפי נתוני ${s.year||'המאגר'}.`);if(s.founded)clauses.push(`שנת ההתיישבות היהודית הרשומה בלמ״ס היא ${s.founded}.`);if(!s.district&&s.region==='territories')clauses.push('המקום נכלל במאגר היישובים של הגדה המערבית ורצועת עזה.')}p.textContent=clauses.join(' ');facts.append(p)}$('overviewMissing').hidden=true;
 showDialog('overviewDialog');
}
function renderResults(g,accuracy,timeBonus,streakPoints,scored){
 const details=$('resultDetails');details.replaceChildren();const grid=document.createElement('div');grid.className='summary-grid';
 const pairs=[['דרגה',levelName(g.mode)],[unit(g.mode)+' שנמצאו',g.index],['טעויות',g.mistakes],['נקודות שנחשפו',g.revealed]];
 if(scored)pairs.push(['דיוק משוקלל',accuracy.toFixed(1)+'%'],['בונוס זמן',timeBonus.toFixed(1)+' / 5'],['בונוס רצף','+'+streakPoints.toFixed(1)]);
 for(const [name,value] of pairs){const item=document.createElement('div'),label=document.createElement('span'),number=document.createElement('b');label.textContent=name;if(RESULT_TIPS[name]){const help=document.createElement('span');help.className='help';help.dataset.tip=RESULT_TIPS[name];help.textContent='?';label.append(' ',help);bindTip(help)}number.textContent=String(value);item.append(label,number);grid.append(item)}details.append(grid);
 if(!g.mode.relaxed){const chart=document.createElement('section');chart.className='result-chart';const h=document.createElement('h3');h.textContent='באיזה ניסיון נמצא המקום?';chart.append(h);for(const [i,label] of ['ראשון','שני','שלישי','אחרי חשיפה'].entries()){const row=document.createElement('div'),caption=document.createElement('span'),track=document.createElement('span'),bar=document.createElement('span'),value=document.createElement('span');row.className='result-bar';caption.textContent=label;track.className='result-bar-track';bar.className='result-bar-fill';bar.style.width=(100*g.buckets[i]/g.pool.length)+'%';value.textContent=String(g.buckets[i]);track.append(bar);row.append(caption,track,value);chart.append(row)}details.append(chart)}
 if(g.hard.length){const h=document.createElement('h3');h.textContent=unit(g.mode)==='יישובים'?'יישובים מאתגרים':'אתרים מאתגרים';h.className='challenging-title';details.append(h);const list=document.createElement('div');list.className='result-hard';for(const x of [...g.hard].sort((a,b)=>b.attempts-a.attempts||b.km-a.km)){const row=document.createElement('div');row.textContent=`${x.name} — ${x.attempts} טעויות, עד ${x.km} ק״מ`;list.append(row)}details.append(list)}
}
function setDetails(button,open){
 const details=$(button.getAttribute('aria-controls'));
 button.setAttribute('aria-expanded',String(open));
 details.classList?.toggle('expanded',open);
 details.inert=!open;
}
function renderLevel({level,total,current,required}){
 $('journalLevelNumber').textContent=level.toLocaleString('he-IL');
 $('journalLevelProgress').textContent=`${current.toLocaleString('he-IL')} / ${required.toLocaleString('he-IL')}`;
 $('journalLevelTotal').textContent=total.toLocaleString('he-IL');
 $('journalLevelBar').value=Number(current*10000n/required)/100;
}
function journalTab(stamps=false){$('journalDataTab').setAttribute('aria-selected',String(!stamps));$('journalStampsTab').setAttribute('aria-selected',String(stamps));$('journalDataPanel').hidden=stamps;$('journalStampsPanel').hidden=!stamps}
$('journalDataTab').onclick=()=>journalTab(false);$('journalStampsTab').onclick=()=>journalTab(true);

const journalDialog=$('historyDialog');
let journalSwipeStart=null;
journalDialog.addEventListener('touchstart',event=>{
 journalSwipeStart=event.touches.length===1&&matchMedia('(max-width: 640px)').matches?event.touches[0]:null;
},{passive:true});
journalDialog.addEventListener('touchcancel',()=>{journalSwipeStart=null});
journalDialog.addEventListener('touchend',event=>{
 const start=journalSwipeStart;
 journalSwipeStart=null;
 if(!start||event.touches.length||!event.cancelable)return;
 const end=Array.from(event.changedTouches).find(touch=>touch.identifier===start.identifier);
 if(!end)return;
 const dx=end.clientX-start.clientX;
 const dy=end.clientY-start.clientY;
 if(Math.abs(dx)<55||Math.abs(dx)<1.5*Math.abs(dy))return;

 // The stamps tab is to the left of the data tab in the RTL layout.
 const stamps=dx>0;
 const showingStamps=!$('journalStampsPanel').hidden;
 if(stamps===showingStamps)return;
 event.preventDefault();
 journalTab(stamps);
},{passive:false});
function showHistory(){journalTab(false);const snap=Journal.snapshot(),list=$('historyList'),stats=$('journalStats'),grid=$('achievementGrid'),regions=$('journalRegions');for(const el of [list,stats,grid,regions])el.replaceChildren();renderLevel(snap.progress);for(const [label,v] of [['יישובים שזוהו',snap.settlements],['מסעות שהושלמו',snap.s.sessions],['אתרים היסטוריים שהתגלו',snap.sites],['ציון אישי ממוצע',snap.s.scored?Math.round(snap.s.scoreSum/snap.s.scored)+'%':'—']]){const d=document.createElement('div'),l=document.createElement('span'),b=document.createElement('b');l.textContent=label;b.textContent=String(v);d.append(l,b);stats.append(d)}for(const a of Journal.defs){const won=!!snap.s.unlocked[a.id];if(a.secret&&!won)continue;const d=document.createElement('div'),icon=document.createElement('span'),title=document.createElement('b'),desc=document.createElement('small'),text=document.createElement('div');d.className='achievement-card'+(won?'':' locked');icon.className='achievement-icon';icon.textContent=a.icon;title.textContent=a.name;desc.textContent=a.desc;text.append(title,desc);d.append(icon,text);grid.append(d)}for(const a of snap.regions){const row=document.createElement('div'),name=document.createElement('span'),track=document.createElement('span'),fill=document.createElement('span'),n=document.createElement('span');row.className='journal-region';name.textContent=a.name;track.className='result-bar-track';fill.className='result-bar-fill';fill.style.width=(a.total?100*a.found/a.total:0)+'%';n.textContent=a.found+'/'+a.total;track.append(fill);row.append(name,track,n);regions.append(row)}const records=Store.get('records',[]);if(!records.length)list.textContent='עדיין לא נשמרו מסעות.';for(const r of records){const d=document.createElement('div');d.className='record';d.textContent=`${new Date(r.date).toLocaleDateString('he-IL')} · ${levelNameForRecord(r)} · ${r.relaxed?'למידה רגועה':r.score+'% · '+fmt(r.time)} · ${r.count} ${r.unit||'מיקומים'}`;list.append(d)}pause();showDialog('historyDialog')}

LEVELS.forEach(([id,name])=>{const row=document.createElement('label');row.className='setting-row';const text=document.createElement('span');text.textContent=name;const input=document.createElement('input');input.type='radio';input.name='difficulty';input.value=id;input.className='square';input.onchange=renderCount;row.append(text,input);$('difficultyList').append(row);const host=document.createElement('div');host.id='countHost-'+id;$('difficultyList').append(host)});
function activeJourney(){return !!game&&!game.done}
function settingsDraft(){
 return {...draftAudio,sameSize:$('sameSize').checked,showClock:$('showClock').checked};
}
function changedSettings(next){
 return Object.keys(next).some(key=>settings[key]!==next[key]);
}
function applySettings(next){
 if(!$('settingsDialog').open||$('settingsDialog').closing)return;
 settings={...settings,...next};
 persist();
 syncSound();
 map.updateSizes(settings.sameSize);
 updateClockVisibility();
 closeDialog('settingsDialog');
}
function requestCloseSettings(){
 const dialog=$('settingsDialog');
 if(!dialog.open||dialog.closing)return;
 if(changedSettings(settingsDraft()))showDialog('settingsConfirm');
 else closeDialog('settingsDialog');
}
$('startMode').onclick=()=>{
 if(activeJourney())return;
 syncJourney();
 showDialog('journeyDialog');
};
$('applyJourney').onclick=()=>{
 const dialog=$('journeyDialog');
 if(activeJourney()||!dialog.open||dialog.closing)return;
 const next=journeyDraft();
 const recenter=modeKey(settings)!==modeKey(next);
 const refresh=recenter||settings.spectator!==next.spectator||settings.relaxed!==next.relaxed||
  (!next.spectator&&(countChoice(settings)!==countChoice(next)||isIntroJourney(settings)!==isIntroJourney(next)));
 settings=next;
 persist();
 closeDialog('journeyDialog',()=>{
  if(refresh)preview({recenter,animate:recenter});
  if(recenter)play('zoomOut');
 });
};
$('settings').onclick=()=>{
 pause();
 syncSettings();
 showDialog('settingsDialog');
};
function specialChange(id,other){
 if($(id).checked)$(other).checked=false;
 document.querySelectorAll('[name=difficulty]').forEach(el=>el.disabled=$('settler').checked||$('guide').checked);
 renderCount();
}
$('settler').onchange=()=>specialChange('settler','guide');
$('guide').onchange=()=>specialChange('guide','settler');
$('spectator').onchange=renderCount;
$('closeSettings').onclick=requestCloseSettings;
$('apply').onclick=()=>applySettings(settingsDraft());
$('saveSettingsChanges').onclick=()=>{
 const next=settingsDraft();
 closeDialog('settingsConfirm',()=>applySettings(next));
};
$('discardSettingsChanges').onclick=()=>{
 syncSound();
 closeDialog('settingsConfirm',()=>closeDialog('settingsDialog'));
};
const settingsDialog=$('settingsDialog');
let backdropPressed=false;
function outsideSettings(event){
 if(event.target!==settingsDialog)return false;
 const bounds=settingsDialog.getBoundingClientRect();
 return event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom;
}
settingsDialog.addEventListener('pointerdown',event=>{backdropPressed=outsideSettings(event)});
settingsDialog.addEventListener('click',event=>{
 if(backdropPressed&&outsideSettings(event))requestCloseSettings();
 backdropPressed=false;
});
$('start').onclick=start;
$('retireJourney').onclick=retire;
$('retireFact').onclick=retire;
$('continue').onclick=()=>closeDialog('factDialog',next);
$('factDialog').addEventListener('cancel',event=>event.preventDefault());
for(const key of ['sound','music'])$(key).onclick=()=>{
 draftAudio[key]=!draftAudio[key];
 syncSound(draftAudio);
};
$('history').onclick=showHistory;
$('resultsDialog').addEventListener('click',()=>{
 if(finishAnimation)settleFinishPresentation();
});
$('resultsDialog').addEventListener('close',()=>{
 settleFinishPresentation();
 if(finishPresentation&&!finishPresentation.early)map.restoreView?.(finishPresentation.view);
 finishPresentation=null;
});

$('discardJournal').onclick=()=>{
 $('resetError').hidden=true;
 showDialog('resetDialog');
};
$('confirmReset').onclick=()=>{
 const dialog=$('resetDialog');
 if(!dialog.open||dialog.closing)return;
 if(!Store.reset()){
  $('resetError').hidden=false;
  return;
 }
 $('confirmReset').disabled=true;
 game=null;
 window.location.reload();
};
for(const id of ['detailToggle','historyToggle']){
 const button=$(id);
 button.onclick=()=>setDetails(button,button.getAttribute('aria-expanded')!=='true');
}
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>closeDialog(b.dataset.close));['settingsDialog','historyDialog','journeyDialog'].forEach(id=>$(id).addEventListener('close',resume));
document.addEventListener('close',()=>pendingAnswer?.(),true);
// Keep the tooltip in the dialog's top layer.
const tip=$('tooltip');function hideTip(){tip.hidden=true}
function bindTip(b){function show(){const dlg=b.closest('dialog');dlg.append(tip);tip.textContent=b.dataset.tip;tip.hidden=false;const r=b.getBoundingClientRect(),tr=tip.getBoundingClientRect();tip.style.left=Math.max(8,Math.min(innerWidth-tr.width-8,r.left-tr.width/2))+'px';tip.style.top=Math.min(innerHeight-tr.height-8,r.bottom+7)+'px'}b.addEventListener('mouseenter',show);b.addEventListener('mouseleave',hideTip);}
document.querySelectorAll('[data-tip]').forEach(bindTip);['settingsDialog','journeyDialog','resultsDialog'].forEach(id=>$(id).addEventListener('close',hideTip));
$('info').onclick=()=>{pause();showDialog('infoDialog')};
$('infoDialog').addEventListener('close',()=>{Store.set('welcomeSeen',true);resume()});$('welcomeGo').onclick=()=>closeDialog('infoDialog',()=>{if(!settings.spectator&&(!game||game.done))start()});
 let forwardedInput=null;
 document.addEventListener('click',e=>{
  if(forwardedInput===e.target){forwardedInput=null;return}
  forwardedInput=null;
  const target=e.target;
  const control=target?.closest?.('button,input,select,summary,a[href]');
  if(control){if(!control.disabled&&control.id!=='countRange'&&control.getAttribute('aria-disabled')!=='true')play('click');return}
  if(target?.closest?.('[data-tip]'))return;
  const labelControl=target?.closest?.('label')?.control;
  if(!labelControl||labelControl.disabled)return;
  forwardedInput=labelControl;
  setTimeout(()=>{forwardedInput=null},0);
  play('click');
 },true);
 document.querySelectorAll('dialog').forEach(el=>{
  if(el.id==='factDialog')return;
  el.addEventListener('cancel',event=>{
   event.preventDefault();
   if(el.id==='settingsDialog')requestCloseSettings();
   else closeDialog(el.id);
  });
 });

map.el.addEventListener('pointermove',e=>{questionPointer=e.pointerType==='mouse';if(!game||game.done||game.locked||!questionPointer||map.pointers.size){$('cursorQuestion').hidden=true;return}const label=$('cursorQuestion');label.hidden=false;label.style.left=Math.max(5,Math.min(innerWidth-label.offsetWidth-5,e.clientX+17))+'px';label.style.top=Math.max(5,Math.min(innerHeight-label.offsetHeight-5,e.clientY+19))+'px'});map.el.addEventListener('pointerleave',()=>{questionPointer=false;$('cursorQuestion').hidden=true});
setInterval(()=>{if(game&&!game.done&&!game.mode.relaxed)$('timer').textContent=fmt(elapsed())},200);document.addEventListener('visibilitychange',()=>{if(document.hidden){pause()}else if(!document.querySelector('dialog[open]'))resume()});syncSettings();preview({recenter:true});if(!Store.get("welcomeSeen",false))showDialog("infoDialog");
