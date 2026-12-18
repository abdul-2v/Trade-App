import {NativeModules,Platform} from 'react-native';
import type {LiveMeasureComponent} from './LiveCameraMeasure';
export function hasLiveMeasureBuild(){
 return (Platform.OS==='ios'||Platform.OS==='android')&&!!NativeModules.VRTARSceneNavigatorModule&&!!NativeModules.VRTARSceneModule;
}
export async function loadLiveMeasure():Promise<LiveMeasureComponent|null>{
 if(!hasLiveMeasureBuild())return null;
 const {default:LiveScene,checkLiveMeasure}=await import('./LiveCameraMeasureScene');
 return await checkLiveMeasure()?LiveScene:null;
}
