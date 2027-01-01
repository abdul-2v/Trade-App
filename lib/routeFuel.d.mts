export function fuelDifferenceLitres(miles:number|null|undefined,mpg:string|number|null):number|null;
export function roadCostScenario(input:{miles:number;minutes:number;mpg:unknown;fuelPrice:unknown;hourlyValue:unknown}):{litres:number|null;fuel:number|null;time:number|null;combined:number|null}|null;
export function roadScheduleReview(legs:unknown,calculatedAt:unknown,buffer?:number,now?:number):{stale:boolean;missing:boolean;late:number;tight:number;minSlack:number|null};
