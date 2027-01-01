export function scopeDraft(input:{title:string;details:string;amount:string;minutes:string}):{title:string;details:string;amount_delta_pence:number;extra_minutes:number};
export function scopeImpact(rows:Record<string,any>[]):{approvedPence:number;approvedMinutes:number;pendingPence:number;pendingMinutes:number;approved:number;pending:number;declined:number;withdrawn:number;review:number};
export function handoverDraft(input:{summary:string;tested:boolean;tidy:boolean;briefed:boolean;outstanding:string;aftercare:string}):{work_summary:string;tested_where_applicable:boolean;site_left_tidy:boolean;customer_briefed:boolean;outstanding_items:string;aftercare_notes:string};
export function assuranceMatches(row:Record<string,any>|null,expected:Record<string,any>):boolean;
export function assuranceReceiptKey(owner:string,operation:string,payload:unknown):string;
export function isDefiniteRpcError(error:unknown):boolean;
export function serverAllocatedReceipt<T extends {id:string}>(args:{storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>;key:string;readMatching:()=>Promise<T[]>;invoke:()=>PromiseLike<{data:unknown;error:unknown}>}):Promise<T>;
