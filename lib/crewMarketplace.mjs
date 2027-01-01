import {documentPricePence} from './documentMoney.mjs';
import {civilUKDay,londonDay} from './businessSuiteWorkflows.mjs';
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export function parseCrewUKTime(value){
 const match=String(value??'').trim().match(/^(\d{4}-\d{2}-\d{2}) ([01]\d|2[0-3]):([0-5]\d)$/);
 if(!match||!civilUKDay(match[1]))return null;
 const date=match[1],time=match[2]+':'+match[3];
 const utc=Date.parse(date+'T'+time+':00Z');
 const candidates=[utc,utc-3600000].filter(ms=>{
  const parts=Object.fromEntries(clock.formatToParts(new Date(ms)).map(x=>[x.type,x.value]));
  return parts.year+'-'+parts.month+'-'+parts.day===date&&parts.hour+':'+parts.minute===time;
 });
 // Ambiguous clock-change hour must be clarified; do not silently choose an offset.
 return candidates.length===1?new Date(candidates[0]).toISOString():null;
}
const field=(value,min,max,label)=>{const text=String(value??'').trim();if(text.length<min||text.length>max)throw Error(label+' must be '+min+'–'+max+' characters.');return text;};
export function crewPayDetails({kind,unit,amount,start,end,positions},now=new Date()){
 if(!['helper','skilled','apprentice'].includes(kind))throw Error('Choose a Crew role.');
 if(!londonDay(now))throw Error('Check the current date before posting.');
 const pence=documentPricePence(amount,99999999);
 if(pence===null||pence<=0)throw Error('Enter a positive advertised amount with up to two decimal places.');
 const count=String(positions??'').trim();
 if(!/^\d{1,2}$/.test(count)||Number(count)<1||Number(count)>20)throw Error('Enter 1–20 whole positions.');
 if(!['hour','day'].includes(unit)||kind==='apprentice'&&unit!=='hour')throw Error('Use an hourly apprenticeship rate or an hourly/daily rate for other Crew.');
 const startText=kind==='apprentice'?'':String(start??'').trim(),endText=kind==='apprentice'?'':String(end??'').trim();
 const startsAt=startText?parseCrewUKTime(startText):null,endsAt=endText?parseCrewUKTime(endText):null;
 if((startText&&!startsAt)||(endText&&!endsAt)||Boolean(startsAt)!==Boolean(endsAt))throw Error('Enter both valid UK times (YYYY-MM-DD HH:mm) or leave both blank. Clock-change gaps or repeated times are not allowed.');
 const minutes=startsAt&&endsAt?(Date.parse(endsAt)-Date.parse(startsAt))/60000:null;
 if(minutes!==null&&minutes<=0)throw Error('End must be after start.');
 if(startsAt&&Date.parse(startsAt)<=now.getTime())throw Error('Choose a future start time for a new listing.');
 if(unit==='day'&&(minutes===null||minutes>1440))throw Error('Daily pay requires one shift of up to 24 hours.');
 // Official GOV.UK rates published for April 2026 and April 2027, checked
 // 2027-01-01. Use the higher pilot floor if the advertised work or the
 // default 30-day undated listing horizon reaches the next rate period.
 // This remains an indicative conservative check, not entitlement advice.
 const rateDay=londonDay(endsAt?new Date(endsAt):new Date(now.getTime()+30*86400000));
 if(!rateDay||rateDay<'2026-04-01'||rateDay>='2028-04-01')throw Error('The Crew pilot wage rates need review for this work date before posting. Check the current rates.');
 const floor=rateDay>='2027-04-01'?(kind==='apprentice'?831:1321):(kind==='apprentice'?800:1271);
 const minPay=unit==='day'?Math.ceil(floor*minutes/60):floor;
 if(pence<minPay)throw Error('Advertised pay is below the current Crew pilot floor of £'+(minPay/100).toFixed(2)+' for these terms.');
 return {pence,count:Number(count),startsAt,endsAt,minutes,minimumPence:minPay,effectiveHourlyPence:unit==='day'?Math.floor(pence*60/minutes):pence,
  totalPence:unit==='day'?pence*Number(count):minutes===null?null:Math.ceil(pence*minutes/60)*Number(count)};
}
export function validateCrewRequest(draft,owner,now=new Date()){
 const details=crewPayDetails(draft,now);
 const basis=draft.kind==='apprentice'?'employment':draft.basis;
 if(!['employment','self_employed','to_confirm'].includes(basis))throw Error('Choose the intended working arrangement.');
 return {payload:{owner_id:owner,kind:draft.kind,title:field(draft.title,8,100,'Job title'),trade:field(draft.trade,2,60,'Trade'),
  area_label:field(draft.area,2,80,'Area'),description:field(draft.description,30,1500,'Description'),starts_at:details.startsAt,ends_at:details.endsAt,
  pay_amount:details.pence/100,pay_unit:draft.unit,positions:details.count,employment_basis:basis,status:'open'},details};
}
export function crewRequestStatus(row,now=Date.now()){
 if(row.status!=='open')return 'closed';
 const expiry=Date.parse(row.expires_at),end=row.ends_at?Date.parse(row.ends_at):Infinity;
 if(!Number.isFinite(expiry)||Number.isNaN(end))return 'review';
 if(expiry<=now||end<=now)return 'expired';
 return 'open';
}
export function crewRowMatches(row,payload){
 if(!row)return false;
 return Object.entries(payload).every(([key,value])=>{
  const actual=row[key];
  if(['starts_at','ends_at'].includes(key)&&value!==null&&actual!==null)return Date.parse(actual)===Date.parse(value);
  if(key==='pay_amount')return documentPricePence(actual,99999999)===documentPricePence(value,99999999);
  return actual===value;
 });
}
export function crewApplicationNote(value){return field(value,10,800,'Application note');}
export function crewMessageText(value){return field(value,1,1500,'Message');}
