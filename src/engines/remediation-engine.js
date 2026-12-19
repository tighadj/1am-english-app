export class RemediationEngine {
 constructor({minimumRepeatedErrors=2}={}){this.threshold=minimumRepeatedErrors;}
 suggest({activities=[],currentActivityId,skillErrors={},attemptHistory=[]}={}) {
  const current=activities.find(a=>a.activityId===currentActivityId),weakSkills=new Set(current?.skills?.filter(skill=>(skillErrors[skill]||0)>=this.threshold)||[]),recent=attemptHistory.filter(item=>item.activityId===currentActivityId&&!item.correct);
  if(recent.length>=this.threshold)for(const skill of current?.skills||[])weakSkills.add(skill);
  if(!weakSkills.size)return[];
  return activities.filter(a=>a.activityId!==currentActivityId&&(a.activityType==='remediation'||a.supportLevel==='recognition'||a.supportLevel==='guided-comprehension')&&a.skills?.some(skill=>weakSkills.has(skill))).map(a=>({activityId:a.activityId,reason:'repeated-errors-or-weak-skill',targetSkills:a.skills.filter(skill=>weakSkills.has(skill))}));
 }
}
