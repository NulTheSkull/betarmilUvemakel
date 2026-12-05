const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const {test}=require('node:test');

function setup(){
 const listeners={},instances=[],sources=[],contexts=[],requests=[];
 const audioSession={type:'auto'};
 let response;
 const ctx={
  Math,navigator:{audioSession},
  document:{hidden:false,addEventListener(name,listener){listeners[name]=listener}},
  fetch(path){requests.push(path);return new Promise(resolve=>{response=resolve})},
  Audio:class{
   constructor(path){this.path=path;this.paused=true;this.currentTime=0;instances.push(this)}
   play(){this.paused=false;this.playCount=(this.playCount||0)+1;return Promise.resolve()}
   pause(){this.paused=true}
  },
  AudioContext:class{
   constructor(){this.currentTime=0;this.state='suspended';this.destination={};contexts.push(this)}
   resume(){this.state='running';return Promise.resolve()}
   createGain(){return {gain:{value:1},connect(){}}}
   async decodeAudioData(){return {duration:51}}
   createBufferSource(){
    const source={
     connect(gain){this.gain=gain},disconnect(){this.disconnected=true},
     start(when,offset){this.offset=offset;this.started=true},
     stop(){this.stopped=true}
    };
    sources.push(source);
    return source;
   }
  }
 };
 ctx.window=ctx;
 vm.createContext(ctx);
 for(const path of ['data/audio-config.js','js/audio.js'])vm.runInContext(fs.readFileSync(path,'utf8'),ctx);
 return {ctx,listeners,instances,sources,contexts,requests,audioSession,resolveFetch(ok=true){response({ok,arrayBuffer:async()=>new ArrayBuffer(0)})}};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));

test('music uses an ambient Web Audio loop and resumes from its last offset',async()=>{
 const {ctx,listeners,instances,sources,contexts,requests,audioSession,resolveFetch}=setup();
 const audio=ctx.AtlasAudio;
 assert.ok(!instances.some(instance=>instance.path.endsWith('.mp3')));
 assert.equal(contexts.length,0);
 audio.setMusic(true);
 assert.equal(requests.length,0);
 listeners.pointerup();
 listeners.click();
 assert.deepEqual(requests,['assets/audio/bgmLoop.mp3']);
 assert.equal(audioSession.type,'ambient');
 resolveFetch();
 await flush();
 assert.equal(sources.length,1);
 assert.equal(sources[0].loop,true);
 assert.equal(sources[0].gain.gain.value,.1);
 assert.equal(sources[0].offset,0);
 contexts[0].currentTime=53;
 ctx.document.hidden=true;
 listeners.visibilitychange();
 assert.equal(sources[0].stopped,true);
 assert.equal(sources[0].disconnected,true);
 ctx.document.hidden=false;
 listeners.visibilitychange();
 assert.equal(sources[1].offset,2);
 contexts[0].currentTime=57;
 audio.setMusic(false);
 assert.equal(sources[1].stopped,true);
 audio.setMusic(true);
 assert.equal(sources[2].offset,6);
 assert.equal(requests.length,1);
});

test('loading music respects mute changes and retries failed requests',async()=>{
 const {ctx,listeners,sources,requests,resolveFetch}=setup();
 listeners.keydown();
 resolveFetch(false);
 await flush();
 listeners.click();
 assert.equal(requests.length,2);
 ctx.AtlasAudio.setMusic(false);
 resolveFetch();
 await flush();
 assert.equal(sources.length,0);
 ctx.AtlasAudio.setMusic(true);
 assert.equal(sources.length,1);
 assert.equal(requests.length,2);
});

test('sound effects and writing cues retain their independent settings',()=>{
 const {ctx,instances}=setup();
 const audio=ctx.AtlasAudio;
 const click=instances.find(instance=>instance.path.endsWith('click.wav'));
 audio.setEffects(false);
 audio.play('click');
 assert.equal(click.playCount,undefined);
 audio.setMusic(false);
 audio.setEffects(true);
 audio.play('click');
 assert.equal(click.playCount,1);
 assert.ok(audio.write('ירוחם')<1100);
 assert.equal(audio.write('יישוב בעל שם ארוך במיוחד'),1745);
 const writing=instances.filter(instance=>instance.path.includes('/writing'));
 assert.equal(writing.length,6);
 assert.ok(writing.every(instance=>instance.volume===.375));
 assert.equal(click.volume,.75);
 audio.setEffects(false);
 assert.ok(instances.every(instance=>instance.paused));
});
