import test from 'node:test';
import assert from 'node:assert/strict';
import {STORE_NAMES,InMemoryAdapter,StorageDatabase,AttemptsRepository,XpEventsRepository,ProgressRepository,BadgesRepository} from '../src/storage/index.js';
import {evaluateAnswer,FeedbackEngine,XpEngine,BadgesEngine,ActivityEngine,ProgressEngine,RemediationEngine} from '../src/engines/index.js';
async function setup(){const adapter=new InMemoryAdapter({stores:STORE_NAMES});const db=await StorageDatabase.open({adapter});return{db,adapter};}
const activity=(responseType,extra={})=>({activityId:'test-activity',skills:['reading'],interaction:{responseType,...extra}});
test('evaluates single-choice, multiple-choice, fill-blank, ordering, matching, short and long text',()=>{
 assert.equal(evaluateAnswer(activity('single-choice',{expectedAnswer:'A'}),'A').correct,true);
 assert.equal(evaluateAnswer(activity('multiple-choice',{expectedAnswer:['a','b'],allowPartialCredit:true}),['a']).score,.5);
 assert.equal(evaluateAnswer(activity('fill-blank',{acceptedAnswers:['Every day'],caseSensitive:false}),'every DAY').correct,true);
 assert.equal(evaluateAnswer(activity('ordering',{expectedAnswer:['1','2']}),['1','2']).correct,true);
 assert.equal(evaluateAnswer(activity('matching',{expectedAnswer:[{left:'a',right:'1'}]}),[{left:'a',right:'1'}]).correct,true);
 assert.equal(evaluateAnswer(activity('short-text',{acceptedAnswers:['Hello'],caseSensitive:true}),'hello').correct,false);
 assert.equal(evaluateAnswer(activity('long-text',{acceptedAnswers:['I like reading']}),'free answer').requiresReview,true);
 assert.equal(evaluateAnswer(activity('self-assessment'),{confidence:5}).masteryEligible,false);
 assert.equal(evaluateAnswer(activity('audio-recording'),{transcript:'spoken words'}).masteryEligible,false);
});
test('feedback escalates hints and withholds solution while a hint remains',()=>{
 const engine=new FeedbackEngine(),task={feedback:{hints:[{level:1,message:'Hint one'},{level:2,message:'Hint two'}],explanation:'Full solution',example:'Example',maxAttempts:3,retryAllowed:true}};
 const first=engine.getFeedback(task,{correct:false},1);assert.equal(first.kind,'hint');assert.equal(first.solutionRevealed,false);assert.equal(first.message,'Hint one');
 const second=engine.getFeedback(task,{correct:false},2);assert.equal(second.kind,'hint');assert.equal(second.message,'Hint two');assert.equal(second.solutionRevealed,false);
 const third=engine.getFeedback(task,{correct:false},3);assert.equal(third.kind,'explanation');assert.equal(third.solutionRevealed,true);
});
test('awards first-try and hinted-correction XP once per deterministic event',async()=>{
 const{db}=await setup(),xp=new XpEngine({xpEventsRepository:new XpEventsRepository(db)}),task={activityId:'xp-task',xpPolicy:{completionPoints:5,firstTryBonus:2,correctionBonus:1,maxPointsPerActivity:6}};
 const first=await xp.award(task,{learnerId:'l1',completionId:'c1',completed:true,correct:true,attemptNumber:1});assert.equal(first.points,6);assert.equal(first.awarded,true);
 const duplicate=await xp.award(task,{learnerId:'l1',completionId:'c1',completed:true,correct:true,attemptNumber:1});assert.equal(duplicate.duplicate,true);assert.equal(await db.count('xpEvents'),1);
 const correction=await xp.award(task,{learnerId:'l1',completionId:'c2',completed:true,correct:true,attemptNumber:2,usedHint:true});assert.equal(correction.points,1);
 assert.equal((await xp.award(task,{completed:true,correct:true,openedOnly:true})).points,0);
 assert.equal((await xp.award(task,{completed:true,correct:true,technicalFailure:true})).points,0);
});
test('badges require evidence and mastery, not XP or self-assessment alone',async()=>{
 const{db}=await setup(),engine=new BadgesEngine({badgesRepository:new BadgesRepository(db)});
 assert.deepEqual(await engine.evaluateAndAward({xp:99999,selfAssessment:true}),[]);
 const earned=await engine.evaluateAndAward({completedActivities:1,hasVerifiedSuccess:true});assert.equal(earned.some(b=>b.badgeId==='first-steps'),true);
 assert.deepEqual(await engine.evaluateAndAward({completedActivities:1,hasVerifiedSuccess:true}),[]);
});
test('runs complete activity lifecycle with Slice 2 in-memory repositories',async()=>{
 const{db}=await setup(),attempts=new AttemptsRepository(db),xp=new XpEngine({xpEventsRepository:new XpEventsRepository(db)}),progress=new ProgressEngine({progressRepository:new ProgressRepository(db)}),badges=new BadgesEngine({badgesRepository:new BadgesRepository(db)});
 const engine=new ActivityEngine({attemptsRepository:attempts,xpEngine:xp,progressEngine:progress,feedbackEngine:new FeedbackEngine(),answerEvaluator:evaluateAnswer,remediationEngine:new RemediationEngine(),badgesEngine:badges});
 const task={activityId:'life-cycle',skills:['reading'],interaction:{responseType:'single-choice',expectedAnswer:'yes'},feedback:{hints:[{level:1,message:'Look again'}],maxAttempts:2},xpPolicy:{completionPoints:4,firstTryBonus:1}};
 const started=engine.start(task,{learnerId:'learner-1'}),output=await engine.submitAnswer(started.sessionId,'yes');
 assert.equal(output.completed,true);assert.equal(output.xp.points,5);assert.equal(await db.count('activityAttempts'),1);assert.equal(await db.count('xpEvents'),1);
 assert.equal((await db.get('courseProgress','learner-1:sequence-1')).masteredActivityIds.includes('life-cycle'),true);
});
test('suggests remediation after repeated errors in a weak skill',()=>{
 const engine=new RemediationEngine({minimumRepeatedErrors:2}),suggestions=engine.suggest({currentActivityId:'hard',activities:[{activityId:'hard',skills:['reading']},{activityId:'easy',skills:['reading'],supportLevel:'guided-comprehension',activityType:'reading-comprehension'}],attemptHistory:[{activityId:'hard',correct:false},{activityId:'hard',correct:false}]});
 assert.equal(suggestions.length,1);assert.equal(suggestions[0].activityId,'easy');
});
