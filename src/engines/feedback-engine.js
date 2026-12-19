export class FeedbackEngine {
 getFeedback(activity,evaluation,attemptNumber=1) {
  const feedback=activity?.feedback||{},maxAttempts=feedback.maxAttempts??3,retryAllowed=feedback.retryAllowed!==false&&attemptNumber<maxAttempts;
  if(evaluation?.technicalFailure)return{kind:'technical-error',message:null,retryAllowed:true,maxAttempts,attemptNumber,solutionRevealed:false};
  if(evaluation?.correct)return{kind:'success',message:feedback.correct||null,retryAllowed:false,maxAttempts,attemptNumber,solutionRevealed:false};
  const hints=[...(feedback.hints||[])].sort((a,b)=>a.level-b.level),hint=hints.find(item=>item.level===attemptNumber)||hints.find(item=>item.level>attemptNumber);
  if(hint)return{kind:'hint',hintLevel:hint.level,message:hint.message,retryAllowed,maxAttempts,attemptNumber,solutionRevealed:false};
  if(attemptNumber>=maxAttempts||!retryAllowed)return{kind:'explanation',message:feedback.explanation||feedback.incorrect||null,example:feedback.example||null,retryAllowed:false,maxAttempts,attemptNumber,solutionRevealed:Boolean(feedback.explanation||feedback.example)};
  return{kind:'incorrect',message:feedback.incorrect||null,retryAllowed,maxAttempts,attemptNumber,solutionRevealed:false};
 }
}
