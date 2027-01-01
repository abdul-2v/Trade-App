type QuoteDraft={title:string;scope:string;labour:number|null;materials:number|null;markup:number|null;included?:string;excluded?:string;assumptions?:string};
type QuoteScope=QuoteDraft&{subtotal:number|null;knownSubtotal:number|null;materialsSelling:number|null};
type PriceField=number|string;
type StoragePort=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
export function quoteMaterialsPence(materials:number,markup:number):number;
export function buildQuoteScope(input:{title:string;included:string;excluded?:string;assumptions?:string;labour:PriceField;materials:PriceField;markup:PriceField}):QuoteScope;
export function quoteScopeLines(draft:QuoteDraft):Array<{kind:"labour"|"material";description:string;quantity:number;unit:"job"|"item";unit_price:string}>;
export function formatQuoteScope(draft:QuoteScope):string;
export function restoreQuoteScope(title:unknown,body:unknown):QuoteDraft;
export function saveLocalToolDraft(storage:StoragePort,owner:string,feature:string,value:Record<string,string>|null):void;
export function readLocalToolDraft(storage:StoragePort,owner:string,feature:string):Record<string,string>|null;
export function civilUKDay(value:unknown):string|null;
export function londonDay(now?:Date):string;
export function addCivilDays(day:string,days:number):string|null;
export function formatCivilDay(day:unknown):string;
type ReminderGroup='due'|'soon'|'later'|'done';
export function reminderGroup(reminder:{status?:unknown;due_on?:unknown},today:string):ReminderGroup;
export function validateServiceReminder(input:{customerId:string;title:string;date:string;note:string}):{customer_id:string;title:string;due_on:string;note:string;status:'due'};
export type ChecklistStage='Before visit'|'On site'|'Handover';
export const CHECKLIST_STAGES:ChecklistStage[];
export function formatChecklistTask(stage:ChecklistStage,text:unknown):string;
export function readChecklistTask(title:unknown):{stage:ChecklistStage|'Existing tasks';title:string};
export const STARTER_TASKS:{stage:ChecklistStage;title:string}[];
export function startToolReceipt(storage:StoragePort,owner:string,table:string,values:Record<string,unknown>,createId:()=>string):string;
export function clearToolReceipt(storage:StoragePort,owner:string,table:string,values:Record<string,unknown>,id:string):void;
type Hours={weekday?:unknown;enabled?:unknown;start_local?:unknown;end_local?:unknown};
type Interval={status?:unknown;starts_at?:string;ends_at?:string};
export type SmartGridDraft={date:string;time:string;duration:number};
export type DiaryOpening=SmartGridDraft&{startsAt:string;endsAt:string;minutes:number};
export function londonClock(value:string|number|Date):string;
export function findDiaryOpenings(input:{now:Date;workingHours:Hours[];appointments:Interval[];gridSlots:Interval[];minimum?:number;buffer?:number;horizon?:number},ukSlotToISO:(day:string,time:string)=>string|null):DiaryOpening[];
export function peekToolReceipt(storage:StoragePort,owner:string,table:string,values:Record<string,unknown>):string|null;
export function vaultFileFingerprint(bytes:Uint8Array):string;
type CollectionInvoice={id:string;status:string;total?:unknown;due_date?:unknown;invoice_date?:unknown};
type CollectionPayment={id:string;invoice_id:string;amount:unknown};
type CollectionRow<I>={
 id:string;invoice:I;totalPence:number|null;recordedPence:number;remainingPence:number|null;paidStatusGapPence:number;dueDay:string|null;review:string;daysOverdue:number;
 queue:'paid'|'overdue'|'soon'|'later'|'review';
};
export function invoiceCollections<I extends CollectionInvoice>(invoices:I[],payments:CollectionPayment[],today:string):{
 rows:CollectionRow<I>[];overdue:CollectionRow<I>[];soon:CollectionRow<I>[];later:CollectionRow<I>[];received:CollectionRow<I>[];review:CollectionRow<I>[];ageing:Array<{label:string;count:number;pence:number}>;
 outstandingPence:number;overduePence:number;recordedPence:number;paidStatusGapPence:number;
};
export function quotePerformance(quotes:Array<{created_at?:unknown;status?:unknown}>,cutoff:string,end?:string|null):{
 won:number;declined:number;awaiting:number;issued:number;draft:number;winRate:number|null;
};
export function validateCrewTime(input:{applicationId:string;date:string;hours:PriceField;rate:PriceField;note:string},today:string):{
 application_id:string;worked_on:string;hours:number;hourly_cost:number|null;note:string;
};
export function crewCostPence(hours:unknown,rate:unknown):number;
type ContactDraft={headline:string;services:string;instructions:string};
export function bookingProfileFields(draft:ContactDraft):{headline:string;services:string;booking_instructions:string};
export function bookingContactCard(profile:{business_name?:unknown;display_name?:unknown;primary_trade?:unknown;public_phone?:unknown}|undefined,draft:ContactDraft,includePublicPhone:boolean):{
 name:string;trade:string;phone:string;availablePhone:string;text:string;reason:string;shareable:boolean;
};
export function knownNonnegative(value:unknown):number|null;
export function validateRadarPrefs(input:{trade:string;miles:string|number;minimum:string|number;urgent:boolean}):{
 trade_filter:string;max_distance_miles:number;minimum_job_value:number;urgent_only:boolean;
};
type RadarItem={kind:'standard'|'urgent';distance:number|null;value:number|null;offeredAt?:unknown;job?:{trade?:unknown}};
export function radarMatches<T extends RadarItem>(items:T[],filters:{
 kind:'all'|'standard'|'urgent';miles:number;minimum:number;trade:string;allowUnknownDistance:boolean;sort:'newest'|'nearest';
}):T[];
export type GrowthCategory='follow_up'|'review'|'general';
export const GROWTH_EXAMPLES:{category:GrowthCategory;title:string;body:string}[];
export function validateGrowthTemplate(input:{category:GrowthCategory;title:string;body:string}):{category:GrowthCategory;title:string;body:string};
export function renderGrowthMessage(body:unknown,context:Partial<Record<'customer'|'job'|'business',string>>):{text:string;missing:string[];ready:boolean};

