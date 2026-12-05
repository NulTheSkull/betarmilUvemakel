const vm=require('vm'),fs=require('fs'),assert=require('assert');
const elements=new Map();let radios=[];
function element(id=''){return {id,children:[],hidden:false,checked:false,disabled:false,value:'',textContent:'',style:{},dataset:{},classList:{remove(){},toggle(){}},append(...a){this.children.push(...a);for(const x of a)if(x.name==='difficulty')radios.push(x)},replaceChildren(){this.children=[]},attributes:{},setAttribute(name,value){this.attributes[name]=String(value)},getAttribute(name){return this.attributes[name]??null},listeners:{},addEventListener(name,listener){const previous=this.listeners[name];this.listeners[name]=previous?(...args)=>{previous(...args);listener(...args)}:listener},showModal(){this.open=true},close(){this.open=false;this.listeners.close?.()},querySelector(){return null}}}
const $=id=>{if(!elements.has(id))elements.set(id,element(id));return elements.get(id)};
$('detailToggle').setAttribute('aria-controls','detailWrap');
$('historyToggle').setAttribute('aria-controls','historyWrap');
$('cancelReset').dataset.close='resetDialog';
$('resultsBack').dataset.close='resultsDialog';
const ctx={console,Math,Date,performance:{now:()=>1000},document:{getElementById:$,createElement:()=>element(),querySelectorAll:(s)=>s==='[name=difficulty]'?radios:s==='[data-close]'?[$('cancelReset'),$('resultsBack')]:[],querySelector:s=>s.includes('difficulty')?radios.find(x=>x.checked):null,addEventListener(){}},setInterval(){},setTimeout(){},clearTimeout(){},matchMedia:()=>({matches:false}),Store:{data:{settings:{hintRipples:true}},get(k,d){return this.data[k]??d},set(k,v){this.data[k]=v},add(r){(this.data.records??=[]).push(r)}},AtlasAudio:{play(){}},AtlasMap:class{constructor(){this.el=element();this.pointers=new Map();this.reveals=[];this.wrongGuesses=[]}fit(){}points(p,same,spectator){this.p=p;this.spectator=spectator}found(){}wrong(s){assert.equal(arguments.length,1);this.wrongGuesses.push(s.id)}reveal(s,visible=true){if(visible)this.reveals.push(s.id)}updateSizes(){}}};ctx.window=ctx;vm.createContext(ctx);
for(const f of ['data/cbs2025.js','data/settlements.js','data/facts.js','data/overviews.js','data/learning.js','js/journal.js','js/game.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
const run=s=>vm.runInContext(s,ctx);
assert.equal(run('pool(settings).length'),45);assert.equal(run('pool({...settings,settler:true}).length'),559);assert.equal(run('pool({...settings,difficulty:"hard"}).some(s=>s.id==="degania")'),true);assert.equal(run('pool({...settings,difficulty:"easy"}).some(s=>s.id==="degania")'),false);assert.equal(run('pool({...settings,guide:true}).some(s=>s.id==="historic-394787428")'),true);
assert.equal(run('pool({...settings,difficulty:"big"}).some(s=>s.id==="atlas-city-bethlehem")'),true);
assert.equal(run('pool({...settings,difficulty:"hard"}).some(s=>s.id==="osm-place-504266619")'),false);
assert.equal(run('Object.hasOwn(settings,"hintRipples")'),false);
const introIds=['jerusalem','telaviv','haifa','cbs-7900','cbs-8300','cbs-6100','cbs-7400','cbs-0070','cbs-9000','cbs-6600'].sort();
const placeIds=expression=>JSON.parse(run(`JSON.stringify(${expression}.map(place=>place.id).sort())`));
assert.deepStrictEqual(placeIds('map.p'),introIds);
assert.equal($('progress').textContent,'0/10');
assert.equal($('startDetails').textContent,"(שלום כיתה א' · 10 ערים)");
assert.equal(run('countChoice(settings)'),10);
assert.equal(run('samplePool({...settings,counts:{easy:20}}).length'),20);
assert.equal(run('samplePool({...settings,counts:{easy:"all"}}).length'),45);
assert.equal(run('isIntroJourney({...settings,difficulty:"big"})'),false);
$('welcomeGo').onclick();
assert.deepStrictEqual(placeIds('game.pool'),introIds);
assert.equal(run('Store.get("journeyStarted",false)'),true);
assert.equal(run('countChoice(settings)'),'all');
run('pick(game.pool[1]); pick(game.pool[1])');
console.log('PASS: first launch uses the ten largest cities and explicit journey choices still apply');
assert.equal(run('map.wrongGuesses.length'),2);
assert.ok(run('map.wrongGuesses.every(id=>id===game.pool[1].id)'));
assert.equal(run('map.reveals.length'),0);run('pick(game.pool[1]);');assert.equal(run('game.mistakes'),3);assert.equal(run('map.reveals.length'),1);assert.equal(run('map.reveals[0]'),run('game.pool[0].id'));run('pick(game.pool[2])');assert.equal(run('game.mistakes'),3);run('pick(game.pool[0])');assert.equal(run('game.index'),1);assert.equal(run('game.points'),0);assert.equal(run('game.wrong.length'),0);run('while(!game.done)pick(game.pool[game.index])');assert.equal(run('game.first'),run('game.pool.length-1'));assert.equal(run('Store.data.records.length'),1);assert.ok(run('Store.data.records[0].score<100'));
assert.equal($('resultsDialog').open,true);
run('closeDialog("resultsDialog")');
assert.equal($('resultsDialog').open,false);
assert.equal($('startPanel').hidden,false);
$('start').onclick();
assert.equal(run('game.done'),false);
assert.equal(run('game.pool.length'),45);
assert.equal($('start').hidden,true);
run('while(!game.done)pick(game.pool[game.index])');assert.equal(run('Store.data.records[1].score'),100);
run('globalThis.finishedJourney=game');
$('resultsBack').onclick();
assert.equal($('resultsDialog').open,false);
assert.equal(run('game===finishedJourney && game.done'),true);
assert.equal(run('map.active'),false);
assert.equal($('startPanel').hidden,false);
$('start').onclick();
assert.equal(run('game!==finishedJourney && !game.done && map.active'),true);
assert.equal($('start').hidden,true);
console.log('PASS: returning from results waits for a separate click to start a journey');
run('settings.relaxed=true;settings.settler=true;preview();start();pick(game.pool[0])');assert.equal(run('game.clock'),null);assert.equal(run('game.locked'),true);assert.equal($('factDialog').open,true);run('while(!game.done){next();if(!game.done)pick(game.pool[game.index])}');assert.equal(run('Store.data.records[2].score'),null);assert.equal(run('Store.data.records[2].time'),null);
console.log('PASS: pool selection, mode combinations, three-strike reveal, per-question reset, perfect score, relaxed facts, history');

run('showFact(SETTLEMENTS.find(s=>s.id==="jerusalem"))');const previous=$('factText').textContent;assert.ok($('factSourceLink').href.startsWith('https://'));run('showFact(SETTLEMENTS.find(s=>s.id==="jerusalem"))');assert.notEqual($('factText').textContent,previous);console.log('PASS: sourced facts rotate, source links');
assert.deepEqual(JSON.parse(run('JSON.stringify(countOptions(settings))')),[25,50,75,100,'all']);
for(const [mode,expected] of Object.entries({easy:[10,20,30],big:[10,25,50,75],medium:[25,50,75,100],hard:[25,50,100,250],guide:[10,25,50,75],settler:[25,50,75,100]})){
 const s=JSON.stringify({difficulty:['settler','guide'].includes(mode)?'easy':mode,settler:mode==='settler',guide:mode==='guide',counts:{[mode]:expected[0]}});
 assert.deepEqual(JSON.parse(run(`JSON.stringify(countOptions(${s}))`)),[...expected,'all']);
 assert.equal(run(`samplePool(${s}).length`),expected[0]);
 assert.equal(run(`new Set(samplePool(${s}).map(p=>p.id)).size`),expected[0]);
}
run('settings={...settings,settler:false,guide:true,difficulty:"easy",counts:{guide:10},relaxed:false};start()');assert.equal(run('game.pool.length'),10);assert.equal(run('unit(game.mode)'),'אתרים היסטוריים');assert.equal(run('game.pool.every(s=>s.type==="אתר היסטורי")'),true);run('while(!game.done)pick(game.pool[game.index])');assert.equal(run('Store.data.records.at(-1).count'),10);assert.equal(run('Store.data.records.at(-1).unit'),'אתרים היסטוריים');
run('settings.spectator=true;preview()');assert.equal(run('map.p.length'),83);assert.equal(run('map.spectator'),true);assert.equal($('start').hidden,true);assert.equal($('spectatorBadge').hidden,false);assert.equal($('stats').hidden,true);run('start()');assert.equal(run('game'),null);
run('settings={...settings,guide:false,difficulty:"easy",counts:{easy:10}};preview()');assert.equal(run('map.p.length'),45);run('settings.spectator=false;preview()');assert.equal($('spectatorBadge').hidden,true);assert.equal(run('map.p.length'),10);assert.equal($('startPanel').hidden,false);
run('syncJourney();$("guide").checked=true;$("guide").onchange()');assert.equal($('settler').checked,false);assert.ok(radios.every(r=>r.disabled));run('$("settler").checked=true;$("settler").onchange()');assert.equal($('guide').checked,false);assert.ok(radios.every(r=>r.disabled));run('$("settler").checked=false;$("settler").onchange()');assert.ok(radios.every(r=>!r.disabled));
console.log('PASS: six count scales, unique samples, historical-only mode, full spectator pool, mutually exclusive modes');

assert.equal(run('pool({...settings,settler:false,guide:true}).length'),83);assert.equal(run('pool({...settings,settler:false,guide:true}).filter(s=>s.region==="territories").length'),19);assert.ok(run('pool({...settings,settler:true,guide:false}).every(s=>s.type!=="אתר היסטורי")'));console.log('PASS: expanded historical sites, West Bank included, settler mode excludes historic sites');

run('settings={...settings,settler:false,guide:false,spectator:false,relaxed:false,difficulty:"easy",showClock:true};start()');
run('pick(game.pool[0]); globalThis.savedGame=game; $("settings").onclick(); $("showClock").checked=false; $("apply").onclick()');
assert.equal(run('game===savedGame'),true);assert.equal(run('game.index'),1);assert.equal($('timeStat').hidden,true);assert.notEqual(run('game.clock'),null);
$('settings').onclick();
$('showClock').checked=true;
$('closeSettings').onclick();
assert.equal($('settingsConfirm').open,true);
$('discardSettingsChanges').onclick();
assert.equal($('timeStat').hidden,true);
$('settings').onclick();
assert.equal($('showClock').checked,false);
$('showClock').checked=true;
$('closeSettings').onclick();
$('saveSettingsChanges').onclick();
assert.equal($('timeStat').hidden,false);
assert.equal(run('Store.get("settings",{}).showClock'),true);
assert.equal(run('game===savedGame && game.index===1'),true);
run('journalTab(true)');assert.equal($('journalDataPanel').hidden,true);assert.equal($('journalStampsPanel').hidden,false);run('journalTab(false)');assert.equal($('journalDataPanel').hidden,false);
const journalGestures=$('historyDialog').listeners;
const initialMedia=ctx.matchMedia;
const touchAt=(clientX,clientY,identifier=1)=>({clientX,clientY,identifier});
function swipeJournal(dx,dy,{cancelable=true,multitouch=false}={}){
 journalGestures.touchstart({touches:[touchAt(100,150),...(multitouch?[touchAt(120,170,2)]:[])]});
 let prevented=false;
 journalGestures.touchend({touches:[],changedTouches:[touchAt(100+dx,150+dy)],cancelable,preventDefault(){prevented=true}});
 return prevented;
}
assert.equal(swipeJournal(80,5),false);
ctx.matchMedia=query=>({matches:query==='(max-width: 640px)'});
assert.equal(swipeJournal(40,90),false);
assert.equal(swipeJournal(30,5),false);
assert.equal(swipeJournal(80,5,{cancelable:false}),false);
assert.equal(swipeJournal(80,5,{multitouch:true}),false);
assert.equal($('journalStampsPanel').hidden,true);
assert.equal(swipeJournal(80,5),true);
assert.equal($('journalStampsPanel').hidden,false);
assert.equal(swipeJournal(80,5),false);
assert.equal(swipeJournal(-90,5),true);
assert.equal($('journalStampsPanel').hidden,true);
ctx.matchMedia=initialMedia;
console.log('PASS: RTL journal swipe changes tabs on mobile without trapping vertical scrolling');
assert.equal(run('SETTLEMENTS.filter(s=>s.type!=="אתר היסטורי").every(s=>ATLAS_LEARNING.facts[s.id]?.length>=2&&ATLAS_LEARNING.overviews[s.id]||s.populationSource?.url&&s.population>0)'),true);
assert.equal(run('SETTLEMENTS.filter(s=>s.type==="אתר היסטורי").every(s=>ATLAS_LEARNING.sites[s.id])'),true);
run('showFact(SETTLEMENTS.find(s=>s.id==="historic-394787428"))');assert.equal($('factHeading').textContent,'על המקום');
console.log('PASS: clock display preserves active session and timing, journal tabs, full data-derived learning coverage, fixed historic summary');

const html=fs.readFileSync('index.html','utf8');
const controls=html.match(/<nav class="game-controls"[\s\S]*?<\/nav>/)[0];
for(const id of ['settings','history','start','startMode','reset']){
 assert.ok(controls.includes('id="'+id+'"'));
 assert.equal([...html.matchAll(new RegExp('id="'+id+'"','g'))].length,1);
}
assert.match(controls,/<span class="mobile-journey-label">בחירת מסע<\/span>/);
assert.match(html,/<button[^>]*id="resultsBack"[^>]*data-close="resultsDialog"[^>]*>חזרה למפה<\/button>/);
assert.deepStrictEqual(radios.map(input=>input.value),['easy','big','medium','hard']);
assert.deepStrictEqual($('difficultyList').children.filter(row=>row.className==='setting-row').map(row=>row.children[0].textContent),["שלום כיתה א'",'עורך דיווחי תנועה','מדריך טיולים','חנון גיאוגרפיה']);
assert.equal(run('levelName({...settings,settler:false,guide:true})'),'מצב מורה לשל"ח');
assert.equal(run('levelNameForRecord({mode:"מכיר את הארץ בגדול"})'),'עורך דיווחי תנועה');
assert.equal(run('levelNameForRecord({mode:"חברים בכל חור"})'),'מדריך טיולים');
assert.equal(run('levelNameForRecord({modeId:"medium",mode:"מדריך טיולים"})'),'מדריך טיולים');
assert.equal(run('levelNameForRecord({mode:"מדריך טיולים"})'),'מצב מורה לשל"ח');
assert.equal(run('levelNameForRecord({mode:"מצב מדריך טיולים"})'),'מצב מורה לשל"ח');
assert.ok(html.includes('מצב מורה לשל&quot;ח'));
const settingsMarkup=html.match(/<dialog id="settingsDialog"[\s\S]*?<\/dialog>/)[0];
assert.doesNotMatch(settingsMarkup,/hintRipples|אדוות רמז/);
assert.doesNotMatch(html,/resultsReplay|נגן שוב/);
const journeyMarkup=html.match(/<dialog id="journeyDialog"[\s\S]*?<\/dialog>/)[0];
for(const id of ['difficultyList','settler','guide','countRange','relaxed','spectator']){
 assert.ok(journeyMarkup.includes('id="'+id+'"'));
 assert.ok(!settingsMarkup.includes('id="'+id+'"'));
}
assert.ok(html.includes('data-tip="האם אתם רוצים לראות כמה זמן אתם במסע? (הזמן עדיין נמדד, רק ברקע בלי שתראו)"'));
assert.match(html,/<p class="about-version">בטא 1\.4<\/p>/);
assert.match(fs.readFileSync('README.md','utf8'),/^# .*בטא 1\.4\b/);
for(const [buttonId,panelId] of [['detailToggle','detailWrap'],['historyToggle','historyWrap']]){
 const button=$(buttonId),panel=$(panelId);
 const classes=new Set();
 panel.classList={toggle(name,open){if(open)classes.add(name);else classes.delete(name)}};
 for(const open of [true,false,true,false]){
  button.onclick();
  assert.equal(button.getAttribute('aria-expanded'),String(open));
  assert.equal(panel.inert,!open);
  assert.equal(classes.has('expanded'),open);
 }
}
console.log('PASS: repeated opening and closing of results and journey history');
console.log('PASS: settings, matching Beta 1.4 version in About and README, and legacy history labels');

run('closeDialog("factDialog");closeDialog("resultsDialog");settings={...settings,settler:false,guide:false,difficulty:"easy",counts:{easy:10},relaxed:true};preview();start()');
const completedBeforeRetiring=run('Journal.snapshot().s.sessions');
const recordsBeforeRetiring=run('Store.data.records.length');
assert.equal($('retireJourney').hidden,false);
run('globalThis.retirePlace=game.pool[0];globalThis.previousSeen=Journal.snapshot().s.seen[retirePlace.id]||0;pick(game.pool[1]);pick(retirePlace)');
assert.equal($('factDialog').open,true);
assert.equal($('retireFact').hidden,false);
$('retireFact').onclick();
assert.equal($('factDialog').open,false);
assert.equal($('resultsDialog').open,true);
assert.equal($('resultsTitle').textContent,'סיכום המסע עד כה');
assert.equal($('detailToggle').getAttribute('aria-expanded'),'true');
assert.equal($('resultTotals').hidden,true);
assert.equal($('recordStamp').hidden,true);
assert.equal($('retireJourney').hidden,true);
assert.equal($('startPanel').hidden,false);
assert.equal(run('game.done && !map.active'),true);
assert.equal(run('Journal.snapshot().s.seen[retirePlace.id]'),run('previousSeen+1'));
assert.equal(run('Journal.snapshot().s.sessions'),completedBeforeRetiring);
assert.equal(run('Store.data.records.length'),recordsBeforeRetiring);
const summaryValues=()=>Object.fromEntries($('resultDetails').children[0].children.map(item=>item.children.map(child=>child.textContent)));
assert.equal(summaryValues()['יישובים שנמצאו'],'1');
assert.equal(summaryValues()['טעויות'],'1');
assert.ok(!Object.hasOwn(summaryValues(),'דיוק משוקלל'));

$('resultsBack').onclick();
$('start').onclick();
run('pick(game.pool[1]);pick(game.pool[1]);pick(game.pool[1])');
$('retireJourney').onclick();
assert.equal(summaryValues()['יישובים שנמצאו'],'0');
assert.equal(summaryValues()['נקודות שנחשפו'],'1');
assert.equal(summaryValues()['טעויות'],'3');
assert.equal(run('Store.data.records.length'),recordsBeforeRetiring);
$('resultsBack').onclick();
run('settings.relaxed=false;start()');
assert.equal($('retireJourney').hidden,false);
assert.equal($('startMode').disabled,true);
$('startMode').onclick();
assert.ok(!$('journeyDialog').open);
run('pick(game.pool[0]);pick(game.pool[1])');
$('retireJourney').onclick();
assert.equal(run('game.done'),true);
assert.equal($('resultTotals').hidden,true);
assert.equal($('resultXp').hidden,true);
assert.equal($('startMode').disabled,false);
assert.equal(run('Store.data.records.length'),recordsBeforeRetiring);
assert.equal(run('Journal.snapshot().s.sessions'),completedBeforeRetiring);
assert.ok(!Object.hasOwn(summaryValues(),'דיוק משוקלל'));
console.log('PASS: retirement in regular and relaxed journeys preserves partial data and awards no journey score or XP');

const dataPanel=html.match(/<section id="journalDataPanel"[\s\S]*?<\/section>/)[0];
const stampsPanel=html.match(/<section id="journalStampsPanel"[\s\S]*?<\/section>/)[0];
assert.match(dataPanel,/<button id="discardJournal"[^>]*>זריקת הפנקס<\/button>/);
assert.ok(!stampsPanel.includes('discardJournal'));

const stored=new Map([
 ['betarmil.v2.settings','{"sound":false}'],
 ['betarmil.v2.records','[{}]'],
 ['betarmil.v2.journal','{"sessions":1}'],
 ['betarmil.v2.welcomeSeen','true'],
 ['betarmil.v2.lastVerifiedFacts','{}'],
 ['betarmil.v1.records','[{}]'],
 ['another-game.settings','{}']
]);
const localStorage={
 get length(){return stored.size},
 key(index){return [...stored.keys()][index]??null},
 getItem(key){return stored.get(key)??null},
 removeItem(key){stored.delete(key)}
};
const storageWindow={};
vm.runInNewContext(fs.readFileSync('js/storage.js','utf8'),{window:storageWindow,localStorage});
ctx.Store=storageWindow.Store;
let reloads=0;
ctx.location={reload(){reloads++}};

$('discardJournal').onclick();
assert.equal($('resetDialog').open,true);
$('cancelReset').onclick();
assert.equal($('resetDialog').open,false);
assert.equal(stored.size,7);
assert.equal(reloads,0);

$('discardJournal').onclick();
$('confirmReset').onclick();
assert.deepStrictEqual([...stored.keys()],['another-game.settings']);
assert.equal(run('game'),null);
assert.equal(run('Store.get("welcomeSeen",false)'),false);
assert.equal(reloads,1);
console.log('PASS: journal reset requires confirmation, clears game storage, and reloads');
