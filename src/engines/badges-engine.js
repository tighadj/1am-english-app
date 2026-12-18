export const BADGE_DEFINITIONS=Object.freeze({
 'first-steps':e=>e.completedActivities>=1&&e.hasVerifiedSuccess===true,
 'careful-listener':e=>e.listeningMastery===true&&e.listeningEvidence>=2,
 'reading-explorer':e=>e.readingMastery===true&&e.readingEvidence>=2,
 'young-writer':e=>e.writingMastery===true&&e.writingEvidence>=2,
 'sequence-master':e=>e.sequenceMastery===true&&e.masteredStages>=9
});
export class BadgesEngine {
 constructor({badgesRepository}){if(!badgesRepository)throw new TypeError('badgesRepository is required');this.repo=badgesRepository;}
 async evaluateAndAward(evidence={}) {
  const awarded=[];
  for(const [badgeId,qualifies] of Object.entries(BADGE_DEFINITIONS)){if(!qualifies(evidence)||await this.repo.get(badgeId))continue;const badge={badgeId,awardedAt:evidence.awardedAt||new Date().toISOString(),evidence:{...evidence}};await this.repo.save(badge);awarded.push(badge);}
  return awarded;
 }
}
