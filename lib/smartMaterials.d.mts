export type MaterialItem={id:string;name:string;qty:number;unit:string;unit_cost:number;merchant:string;done:boolean;price_known?:boolean;quantity_confirmed?:boolean};
type Summary={total:number;remaining:number;unknown:number;unconfirmed:number;unpricedRemaining:number;ready:number;count:number;percent:number};
export const jobTypes:{id:string;label:string;items:string[][]}[];
export function knownPrice(i:MaterialItem):boolean;
export function cleanItems(items:unknown):MaterialItem[];
export function starterFor(id:string,makeId:()=>string):MaterialItem[];
export function quoteItems(quote:unknown,makeId:()=>string):MaterialItem[];
export function summarize(items?:MaterialItem[]):Summary;
export function materialGroups(items?:MaterialItem[]):({name:string;items:MaterialItem[]}&Summary)[];
export function priorMaterials(kits?:{name:string;items:MaterialItem[]}[],query?:string):{name:string;unit:string;unit_cost:number;merchant:string;source:string}[];
export function createMaterialMutationGate():{run<T>(task:()=>Promise<T>):Promise<T|false>;snapshot():number;canRefresh(token:number):boolean;isBusy():boolean};
export function nextMaterialRevision(previous:string,now?:number):string;
export function shoppingChecklist(items:MaterialItem[],merchantName?:string):string;

type MaterialDraft={tradesperson_id:string;name:string;job_address:string|null;items:MaterialItem[];source_quote_id?:string|null};
type MaterialCreateAttempt=MaterialDraft&{id:string};
export function makeMaterialCreateAttempts():{
 prepare(draft:MaterialDraft):{attempt:MaterialCreateAttempt;checkFirst:boolean};
 forget(attempt:MaterialCreateAttempt):void;
};
export function sameMaterialCreate(row:MaterialCreateAttempt|null,attempt:MaterialCreateAttempt):boolean;
export function confirmMaterialCreate<T extends MaterialCreateAttempt>(options:{
 attempt:MaterialCreateAttempt;checkFirst:boolean;
 write:()=>PromiseLike<{data:T|null;error:unknown}>;
 verify:()=>PromiseLike<{data:T|null;error:unknown}>;
}):Promise<T>;

export function parseMaterialQuantity(value:unknown):number|null;
export function materialLinePence(item:MaterialItem):number|null;
export function packPurchasePlan(need:unknown,coverage:unknown,wastePercent:unknown,packPrice:unknown):{count:number;required:number;purchased:number;surplus:number;unitPrice:number|null;total:number|null}|null;
