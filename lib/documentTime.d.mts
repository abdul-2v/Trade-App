type Form={date:string;start:string;finish:string;breakMinutes:string;overnight:boolean;task:string};
type Entry={date:string;start:string;finish:string;endDate:string;breakMinutes:number;netMinutes:number;description:string;overnight:boolean};
export function calculateTimeEntry(form:Form):(Entry&{error?:never})|{error:string};
export function appendTimeEntry(value:string,form:Form):{value:string;entry:Entry;error?:never}|{error:string;value?:never};
export function timesheetSummary(value:unknown,periodStart?:string,periodEnd?:string):{entries:Entry[];totalMinutes:number;hours:number;unverified:number;overlap:boolean;outside:number;complete:boolean};
