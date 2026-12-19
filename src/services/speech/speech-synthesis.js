export function createSpeechSynthesis({speechSynthesis=globalThis.speechSynthesis,Utterance=globalThis.SpeechSynthesisUtterance}={}) {
 const supported=Boolean(speechSynthesis&&Utterance);
 return {isSupported:()=>supported,cancel(){if(supported)speechSynthesis.cancel();},speak(text,{language='en-GB',rate=1}={}) {
  if(!supported)return Promise.resolve({ok:false,status:'unsupported',reason:'speech-synthesis-unavailable'});
  if(typeof text!=='string'||!text.trim())return Promise.resolve({ok:false,status:'failed',reason:'empty-text'});
  return new Promise(resolve=>{try{speechSynthesis.cancel();const u=new Utterance(text);u.lang=['en-GB','en-US'].includes(language)?language:'en-GB';u.rate=Math.min(2,Math.max(.5,Number(rate)||1));u.onend=()=>resolve({ok:true,status:'spoken'});u.onerror=e=>resolve({ok:false,status:'failed',reason:e?.error||'synthesis-error'});speechSynthesis.speak(u);}catch(e){resolve({ok:false,status:'failed',reason:e?.name||'synthesis-error'});}});
 }};
}