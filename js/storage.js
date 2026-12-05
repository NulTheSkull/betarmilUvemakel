// Storage adapter: a future account service can replace this implementation.
window.Store=(()=>{
 const namespace='betarmil.';
 const prefix=namespace+'v2.';

 return {
  get(key,fallback){
   try{return JSON.parse(localStorage.getItem(prefix+key))??fallback}
   catch{return fallback}
  },
  set(key,value){
   try{localStorage.setItem(prefix+key,JSON.stringify(value));return true}
   catch{return false}
  },
  add(record){
   const records=this.get('records',[]);
   records.unshift(record);
   return this.set('records',records.slice(0,100));
  },
  reset(){
   try{
    const keys=[];
    for(let i=0;i<localStorage.length;i++){
     const key=localStorage.key(i);
     if(key?.startsWith(namespace))keys.push(key);
    }
    for(const key of keys)localStorage.removeItem(key);
    return true;
   }catch{return false}
  }
 };
})();
