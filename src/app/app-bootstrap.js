import {loadSequence} from '../content/course-loader.js';
import {StorageDatabase,DATABASE_NAME,SCHEMA_VERSION,STORE_NAMES,IndexedDBAdapter,ProfileRepository,ProgressRepository,AttemptsRepository,XpEventsRepository,BadgesRepository,PortfolioRepository} from '../storage/index.js';
import {ActivityEngine,FeedbackEngine,XpEngine,BadgesEngine,ProgressEngine,RemediationEngine,evaluateAnswer} from '../engines/index.js';
import {createSpeechService} from '../services/speech/speech-service.js';
import {PortfolioService} from '../services/portfolio-service.js';
import {createPrintService} from '../services/print-service.js';
import {createExportService} from '../services/export-service.js';
export async function bootstrapApp({baseUrl=new URL('../../',import.meta.url),fetchImpl=globalThis.fetch,indexedDB=globalThis.indexedDB}={}){
 const asset=path=>new URL(path,baseUrl).href;
 const sequence=await loadSequence({sequenceUrl:asset('data/courses/english/1am/sequences/sequence-1.json'),schemaUrl:asset('data/schemas/data-schema-v1.json'),fetchImpl});
 const adapter=new IndexedDBAdapter({indexedDB,name:DATABASE_NAME,version:SCHEMA_VERSION,stores:STORE_NAMES});
 const db=await StorageDatabase.open({adapter});
 const repositories={profiles:new ProfileRepository(db),progress:new ProgressRepository(db),attempts:new AttemptsRepository(db),xpEvents:new XpEventsRepository(db),badges:new BadgesRepository(db),portfolio:new PortfolioRepository(db)};
 const feedbackEngine=new FeedbackEngine(),xpEngine=new XpEngine({xpEventsRepository:repositories.xpEvents}),progressEngine=new ProgressEngine({progressRepository:repositories.progress}),badgesEngine=new BadgesEngine({badgesRepository:repositories.badges}),remediationEngine=new RemediationEngine();
 const activityEngine=new ActivityEngine({attemptsRepository:repositories.attempts,xpEngine,progressEngine,feedbackEngine,answerEvaluator:evaluateAnswer,remediationEngine,badgesEngine});
 const portfolio=new PortfolioService({portfolioRepository:repositories.portfolio,attemptsRepository:repositories.attempts,badgesRepository:repositories.badges,progressRepository:repositories.progress,xpEventsRepository:repositories.xpEvents});
 const services={speech:createSpeechService(),portfolio,print:createPrintService({portfolioService:portfolio}),export:createExportService({portfolioService:portfolio})};
 return{sequence,db,repositories,services,engines:{activityEngine,feedbackEngine,xpEngine,progressEngine,badgesEngine,remediationEngine}};
}