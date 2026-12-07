// Customer Activity presentation rules shared by web and native.
import {jobQuoteCopy,canShowJobQuote} from './jobQuoteSignals.mjs';
function baseActivityStage(status:unknown){
 const v=String(status||'').trim().toLowerCase().replace(/_/g,' ');
 if(/cancelled|canceled|expired|declined/.test(v))return {step:-1,decision:false,tone:'#9B5141',next:'Request closed',action:'View record',waiting:false};
 if(/completed|paid|aftercare|invoice/.test(v))return {step:3,decision:v==='invoice'||/invoice awaiting/.test(v),tone:'#287E66',next:/invoice/.test(v)?'Review the invoice':'Review the completed work',action:'View record',waiting:false};
 if(v==='visit'||/visit time proposed|appointment proposed/.test(v))return {step:2,decision:true,tone:'#287E66',next:'Confirm a visit time',action:'Review visit',waiting:false};
 if(v==='visit to arrange')return {step:2,decision:false,tone:'#AF791B',next:'Arrange a visit time',action:'View visit',waiting:false};
 if(v==='matched')return {step:1,decision:false,tone:'#287E66',next:'Check for an arrival update',action:'View arrival',waiting:false};
 if(/booked|accepted|matched|en route|on the way|on my way|arrived|in progress|on site/.test(v))return {step:2,decision:false,tone:'#287E66',next:/arrived|in progress|on site/.test(v)?'Follow the work in progress':'Track your appointment',action:'View booking',waiting:false};
 if(v==='quote'||/quote awaiting/.test(v))return {step:1,decision:true,tone:'#AF791B',next:'Decide on the quote',action:'Review quote',waiting:false};
 if(v==='offer'||v==='offered'||/offer received|new offer/.test(v))return {step:1,decision:true,tone:'#C65A38',next:'Review the offer',action:'Review offer',waiting:false};
 return {step:0,decision:false,tone:'#809695',next:'Waiting for trades to respond',action:'View request',waiting:true};
}
export function activityStage(status:unknown,quotes=0){
 const stage=baseActivityStage(status);
 const next=stage.step>=0&&canShowJobQuote(status)?jobQuoteCopy(quotes,'customer'):'';
 return next?{...stage,decision:true,waiting:false,action:next,next}:stage;
}
export function activityTrade(trade: unknown){
 const t=String(trade||'').toLowerCase();
 if(/plumb|drain/.test(t))return {key:'plumbing',bg:'#FBE7DF',ink:'#AC4E32'};
 if(/lock|security/.test(t))return {key:'locksmith',bg:'#E5EAEF',ink:'#315863'};
 if(/electric/.test(t))return {key:'electrical',bg:'#FBF0DC',ink:'#926314'};
 if(/heat|gas|boiler/.test(t))return {key:'heating',bg:'#E1F0E8',ink:'#28745C'};
 if(/carpent|joiner|wood/.test(t))return {key:'carpentry',bg:'#F8EADC',ink:'#9D5D2C'};
 if(/garden|landscap/.test(t))return {key:'garden',bg:'#E4EFE1',ink:'#476D42'};
 return {key:'general',bg:'#E7EFED',ink:'#315F60'};
}
export function activityMatches(filter: unknown,status: unknown,urgency: unknown,quotes=0){
 const stage=activityStage(status,quotes);
 return filter==='decision'?stage.decision:filter==='urgent'?/urgent/i.test(String(urgency||'')):filter==='waiting'?stage.waiting:true;
}
