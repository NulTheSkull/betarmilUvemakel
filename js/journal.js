// Persistent discoveries and achievement rules. Independent of the map renderer.
window.Journal=(()=>{
 const defs=[
  {id:'first',name:'קום והתהלך',desc:'השלמת מסע ראשון',icon:'✦'},
  {id:'streak',name:'גבר (לא) הולך לאיבוד',desc:'עשר תשובות מושלמות ברצף',icon:'✧'},
  {id:'regions',name:'ממטולה עד אילת',desc:'זיהוי יישוב בכל ששת המחוזות של ישראל',icon:'☼'},
  {id:'historic',name:'מש"צ מצטיין',desc:'זיהוי כל האתרים ההיסטוריים במשחק',icon:'♜'},
  {id:'perfect',name:'סוד המזלות',desc:'ציון 100% במסע',icon:'◎'},
  {id:'hundred',name:'שבילי עפר',desc:'זיהוי מאה יישובים שונים',icon:'✥'},
  {id:'kibbutz',name:'הוא הלך בשדות',desc:'זיהוי כל הקיבוצים הזמינים במשחק',icon:'❧',secret:true},
  {id:'speed',name:'אני רץ',desc:'השלמת מסע בפחות מדקה',icon:'↯'}
 ];
 const districts=['הצפון','חיפה','המרכז','תל אביב','ירושלים','הדרום'];
 function eligible(p){return p.type==='אתר היסטורי'||p.region==='territories'||(p.region==='israel'&&(p.type==='קיבוץ'?p.iconic:p.population>100))}
 const places=()=>SETTLEMENTS.filter(eligible);
 const modeAliases=new Map([
  ["שלום כיתה א'",'easy'],['שלום כיתה א׳','easy'],
  ['מכיר את הארץ בגדול','big'],['יש אותי','big'],
  ['יש לי חברים בכל חור','medium'],['חברים בכל חור','medium'],
  ['חנון גיאוגרפיה','hard'],['מצב מתנחל','settler'],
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
 function load(){const empty={seen:{},unlocked:{},sessions:0,scoreSum:0,scored:0,best:{}};const saved=Store.get('journal',null);if(saved)return {...empty,...saved,best:normalizeBest(saved.best||{})};const records=Store.get('records',[]);empty.sessions=records.length;for(const r of records){if(!Number.isFinite(r.score))continue;empty.scored++;empty.scoreSum+=r.score;const k=recordKey(r);if(improves(r,empty.best[k]))empty.best[k]={score:r.score,time:r.time};if(r.score===100)empty.unlocked.perfect=r.date;if(r.time<60000)empty.unlocked.speed=r.date}if(records.length)empty.unlocked.first=records.at(-1).date;save(empty);return empty}
 function save(s){Store.set('journal',s)}
 function grant(s,ids){const fresh=[];for(const id of ids)if(!s.unlocked[id]){s.unlocked[id]=new Date().toISOString();fresh.push(defs.find(d=>d.id===id))}save(s);return fresh}
 function answer(p,attempts,streak){const s=load(),ids=[];if(attempts<3){s.seen[p.id]=(s.seen[p.id]||0)+1}if(streak>=10)ids.push('streak');const all=places(),seen=all.filter(x=>s.seen[x.id]);if(seen.filter(x=>x.type!=='אתר היסטורי').length>=100)ids.push('hundred');if(districts.every(d=>seen.some(x=>x.region==='israel'&&x.district===d&&x.type!=='אתר היסטורי')))ids.push('regions');if(all.some(x=>x.type==='אתר היסטורי')&&all.filter(x=>x.type==='אתר היסטורי').every(x=>s.seen[x.id]))ids.push('historic');if(all.some(x=>x.type==='קיבוץ')&&all.filter(x=>x.type==='קיבוץ').every(x=>s.seen[x.id]))ids.push('kibbutz');return grant(s,ids)}
 function finish(record){const s=load(),ids=['first'];s.sessions++;let best=false;if(record.score!==null){s.scored++;s.scoreSum+=record.score;if(record.score===100)ids.push('perfect');if(record.time<60000)ids.push('speed');const key=recordKey(record),old=s.best[key];if(improves(record,old)){best=!!old;s.best[key]={score:record.score,time:record.time}}}return {achievements:grant(s,ids),best}}
 function snapshot(){const s=load(),all=places(),seen=all.filter(x=>s.seen[x.id]);return {s,settlements:seen.filter(x=>x.type!=='אתר היסטורי').length,sites:seen.filter(x=>x.type==='אתר היסטורי').length,regions:districts.map(d=>{const p=all.filter(x=>x.region==='israel'&&x.type!=='אתר היסטורי'&&x.district===d);return {name:d,found:p.filter(x=>s.seen[x.id]).length,total:p.length}})}}
 return {defs,modeId,answer,finish,snapshot};
})();
