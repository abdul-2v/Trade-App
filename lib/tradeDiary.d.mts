export type DiaryDraft={tradesperson_id:string;customer_id:string|null;customer_name:string|null;title:string;
 address:string|null;notes:string|null;starts_at:string;ends_at:string;status:'scheduled'|'completed'|'cancelled'};
export type DiaryAttempt=DiaryDraft&{id:string;job_id?:string|null;grid_request_id?:string|null};
export function samePrivateAppointment(row:DiaryAttempt|null,expected:DiaryAttempt):boolean;
export function createDiaryAttempts():{
 previous(draft:DiaryDraft):string|undefined;
 prepare(draft:DiaryDraft):{attempt:DiaryAttempt;checkFirst:boolean};
 forget(draft:DiaryDraft):void;
};
export function confirmDiaryBooking<T extends DiaryAttempt>(options:{
 attempt:DiaryAttempt;checkFirst:boolean;
 read:()=>PromiseLike<{data:T|null;error:unknown}>;
 write:()=>PromiseLike<{data:T|null;error:unknown}>;
}):Promise<T>;
export function shiftDiaryDay(day:string,offset:number):string;
export function diaryWeek(day:string):string[];
export function appointmentsInDay<T extends {starts_at:string;ends_at:string}>(items:T[],start:string,end:string):T[];
export function recommendDiaryStarts(input:{day:string;duration:number;buffer:number;workingHours:{enabled:boolean;start_local:string;end_local:string}|null;appointments:Array<{id:string;status:string;starts_at:string;ends_at:string}>;gridSlots:Array<{status:string;starts_at:string;ends_at:string}>;excludeId?:string|null;now?:number},toISO:(day:string,time:string)=>string|null):Array<{time:string;start:string;end:string}>;
