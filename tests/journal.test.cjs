const vm=require('vm'),fs=require('fs'),assert=require('assert');const ctx={Date,Math,Map,SETTLEMENTS:[{id:'a',type:'עיר',region:'israel',population:1000,district:'הצפון'},{id:'b',type:'קיבוץ',region:'israel',iconic:true},{id:'c',type:'קיבוץ',region:'israel',iconic:false},{id:'d',type:'אתר היסטורי',region:'territories'}],Store:{data:{},get(k,d){return this.data[k]??d},set(k,v){this.data[k]=v}}};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(fs.readFileSync('js/journal.js','utf8'),ctx);const J=ctx.Journal,p=ctx.SETTLEMENTS;assert.equal(J.answer(p[0],3,0).achievements.length,0);assert.equal(J.snapshot().settlements,0);assert.ok(J.answer(p[0],0,10).achievements.some(a=>a.id==='streak'));assert.equal(J.answer(p[0],0,11).achievements.length,0);assert.equal(J.answer(p[1],0,1).achievements.some(a=>a.id==='kibbutz'),false);assert.ok(J.answer(p[3],0,1).achievements.some(a=>a.id==='historic'));assert.equal(J.snapshot().sites,1);let r=J.finish({mode:'easy',count:10,score:90,time:75000});assert.equal(r.best,false);r=J.finish({mode:'easy',count:10,score:100,time:59000});assert.ok(r.best);assert.ok(r.achievements.some(a=>a.id==='speed'));assert.ok(r.achievements.some(a=>a.id==='perfect'));assert.equal(J.finish({mode:'easy',count:20,score:100,time:20000}).best,false);assert.equal(J.finish({mode:'easy',count:10,score:100,time:58000}).best,true);assert.equal(J.finish({mode:'easy',count:10,score:99,time:1000}).best,false);console.log('PASS: discoveries, secret and site unlock, unique rewards, scoped personal bests and time tie-break');

const earned={regions:'2026-01-01',historic:'2026-01-02',streak:'2026-01-03',perfect:'2026-01-04'};
ctx.Store.data.journal={unlocked:earned,best:{
 'מצב מדריך טיולים|10':{score:97,time:70000},
 'מצב מורה לשלח|10':{score:97,time:80000},
 'מכיר את הארץ בגדול|25':{score:85,time:80000}
}};
assert.deepStrictEqual(J.snapshot().s.unlocked,earned);
for(const [id,name] of Object.entries({regions:'ממטולה עד אילת',historic:'מש"צ מצטיין',streak:'גבר (לא) הולך לאיבוד',perfect:'סוד המזלות'}))assert.equal(J.defs.find(a=>a.id===id).name,name);
assert.equal(J.defs.find(a=>a.id==='streak').desc,'עשר תשובות מושלמות ברצף');
assert.equal(J.finish({modeId:'guide',count:10,score:97,time:75000}).best,false);
assert.equal(J.finish({mode:'מצב מורה לשל"ח',count:10,score:97,time:69000}).best,true);
assert.equal(J.finish({mode:'יש אותי',count:25,score:90,time:90000}).best,true);
delete ctx.Store.data.journal;
ctx.Store.data.records=[{mode:'שלום כיתה א׳',count:10,score:100,time:50000,date:earned.perfect}];
assert.equal(J.snapshot().s.unlocked.perfect,earned.perfect);
assert.equal(J.finish({modeId:'easy',count:10,score:100,time:49000}).best,true);
console.log('PASS: earned stamps and personal bests survive legacy journal and history labels');

