import assert from 'node:assert/strict';
import {guides,findGuides,guidesForRole,topicForScreen,topicLabels,guideCategories,guideForOfferMode,offerModeForGuide,offerGuideLabels} from '../lib/userGuides.mjs';
assert.equal(new Set(guides.map(g=>g.id)).size,guides.length);
for(const role of ['customer','tradesperson']){const allowed=guidesForRole(role);assert(allowed.length>=12);for(const topic of Object.keys(topicLabels)){const results=findGuides(role,topic);assert(results.length,role+' '+topic);assert(results.every(g=>g.role===role||g.role==='both'))}for(const g of allowed){assert(g.steps.length>=3);assert(g.title&&g.description&&g.note);assert(findGuides(role,'all',g.title).some(x=>x.id===g.id))}assert(findGuides(role,'home','quote').length);assert(!findGuides(role,'all','zzz-no-match').length)}
assert(!guidesForRole('customer').some(g=>g.id==='review-offer'));assert(!guidesForRole('tradesperson').some(g=>g.id==='garage'));assert.equal(topicForScreen('tradeJobs','tradesperson'),'jobs');assert.equal(topicForScreen('discover','customer'),'tools');assert.equal(topicForScreen('inbox-activity','customer'),'inbox');console.log('Role-specific guide catalog, contextual topics and search passed ('+guides.length+' articles)');

for(const role of ['customer','tradesperson']){
 const available=guidesForRole(role),topics=guideCategories(role);
 assert.equal(topics.reduce((sum,t)=>sum+t.count,0),available.length,'Each article belongs to exactly one topic');
 assert(topics.every(t=>t.count===findGuides(role,t.id).length));
 assert(available.every(g=>g.stepTitles.length===g.steps.length&&g.stepTitles.every(t=>typeof t==='string'&&t.trim())));
 assert(findGuides(role,'map','quote').length>0,'Search must cross category boundaries');
}
assert(guides.find(g=>g.id==='availability').steps.some(s=>s.includes('press Go online')));
assert(guides.find(g=>g.id==='review-offer').steps.some(s=>s.includes('Jobs → Active')));
import fs from 'node:fs';
const guideScreen=fs.readFileSync(new URL('../TradarGuide.tsx',import.meta.url),'utf8');assert(guideScreen.includes('guideCategories(role)')&&guideScreen.includes('All topics')&&guideScreen.includes('guide.stepTitles[i]')&&!guideScreen.includes('<ScrollView horizontal'),'Guide categories must be fully discoverable without a horizontal rail');

const expectedModes={urgent:'urgent-offers',flexible:'flexible-offers',route:'on-my-way-offers',street_run:'street-run-offers'};
for(const [mode,id] of Object.entries(expectedModes)){
 const article=guideForOfferMode('tradesperson',mode);
 assert.equal(article?.id,id);
 assert.equal(article.role,'tradesperson');
 assert.equal(article.topic,'jobs');
 assert.equal(offerModeForGuide(id),mode);
 assert.equal(guideForOfferMode('customer',mode),null);
 assert.ok(article.steps.length>=6&&article.stepTitles.includes('Example'),'Every offer mode has practical guidance and an example');
 assert.ok(article.steps.some(step=>/price|quote|fee|budget/i.test(step)));
 assert.ok(offerGuideLabels[mode]);
}
assert.equal(guideForOfferMode('tradesperson','all'),null);
assert.equal(guideForOfferMode('tradesperson',undefined),null);
assert.equal(guideForOfferMode('tradesperson','__proto__'),null);
assert.equal(offerModeForGuide('review-offer'),null);
assert.deepEqual(findGuides('tradesperson','jobs').slice(0,4).map(g=>g.id),Object.values(expectedModes),'The four types are visible first in Jobs guides');
assert.match(guideForOfferMode('tradesperson','urgent').steps.join(' '),/one-hour response window/);
assert.match(guideForOfferMode('tradesperson','route').steps.join(' '),/one additional visit/);
assert.match(guideForOfferMode('tradesperson','street_run').steps.join(' '),/one to four/);
assert.ok(guideScreen.includes('guideForOfferMode(role,offerMode)')&&guideScreen.includes('onShowOffers(selectedMode)')&&guideScreen.includes('offerGuideLabels[selectedMode]'),'Contextual article and return-to-offers action are wired');
console.log('Four job-mode guides, contextual routing, role access, pricing and examples passed');
