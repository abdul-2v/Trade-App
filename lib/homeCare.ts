export function londonToday(now=new Date()){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);return ['year','month','day'].map(k=>parts.find(p=>p.type===k)?.value).join('-');}
export function validHomeDay(value:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(value+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;}
export function addHomeMonths(value:string,months:number){if(!validHomeDay(value)||![1,3,6,12,24].includes(months))return '';const [y,m,d]=value.split('-').map(Number);const next=new Date(Date.UTC(y,m-1+months,1));const end=new Date(Date.UTC(next.getUTCFullYear(),next.getUTCMonth()+1,0)).getUTCDate();next.setUTCDate(Math.min(d,end));return next.toISOString().slice(0,10);}
export function homeDateIssue(completed:string,due:string,today=londonToday()){
 if(completed&&!validHomeDay(completed)||due&&!validHomeDay(due))return 'Use real dates in YYYY-MM-DD format, or leave a date blank.';
 if(completed&&completed>today)return 'A completed work date cannot be in the future. Leave blank if not completed.';
 if(completed&&due&&due<completed)return 'The next due date cannot be before the completed work date.';
 return '';
}
export function homeCareSummary<T extends {id:string;title:string;category:string;next_due:string|null}>(records:T[],now=new Date()){
 const today=londonToday(now);const horizon=new Date(today+'T00:00:00Z');horizon.setUTCDate(horizon.getUTCDate()+30);const end=horizon.toISOString().slice(0,10);
 const dated=records.filter(r=>r.next_due&&validHomeDay(r.next_due)).sort((a,b)=>a.next_due!.localeCompare(b.next_due!));
 return {overdue:dated.filter(r=>r.next_due!<today),dueToday:dated.filter(r=>r.next_due===today),coming:dated.filter(r=>r.next_due!>today&&r.next_due!<=end),upcoming:dated.filter(r=>r.next_due!<=end),undated:records.filter(r=>!r.next_due||!validHomeDay(r.next_due)),warranty:records.filter(r=>r.category==='warranty')};
}
