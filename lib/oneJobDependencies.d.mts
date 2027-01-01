type R=Record<string,any>;
export type DependencyRow={id:string;dependsOnId:string;predecessorTitle:string;durationDays:number|null|'invalid';waitDays:number|null|'invalid';targetStart:string;earliestStart:string;scenarioStart:string;scenarioFinish:string;actualCompletion:string;finishForDependency:string;dependencyBasis:string;unresolvedReason:string;conflict:boolean;waitingOnCompletion:boolean};
export function oneJobDateISO(value:unknown):string;
export function oneJobWholeDays(value:unknown,min?:number,max?:number):number|null|'invalid';
export function validateOneJobDependencies(stages:R[],today?:string):string[];
export function oneJobDependencyPlan(stages:R[],today?:string):{issues:string[];rows:DependencyRow[];conflicts:DependencyRow[];unresolved:DependencyRow[]};
export function removeOneJobStageAndLinks<T extends R>(stages:T[],removedId:string):T[];
