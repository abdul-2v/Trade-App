import type {AutoTool} from './automotive.mjs';
export function validateAutomotiveRecordPurpose(def:AutoTool,data:Record<string,any>,today?:string):Record<string,any>;
export function vehicleInspectionSummary(def:AutoTool,data:Record<string,any>):{total:number;observed:number;attention:number;urgent:number;untouched:number;na:number;findings:{label:string;status:string}[]}|null;
export function runningExpenseSummary(records:any[],filters?:{period?:'all'|'month'|'year';today?:string}):{pence:number;review:number;missingDate:number;included:number;categories:{label:string;pence:number}[]};
export function maintenanceTimeline(vehicle:any,records:any[],today?:string):{title:string;due:string;mileage:number|null;remainingMiles:number|null;days:number|null;status:string;source:string}[];
export function fuelHistorySummary(records:any[]):{included:number;review:number;duplicates:number;missingCost:number;miles:number;litres:number;pence:number;mpg:number|null;litresPer100Km:number|null;minMpg:number|null;maxMpg:number|null;pencePerMile:number|null};
