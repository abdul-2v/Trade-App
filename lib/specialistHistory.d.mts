type StoragePort=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
export type SpecialistHistoryRecord={id:string;toolId:string;name:string;toolName?:string;categoryName?:string;createdAt:string;example:boolean;values:Record<number,string>;results:{label:string;value:string}[]};
export function readSpecialistHistory(storage:StoragePort,owner:string):SpecialistHistoryRecord[];
export function saveSpecialistCalculation(storage:StoragePort,owner:string,input:{toolId:string;values:Record<number,string>;name:string;example:boolean},now?:Date):{records:SpecialistHistoryRecord[];entry:SpecialistHistoryRecord;duplicate:boolean};
export function deleteSpecialistCalculation(storage:StoragePort,owner:string,id:string):SpecialistHistoryRecord[];
export function savedSpecialistCalculationReport(record:SpecialistHistoryRecord):string;
export function specialistSnapshotChanged(record:SpecialistHistoryRecord):boolean;
