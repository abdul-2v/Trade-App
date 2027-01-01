import assert from 'node:assert/strict';
import {coarseJobArea,groupJobAreas,jobAreaLabel,ukDayKey,offsetDay,dayStrip,dateHeading,jobTime,orderAgenda} from '../lib/jobsWorkspace.mjs';
assert.deepEqual(coarseJobArea(52.63428,-1.13662),{lat:52.65,lng:-1.15});
assert.equal(coarseJobArea(null,-1),null);
assert.equal(coarseJobArea(92,-1),null);
const area=coarseJobArea(52.63428,-1.13662);
const groups=groupJobAreas([{key:'a',area,urgent:false},{key:'b',area,urgent:true},{key:'c',area:null,urgent:false}]);
assert.equal(groups.length,1);assert.equal(groups[0].count,2);assert.deepEqual(groups[0].keys,['a','b']);assert.equal(groups[0].urgent,true);
assert.equal(jobAreaLabel('LE5 4AB'),'LE5');assert.equal(jobAreaLabel('21 Main Street'),'');assert.equal(jobAreaLabel('Humberstone'),'Humberstone');
assert.equal(ukDayKey('2026-07-12T23:30:00Z'),'2026-07-13');
assert.equal(ukDayKey('2026-12-21T23:30:00Z'),'2026-12-21');
assert.equal(offsetDay('2026-12-31',1),'2027-01-01');assert.equal(dayStrip('2026-12-30')[2].key,'2027-01-01');
assert.equal(dateHeading('2026-12-21','2026-12-21').title,'Today');assert.equal(jobTime('2026-07-12T09:00:00Z'),'10:00');
assert.deepEqual(orderAgenda([{id:'b',start:'2026-07-13T12:00:00Z'},{id:'a',start:'2026-07-12T23:30:00Z'},{id:'c',start:null},{id:'d',start:'2026-07-14T10:00:00Z'}],'2026-07-13').map(x=>x.id),['a','b']);
console.log('Jobs workspace: broad-area grouping, address minimisation, UK calendar dates and agenda ordering passed.');

import {readFileSync} from 'node:fs';
const workspace=readFileSync(new URL('../JobWorkspace.tsx',import.meta.url),'utf8');
const offerView=workspace.slice(workspace.indexOf('function ReviewOfferOverview('),workspace.indexOf('export function JobDetailOverview('));
assert(offerView.includes('Job brief')&&offerView.includes('Recent conversation')&&offerView.includes('milestones.map'));
assert(offerView.indexOf('Job brief')<offerView.indexOf('milestones.map')&&offerView.indexOf('milestones.map')<offerView.indexOf('>Location<'));
assert(offerView.includes('coarseJobArea(job.request.latitude,job.request.longitude)')&&offerView.includes('showPin={false}')&&!offerView.includes('exactLocation'),'Offer map must never use the assigned property address or an exact pin');
assert(workspace.includes("jobBucket(job)==='offers'&&role==='tradesperson'"),'All unaccepted trade offers use the compact review; active/customer jobs retain their details');
const app=readFileSync(new URL('../App.tsx',import.meta.url),'utf8');
const review=app.slice(app.indexOf('const job=selectedJob.job,urgent='),app.indexOf('visible={testPackMenu}'));
assert(review.includes('Review offer')&&review.includes('compact={bucket===\'offers\'}'));
assert(review.indexOf('</ScrollView>')<review.indexOf('Accept job'),'Acceptance actions remain fixed outside the scroll view');
assert(review.includes("respondToOffer(job,'accepted')")&&review.includes("respondToMarketOffer(market,'accepted')"));
console.log('Compact offer review structure, coarse preview and fixed acceptance actions passed.');

// Calendar private jobs and fair overrun planning are part of the jobs suite.
import './test-job-planning.mjs';
