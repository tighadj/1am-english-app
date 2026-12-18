export class ActivityEngine {
  constructor({attemptsRepository,xpEngine,progressEngine,feedbackEngine,answerEvaluator,remediationEngine,badgesEngine}={}) {
    Object.assign(this,{attemptsRepository,xpEngine,progressEngine,feedbackEngine,answerEvaluator,remediationEngine,badgesEngine}); this.sessions=new Map();
  }
  start(activity,{learnerId='anonymous',sequenceId='sequence-1'}={}) {
    if(!activity?.activityId) throw new TypeError('activityId is required');
    const sessionId=learnerId+':'+activity.activityId;
    this.sessions.set(sessionId,{sessionId,activity,learnerId,sequenceId,attempts:[],started:true,hintIssued:false,completed:false});
    return {sessionId,activityId:activity.activityId,started:true};
  }
  async submitAnswer(sessionId,answer,context={}) {
    const session=this.sessions.get(sessionId); if(!session) throw new Error('Activity session not found');
    if(session.completed) throw new Error('Activity session is already completed');
    const evaluation=this.answerEvaluator(session.activity,answer,context), attemptNumber=session.attempts.length+1;
    const feedback=this.feedbackEngine.getFeedback(session.activity,evaluation,attemptNumber);
    const attemptId=session.sessionId+':attempt-'+attemptNumber, usedHint=Boolean(context.usedHint||session.hintIssued);
    const attempt={attemptId,activityId:session.activity.activityId,learnerId:session.learnerId,sequenceId:session.sequenceId,attemptNumber,answer,evaluation,correct:evaluation.correct===true,usedHint,createdAt:context.createdAt||new Date().toISOString()};
    await this.attemptsRepository.saveAttempt(attempt); session.attempts.push(attempt); session.hintIssued=session.hintIssued||feedback.kind==='hint';
    let xp={points:0,awarded:false}, progress=null, badges=[];
    if(evaluation.correct===true&&evaluation.masteryEligible!==false) {
      xp=await this.xpEngine.award(session.activity,{learnerId:session.learnerId,attemptId,completionId:session.sessionId,completed:true,correct:true,attemptNumber,usedHint,createdAt:attempt.createdAt});
      progress=await this.progressEngine.update({sequenceId:session.sequenceId,activityId:session.activity.activityId,skillIds:session.activity.skills||[],mastered:true,learnerId:session.learnerId});
      if(this.badgesEngine) badges=await this.badgesEngine.evaluateAndAward({completedActivities:progress.completedActivityIds.length,hasVerifiedSuccess:true,awardedAt:attempt.createdAt});
      session.completed=true;
    }
    const remediation=this.remediationEngine?.suggest({activities:context.availableActivities||[],currentActivityId:session.activity.activityId,skillErrors:context.skillErrors||{},attemptHistory:session.attempts})||[];
    return {attempt,evaluation,feedback,xp,progress,badges,remediation,completed:session.completed};
  }
}
