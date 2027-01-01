export type GridFilter='any'|'morning'|'afternoon'|'evening';
export type GridWindow={id:string;tradesperson_id:string;trade:string;area_label:string;starts_at:string;ends_at:string;status:string};
export type GridEnquiry={slot_id:string;status:string;slot_starts_at:string|null;slot_ends_at:string|null};
const norm=(s:string)=>String(s??'').normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
export function validGridWindow(slot:GridWindow,owner:string,now=Date.now()){
 const a=Date.parse(slot.starts_at),b=Date.parse(slot.ends_at);
 return !!owner&&slot.status==='open'&&!!slot.tradesperson_id&&slot.tradesperson_id!==owner&&Number.isFinite(a)&&Number.isFinite(b)&&a>now&&b>a&&b-a<=12*3600000;
}
export function gridSlotMinutes(slot:GridWindow){const n=(Date.parse(slot.ends_at)-Date.parse(slot.starts_at))/60000;return Number.isFinite(n)&&n>0?Math.floor(n):null;}
export function filterGridSlots<T extends GridWindow>(slots:T[],{owner,trade,area,period,daypart,minMinutes,now=Date.now()}:{owner:string;trade:string;area:string;period:number;daypart:GridFilter;minMinutes:number;now?:number}){
 const format=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hour:'2-digit',hourCycle:'h23'});
 return slots.filter(s=>{if(!validGridWindow(s,owner,now)||trade!=='All'&&norm(s.trade)!==norm(trade)||area.trim()&&!norm(s.area_label).includes(norm(area)))return false;
 const start=Date.parse(s.starts_at),hours=Number(format.format(new Date(start)));
 if(period>0&&start>now+period*86400000)return false;
 if(daypart==='morning'&&hours>=12||daypart==='afternoon'&&(hours<12||hours>=17)||daypart==='evening'&&hours<17)return false;
 return (Date.parse(s.ends_at)-start)/60000>=minMinutes;
 }).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at));
}
export function overlappingAcceptedGrid(slot:GridWindow,requests:GridEnquiry[]){
 const start=Date.parse(slot.starts_at),end=Date.parse(slot.ends_at);
 return requests.filter(r=>r.slot_id!==slot.id&&r.status==='accepted'&&r.slot_starts_at&&r.slot_ends_at&&Date.parse(r.slot_starts_at)<end&&Date.parse(r.slot_ends_at)>start);
}

export function sameGridTerms(a:GridWindow&{price_note?:string|null},b:GridWindow&{price_note?:string|null}){
 return a.id===b.id&&a.tradesperson_id===b.tradesperson_id&&a.trade===b.trade&&a.area_label===b.area_label&&Date.parse(a.starts_at)===Date.parse(b.starts_at)&&Date.parse(a.ends_at)===Date.parse(b.ends_at)&&(a.price_note??null)===(b.price_note??null);
}
