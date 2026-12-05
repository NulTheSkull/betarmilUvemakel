window.AtlasAudio=(()=>{
 const files=window.ATLAS_AUDIO_FILES||{},vol=window.ATLAS_AUDIO_VOLUME||{},sounds={},writing=(window.ATLAS_WRITING||[]).filter(x=>x.file).slice().sort((a,b)=>a.duration-b.duration);
 let musicEnabled=true,unlocked=false,effectsEnabled=true,lastWriting=null,activeWriting=null;
 function make(path,volume,preload='auto'){if(!path)return null;const a=new Audio(path);a.preload=preload;a.volume=volume;return a}
 for(const [k,path] of Object.entries(files))if(k!=='music'&&path)sounds[k]=make(path,vol.effects??.75);
 const bgm=make(files.music,vol.music??.1,'metadata');if(bgm)bgm.loop=true;
 for(const x of writing)x.audio=make(x.file,(vol.effects??.75)*.5);
 function update(){if(!bgm)return;if(!unlocked||!musicEnabled||document.hidden)bgm.pause();else if(bgm.paused)bgm.play().catch(()=>{})}
 function play(kind,enabled=true){if(!enabled||!effectsEnabled||!sounds[kind])return;try{const a=sounds[kind];a.currentTime=0;a.play().catch(()=>{})}catch{}}
 function write(name,enabled=true){const length=Array.from(name.replace(/\s/g,'')).length;if(!writing.length)return Math.max(450,Math.min(1600,length*90));const target=length<=5?.62:length<=9?.90:length<=14?1.05:1.65;const ranked=writing.slice().sort((a,b)=>Math.abs(a.duration-target)-Math.abs(b.duration-target));const options=(length>=15?ranked.slice(0,1):ranked.slice(0,3));const different=options.filter(x=>x!==lastWriting);const pick=different.length?different[Math.floor(Math.random()*different.length)]:options[0];lastWriting=pick;if(enabled&&effectsEnabled){try{if(activeWriting)activeWriting.pause();activeWriting=pick.audio;activeWriting.currentTime=0;activeWriting.play().catch(()=>{})}catch{}}return Math.round(pick.duration*1000)}
 function unlock(){unlocked=true;update()}
 document.addEventListener('pointerdown',unlock,{passive:true});document.addEventListener('keydown',unlock);document.addEventListener('visibilitychange',update);
 return {available:!!Object.keys(sounds).length,play,write,setMusic(v){musicEnabled=v;update()},setEffects(v){effectsEnabled=v;if(!v){for(const a of Object.values(sounds))a.pause();activeWriting?.pause()}},unlock};
})();
