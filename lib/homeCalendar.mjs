export function londonToday(now=new Date()){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);return ['year','month','day'].map(k=>parts.find(p=>p.type===k)?.value).join('-');}
export function validHomeDay(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith('0000-'))return false;const d=new Date(value+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;}
export function addHomeMonths(value,months){if(!validHomeDay(value)||![1,3,6,12,24].includes(months))return '';const [,m,d]=value.split('-').map(Number);const next=new Date(value+'T00:00:00Z');next.setUTCDate(1);next.setUTCMonth(m-1+months);const monthEnd=new Date(next);monthEnd.setUTCMonth(next.getUTCMonth()+1,0);const end=monthEnd.getUTCDate();next.setUTCDate(Math.min(d,end));const output=next.toISOString().slice(0,10);return validHomeDay(output)?output:'';}
export function homeDateIssue(completed,due,today=londonToday()){
 if(completed&&!validHomeDay(completed)||due&&!validHomeDay(due))return 'Use real dates in YYYY-MM-DD format, or leave a date blank.';
 if(completed&&completed>today)return 'A completed work date cannot be in the future. Leave blank if not completed.';
 if(completed&&due&&due<completed)return 'The next due date cannot be before the completed work date.';
 return '';
}
export function homeCareSummary(records,now=new Date()){
 const today=londonToday(now);const horizon=new Date(today+'T00:00:00Z');horizon.setUTCDate(horizon.getUTCDate()+30);const end=horizon.toISOString().slice(0,10);
 const dated=records.filter(r=>r.next_due&&validHomeDay(r.next_due)).sort((a,b)=>a.next_due.localeCompare(b.next_due));
 return {overdue:dated.filter(r=>r.next_due<today),dueToday:dated.filter(r=>r.next_due===today),coming:dated.filter(r=>r.next_due>today&&r.next_due<=end),upcoming:dated.filter(r=>r.next_due<=end),undated:records.filter(r=>!r.next_due||!validHomeDay(r.next_due)),warranty:records.filter(r=>r.category==='warranty')};
}
// Only facts from an explicitly selected completed request. An urgent
// request without an actual completion timestamp retains a blank work date.
export function homeRecordFromJob(job,now=new Date()){
 if(job.status!=='completed'||!job.id||!job.issue?.trim())return null;
 const timestamp=job.completed_at?new Date(job.completed_at):null;
 const day=timestamp&&Number.isFinite(timestamp.getTime())?londonToday(timestamp):'';
 return {title:job.issue.trim().slice(0,200),completed:day&&day<=londonToday(now)?day:'',notes:('Completed Tradar request · '+job.trade+'\nRequest reference: '+job.id).slice(0,3000)};
}
