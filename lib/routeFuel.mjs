// Imperial gallon conversion. This is an estimated fuel difference, never telemetry.
export function fuelDifferenceLitres(miles,mpg){
 if(typeof miles!=='number'||!Number.isFinite(miles)||typeof mpg==='boolean'||mpg==null||String(mpg).trim()==='')return null;
 const economy=Number(mpg);
 if(!Number.isFinite(economy)||economy<5||economy>150)return null;
 const value=miles/economy*4.54609;return Math.sign(value)*Math.round(Math.abs(value)*100)/100;
}
const decimal=(value,min,max)=>{
 if(typeof value!=='string'&&typeof value!=='number')return null;
 const raw=String(value).trim().replace(',','.');
 if(!/^\d+(?:\.\d{1,2})?$/.test(raw))return null;
 const n=Number(raw);return Number.isFinite(n)&&n>=min&&n<=max?n:null;
};
export function roadCostScenario({miles,minutes,mpg,fuelPrice,hourlyValue}){
 if(!Number.isFinite(miles)||!Number.isFinite(minutes)||Math.abs(miles)>10000||Math.abs(minutes)>100000)return null;
 const economy=decimal(mpg,5,150),price=decimal(fuelPrice,.01,10),rate=decimal(hourlyValue,0,1000);
 const litres=economy===null?null:miles/economy*4.54609;
 const fuel=litres===null||price===null?null:Math.sign(litres)*Math.round(Math.abs(litres*price)*100)/100;
 const time=rate===null?null:Math.sign(minutes)*Math.round(Math.abs(minutes/60*rate)*100)/100;
 return {litres:litres===null?null:Math.sign(litres)*Math.round(Math.abs(litres)*100)/100,fuel,time,combined:fuel===null||time===null?null:Math.sign(fuel+time)*Math.round(Math.abs(fuel+time)*100)/100};
}
export function roadScheduleReview(legs,calculatedAt,buffer=15,now=Date.now()){
 const values=Array.isArray(legs)?legs:[],stamp=Date.parse(calculatedAt),age=Number.isFinite(stamp)?now-stamp:NaN;
 const stale=!Number.isFinite(age)||age<0||age>=10*60000;
 const valid=values.filter(l=>Number.isFinite(l?.slackMinutes));
 return {stale,missing:valid.length!==values.length||!values.length,late:valid.filter(l=>l.slackMinutes<0).length,tight:valid.filter(l=>l.slackMinutes>=0&&l.slackMinutes<buffer).length,minSlack:valid.length?Math.min(...valid.map(l=>l.slackMinutes)):null};
}

// An arrival-only sensitivity scenario using the existing route's rounded
// travel times. Early-arrival waiting absorbs delays before they propagate.
// It does not request new traffic predictions or certify the final finish.
export function roadDelayScenario(legs,calculatedAt,percent,buffer=15,now=Date.now()){
 const review=roadScheduleReview(legs,calculatedAt,buffer,now);
 if(review.stale||review.missing||!Number.isInteger(percent)||percent<0||percent>100||!Number.isInteger(buffer)||buffer<0||buffer>240||legs.length>5)return null;
 const ids=new Set(),visits=[];let carry=0,addedDriving=0;
 for(const leg of legs){
  if(!leg||typeof leg.id!=='string'||!leg.id||ids.has(leg.id)||!Number.isInteger(leg.drivingMinutes)||leg.drivingMinutes<0||leg.drivingMinutes>1440||!Number.isInteger(leg.slackMinutes)||Math.abs(leg.slackMinutes)>1440)return null;
  ids.add(leg.id);
  const extra=Math.ceil(leg.drivingMinutes*percent/100),delay=carry+extra,slack=leg.slackMinutes-delay;
  carry=Math.max(0,delay-Math.max(0,leg.slackMinutes));
  addedDriving+=extra;visits.push({id:leg.id,addedDrivingMinutes:extra,arrivalDelayMinutes:delay,slackMinutes:slack});
 }
 return {percent,visits,extraDrivingMinutes:addedDriving,late:visits.filter(v=>v.slackMinutes<0).length,tight:visits.filter(v=>v.slackMinutes>=0&&v.slackMinutes<buffer).length,minSlack:Math.min(...visits.map(v=>v.slackMinutes)),remainingDelayMinutes:carry};
}
// Separate fuel, estimated non-fuel operating cost, entered road charges
// and the value of time. Blank inputs are never invented zero charges.
export function roadCostBreakdown(input){
 const basic=roadCostScenario(input);if(!basic)return null;
 const wearRate=decimal(input.wearPerMile,0,10),fixed=decimal(input.fixedCharges,0,10000);
 const round=value=>Math.sign(value)*Math.round((Math.abs(value)+Number.EPSILON)*100)/100;
 const wear=wearRate===null?null:round(input.miles*wearRate);
 const vehicle=basic.fuel===null||wear===null?null:round(basic.fuel+wear);
 return {...basic,wear,fixed,vehicle,vehicleAndCharges:vehicle===null||fixed===null?null:round(vehicle+fixed),vehicleAndTime:vehicle===null||basic.time===null?null:round(vehicle+basic.time)};
}
