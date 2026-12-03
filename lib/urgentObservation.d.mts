type Observation={id:string;status:string;updated_at?:string};
type LocationRow={user_id?:string;latitude?:unknown;longitude?:unknown;updated_at?:string};
export type FreshUrgentLocation={latitude:number;longitude:number;updatedAt:number};
export const urgentLiveMaxAge:number;
export function urgentStatusCanTrack(status:string):boolean;
export function createUrgentObservation(requestId:string):{
 accept:(row:Observation|null)=>null|(()=>boolean);
 dispose:()=>void;
};
export function freshUrgentLocation(row:LocationRow|null,tradeId:string,now?:number):FreshUrgentLocation|null;
