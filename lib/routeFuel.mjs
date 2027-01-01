// Imperial gallon conversion. This is an estimated fuel difference, never telemetry.
export function fuelDifferenceLitres(miles,mpg){
 if(typeof miles!=='number'||!Number.isFinite(miles)||typeof mpg==='boolean'||mpg==null||String(mpg).trim()==='')return null;
 const economy=Number(mpg);
 if(!Number.isFinite(economy)||economy<5||economy>150)return null;
 return Math.round(miles/economy*4.54609*100)/100;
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
 const fuel=litres===null||price===null?null:Math.round(litres*price*100)/100;
 const time=rate===null?null:Math.round(minutes/60*rate*100)/100;
 return {litres:litres===null?null:Math.round(litres*100)/100,fuel,time,combined:fuel===null||time===null?null:Math.round((fuel+time)*100)/100};
}
export function roadScheduleReview(legs,calculatedAt,buffer=15,now=Date.now()){
 const values=Array.isArray(legs)?legs:[],stamp=Date.parse(calculatedAt),age=Number.isFinite(stamp)?now-stamp:NaN;
 const stale=!Number.isFinite(age)||age<0||age>=10*60000;
 const valid=values.filter(l=>Number.isFinite(l?.slackMinutes));
 return {stale,missing:valid.length!==values.length||!values.length,late:valid.filter(l=>l.slackMinutes<0).length,tight:valid.filter(l=>l.slackMinutes>=0&&l.slackMinutes<buffer).length,minSlack:valid.length?Math.min(...valid.map(l=>l.slackMinutes)):null};
}
