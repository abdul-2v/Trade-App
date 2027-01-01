export const memberRoles:string[],memberStatuses:string[],taskStatuses:string[],taskKinds:string[];
export function readable(v:unknown):string;
export function ukToday():string;
export type MemberDraft={id:string;name:string;role:string;status:string;notes:string};
export type TaskDraft={id:string;member_id:string;title:string;kind:string;due_on:string;status:string;notes:string;actual_hours:string;hourly_cost:string};
export type GroupDraft={id:string;offerId:string;trade:string;service:string;area:string;target:string;price:string;terms:string;vat:boolean;earliest:string};
export type CrewData={limited?:boolean;members:MemberDraft[];tasks:(Omit<TaskDraft,'actual_hours'|'hourly_cost'>&{actual_hours:number;hourly_cost:number|null})[];requests:{id:string;title:string;kind:string;status:string;expires_at:string}[];applications:{id:string;request_id:string;worker_id:string;status:string}[];hours:{id:string;application_id:string;worked_on:string;hours:number;hourly_cost:number|null;note:string}[];profiles:{user_id:string;display_name:string}[]};
export function newMember(id:string):MemberDraft;
export function newTask(id:string,memberId?:string):TaskDraft;
export function newGroup(id:string,offerId:string,trade?:string):GroupDraft;
export function loadCrewManager(db:unknown,owner:string):Promise<CrewData>;
export function saveTeamMember(db:unknown,owner:string,d:MemberDraft,baseline?:MemberDraft|null):Promise<MemberDraft>;
export function saveTeamTask(db:unknown,owner:string,d:TaskDraft,baseline?:TaskDraft|null):Promise<unknown>;
export function publishGroupOffer(db:unknown,d:GroupDraft,expectedOwner?:string,reviewedOn?:string):Promise<string>;
export function logCrewHours(db:unknown,owner:string,d:{id:string;application_id:string;worked_on:string;hours:string;hourly_cost:string;note:string}):Promise<unknown>;

export function reviewGroupOffer(d:GroupDraft,today?:string):{p_group_id:string;p_offer_id:string;p_trade:string;p_service:string;p_area:string;p_target:number;p_price:number;p_terms:string;p_includes_vat:boolean;p_earliest:string|null};
export function crewAssignmentSummary<T extends Record<string,any>>(tasks:T[],members:Record<string,any>[],today?:string):{due:T[];overdue:T[];open:T[];memberCounts:Record<string,number>;hoursHundredths:number;costPence:number;missingRates:number;review:number;needsAvailability:T[]};

export {crewHoursSummary,crewPeriodStart} from './crewHours.mjs';
