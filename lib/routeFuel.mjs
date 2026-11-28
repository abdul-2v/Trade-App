// Imperial gallon conversion. This is an estimated fuel difference, never telemetry.
export function fuelDifferenceLitres(miles,mpg){
 if(typeof miles!=='number'||!Number.isFinite(miles)||typeof mpg==='boolean'||mpg==null||String(mpg).trim()==='')return null;
 const economy=Number(mpg);
 if(!Number.isFinite(economy)||economy<5||economy>150)return null;
 return Math.round(miles/economy*4.54609*100)/100;
}
