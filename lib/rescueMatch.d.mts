export function rescueDescriptionKey(value:unknown):string;
export function rescueDuplicateSummary(results:PromiseSettledResult<any>[],original:{trade:string;issue:string},statuses:string[][],limit?:number):{similar:boolean;uncertain:boolean};
export type RescueWarning={trade:string;issue:string;similar:boolean;uncertain:boolean};
export function sameRescueWarning(a:RescueWarning|undefined|null,b:RescueWarning):boolean;
