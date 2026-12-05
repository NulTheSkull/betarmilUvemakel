'use strict';
const $=id=>document.getElementById(id);
const LEVELS=[['easy',"שלום כיתה א'",50000],['big','יש אותי',20000],['medium','חברים בכל חור',5000],['hard','חנון גיאוגרפיה',100]];
const COUNTS={easy:[10,20,30],big:[10,25,50,75],medium:[25,50,75,100],hard:[25,50,100,250],guide:[10,25,50,75],settler:[25,50,75,100]};
let settings={difficulty:'easy',settler:false,guide:false,spectator:false,relaxed:false,sameSize:false,sound:true,music:true,showClock:true,counts:{},...Store.get('settings',{})};
// Migrate settings saved when guide was a normal level.
if(settings.difficulty==='guide'){settings.difficulty='easy';settings.guide=!settings.settler}
if(settings.settler)settings.guide=false;
if(!LEVELS.some(x=>x[0]===settings.difficulty))settings.difficulty='easy';
let game=null,feedbackTimer,questionPointer=false,draftCounts={};
const map=new AtlasMap(pick);
map.getTarget=()=>game&&!game.done&&!game.locked?game.pool[game.index]:null;
map.onInspect=place=>{play('click');showOverview(place)};map.onReset=()=>play("zoomOut");
function levelName(s=settings){return s.settler?'מצב מתנחל':s.guide?'מצב מורה לשל"ח':LEVELS.find(x=>x[0]===s.difficulty)?.[1]||LEVELS[0][1]}
function levelNameForRecord(record){const id=Journal.modeId(record.modeId||record.mode);return id==='guide'||id==='settler'||LEVELS.some(x=>x[0]===id)?levelName({difficulty:id,guide:id==='guide',settler:id==='settler'}):record.mode}
function pool(s){const level=LEVELS.find(x=>x[0]===s.difficulty)||LEVELS[0];return SETTLEMENTS.filter(p=>{if(s.settler)return p.region==='territories'&&p.type!=='אתר היסטורי';if(s.guide)return p.type==='אתר היסטורי';if(p.region!=='israel'||p.type==='אתר היסטורי')return false;if(p.type==='קיבוץ')return level[0]==='hard'&&p.iconic;return p.population>level[2]}).map(p=>({...p,found:false}))}
function modeKey(s){return s.settler?'settler':s.guide?'guide':s.difficulty}
function countOptions(s){const n=pool(s).length;return [...(COUNTS[modeKey(s)]||[]).filter(x=>x<n),'all']}
function countChoice(s){const options=countOptions(s),v=s.counts?.[modeKey(s)];return options.includes(v)?v:'all'}
function sessionCount(s){const v=countChoice(s);return v==='all'?pool(s).length:v}
function samplePool(s){return shuffled(pool(s)).slice(0,sessionCount(s))}
function unit(s){return !s.settler&&s.guide?'אתרים היסטוריים':'יישובים'}
function draftSettings(){return {...settings,difficulty:document.querySelector('[name=difficulty]:checked')?.value||settings.difficulty,settler:$('settler').checked,guide:$('guide').checked,spectator:$('spectator').checked,counts:draftCounts}}
function renderCount(){const s=draftSettings(),key=modeKey(s),opts=countOptions(s),chosen=countChoice(s),n=pool(s).length;const box=$('countPicker');box.hidden=s.spectator;const host=$('countHost-'+key);if(box.parentNode!==host)host.append(box);const slider=$('countRange');slider.min=0;slider.max=opts.length-1;slider.step=1;slider.value=opts.indexOf(chosen);slider.disabled=opts.length<2;slider.setAttribute('aria-valuetext',chosen==='all'?`הכל (${n} ${unit(s)})`:`${chosen} ${unit(s)}`);$('countLabels').replaceChildren();for(let i=0;i<opts.length;i++){const v=opts[i],btn=document.createElement('button');btn.type='button';btn.className='count-stop';btn.style.left=(opts.length===1?50:100*(1-i/(opts.length-1)))+'%';btn.textContent=v==='all'?`הכל (${n})`:String(v);btn.setAttribute('aria-label',v==='all'?`הכל (${n} ${unit(s)})`:`${v} ${unit(s)}`);btn.setAttribute('aria-pressed',String(v===chosen));btn.onclick=()=>{draftCounts[key]=v;renderCount()};$('countLabels').append(btn)}$('countUnit').textContent=unit(s);slider.oninput=()=>{draftCounts[key]=opts[Number(slider.value)];renderCount()}}
function shuffled(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function fmt(ms){let sec=Math.floor(Math.max(0,ms)/1000);return `${String(Math.floor(sec/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}`}
function play(kind){AtlasAudio.play(kind,settings.sound)}
function persist(){Store.set('settings',settings)}
function syncSettings(){document.querySelectorAll('[name=difficulty]').forEach(el=>{el.checked=el.value===settings.difficulty;el.disabled=settings.settler||settings.guide});$('settler').checked=settings.settler;$('guide').checked=settings.guide;$('spectator').checked=settings.spectator;$('relaxed').checked=settings.relaxed;$('sameSize').checked=settings.sameSize;$('showClock').checked=settings.showClock;draftCounts={...(settings.counts||{})};renderCount();syncSound()}
function syncSound(){for(const [id,key,label] of [['sound','sound','צלילים'],['music','music','מוזיקה']]){const el=$(id);el.setAttribute('aria-pressed',String(!settings[key]));el.setAttribute('aria-label',(settings[key]?'השתקת ':'הפעלת ')+label)}AtlasAudio.setMusic?.(settings.music);AtlasAudio.setEffects?.(settings.sound)}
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
  const fold=mobile
   ?['perspective(600px) rotateX(-25deg)','perspective(600px) translateY(-12px) rotateX(-86deg)']
   :['perspective(600px) rotateY(25deg)','perspective(600px) translateX(18px) rotateY(86deg)'];
  el.animate([
   {opacity:1,transform:'none'},
   {opacity:.9,transform:fold[0],offset:.42},
   {opacity:0,transform:fold[1]}
  ],{duration:320,easing:'cubic-bezier(.4,0,.72,1)'}).finished.then(hide,hide);
 },3700);
}
function showFeedback(text){clearTimeout(feedbackTimer);$('feedback').textContent=text;$('feedback').hidden=false;feedbackTimer=setTimeout(()=>$('feedback').hidden=true,1700)}
function updateClockVisibility(){$('timeStat').hidden=!settings.showClock||settings.relaxed||settings.spectator}
function preview(animate=false){game=null;map.active=false;const p=settings.spectator?pool(settings):samplePool(settings);map.fit(settings.settler,settings.guide,animate);map.points(p,settings.sameSize,settings.spectator);$('stats').hidden=settings.spectator;$('progress').textContent=`0/${p.length}`;$('timer').textContent='00:00';updateClockVisibility();$('startMode').textContent=levelName()+(settings.relaxed?' · למידה רגועה':'');$('startPanel').hidden=settings.spectator;$('retireJourney').hidden=true;$('question').hidden=true;$('cursorQuestion').hidden=true;$('feedback').hidden=true}
function start(){if(settings.spectator)return;$('stats').hidden=false;const p=samplePool(settings);if(!p.length){showFeedback('אין מיקומים בדרגה הזאת.');return}game={pool:p,index:0,wrong:[],mistakes:0,first:0,streak:0,longestStreak:0,discoveries:new Set(),buckets:[0,0,0,0],points:0,hard:[],revealed:0,elapsed:0,clock:settings.relaxed?null:performance.now(),locked:false,done:false,mode:{...settings}};map.fit(settings.settler,settings.guide);map.points(p,settings.sameSize);map.active=true;$('startPanel').hidden=true;$('retireJourney').hidden=!game.mode.relaxed;updateClockVisibility();$('timer').textContent='00:00';next()}
function elapsed(){return game&&game.clock!==null?game.elapsed+performance.now()-game.clock:game?.elapsed||0}
function pause(){if(game&&game.clock!==null){game.elapsed=elapsed();game.clock=null}}
function resume(){if(game&&!game.done&&!game.locked&&!game.mode.relaxed&&game.clock===null)game.clock=performance.now()}
function next(){if(!game||game.done)return;if(game.index===game.pool.length){finish();return}game.wrong=[];game.locked=false;map.active=true;const s=game.pool[game.index];$('question').textContent=s.name;$('question').hidden=false;$('cursorQuestion').textContent=s.name;$('progress').textContent=`${game.index}/${game.pool.length}`;if(questionPointer&&!matchMedia('(pointer:coarse)').matches)$('cursorQuestion').hidden=false}
function km(a,b){const rad=Math.PI/180,dlat=(b.lat-a.lat)*rad,dlon=(b.lon-a.lon)*rad;const q=Math.sin(dlat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dlon/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.min(1,q)))}
function pick(s){if(!game||game.done||game.locked||s.found)return;const target=game.pool[game.index];if(game.wrong.length>=3&&s.id!==target.id)return;play("click");if(s.id!==target.id){game.mistakes++;game.streak=0;game.wrong.push(km(s,target));map.wrong(s);if(game.wrong.length===3){game.revealed++;map.reveal(target);showFeedback('הנקודה הנכונה מהבהבת. לחצו עליה כדי להמשיך.')}else showFeedback('לא כאן. נסו שוב.');return}const n=game.wrong.length;game.buckets[Math.min(3,n)]++;if(n===0){game.first++;game.streak++;game.longestStreak=Math.max(game.longestStreak,game.streak)}else game.hard.push({name:target.name,attempts:n,km:Math.round(Math.max(...game.wrong))});const factor=[1,.65,.3,0][Math.min(n,3)],distanceFactor=n?1-.65*(1-Math.exp(-Math.max(...game.wrong)/35)):1;game.points+=100*factor*distanceFactor;s.found=true;const duration=AtlasAudio.write?.(s.name,settings.sound)||0;map.found(s,duration);notifyJournal(Journal.answer(s,n,game.streak,game.discoveries));game.index++;if(game.index===game.pool.length)$('retireJourney').hidden=true;$('progress').textContent=`${game.index}/${game.pool.length}`;if(game.mode.relaxed||game.index===game.pool.length){game.locked=true;map.active=false;const current=game;const go=()=>{if(game!==current||game.done)return;if(game.mode.relaxed)showFact(s);else finish()};if(!game.mode.relaxed)pause();if(duration>0&&map.canvas&&!matchMedia('(prefers-reduced-motion: reduce)').matches)setTimeout(go,duration);else go()}else next()}
function showFact(s){
 $('retireFact').hidden=!canRetire();
 $('factName').textContent=s.name;
 $('factMeta').textContent=s.type==='אתר היסטורי'?s.type:`${s.type} · ${s.founded?'שנת התיישבות יהודית לפי הלמ״ס: '+s.founded:s.foundedStatus==='ותיק'?'יישוב ותיק; לא צוינה שנה':'שנת הקמה: לא נקבעה במאגר'}`;
 const site=s.type==='אתר היסטורי';$('factHeading').textContent=site?'על המקום':'הידעתם?';
 const facts=site?[window.ATLAS_LEARNING?.sites?.[s.id]].filter(Boolean):(window.ATLAS_FACTS?.[s.id]?.length>=2?window.ATLAS_FACTS[s.id]:[...(window.ATLAS_FACTS?.[s.id]||[]),...(window.ATLAS_LEARNING?.facts?.[s.id]||[])]);
 const prev=Store.get('lastVerifiedFacts',{});let options=facts.map((_,i)=>i).filter(i=>i!==prev[s.id]);if(!options.length)options=facts.map((_,i)=>i);
 const i=options[Math.floor(Math.random()*options.length)],fact=facts[i];
 $('factText').textContent=fact?.text||'טרם נוספה עובדה ממקור מאומת על המקום.';
 $('factSource').hidden=!fact;const link=$('factSourceLink');link.textContent=fact?(fact.kind==='draft'?fact.source:'מקור: '+fact.source):'';if(fact)link.href=fact.url;
 if(fact){prev[s.id]=i;Store.set('lastVerifiedFacts',prev)}showDialog('factDialog');
}
function canRetire(){
 return !!game?.mode.relaxed&&!game.done&&game.index<game.pool.length;
}
function retire(){
 if(!canRetire())return;
 if($('factDialog').open)closeDialog('factDialog',finish);
 else finish();
}
function finish(){
 if(!game||game.done)return;
 const g=game,early=g.index<g.pool.length;
 if(early&&!g.mode.relaxed)return;
 pause();
 g.done=true;
 map.active=false;
 if(early)map.reveal(g.pool[g.index],false);
 $('startPanel').hidden=false;
 $('retireJourney').hidden=true;
 $('feedback').hidden=true;
 $('cursorQuestion').hidden=true;
 $('question').hidden=true;
 $('resultsTitle').textContent=early?'סיכום המסע עד כה':'תם המסע';

 const accuracy=g.points/g.pool.length;
 const threshold=g.pool.length*12*1000;
 const timeBonus=g.mode.relaxed?0:5*Math.max(0,Math.min(1,(threshold*3-g.elapsed)/(threshold*2)));
 const score=g.mode.relaxed?null:Math.min(g.mistakes?99:100,Math.floor(accuracy*.95+timeBonus+1e-8));
 $('resultTotals').hidden=g.mode.relaxed;
 $('score').textContent=score===null?'':score+'%';
 $('elapsed').textContent=g.mode.relaxed?'':fmt(g.elapsed);
 renderResults(g,accuracy,timeBonus);
 setDetails($('detailToggle'),early);

 let outcome;
 if(!early){
  const record={date:new Date().toISOString(),mode:levelName(g.mode),modeId:modeKey(g.mode),relaxed:g.mode.relaxed,score,time:g.mode.relaxed?null:g.elapsed,count:g.pool.length,unit:unit(g.mode)};
  outcome=Journal.finish(record,g.longestStreak);
  Store.add(record);
 }
 renderJourneyXp(outcome);
 $('recordStamp').hidden=!outcome?.best;
 play('finish');
 showDialog('resultsDialog');
 notifyJournal(outcome);
 if(outcome?.best)notifyAchievement({name:'שיא אישי חדש!',desc:'שיפור השיא בדרגה ובאורך המסע הזה',icon:'◎'});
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
 'דיוק משוקלל':'ממוצע ניקוד המקומות: 100 בניסיון ראשון, עד 65 בשני, עד 30 בשלישי ו-0 לאחר חשיפה. מרחק הטעות הגדולה ביותר מפחית עוד את הניקוד. הציון הסופי הוא 95% מהדיוק המשוקלל ועוד בונוס זמן, בעיגול מטה; אם הייתה טעות, הציון המרבי הוא 99%.'
};
function showOverview(s){
 if(!settings.spectator)return;
 $('overviewName').textContent=s.name;
 const list=$('overviewFields');list.replaceChildren();
 const pairs=[['סוג המקום',s.type],['רשות מקומית',s.municipal],['מחוז',s.district],['אוכלוסייה',Number.isFinite(s.population)?s.population.toLocaleString('he-IL')+(s.year?' ('+s.year+')':''):s.type==='אתר היסטורי'?null:'אין נתון מאומת'],['שנת התיישבות יהודית לפי הלמ״ס',s.founded],['שם במקור',s.sourceName],['מקור נתונים',s.source]];
 for(const [k,v] of pairs){if(v==null||v==='')continue;const d=document.createElement('div'),a=document.createElement('dt'),b=document.createElement('dd');a.textContent=k;b.textContent=String(v);d.append(a,b);list.append(d)}
 const facts=$('overviewFacts');facts.replaceChildren();const overview=window.ATLAS_OVERVIEWS?.[s.id]||window.ATLAS_LEARNING?.sites?.[s.id]||window.ATLAS_LEARNING?.overviews?.[s.id];const p=document.createElement('p');
 if(overview){p.textContent=overview.text;const link=document.createElement('a');link.textContent=overview.kind==='draft'?overview.source:'מקור: '+overview.source;link.href=overview.url;link.target='_blank';link.rel='noopener noreferrer';facts.append(p,link)}else{const clauses=[];if(s.type==='אתר היסטורי')clauses.push(`${s.name} הוא אתר היסטורי במאגר האתרים של המשחק.`);else{clauses.push(`${s.name} — ${s.type||'יישוב'}${s.district?' במחוז '+s.district:''}.`);if(Number.isFinite(s.population))clauses.push(`ביישוב ${s.population.toLocaleString('he-IL')} תושבים לפי נתוני ${s.year||'המאגר'}.`);if(s.founded)clauses.push(`שנת ההתיישבות היהודית הרשומה בלמ״ס היא ${s.founded}.`);if(!s.district&&s.region==='territories')clauses.push('המקום נכלל במאגר היישובים של הגדה המערבית ורצועת עזה.')}p.textContent=clauses.join(' ');facts.append(p)}$('overviewMissing').hidden=true;
 showDialog('overviewDialog');
}
function renderResults(g,accuracy,timeBonus){
 const details=$('resultDetails');details.replaceChildren();const grid=document.createElement('div');grid.className='summary-grid';
 const pairs=[['דרגה',levelName(g.mode)],[unit(g.mode)+' שנמצאו',g.index],['טעויות',g.mistakes],['נקודות שנחשפו',g.revealed]];
 if(!g.mode.relaxed)pairs.push(['דיוק משוקלל',accuracy.toFixed(1)+'%'],['בונוס זמן',timeBonus.toFixed(1)+' / 5']);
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
$('settings').onclick=()=>{pause();syncSettings();$('settingsNotice').hidden=!game||game.done;showDialog('settingsDialog')};function specialChange(id,other){if($(id).checked)$(other).checked=false;document.querySelectorAll('[name=difficulty]').forEach(e=>e.disabled=$('settler').checked||$('guide').checked);renderCount()}
$('settler').onchange=()=>specialChange('settler','guide');$('guide').onchange=()=>specialChange('guide','settler');$('spectator').onchange=renderCount;$('showClock').onchange=()=>{settings.showClock=$('showClock').checked;persist();updateClockVisibility()};
$('apply').onclick=()=>{const nextSettings={...draftSettings(),counts:{...draftCounts},relaxed:$('relaxed').checked,sameSize:$('sameSize').checked,showClock:$('showClock').checked};const reset=['difficulty','settler','guide','spectator','relaxed'].some(k=>settings[k]!==nextSettings[k])||countChoice(settings)!==countChoice(nextSettings);settings=nextSettings;persist();closeDialog('settingsDialog',()=>{if(reset||!game||game.done){preview(reset);if(reset)play('zoomOut')}else{map.updateSizes(settings.sameSize);updateClockVisibility()}})};
$('start').onclick=start;$('retireJourney').onclick=retire;$('retireFact').onclick=retire;$('continue').onclick=()=>closeDialog('factDialog',next);$('factDialog').addEventListener('cancel',e=>e.preventDefault());$('sound').onclick=()=>{settings.sound=!settings.sound;persist();syncSound()};$('music').onclick=()=>{settings.music=!settings.music;persist();syncSound()};$('history').onclick=showHistory;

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
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>closeDialog(b.dataset.close));['settingsDialog','historyDialog'].forEach(id=>$(id).addEventListener('close',resume));
// A tooltip is placed inside the open dialog (top-layer safe) and is keyboard/touch accessible.
const tip=$('tooltip');function hideTip(){tip.hidden=true}
function bindTip(b){function show(){const dlg=b.closest('dialog');dlg.append(tip);tip.textContent=b.dataset.tip;tip.hidden=false;const r=b.getBoundingClientRect(),tr=tip.getBoundingClientRect();tip.style.left=Math.max(8,Math.min(innerWidth-tr.width-8,r.left-tr.width/2))+'px';tip.style.top=Math.min(innerHeight-tr.height-8,r.bottom+7)+'px'}b.addEventListener('mouseenter',show);b.addEventListener('mouseleave',hideTip);}
document.querySelectorAll('[data-tip]').forEach(bindTip);['settingsDialog','resultsDialog'].forEach(id=>$(id).addEventListener('close',hideTip));
$('info').onclick=()=>{pause();showDialog('infoDialog')};
$('infoDialog').addEventListener('close',()=>{Store.set('welcomeSeen',true);resume()});$('welcomeGo').onclick=()=>closeDialog('infoDialog',()=>{if(!settings.spectator&&(!game||game.done))start()});
 let forwardedInput=null;
 document.addEventListener('click',e=>{
  if(forwardedInput===e.target){forwardedInput=null;return}
  forwardedInput=null;
  const target=e.target;
  const control=target?.closest?.('button,input,select,summary,a[href]');
  if(control){if(!control.disabled&&control.getAttribute('aria-disabled')!=='true')play('click');return}
  if(target?.closest?.('[data-tip]'))return;
  const labelControl=target?.closest?.('label')?.control;
  if(!labelControl||labelControl.disabled)return;
  forwardedInput=labelControl;
  setTimeout(()=>{forwardedInput=null},0);
  play('click');
 },true);
 document.querySelectorAll('dialog').forEach(el=>{if(el.id==='factDialog')return;el.addEventListener('cancel',e=>{e.preventDefault();closeDialog(el.id)})});

map.el.addEventListener('pointermove',e=>{questionPointer=e.pointerType==='mouse';if(!game||game.done||game.locked||!questionPointer||map.pointers.size){$('cursorQuestion').hidden=true;return}const label=$('cursorQuestion');label.hidden=false;label.style.left=Math.max(5,Math.min(innerWidth-label.offsetWidth-5,e.clientX+17))+'px';label.style.top=Math.max(5,Math.min(innerHeight-label.offsetHeight-5,e.clientY+19))+'px'});map.el.addEventListener('pointerleave',()=>{questionPointer=false;$('cursorQuestion').hidden=true});
setInterval(()=>{if(game&&!game.done&&!game.mode.relaxed)$('timer').textContent=fmt(elapsed())},200);document.addEventListener('visibilitychange',()=>{if(document.hidden){pause()}else if(!document.querySelector('dialog[open]'))resume()});syncSettings();preview();if(!Store.get("welcomeSeen",false))showDialog("infoDialog");
