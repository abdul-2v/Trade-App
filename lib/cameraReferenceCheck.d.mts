type Point={x:number;y:number};
type Frame={w:number;h:number};
export type CheckSummary={estimatedMm:number;knownMm:number;differenceMm:number;absoluteMm:number;percent:number;toleranceMm:number|null;withinTolerance:boolean|null};
export function referenceCheckKey(input:{photoId:unknown;photoWidth:unknown;photoHeight:unknown;points:Point[];referenceCount:number;widthMm:unknown;heightMm:unknown;precision:boolean}):string;
export function referenceCheckEligible(points:Point[],count:number,frame:Frame|null):boolean;
export function referenceCheckSummary(estimatedMm:number|null,known:unknown,tolerance?:unknown):CheckSummary|null;
export function referenceCheckText(check:CheckSummary|null):string;
