type R=Record<string,any>;
export function crewHoursSummary(logs:R[],applications:R[],today:string,from?:string,to?:string):{hoursHundredths:number;costPence:number;missingRates:number;issues:{id:string;reason:string}[];dailyViolations:{workerId:string;date:string;hours:number}[];visible:R[];valid:Array<R&{workerId:string;costPence:number|null}>;byWorker:{workerId:string;hoursHundredths:number;costPence:number;missingRates:number;records:number}[]};
export function assertCrewWorkerDay(db:any,owner:string,applicationId:string,workedOn:string,newHours:unknown,excludeId?:string|null):Promise<{workerId:string;recordedHundredths:number}>;

export function crewPeriodStart(today:string,period:string):string;
