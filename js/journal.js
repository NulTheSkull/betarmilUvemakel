// Persistent discoveries and achievement rules. Independent of the map renderer.
window.Journal=(()=>{
 const defs=[
  {id:'first',name:'קום והתהלך',desc:'השלמת מסע ראשון',icon:'✦'},
  {id:'streak',name:'גבר (לא) הולך לאיבוד',desc:'עשר תשובות מושלמות ברצף',icon:'✧'},
  {id:'regions',name:'ממטולה עד אילת',desc:'זיהוי יישוב בכל ששת המחוזות של ישראל',icon:'☼'},
  {id:'historic',name:'מש"צ מצטיין',desc:'זיהוי כל האתרים ההיסטוריים במשחק',icon:'♜'},
  {id:'perfect',name:'סוד המזלות',desc:'ציון 100% במסע',icon:'◎'},
  {id:'hundred',name:'שבילי עפר',desc:'זיהוי מאה יישובים שונים',icon:'✥'},
  {id:'kibbutz',name:'הוא הלך בשדות',desc:'זיהוי עשרה קיבוצים שונים',icon:'❧',secret:true},
  {id:'speed',name:'אני רץ',desc:'השלמת מסע בפחות מדקה',icon:'↯'},
  {id:'even-sapir',name:'כוכב לבן, יהלום',desc:'גיליתם את אבן ספיר. אהוד בנאי יהיה גאה בכם.',icon:'◇',secret:true},
  {id:'negev',name:'עברנו את פרעה',desc:'גיליתם את כל יישובי הנגב במשחק.',icon:'☀'},
  {id:'kinneret',name:'על הכנרת בזריחה',desc:'גיליתם את כל יישובי הכנרת במשחק.',icon:'≋'},
  {id:'poets',name:'גאוות משוררות',desc:"גיליתם במסע אחד את קבוצת כנרת, מושבת כנרת ודגניה א', במרחב שבו חיו לתקופות ונקברו נעמי שמר ורחל המשוררת.",icon:'❦',secret:true},
  {id:'ten-journeys',name:'כמה פעמים ספרת עד עשר?',desc:'השלמתם עשרה מסעות רצופים של עשרה יישובים כל אחד.',icon:'Ⅹ',secret:true},
  {id:'coast',name:'אלי, אלי שלא יגמר לעולם',desc:'גיליתם את כל יישובי מישור החוף במשחק.',icon:'≈'},
  {id:'otef',name:'סתלבט בקיבוץ',desc:'גיליתם את כל יישובי העוטף במשחק.',icon:'❉'},
  {id:'back-to-kindergarten',name:'אולי חזרה לגננת בגן...',desc:"קיבלתם פחות מ־50% ב״שלום כיתה א'״.",icon:'✎'},
  {id:'tivon',name:'האביב הנצחי',desc:'גיליתם את קריית טבעון, עיר הולדתו של יוצר המשחק ואחת העיירות הקסומות בארץ.',icon:'❀',secret:true},
  {id:'petah-tikva',name:'אז לא גילית פה כלום בעצם',desc:'...״פתח תקווה״?',icon:'?',secret:true}
 ];
 const achievementXp=10;
 const xpWeights={easy:1,big:1.65,medium:2.7,hard:4,guide:4,settler:4};
 const discoveryStamps={'cbs-0783':'even-sapir','cbs-2300':'tivon','cbs-7900':'petah-tikva'};
 const poetryPlaces=['cbs-0057','cbs-0063','degania'];
 const districts=['הצפון','חיפה','המרכז','תל אביב','ירושלים','הדרום'];
 function eligible(p){return p.type==='אתר היסטורי'||p.region==='territories'||(p.region==='israel'&&(p.type==='קיבוץ'?p.iconic:p.population>100))}
 const places=()=>SETTLEMENTS.filter(eligible);
 const modeAliases=new Map([
  ["שלום כיתה א'",'easy'],['שלום כיתה א׳','easy'],
  ['מכיר את הארץ בגדול','big'],['יש אותי','big'],['עורך דיווחי תנועה','big'],
  ['יש לי חברים בכל חור','medium'],['חברים בכל חור','medium'],
  ['חנון גיאוגרפיה','hard'],['מצב מתנחל','settler'],
  // Legacy records without a modeId used this label for the historical-sites mode.
  ['מדריך טיולים','guide'],['מצב מדריך טיולים','guide'],
  ['מצב מורה לשלח','guide'],['מצב מורה לשל"ח','guide']
 ]);
 function modeId(mode){return modeAliases.get(mode)??mode}
 function recordKey(record){return modeId(record.modeId||record.mode)+'|'+record.count}
 function improves(record,old){return !old||record.score>old.score||(record.score===old.score&&record.time<old.time)}
 function normalizeBest(best){
  const normalized={};
  for(const [key,record] of Object.entries(best)){
   const split=key.lastIndexOf('|');
   const canonical=split<0?key:modeId(key.slice(0,split))+key.slice(split);
   if(improves(record,normalized[canonical]))normalized[canonical]=record;
  }
  return normalized;
 }
 function load(){
  const empty={seen:{},unlocked:{},sessions:0,scoreSum:0,scored:0,best:{},bestStreak:0,tenJourneys:0};
  const saved=Store.get('journal',null);
  if(saved)return {...empty,...saved,xp:saved.xp??initialXp(saved.unlocked||{}),best:normalizeBest(saved.best||{})};
  const records=Store.get('records',[]);
  empty.sessions=records.length;
  for(const r of records){
   if(!Number.isFinite(r.score))continue;
   empty.bestStreak=Math.max(empty.bestStreak,r.longestStreak||0);
   empty.scored++;
   empty.scoreSum+=r.score;
   const key=recordKey(r);
   if(improves(r,empty.best[key]))empty.best[key]={score:r.score,time:r.time};
   if(r.score===100)empty.unlocked.perfect=r.date;
   if(r.time<60000)empty.unlocked.speed=r.date;
  }
  if(records.length)empty.unlocked.first=records.at(-1).date;
  empty.xp=initialXp(empty.unlocked);
  save(empty);
  return empty;
 }
 function save(s){Store.set('journal',s)}
 function initialXp(unlocked){return String(defs.filter(d=>unlocked[d.id]).length*achievementXp)}
 function levelProgress(xp){
  const total=BigInt(xp);
  let level=1,current=total,required=70n;
  while(current>=required){
   current-=required;
   level++;
   required=(required*127n+99n)/100n;
  }
  return {level,total,current,required};
 }
 function journeyXp(record,longestStreak=0){
  const mode=modeId(record.modeId||record.mode);
  const weight=xpWeights[mode];
  if(!weight||!Number.isFinite(record.score)||!Number.isInteger(record.count)||record.count<=0)return null;
  const base=Math.round(3.8*record.count**.82*weight*Math.max(0,Math.min(100,record.score))/100);
  const special=mode==='guide'||mode==='settler'?Math.round(base*.1):0;
  const streakRate=Math.min(5,Math.floor(longestStreak/5));
  const streak=Math.round((base+special)*streakRate/100);
  return {base,special,streak,streakRate,total:base+special+streak};
 }
 function grant(s,ids,earned=0){
  const achievements=[];
  for(const def of defs){
   if(!ids.includes(def.id)||s.unlocked[def.id])continue;
   s.unlocked[def.id]=new Date().toISOString();
   achievements.push(def);
  }
  const before=levelProgress(s.xp).level;
  s.xp=String(BigInt(s.xp)+BigInt(earned+achievements.length*achievementXp));
  const after=levelProgress(s.xp).level;
  save(s);
  return {achievements,levelUp:after>before?{from:before,to:after}:null};
 }
 function answer(p,attempts,streak,journeyDiscoveries){
  if(attempts>=3)return {achievements:[],levelUp:null};
  const s=load(),ids=[];
  s.seen[p.id]=(s.seen[p.id]||0)+1;
  journeyDiscoveries?.add(p.id);
  if(streak>=10)ids.push('streak');
  for(const [id,stamp] of Object.entries(discoveryStamps))if(s.seen[id])ids.push(stamp);
  if(poetryPlaces.every(id=>journeyDiscoveries?.has(id)))ids.push('poets');
  const all=places(),seen=all.filter(x=>s.seen[x.id]);
  const settlements=seen.filter(x=>x.type!=='אתר היסטורי');
  if(settlements.length>=100)ids.push('hundred');
  if(settlements.filter(x=>x.type==='קיבוץ').length>=10)ids.push('kibbutz');
  if(districts.every(d=>settlements.some(x=>x.region==='israel'&&x.district===d)))ids.push('regions');
  const sites=all.filter(x=>x.type==='אתר היסטורי');
  if(sites.length&&sites.every(x=>s.seen[x.id]))ids.push('historic');
  for(const [id,members] of Object.entries(window.ATLAS_ACHIEVEMENT_REGIONS||{})){
   if(members.length&&members.every(place=>s.seen[place]))ids.push(id);
  }
  return grant(s,ids);
 }
 function finish(record,longestStreak){
  const s=load(),ids=['first'],mode=modeId(record.modeId||record.mode);
  s.sessions++;
  s.tenJourneys=mode!=='guide'&&record.count===10?Math.min(10,s.tenJourneys+1):0;
  if(s.tenJourneys===10)ids.push('ten-journeys');
  let best=false,streakBest=false;
  if(Number.isFinite(record.score)){
   if(longestStreak>s.bestStreak){
    s.bestStreak=longestStreak;
    streakBest=longestStreak>=2;
   }
   s.scored++;
   s.scoreSum+=record.score;
   if(record.score===100)ids.push('perfect');
   if(record.time<60000)ids.push('speed');
   if(mode==='easy'&&record.score<50)ids.push('back-to-kindergarten');
   const key=recordKey(record),old=s.best[key];
   if(improves(record,old)){best=!!old;s.best[key]={score:record.score,time:record.time}}
  }
  const xp=journeyXp(record,longestStreak);
  return {...grant(s,ids,xp?.total),best,streakBest,xp};
 }
 function snapshot(){const s=load(),all=places(),seen=all.filter(x=>s.seen[x.id]);return {s,progress:levelProgress(s.xp),settlements:seen.filter(x=>x.type!=='אתר היסטורי').length,sites:seen.filter(x=>x.type==='אתר היסטורי').length,regions:districts.map(d=>{const p=all.filter(x=>x.region==='israel'&&x.type!=='אתר היסטורי'&&x.district===d);return {name:d,found:p.filter(x=>s.seen[x.id]).length,total:p.length}})}}
 return {defs,modeId,answer,finish,snapshot,levelProgress,journeyXp};
})();
