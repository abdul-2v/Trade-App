export type WeeklyDay={weekday:number;name:string;enabled:boolean;start:string;end:string};
export type HoursRow={weekday:number;enabled:boolean;start_local:string;end_local:string};
export type HoursWrite=HoursRow&{tradesperson_id:string;updated_at:string};
export const weeklyDays:WeeklyDay[];
export function timeMinutes(value:unknown):number|null;
export function validInterval(start:unknown,end:unknown):boolean;
export function scheduleMinutes(days:WeeklyDay[]):number;
export function loadWeeklyHours(rows:HoursRow[]):WeeklyDay[];
export function weeklyPayload(days:WeeklyDay[],baseline:WeeklyDay[],owner:string,stamp:string):HoursWrite[];
export function matchHours(returned:unknown,wanted:HoursRow[]):boolean;

export const hourlyQuickTimes:string[];
export function normalizeWorkingTime(value:unknown):string|null;
export function mergeWeeklyEdits(draft:WeeklyDay[],baseline:WeeklyDay[],current:WeeklyDay[],published?:boolean):{merged:WeeklyDay[];changed:number[];conflicts:string[]};
export function matchHoursSubset(returned:unknown,wanted:HoursRow[]):boolean;
export function weeklyCapacity(days:WeeklyDay[],jobMinutes:number,buffer:number):{perDay:{name:string;minutes:number;visits:number}[];visits:number;minutes:number}|null;
