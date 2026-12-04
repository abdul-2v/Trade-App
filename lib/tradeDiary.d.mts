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