ctx.Store.data={};
for(const file of ['data/cbs2025.js','data/settlements.js','data/achievement-regions.js']){
 vm.runInContext(fs.readFileSync(file,'utf8'),ctx);
}
const find=id=>ctx.SETTLEMENTS.find(place=>place.id===id);
const answer=(id,attempts=0,discoveries)=>J.answer(find(id),attempts,1,discoveries);
const won=(outcome,id)=>outcome.achievements.some(a=>a.id===id);
assert.equal(won(answer('cbs-0783',3),'even-sapir'),false);
assert.ok(won(answer('cbs-0783',2),'even-sapir'));
assert.ok(won(answer('cbs-2300'),'tivon'));
assert.ok(won(answer('cbs-7900'),'petah-tikva'));
assert.equal(J.snapshot().progress.total,30n);
assert.equal(answer('cbs-0783').achievements.length,0);
assert.equal(J.snapshot().progress.total,30n);
const poetryJourney=new Set();
answer('cbs-0057',0,poetryJourney);
answer('cbs-0063',0,poetryJourney);
assert.equal(won(answer('degania',0,new Set()),'poets'),false);
assert.equal(won(answer('degania',3,poetryJourney),'poets'),false);
assert.ok(won(answer('degania',0,poetryJourney),'poets'));
const kibbutzim=ctx.SETTLEMENTS.filter(p=>p.type==='קיבוץ'&&p.iconic&&p.id!=='degania'&&p.id!=='cbs-0057');
for(const p of kibbutzim.slice(0,7))assert.equal(won(answer(p.id),'kibbutz'),false);
assert.equal(won(answer(kibbutzim[0].id),'kibbutz'),false);
assert.ok(won(answer(kibbutzim[7].id),'kibbutz'));
for(const [group,ids] of Object.entries(ctx.ATLAS_ACHIEVEMENT_REGIONS)){
 assert.ok(ids.length>1);
 assert.equal(new Set(ids).size,ids.length);
 assert.ok(ids.every(id=>{
  const p=find(id);
  return p?.region==='israel'&&(p.type==='קיבוץ'?p.iconic:p.population>100);
 }));
 ctx.Store.data={};
 for(const id of ids.slice(0,-1))assert.equal(won(answer(id),group),false);
 assert.ok(won(answer(ids.at(-1)),group));
}

const record=(modeId,count,score=100)=>({modeId,count,score,time:75000});
ctx.Store.data={journal:{unlocked:{first:'2026-01-01'}}};
assert.equal(J.snapshot().progress.total,10n);
assert.equal(J.snapshot().progress.total,10n);
assert.ok(won(J.finish(record('easy',10,49)),'back-to-kindergarten'));
ctx.Store.data={};
assert.equal(won(J.finish(record('easy',10,50)),'back-to-kindergarten'),false);
assert.equal(won(J.finish(record('hard',25,49)),'back-to-kindergarten'),false);
for(let i=0;i<6;i++)J.finish(record('easy',10));
J.finish(record('guide',10));
for(let i=0;i<9;i++)assert.equal(won(J.finish(record('easy',10)),'ten-journeys'),false);
assert.ok(won(J.finish(record('big',10)),'ten-journeys'));
assert.equal(won(J.finish(record('easy',10)),'ten-journeys'),false);

const easy=J.journeyXp(record('easy',39),25);
const hard25=J.journeyXp(record('hard',25),25);
const hardFull=J.journeyXp(record('hard',838),838);
const guide=J.journeyXp(record('guide',25),25);
assert.ok(easy.total>=70&&hard25.total>easy.total*2&&hardFull.total>hard25.total*5);
assert.equal(guide.base,hard25.base);
assert.equal(guide.special,Math.round(hard25.base*.10));
assert.equal(hardFull.streakRate,5);
assert.equal(J.journeyXp(record('hard',25),4).streak,0);
assert.equal(J.journeyXp(record('hard',25),10).streakRate,2);
assert.equal(J.journeyXp(record('hard',25,0),25).total,0);
assert.equal(J.journeyXp(record('hard',25,null),25),null);
assert.equal(J.levelProgress('69').level,1);
assert.equal(J.levelProgress('70').level,2);
assert.ok(J.levelProgress('70').required>70n);
assert.ok(J.levelProgress(hardFull.total).level>9);
assert.ok(J.levelProgress('1'+'0'.repeat(100)).level>100);
console.log('PASS: live and finish-only stamps, region membership, one-time XP, bonus and unbounded levels');
