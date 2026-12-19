import {bootstrapApp} from './app-bootstrap.js';
import {createRouter,navigate,parseRoute} from './router.js';
import {renderBottomNav} from '../ui/navigation/bottom-nav.js';
import {renderHome} from '../ui/renderers/home.js';
import {renderLearn} from '../ui/renderers/learn.js';
import {renderActivity} from '../ui/renderers/activity.js';
import {renderPortfolio} from '../ui/renderers/portfolio.js';
import {renderProfile} from '../ui/renderers/profile.js';

const view=document.querySelector('#view');
const nav=document.querySelector('#bottom-nav');
let state;
let stopRouter;
const lang={value:'ar'};
const t=value=>typeof value==='string'?value:(value?.[lang.value]||value?.ar||value?.en||'');
function setDirection(){document.documentElement.lang=lang.value;document.documentElement.dir=lang.value==='ar'?'rtl':'ltr';}
async function render(route){
 if(!state)return;
 setDirection();
 const page=route.name;
 renderBottomNav(nav,page==='activity'?'learn':page,navigate);
 view.replaceChildren();
 if(page==='home')await renderHome(view,state,{t,navigate});
 else if(page==='learn')await renderLearn(view,state,{t,navigate,sequenceId:route.params?.sequenceId});
 else if(page==='activity')await renderActivity(view,state,route.params,{t,navigate});
 else if(page==='portfolio')await renderPortfolio(view,state,{t});
 else if(page==='profile')await renderProfile(view,state,{t});
 view.focus({preventScroll:true});
}
try{
 state=await bootstrapApp();
 stopRouter=createRouter(render);
 document.querySelector('#language-toggle').addEventListener('click',()=>{
  lang.value=lang.value==='ar'?'en':'ar';
  render(parseRoute(location.hash));
 });
}catch(error){
 view.replaceChildren();
 const panel=document.createElement('section');panel.className='empty-state';
 const title=document.createElement('h2');title.textContent='تعذر تحميل التطبيق';
 const message=document.createElement('p');message.textContent=error.message||'حدث خطأ غير متوقع.';
 panel.append(title,message);view.append(panel);console.error(error);
}
window.addEventListener('pagehide',()=>{stopRouter?.();state?.db.close();});
