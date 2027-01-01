import {parseProfitPence,profitScenario} from './nativeProfitTools.mjs';
const empty=v=>v===null||v===undefined||typeof v==='string'&&!v.trim();
const hours100=v=>typeof v==='string'&&/^\d{1,5}(?:[.,]\d{1,2})?$/.test(v.trim())?parseProfitPence(v,{max:1_000_000}):null;
// Private scenario only: hours and rate are forecasts for labour not already
// recorded. Other costs are entered separately; no labour rate is assumed.
export function profitLabourScenario({revenuePence,recordedPence,otherCost,marginPercent,remainingHours,hourlyCost}){
 const neither=empty(remainingHours)&&empty(hourlyCost),h=hours100(remainingHours),rate=empty(hourlyCost)?null:parseProfitPence(hourlyCost);
 if(!neither&&(empty(remainingHours)||empty(hourlyCost)))return {state:'incomplete'};
 if(!neither&&(h===null||rate===null))return {state:'invalid'};
 const other=empty(otherCost)?0:parseProfitPence(otherCost);
 if(other===null)return {state:'invalid'};
 const labour=neither?0:Number((BigInt(h)*BigInt(rate)+50n)/100n);
 const additional=other+labour;
 if(!Number.isSafeInteger(additional)||additional>100_000_000)return {state:'invalid'};
 const extra=(additional/100).toFixed(2);
 const scenario=profitScenario({revenuePence,recordedPence,extra,marginPercent});
 if(!scenario)return {state:'unavailable'};
 const availableBeforeLabour=scenario.maxCost===null?null:scenario.maxCost-recordedPence-other;
 // Conservative 0.01-hour floor without assuming that half-penny rounding
 // gives extra headroom. Already-over-target means zero hours, not a negative shift.
 const maxHoursHundredths=neither||rate===0||availableBeforeLabour===null?null:Number(BigInt(Math.max(0,availableBeforeLabour))*100n/BigInt(rate));
 return {state:'ready',scenario,labourPence:labour,otherPence:other,hasLabour:!neither,availableBeforeLabour,maxHoursHundredths:Number.isSafeInteger(maxHoursHundredths)?maxHoursHundredths:null};
}
