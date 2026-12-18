function stableHash(input){let hash=2166136261;for(let i=0;i<input.length;i++){hash^=input.charCodeAt(i);hash=Math.imul(hash,16777619);}return(hash>>>0).toString(36);}
export class XpEngine {
 constructor({xpEventsRepository}){if(!xpEventsRepository)throw new TypeError('xpEventsRepository is required');this.events=xpEventsRepository;}
 calculate(activity,{completed=false,correct=false,attemptNumber=1,usedHint=false,technicalFailure=false,openedOnly=false}={}) {
  if(!completed||!correct||technicalFailure||openedOnly)return{points:0,components:{},eligible:false};
  const policy=activity.xpPolicy||{};if(policy.awardOnCompletion===false)return{points:0,components:{},eligible:false};
  const components={completion:Number(policy.completionPoints||0)};
  if(attemptNumber===1&&!usedHint)components.firstTry=Number(policy.firstTryBonus||0);else if(usedHint)components.correction=Number(policy.correctionBonus||0);
  const raw=Object.values(components).reduce((sum,value)=>sum+Math.max(0,value),0),cap=Number.isFinite(policy.maxPointsPerActivity)?policy.maxPointsPerActivity:200;
  return{points:Math.min(raw,cap),components,eligible:true};
 }
 async award(activity,context={}) {
  const calculated=this.calculate(activity,context);if(!calculated.eligible||calculated.points<=0)return{...calculated,awarded:false,eventId:null};
  const identity=[context.learnerId||'anonymous',activity.activityId,context.completionId||context.attemptId||'completion',context.awardKind||'completion'].join('|'),eventId='xp-'+stableHash(identity);
  try{await this.events.recordEvent({eventId,activityId:activity.activityId,learnerId:context.learnerId||null,points:calculated.points,components:calculated.components,createdAt:context.createdAt||new Date().toISOString()});return{...calculated,eventId,awarded:true};}
  catch(error){if(error?.cause?.name==='ConstraintError'||error?.name==='ConstraintError')return{...calculated,eventId,awarded:false,duplicate:true};throw error;}
 }
}
