import {collectiveOpen,collectivePence} from './nativeCollectiveTools.mjs';
import {civilUKDay,londonDay,vaultFileFingerprint} from './businessSuiteWorkflows.mjs';
const bounded=(value,min,max,label)=>{const text=String(value??'').trim();if(Array.from(text).length<min||Array.from(text).length>max)throw Error(label+' must be '+min+'–'+max+' characters.');return text;};
const fullPostcode=/\b(?:[A-Z]{1,2}\d[A-Z\d]?|GIR)\s?\d[A-Z]{2}\b/i;
export const containsCollectivePrivateDetails=value=>fullPostcode.test(value)||/\b[^\s@]+@[^\s@]+\.[^\s@]+\b/.test(value)||/(?:\+44\s?|0)\d(?:[\s()-]*\d){8,11}\b/.test(value)||/\b\d+\s+[A-Za-z][A-Za-z\s]{1,45}\b(?:street|road|avenue|lane|drive|close|court|crescent)\b/i.test(value);
export function validateCustomerCollective(draft,owner){
 const trade=bounded(draft.trade,2,60,'Trade'),service=bounded(draft.service,8,180,'Service'),area_label=bounded(draft.area,2,50,'Area'),desired_window=bounded(draft.window,0,130,'Time window');
 const target=String(draft.target??'').trim();
 if(!/^\d{1,2}$/.test(target)||Number(target)<2||Number(target)>25)throw Error('Choose 2–25 whole households.');
 if([trade,service,area_label,desired_window].some(containsCollectivePrivateDetails))throw Error('Use only a broad area or outward postcode. Remove exact addresses, full postcodes, phone numbers or emails.');
 return {organiser_id:owner,trade,service,area_label,desired_window:desired_window||null,target_homes:Number(target)};
}
export function groupProgress(group,now=Date.now()){
 const {member_count,target_homes}=group;
 const valid=Number.isInteger(member_count)&&member_count>=0&&Number.isInteger(target_homes)&&target_homes>=2&&target_homes<=25;
 if(!valid)return {valid:false,remaining:null,percent:null,open:collectiveOpen(group,now)};
 return {valid:true,remaining:Math.max(0,target_homes-member_count),percent:Math.min(100,Math.round(member_count/target_homes*100)),open:collectiveOpen(group,now)};
}
export function groupStatus(group,now=Date.now()){
 if(group.status!=='open')return 'Closed';
 if(!Number.isFinite(Date.parse(group.closes_at)))return 'Closing time unavailable';
 return collectiveOpen(group,now)?'Open':'Expired';
}
export function collectiveCustomerOffer(offer,today=londonDay()){
 const pence=collectivePence(offer.price_per_home),earliest=civilUKDay(offer.earliest_date);
 const active=offer.status==='active';
 const priceKnown=pence!==null,vatKnown=offer.includes_vat===true;
 const dateState=!offer.earliest_date?'To agree':!earliest?'Date unavailable':earliest<today?'Past suggested date — confirm availability':'Earliest '+earliest;
 return {pence,active,priceKnown,vatKnown,dateState,canEnquire:active&&priceKnown&&typeof offer.terms==='string'&&offer.terms.trim().length>=15};
}
export function draftCollectiveEnquiry(group,offer){
 const detail=collectiveCustomerOffer(offer);
 if(!detail.canEnquire)throw Error('The price or terms need clarification before preparing an enquiry.');
 const money=new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(detail.pence/100);
 return 'Hi, I am interested in your Tradar Collective indicative offer of '+money+' per home for '+group.service+' in '+group.area_label+'. Please confirm the full price including any applicable VAT and compulsory charges, exactly what is included for my property, any exclusions, your availability and an individual written quotation. Thanks.';
}

// Exact UTF-16 code-unit fingerprint; no TextEncoder requirement on native.
// Used only to pair a local retry token. Actual receipts compare full text.
export function collectiveMessageFingerprint(text){
 const bytes=new Uint8Array(text.length*2);
 for(let i=0;i<text.length;i++){const unit=text.charCodeAt(i);bytes[2*i]=unit&255;bytes[2*i+1]=unit>>>8;}
 return vaultFileFingerprint(bytes);
}
