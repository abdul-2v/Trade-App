export function londonToday(now?:Date):string;
export function validHomeDay(value:unknown):value is string;
export function addHomeMonths(value:string,months:number):string;
export function homeDateIssue(completed:string,due:string,today?:string):string;
export function homeCareSummary<T extends {id:string;title:string;category:string;next_due:string|null}>(records:T[],now?:Date):{overdue:T[];dueToday:T[];coming:T[];upcoming:T[];undated:T[];warranty:T[]};
export function homeRecordFromJob(job:{id:string;issue:string;trade:string;completed_at:string|null;status:string},now?:Date):{title:string;completed:string;notes:string}|null;
