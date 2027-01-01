import type {ComponentType} from 'react';
export type LiveMeasureProps={onClose:()=>void;onUnavailable:(reason:string)=>void;onSave?:(millimetres:number[],unit:'cm'|'in',calibration?:string,perLineCalibration?:string[])=>Promise<boolean>};
export type LiveMeasureComponent=ComponentType<LiveMeasureProps>;
export function hasLiveMeasureBuild(){return false;}
export async function loadLiveMeasure():Promise<LiveMeasureComponent|null>{return null;}

