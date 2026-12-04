const fs=require('fs'),vm=require('vm'),assert=require('assert');
const ctx={window:{}};vm.createContext(ctx);vm.runInContext(fs.readFileSync('js/map.js','utf8'),ctx);
const m=Object.create(ctx.window.AtlasMap.prototype);
m.z=1;m.x=0;m.y=0;m.same=true;m.spectator=false;
const a={id:'a',population:100},b={id:'b',population:100};
m.items=[{s:a,xy:[0,0]},{s:b,xy:[20,0]}];
assert.equal(m.nearest(12,0,a).id,'a'); // shared hitbox, no visible dot
assert.equal(m.nearest(20,0,a).id,'b'); // directly on wrong dot
assert.equal(m.nearest(50,0,a),null);
assert.equal(m.nearest(21,0,null).id,'b');
assert.equal(m.dot(a),11);m.same=false;
assert.equal(m.dot(a),7);assert.equal(m.dot({population:1000000}),23.1);
assert.ok(m.dot({population:100000})>m.dot({population:10000}));
console.log('PASS: hitbox overlap forgiveness, direct wrong click, blank clicks, dot scaling');