export function quoteHourlyLabour(hours:unknown,rate:unknown):number|null;

export function diaryScheduleIssues(input:{workingHours:Hours[];appointments:Interval[];gridSlots:Interval[]}):string[];

export function addCivilMonths(day:string,months:number):string|null;
export function isSameReminder(a:Record<string,any>,b:Record<string,any>):boolean;
export function quoteFollowUps<T extends {status?:unknown;valid_until?:any;quote_date?:any}>(quotes:T[],today:string):{expired:T[];expiring:T[];waiting:T[];unknown:T[]};
export function checklistProgress(tasks:Record<string,any>[]):{stages:{stage:ChecklistStage|'Existing tasks';total:number;done:number}[];next:{stage:ChecklistStage|'Existing tasks';title:string}|null};
type VaultStatus='noExpiry'|'expired'|'soon'|'current'|'review';
export function vaultStatus(doc:Record<string,any>,today:string):VaultStatus;
export function filterVaultDocuments<T extends Record<string,any>>(docs:T[],filters:{category?:string;search?:string;status?:string;today:string}):T[];
export function radarDeadline(item:{job?:Record<string,any>},now?:number):{kind:'review'|'unknown'|'ended'|'open';minutes:number|null};

export function recordedCostSummary(costs:Record<string,any>[]):{pence:number;review:number};
export function vaultExtension(name:unknown):string|null;
export function vaultMime(ext:string):string|null;
export function vaultFileMatches(bytes:Uint8Array,ext:string):boolean;
export function vaultPathMatches(record:Record<string,any>,owner:string):boolean;

export function saveBookingContactDraft(db:any,owner:string,baseline:Record<string,any>|null|undefined,draft:{headline:unknown;services:unknown;instructions:unknown},clock?:()=>Date):Promise<Record<string,any>>;
export function saveRadarPreferences(db:any,owner:string,baseline:Record<string,any>|null|undefined,input:{trade:unknown;miles:unknown;minimum:unknown;urgent:unknown},clock?:()=>Date):Promise<Record<string,any>>;

export {crewHoursSummary,crewPeriodStart,assertCrewWorkerDay} from './crewHours.mjs';
