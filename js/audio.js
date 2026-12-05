window.AtlasAudio=(()=>{
 const files=window.ATLAS_AUDIO_FILES||{},vol=window.ATLAS_AUDIO_VOLUME||{},sounds={},writing=(window.ATLAS_WRITING||[]).filter(x=>x.file).slice().sort((a,b)=>a.duration-b.duration);
 let musicEnabled=true,effectsEnabled=true,lastWriting=null,activeWriting=null;
 let musicContext,musicGain,musicBuffer,musicSource,loadingMusic=false,musicOffset=0,musicStartedAt=0;
 function make(path,volume){if(!path)return null;const a=new Audio(path);a.preload='auto';a.volume=volume;return a}
 for(const [k,path] of Object.entries(files))if(k!=='music'&&path)sounds[k]=make(path,vol.effects??.75);
 for(const x of writing)x.audio=make(x.file,(vol.effects??.75)*.5);

 function wantsMusic(){return musicEnabled&&!document.hidden}
 function stopMusic(){
  if(!musicSource)return;
  musicOffset=(musicOffset+musicContext.currentTime-musicStartedAt)%musicBuffer.duration;
  musicSource.stop();
  musicSource.disconnect();
  musicSource=null;
 }
 async function startMusic(){
  loadingMusic=true;
  try{
   if(!musicBuffer){
    const response=await fetch(files.music);
    if(!response.ok)return;
    musicBuffer=await musicContext.decodeAudioData(await response.arrayBuffer());
   }
   if(!wantsMusic())return;
   const source=musicContext.createBufferSource();
   source.buffer=musicBuffer;
   source.loop=true;
   source.connect(musicGain);
   musicStartedAt=musicContext.currentTime;
   source.start(0,musicOffset);
   musicSource=source;
  }catch{
   // A failed load can be retried on the next interaction.
  }finally{
   loadingMusic=false;
  }
 }
 function updateMusic(){
  if(!musicContext)return;
  if(!wantsMusic()){
   stopMusic();
   return;
  }
  if(musicContext.state!=='running')musicContext.resume().catch(()=>{});
  if(!musicSource&&!loadingMusic)startMusic();
 }
 function play(kind,enabled=true){if(!enabled||!effectsEnabled||!sounds[kind])return;try{const a=sounds[kind];a.currentTime=0;a.play().catch(()=>{})}catch{}}
 function write(name,enabled=true){const length=Array.from(name.replace(/\s/g,'')).length;if(!writing.length)return Math.max(450,Math.min(1600,length*90));const target=length<=5?.62:length<=9?.90:length<=14?1.05:1.65;const ranked=writing.slice().sort((a,b)=>Math.abs(a.duration-target)-Math.abs(b.duration-target));const options=(length>=15?ranked.slice(0,1):ranked.slice(0,3));const different=options.filter(x=>x!==lastWriting);const pick=different.length?different[Math.floor(Math.random()*different.length)]:options[0];lastWriting=pick;if(enabled&&effectsEnabled){try{if(activeWriting)activeWriting.pause();activeWriting=pick.audio;activeWriting.currentTime=0;activeWriting.play().catch(()=>{})}catch{}}return Math.round(pick.duration*1000)}
 function unlock(){
  if(!musicContext&&files.music){
   const AudioContext=window.AudioContext||window.webkitAudioContext;
   if(!AudioContext)return;
   const audioSession=window.navigator?.audioSession;
   try{if(audioSession)audioSession.type='ambient'}catch{}
   try{
    const context=new AudioContext();
    const gain=context.createGain();
    gain.gain.value=vol.music??.1;
    gain.connect(context.destination);
    musicContext=context;
    musicGain=gain;
   }catch{return}
  }
  updateMusic();
 }
 document.addEventListener('pointerup',unlock,{capture:true,passive:true});
 document.addEventListener('click',unlock,true);
 document.addEventListener('keydown',unlock,true);
 document.addEventListener('visibilitychange',updateMusic);
 return {available:!!Object.keys(sounds).length,play,write,setMusic(v){musicEnabled=v;updateMusic()},setEffects(v){effectsEnabled=v;if(!v){for(const a of Object.values(sounds))a.pause();activeWriting?.pause()}},unlock};
})();
