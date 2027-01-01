import assert from 'node:assert/strict';
import {validateCustomerCollective,groupProgress,groupStatus,collectiveCustomerOffer,draftCollectiveEnquiry} from '../lib/customerCollectiveIntelligence.mjs';
const draft={trade:'Roofing',area:'Leicester LE4',service:'Annual gutter clearance',window:'Next month',target:'5'};
const group={...validateCustomerCollective(draft,'owner'),status:'open',closes_at:'2027-01-02T00:00:00Z',member_count:7};
assert.equal(group.target_homes,5);
assert.deepEqual(groupProgress(group,Date.parse('2027-01-01')),{valid:true,remaining:0,percent:100,open:true});
assert.equal(groupStatus(group,Date.parse('2027-01-02')),'Expired');
assert.equal(groupProgress({...group,target_homes:0}).valid,false);
for(const invalid of [{area:'LE4 1AA'},{area:'12 High Street'},{service:'Gutter clearing call 07700 900123'},{window:'Email test@example.test'},{target:'5.0'},{target:'26'}])assert.throws(()=>validateCustomerCollective({...draft,...invalid},'owner'));
const offer={id:'offer',price_per_home:'35.15',includes_vat:false,terms:'Includes standard gutter clearance',earliest_date:'2026-12-01',status:'active'};
assert.deepEqual(collectiveCustomerOffer(offer,'2027-01-01'),{pence:3515,active:true,priceKnown:true,vatKnown:false,dateState:'Past suggested date — confirm availability',canEnquire:true});
assert.equal(collectiveCustomerOffer({...offer,price_per_home:null}).canEnquire,false);
assert.equal(collectiveCustomerOffer({...offer,status:'withdrawn'}).canEnquire,false);
const body=draftCollectiveEnquiry(group,offer);assert.match(body,/£35\.15/);assert.match(body,/VAT and compulsory charges/);assert.match(body,/individual written quotation/);
console.log('Customer Collective: bounded group details, privacy checks, server count goal (not capacity), expiry, exact per-home price, VAT uncertainty and contextual written quote enquiry passed.');

await import('./test-collective-scenario.mjs');
