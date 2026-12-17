// Shared presentation rules; timestamps are from persisted requests, never from render time.
export const URGENT_WINDOW_MS=60*60*1000;
export function urgentRemaining(createdAt,now=Date.now()){
 const start=typeof createdAt==='string'?Date.parse(createdAt):NaN;
 return Number.isFinite(start)?Math.max(0,Math.min(URGENT_WINDOW_MS,start+URGENT_WINDOW_MS-now)):null;
}
export function countdownLabel(ms){
 if(ms==null)return 'Time unknown';
 const seconds=Math.ceil(Math.max(0,ms)/1000);
 return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}
export function jobMatch(offer,primary,secondary=[],radius){
 const norm=x=>String(x??'').trim().toLowerCase();
 const requested=norm(offer?.trade),main=norm(primary);
 const exact=!!requested&&requested===main,additional=!!requested&&secondary.some(x=>norm(x)===requested);
 const raw=offer?.distance, d=raw==null||raw===''?NaN:Number(raw), r=radius==null||radius===''?NaN:Number(radius);
 // Missing data is not treated as a zero-distance or perfect match.
 if(!requested||!main||!Number.isFinite(d)||d<0||!Number.isFinite(r)||r<=0)return null;
 const tradePoints=exact?65:additional?55:0;
 const distancePoints=35*Math.max(0,1-d/r);
 return Math.round(tradePoints+distancePoints);
}
export function scoreLabel(score){
 return score==null?'Match unavailable':score>=85?'Strong match':score>=65?'Good match':score>=40?'Partial match':'Low match';
}
