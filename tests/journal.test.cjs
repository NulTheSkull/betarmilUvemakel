const vm=require('vm'),fs=require('fs'),assert=require('assert');const ctx={Date,Math,Map,SETTLEMENTS:[{id:'a',type:'עיר',region:'israel',population:1000,district:'הצפון'},{id:'b',type:'קיבוץ',region:'israel',iconic:true},{id:'c',type:'קיבוץ',region:'israel',iconic:false},{id:'d',type:'אתר היסטורי',region:'territories'}],Store:{data:{},get(k,d){return this.data[k]??d},set(k,v){this.data[k]=v}}};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(fs.readFileSync('js/journal.js','utf8'),ctx);const J=ctx.Journal,p=ctx.SETTLEMENTS;assert.equal(J.answer(p[0],3,0).length,0);assert.equal(J.snapshot().settlements,0);assert.ok(J.answer(p[0],0,10).some(a=>a.id==='streak'));assert.equal(J.answer(p[0],0,11).length,0);assert.ok(J.answer(p[1],0,1).some(a=>a.id==='kibbutz'));assert.ok(J.answer(p[3],0,1).some(a=>a.id==='historic'));assert.equal(J.snapshot().sites,1);let r=J.finish({mode:'easy',count:10,score:90,time:75000});assert.equal(r.best,false);r=J.finish({mode:'easy',count:10,score:100,time:59000});assert.ok(r.best);assert.ok(r.achievements.some(a=>a.id==='speed'));assert.ok(r.achievements.some(a=>a.id==='perfect'));assert.equal(J.finish({mode:'easy',count:20,score:100,time:20000}).best,false);assert.equal(J.finish({mode:'easy',count:10,score:100,time:58000}).best,true);assert.equal(J.finish({mode:'easy',count:10,score:99,time:1000}).best,false);console.log('PASS: discoveries, secret and site unlock, unique rewards, scoped personal bests and time tie-break');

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
