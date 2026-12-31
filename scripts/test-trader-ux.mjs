import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bottomTabLayout,tradeTabLabels,androidTradeTabLayout} from '../lib/phoneLayout.mjs';
const source=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
// Stable, labelled tab slots on ordinary screens, accessible fallback at large
// fonts, split-screen and short landscape. Never shrink the original targets.
for(const width of [360,375,390,430,768]){
 const viewport={width,height:700,fontScale:1};
 assert.equal(tradeTabLabels(viewport),true);
 assert.ok(bottomTabLayout(viewport,6,44).itemWidth>=48);
}
for(const viewport of [{width:300,height:700,fontScale:1},{width:390,height:700,fontScale:1.5},{width:390,height:350,fontScale:1}]){
 assert.equal(tradeTabLabels(viewport),false);
}
assert.equal(androidTradeTabLayout({width:390,height:700,fontScale:1}).labelled,true);
const app=source('App.tsx');
const home=app.slice(app.indexOf('function TradeHomeScreen('),app.indexOf('function TradeJobsEmptyMotion('));
// Execute the actual hide and undo callbacks in isolation against local state.
const body=home.slice(home.indexOf('const hideHomeOffer='),home.indexOf('const undoHideHomeOffer=')+
 home.slice(home.indexOf('const undoHideHomeOffer=')).indexOf('};')+2).replace('(id:string)','(id)');
let hidden=[],last=null,index=3;
const callbacks=()=>new Function('setHiddenHomeOfferIds','setLastHiddenHomeOfferId','lastHiddenHomeOfferId','setHomeOfferIndex',body+';return {hideHomeOffer,undoHideHomeOffer}')(f=>{hidden=f(hidden)},id=>{last=id},last,i=>{index=i});
callbacks().hideHomeOffer('a');callbacks().hideHomeOffer('b');callbacks().hideHomeOffer('b');
assert.deepEqual(hidden,['a','b']);callbacks().undoHideHomeOffer();assert.deepEqual(hidden,['a']);assert.equal(last,null);assert.equal(index,0);
callbacks().undoHideHomeOffer();assert.deepEqual(hidden,['a']);
// Ensure feedback is scoped to the accepted row and never a different request.
assert.match(app,/acceptedNotice\?\.source===selectedJob\.source&&acceptedNotice\.requestId===String\(job\.request\.id\)&&bucket==='active'/);
assert.match(app,/if\s*\(error \|\| !updatedRequest\)[\s\S]*?return;[\s\S]*?if\(next==='completed'\)Alert\.alert/);
assert.match(app,/if\s*\(error \|\| !updatedJob\)[\s\S]*?return;[\s\S]*?if\(next==='completed'\)Alert\.alert/);
assert.match(app,/profileCompletion!==null&&<View accessibilityRole="progressbar"/);
const tools=source('TradeToolsHub.tsx');
for(const action of ['Hire help',"I'm available",'Post group offer','Assign crew work'])assert.ok(tools.includes(action));
assert.match(tools,/accessibilityLabel="Find a tool"/);
assert.match(source('AccountOnboardingScreen.tsx'),/now:trade\?step:step\+1/);
assert.match(source('JobWorkspace.tsx'),/progress\*80\/\(milestones\.length-1\)/);
console.log('Trader UX: responsive labels, reversible hiding, confirmed feedback, progress, tools and setup passed.');
