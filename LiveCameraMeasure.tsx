import type {ComponentType} from 'react';
export type LiveMeasureProps={onClose:()=>void;onUnavailable:(reason:string)=>void};
export type LiveMeasureComponent=ComponentType<LiveMeasureProps>;
export function hasLiveMeasureBuild(){return false;}
export async function loadLiveMeasure():Promise<LiveMeasureComponent|null>{return null;}
