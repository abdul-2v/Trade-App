type Occurrence='first'|'second'|null;
type Form={date:string;start:string;finish:string;breakMinutes:string;overnight:boolean;task:string;startOccurrence?:Occurrence;finishOccurrence?:Occurrence};
type Entry={date:string;start:string;finish:string;endDate:string;breakMinutes:number;elapsedMinutes:number;netMinutes:number;description:string;overnight:boolean;startInstant:string;endInstant:string;startOccurrence:Occurrence;finishOccurrence:Occurrence};
export function ukTimeOccurrences(date:string,time:string):Array<{instant:string;occurrence:Occurrence;label:string}>;
export function calculateTimeEntry(form:Form):(Entry&{error?:never})|{error:string};
export function appendTimeEntry(value:string,form:Form):{value:string;entry:Entry;error?:never}|{error:string;value?:never};
export function ukPeriodCapacity(start:unknown,end:unknown):number|null;
export function timesheetSummary(value:unknown,periodStart?:string,periodEnd?:string):{entries:Entry[];totalMinutes:number;hours:number;periodMinutes:number|null;unverified:number;invalidCalculated:number;overlap:boolean;outside:number;periodInvalid:boolean;complete:boolean};
