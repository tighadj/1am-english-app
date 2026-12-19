export const SPEECH_FALLBACKS=Object.freeze({
 unsupported:{code:'unsupported',message:'Your browser does not support speech recognition. Continue with the alternative activity.'},
 offline:{code:'offline',message:'An internet connection is required for speech recognition. Continue with the alternative activity.'},
 permissionDenied:{code:'permission-denied',message:'Microphone permission was denied. You can continue without a microphone.'},
 noMicrophone:{code:'no-microphone',message:'No microphone was found. Continue with the alternative activity.'},
 noSpeech:{code:'no-speech',message:'No speech could be detected. Try again or continue with the alternative activity.'},
 synthesisFailed:{code:'synthesis-failed',message:'Audio playback is unavailable. Read the text shown below instead.'}
});
export function getSpeechFallback({kind='recognition',status,reason}={}) {
 if(kind==='synthesis')return SPEECH_FALLBACKS.synthesisFailed;
 if(reason==='microphone-unavailable'||status==='no-microphone'||status==='not-found'||reason==='NotFoundError'||reason==='audio-capture')return SPEECH_FALLBACKS.noMicrophone;
 if(status==='unsupported')return SPEECH_FALLBACKS.unsupported;
 if(status==='offline'||reason==='network')return SPEECH_FALLBACKS.offline;
 if(status==='denied'||reason==='NotAllowedError'||reason==='not-allowed')return SPEECH_FALLBACKS.permissionDenied;
 return SPEECH_FALLBACKS.noSpeech;
}
export function createFallbackView(result,alternativeText='Read the prompt and complete the alternative activity.') {const f=getSpeechFallback(result);return{code:f.code,message:f.message,alternative:{available:true,text:alternativeText}};}
