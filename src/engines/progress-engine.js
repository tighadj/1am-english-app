export class ProgressEngine {
  constructor({progressRepository}) { if(!progressRepository) throw new TypeError('progressRepository is required'); this.repo=progressRepository; }
  async update({sequenceId,activityId,skillIds=[],mastered=false,completed=true,learnerId='anonymous'}) {
    const progressId=learnerId+':'+sequenceId;
    const previous=await this.repo.get(progressId)||{progressId,sequenceId,learnerId,completedActivityIds:[],masteredActivityIds:[],skillEvidence:{}};
    const completedIds=new Set(previous.completedActivityIds||[]), masteredIds=new Set(previous.masteredActivityIds||[]);
    const newlyMastered=mastered&&!masteredIds.has(activityId);
    if(completed) completedIds.add(activityId); if(mastered) masteredIds.add(activityId);
    const skillEvidence={...(previous.skillEvidence||{})};
    if(newlyMastered) for(const skill of skillIds) skillEvidence[skill]={...(skillEvidence[skill]||{}),verifiedSuccesses:(skillEvidence[skill]?.verifiedSuccesses||0)+1};
    const record={...previous,completedActivityIds:[...completedIds],masteredActivityIds:[...masteredIds],skillEvidence,updatedAt:new Date().toISOString()};
    await this.repo.saveProgress(record); return record;
  }
}
