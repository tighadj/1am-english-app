const normalize=(value,caseSensitive=false)=>{const text=String(value??'').trim();return caseSensitive?text:text.toLocaleLowerCase();};
const same=(a,b,caseSensitive=false)=>normalize(a,caseSensitive)===normalize(b,caseSensitive);
const arrayEqual=(a,b,caseSensitive=false)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>same(v,b[i],caseSensitive));
const result=(correct,score,extra={})=>({correct,score,masteryEligible:correct,...extra});
export function evaluateAnswer(activity,answer,context={}) {
 if(!activity?.interaction?.responseType) throw new TypeError('Activity interaction.responseType is required');
 const interaction=activity.interaction,type=interaction.responseType,caseSensitive=interaction.caseSensitive===true;
 if(context.speechRecognition?.status==='error'||context.speechRecognitionFailed===true) return result(false,0,{status:'technical-failure',reason:'speech-recognition-failed',masteryEligible:false,technicalFailure:true});
 switch(type) {
 case 'single-choice': {const expected=interaction.expectedAnswer,actual=answer?.optionId??answer,correct=same(actual,expected,true);return result(correct,correct?1:0);}
 case 'multiple-choice': {const expected=interaction.expectedAnswer;if(!Array.isArray(expected)||!Array.isArray(answer))return result(false,0);const hits=answer.filter(v=>expected.some(e=>same(v,e,true))).length,exact=hits===expected.length&&answer.length===expected.length,score=exact?1:(interaction.allowPartialCredit?hits/Math.max(expected.length,1):0);return result(exact,score,{partial:score>0&&!exact});}
 case 'fill-blank': {const expected=[...(interaction.acceptedAnswers||[]),...(interaction.expectedAnswer===undefined?[]:[interaction.expectedAnswer])],answers=Array.isArray(answer)?answer:[answer];if(expected.length>1&&answers.length===expected.length){const hits=answers.filter((v,i)=>same(v,expected[i],caseSensitive)).length,score=hits===answers.length?1:(interaction.allowPartialCredit?hits/answers.length:0);return result(score===1,score,{partial:score>0&&score<1});}const correct=expected.some(v=>same(answer,v,caseSensitive));return result(correct,correct?1:0);}
 case 'ordering': {const expected=interaction.expectedAnswer,actual=Array.isArray(answer)?answer:answer?.items,correct=arrayEqual(actual,expected,true);if(correct)return result(true,1);let score=0;if(interaction.allowPartialCredit&&Array.isArray(actual)&&Array.isArray(expected)&&expected.length)score=actual.filter((v,i)=>same(v,expected[i],true)).length/expected.length;return result(false,score,{partial:score>0});}
 case 'matching': {const expected=interaction.expectedAnswer,actual=answer?.pairs??answer;if(!Array.isArray(expected)||!Array.isArray(actual))return result(false,0);const key=p=>String(p?.left??p?.[0]??''),val=p=>String(p?.right??p?.[1]??''),hits=actual.filter(p=>expected.some(e=>same(key(e),key(p),true)&&same(val(e),val(p),true))).length,exact=hits===expected.length&&actual.length===expected.length,score=exact?1:(interaction.allowPartialCredit?hits/Math.max(expected.length,1):0);return result(exact,score,{partial:score>0&&!exact});}
 case 'short-text': {const expected=[...(interaction.acceptedAnswers||[]),...(interaction.expectedAnswer===undefined?[]:[interaction.expectedAnswer])],correct=expected.some(v=>same(answer,v,caseSensitive));return result(correct,correct?1:0);}
 case 'long-text': {const expected=interaction.acceptedAnswers||[],correct=expected.length>0&&expected.some(v=>same(answer,v,caseSensitive));return result(correct,correct?1:0,{requiresReview:!correct,masteryEligible:correct,reviewReason:correct?null:'open-response-requires-review'});}
 case 'self-assessment': return result(false,0,{status:'self-reported',masteryEligible:false,selfAssessment:true,selected:answer});
 case 'audio-recording': return result(false,0,{status:'requires-human-review',masteryEligible:false,reason:'speech-recognition-is-not-proof-of-pronunciation-mastery'});
 default: throw new TypeError('Unsupported response type: '+type);
 }
}
