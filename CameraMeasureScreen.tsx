import {calibratedRectangleMeasurement,calibratedPlaneSensitivity,createCalibratedPlaneCache} from './lib/cameraMetricPose.mjs';
import {createPhotoPixelCache} from './lib/cameraPixelCache.mjs';
import {toolInterface} from './ToolInterface';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {AppState,Image,Keyboard,Linking,Modal,Platform,Pressable,SafeAreaView,ScrollView,StyleSheet,Text,TextInput,View,Share,type GestureResponderEvent} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {ArrowLeft,Camera,Image as ImageIcon,Ruler,Undo2,Bookmark,Trash2,Maximize2,Minus,Plus,X} from 'lucide-react-native';
import Svg,{Circle,Line,Text as SvgText} from 'react-native-svg';
import {theme} from './theme';
import {hasLiveMeasureBuild,loadLiveMeasure,type LiveMeasureComponent} from './LiveCameraMeasure';
import {referenceCheckKey,referenceCheckEligible,referenceCheckSummary,referenceCheckText,type CheckSummary} from './lib/cameraReferenceCheck.mjs';
import {estimateMillimetres,fitPhoto,lengthInPhoto,photoPoint,referenceMillimetres,photoLensCalibration,calibratePhotoLens,decimalValue,estimateCameraMillimetres,estimateRectangleMillimetres,estimatePrecisionRectangleMillimetres,estimateReferencePlaneMillimetres,estimateSensitivity,photoGeometryAdvice,formatMeasurement,recommendedReferenceSizeMm,averageTargetScaleMm,photoLensIdentity,matchingLensIdentity,summarizeLensCalibrations} from './lib/cameraMeasure.mjs';

import {supabase} from './lib/supabase';
import {readMeasurements,appendMeasurements,deleteMeasurement,repeatMeasurementSummary} from './lib/cameraMeasureRecords.mjs';
import {persistMeasurementPhoto,measurementPhotoUri,deleteMeasurementPhoto,type MeasurementPhotoSource} from './lib/cameraMeasurePhoto';
import {suggestReferenceCorners,suggestTargetCorner} from './lib/cameraReferenceRefinement.mjs';
type Method='quick'|'floor'|'reference'|'rectangle'|'live'|'repeat';
type SavedPhoto={kind?:'ar-rendered';id:string;width:number;height:number;points:Point[];referenceCount:number;lines:number[][]};
type RecordItem={id:string;name:string;mm:number;unit:Unit;method:Method;createdAt:string;calibration?:string;captureGroup?:string;photo?:SavedPhoto};
const methodNames={quick:'Distance & lens',floor:'Floor estimate',reference:'Known reference',rectangle:'Perspective reference',live:'Live AR',repeat:'Repeat check'};
type Point={x:number;y:number};
type LensIdentity={make:string;model:string;lens:string};
type LensCalibrationSample={captureId:string;focal35:number;aspect:number;sideSpread:number;identity:LensIdentity};
type Unit='mm'|'cm'|'m'|'in';
type DistanceMode='axis'|'midpoint'|'first'|'second'|'perpendicular'|'both';
const distanceLabels:Record<DistanceMode,string>={axis:'Centre of photo',midpoint:'Middle of length',first:'First mark',second:'Second mark',perpendicular:'Perpendicular to surface',both:'Both endpoints (3D)'};
const units:Unit[]=['mm','cm','m','in'];
const steps=['Tap one end of the known length.','Tap the other end of the known length.','Tap the first point you want to measure.','Tap the second point you want to measure.'];
const rectangleSteps=['Tap the top-left corner of your reference.','Tap the top-right corner (across its known width).','Tap the bottom-right corner.','Tap the bottom-left corner.','Tap the first point you want to measure.','Tap the second point you want to measure.'];
const precisionSteps=[...rectangleSteps.slice(0,4),'Tap the physically marked halfway point on the top edge.','Tap the physically marked halfway point on the right edge.','Tap the physically marked halfway point on the bottom edge.','Tap the physically marked halfway point on the left edge.',...rectangleSteps.slice(4)];
const C=theme.colors;
export default function CameraMeasureScreen({goBack}:{goBack:()=>void}){
 const [live,setLive]=useState<LiveMeasureComponent|null>(null);
 const [photo,setPhoto]=useState<ImagePicker.ImagePickerAsset|null>(null);
 const photoUriRef=useRef<string|null>(null),captureGroup=useRef<string|null>(null),pixelCache=useRef(createPhotoPixelCache());
 const [box,setBox]=useState({width:0,height:0});
 const [points,setPoints]=useState<Point[]>([]);
 const [expanded,setExpanded]=useState(false);
 const [method,setMethod]=useState<Exclude<Method,'live'|'repeat'>>('quick');
 const [distance,setDistance]=useState('');
 const [secondDistance,setSecondDistance]=useState('');
 const [distanceMode,setDistanceMode]=useState<DistanceMode>('axis');
 const [distanceBasisOpen,setDistanceBasisOpen]=useState(false);
 const [focal,setFocal]=useState('26');
 const [lensFromPhoto,setLensFromPhoto]=useState(false);
 const [lensWarning,setLensWarning]=useState('');
 const [lensSource,setLensSource]=useState('');
 const [photoLensHint,setPhotoLensHint]=useState<number|null>(null);
 const [lensSetup,setLensSetup]=useState(false);
 const [lensRange,setLensRange]=useState('');
 const [lensSamples,setLensSamples]=useState<LensCalibrationSample[]>([]);
 const [lensIdentity,setLensIdentity]=useState<LensIdentity>({make:'',model:'',lens:''});
 const lensPreset=useMemo(()=>summarizeLensCalibrations(lensSamples),[lensSamples]);
 const [yaw,setYaw]=useState('0');
 const [pitch,setPitch]=useState('0');
 const [roll,setRoll]=useState('0');
 const [height,setHeight]=useState('');
 const [tilt,setTilt]=useState('');
 const [advanced,setAdvanced]=useState(false);
 const [referenceAngle,setReferenceAngle]=useState(false);
 const [precision,setPrecision]=useState(false);
 const [lensAssist,setLensAssist]=useState(false);
 const [rangeTolerance,setRangeTolerance]=useState('');
 const [rectangleWidth,setRectangleWidth]=useState('210');
 const [rectangleHeight,setRectangleHeight]=useState('297');
 const [refine,setRefine]=useState(false);
 const [magnify,setMagnify]=useState(3);
 const [selectedPoint,setSelectedPoint]=useState(0);
 const [outputUnit,setOutputUnit]=useState<Unit>('cm');
 const [name,setName]=useState('');
 const [records,setRecords]=useState<RecordItem[]>([]);
 const [notice,setNotice]=useState('');
 const [savedKey,setSavedKey]=useState('');
 const [saving,setSaving]=useState(false);
 const [showSaved,setShowSaved]=useState(false);
 const [openSavedPhoto,setOpenSavedPhoto]=useState<RecordItem|null>(null);
 const owner=useRef<string|null>(null);
 const savingRef=useRef(false);
 const markRef=useRef<Point[]>([]);
 const [known,setKnown]=useState('');
 const [referenceTolerance,setReferenceTolerance]=useState('');
 const [checkKnown,setCheckKnown]=useState(''),[checkTolerance,setCheckTolerance]=useState(''),[recordedCheck,setRecordedCheck]=useState<{key:string;summary:CheckSummary}|null>(null);
 const [repeatIds,setRepeatIds]=useState<string[]>([]);
 const [recordSearch,setRecordSearch]=useState('');
 const [recordPage,setRecordPage]=useState(0);
 const [unit,setUnit]=useState<Unit>('cm');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [settings,setSettings]=useState(false);
 const [markError,setMarkError]=useState('');
 const [snapBusy,setSnapBusy]=useState(false);
 const snapPending=useRef(false);
 const [snapApplied,setSnapApplied]=useState(false);
 const [snapProposal,setSnapProposal]=useState<{uri:string;marks:Point[];corners:Point[];displacementPx:number}|null>(null);
 const [targetProposal,setTargetProposal]=useState<{uri:string;marks:Point[];index:number;point:Point;displacementPx:number}|null>(null);
 const [targetApplied,setTargetApplied]=useState<number[]>([]);
 const selectedPointRef=useRef(selectedPoint);selectedPointRef.current=selectedPoint;
 const refiningRef=useRef(refine);refiningRef.current=refine;
 const pending=useRef(false);
 const mounted=useRef(true);
 useEffect(()=>{
  mounted.current=true;
  let active=true,receivedEvent=false;
  const load=(id:string|null)=>{
   if(!active)return;
   if(owner.current===id&&id!==null)return;
   pixelCache.current.clear();
   if(owner.current&&owner.current!==id){setRecordedCheck(null);setCheckKnown('');setCheckTolerance('');setTargetProposal(null);setTargetApplied([]);setSnapProposal(null);setSnapApplied(false);photoUriRef.current=null;captureGroup.current=null;setLive(null);setPhoto(null);setExpanded(false);markRef.current=[];setPoints([]);setRefine(false);setSelectedPoint(0);setName('');setSavedKey('');setLensSamples([]);setLensIdentity({make:'',model:'',lens:''});setLensRange('');setLensSetup(false);setSnapApplied(false);setSnapProposal(null);}
   owner.current=id;setOpenSavedPhoto(null);setRecords([]);setNotice('');setRepeatIds([]);setRecordSearch('');setRecordPage(0);setReferenceTolerance('');setRangeTolerance('');setLensAssist(false);
   if(id)try{setRecords(readMeasurements(localStorage,id));}catch{setNotice('Could not read saved measurements on this device.');}
  };
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{receivedEvent=true;load(session?.user.id??null);});
  supabase.auth.getSession().then(({data})=>{if(!receivedEvent)load(data.session?.user.id??null);}).catch(()=>{if(active)setNotice('Sign in to save measurements.');});
  const foreground=AppState.addEventListener('change',state=>{if(state!=='active')pixelCache.current.clear();});
  return()=>{active=false;mounted.current=false;pixelCache.current.clear();foreground.remove();subscription.unsubscribe();};
 },[]);
 const clearMarks=()=>{setRecordedCheck(null);setCheckKnown('');setCheckTolerance('');setTargetProposal(null);setTargetApplied([]);setSnapApplied(false);setSnapProposal(null);markRef.current=[];setPoints([]);setRefine(false);setSelectedPoint(0);setMarkError('');setSavedKey('');setNotice('');};
 const undo=()=>{const removed=markRef.current.length-1;setTargetProposal(null);setTargetApplied(old=>old.filter(i=>i<removed));if(markRef.current.length<=4)setSnapApplied(false);setSnapProposal(null);markRef.current=markRef.current.slice(0,-1);setPoints(markRef.current);setSelectedPoint(Math.max(0,markRef.current.length-1));setMarkError('');setSavedKey('');setNotice('');};
 const setMode=(mode:Exclude<Method,'live'|'repeat'>)=>{if(method!==mode){setMethod(mode);setReferenceTolerance('');setRangeTolerance('');setLensAssist(false);clearMarks();}};
 const startLongRange=()=>{
  if(method!=='rectangle'){setMode('rectangle');}
  pixelCache.current.clear();setSnapProposal(null);setTargetProposal(null);setLensAssist(true);setRecordedCheck(null);setSavedKey('');
  setNotice('Use a measured large flat reference near your target. Take or choose an unzoomed photo, then mark its four corners.');
 };
 const saveEntries=async(mmValues:number[],kind:Method,displayUnit:Unit,label:string,calibration?:string,perLineCalibration?:string[],livePhoto?:MeasurementPhotoSource)=>{
  if(savingRef.current)return false;
  const expectedOwner=owner.current,initialCaptureGroup=captureGroup.current;
  const isPhoto=kind!=='live'&&kind!=='repeat';
  const snapshot=isPhoto&&photo?{asset:photo,points:points.map(p=>({...p})),referenceCount,lines:lines.filter(pair=>pair.every(i=>i<points.length)).map(pair=>[...pair])}:kind==='live'&&livePhoto?{asset:livePhoto,points:[],referenceCount:0,lines:[]}:null;
  if(!expectedOwner){setNotice('Sign in to save measurements.');return false;}
  savingRef.current=true;setSaving(true);setNotice('');
  let storedPhoto:SavedPhoto|undefined,committed=false;
  try{
   const {data,error}=await supabase.auth.getSession();
   const id=data.session?.user.id;
   if(error||!id||id!==expectedOwner||owner.current!==expectedOwner)throw new Error('Sign in to save measurements.');
   const stamp=new Date().toISOString();
   if(isPhoto||kind==='live'){
    if(!snapshot)throw new Error('The measurement photo is missing. Please select it again.');
    const photoId='measure-'+Date.now()+'-'+Math.random().toString(36).slice(2,12);
    const image=await persistMeasurementPhoto(id,photoId,snapshot.asset);
    storedPhoto={...image,...(kind==='live'?{kind:'ar-rendered' as const}:{}),points:snapshot.points,referenceCount:snapshot.referenceCount,lines:snapshot.lines};
    const sessionAfter=await supabase.auth.getSession();
    if(sessionAfter.error||sessionAfter.data.session?.user.id!==id||owner.current!==expectedOwner||!mounted.current)throw new Error('The account changed before saving. Please retry.');
   }
   const entries=mmValues.map((mm,i)=>({id:stamp+'-'+Math.random().toString(36).slice(2,10)+'-'+i,name:label.trim()||('Measurement '+new Date(stamp).toLocaleDateString('en-GB')+(mmValues.length>1?' · Line '+(i+1):'')),mm,unit:displayUnit,method:kind,createdAt:stamp,calibration:perLineCalibration?.[i]??calibration,...(isPhoto&&initialCaptureGroup?{captureGroup:initialCaptureGroup}:{}),...(storedPhoto?{photo:storedPhoto}:{})}));
   const next=appendMeasurements(localStorage,id,entries);
   committed=true;
   if(mounted.current&&owner.current===id){setRecords(next);setRecordPage(0);setNotice(storedPhoto?(entries.length===1?'Measurement and marked photo saved on this device.':entries.length+' measurements and marked photo saved on this device.'):entries.length===1?'Measurement saved on this device.':entries.length+' measurements saved on this device.');}
   return true;
  }catch(e){
   if(storedPhoto&&!committed)try{deleteMeasurementPhoto(expectedOwner,storedPhoto.id);}catch{}
   if(mounted.current&&owner.current===expectedOwner)setNotice(e instanceof Error?e.message:'Could not save the measurement. Try again.');
   return false;
  }finally{savingRef.current=false;if(mounted.current)setSaving(false);}
 };
 const removeRecord=(id:string)=>{
  if(!owner.current)return;
  try{
   const account=owner.current,record=records.find(r=>r.id===id),next=deleteMeasurement(localStorage,account,id);
   setRecords(next);setRepeatIds(ids=>ids.filter(v=>v!==id));setOpenSavedPhoto(current=>current?.id===id?null:current);setSavedKey('');
   if(record?.photo&&!next.some((r:RecordItem)=>r.photo?.id===record.photo?.id))try{deleteMeasurementPhoto(account,record.photo.id);}catch{setNotice('Measurement removed, but photo storage could not be cleared.');return;}
   setNotice('Measurement removed.');
  }
  catch{setNotice('Could not remove this measurement.');}
 };
 const selectedRepeats=records.filter(r=>repeatIds.includes(r.id)&&r.method!=='repeat');
 const repeatSummary=repeatMeasurementSummary(selectedRepeats);
 const filteredRecords=records.filter(r=>(r.name+' '+methodNames[r.method]).toLowerCase().includes(recordSearch.trim().toLowerCase()));
 // Keep the number of simultaneously mounted full-size photo thumbnails
 // bounded, while making every saved record reachable (not just the first 30).
 const PAGE_SIZE=8,recordPages=Math.max(1,Math.ceil(filteredRecords.length/PAGE_SIZE)),visiblePage=Math.min(recordPage,recordPages-1);
 const visibleRecords=filteredRecords.slice(visiblePage*PAGE_SIZE,(visiblePage+1)*PAGE_SIZE);
 const toggleRepeat=(r:RecordItem)=>{if(r.method==='repeat')return;setRepeatIds(ids=>ids.includes(r.id)?ids.filter(id=>id!==r.id):ids.length<12?[...ids,r.id]:ids);};
 const shareRecord=(r:RecordItem)=>void Share.share({message:'Tradar · '+r.name+'\n'+formatMeasurement(r.mm,r.unit)+'\n'+methodNames[r.method]+(r.calibration?'\n'+r.calibration:'')+'\nRough estimate. Check with a tape or laser.'}).catch(()=>setNotice('Could not share. Try again.'));

 const openLive=async()=>{
  if(pending.current)return;
  const openingOwner=owner.current;
  pending.current=true;setBusy(true);setError('');setSettings(false);Keyboard.dismiss();
  try{
   const permission=await ImagePicker.requestCameraPermissionsAsync();
   if(!mounted.current||openingOwner!==owner.current)return;
   if(!permission.granted){setSettings(!permission.canAskAgain);setError('Camera access is off. Allow camera access or choose a photo instead.');return;}
   const Component=await loadLiveMeasure();
   if(!mounted.current||openingOwner!==owner.current)return;
   if(Component)setLive(()=>Component);
   else setError('Live measuring isn’t available right now. You can still use Photo Estimate below.');
  }catch{
   if(mounted.current&&openingOwner===owner.current)setError('Live measuring couldn’t open. You can still use Photo Estimate.');
  }finally{pending.current=false;if(mounted.current)setBusy(false);}
 };
 const choose=async(camera:boolean)=>{
  if(pending.current)return;
  // On web a picker must open directly during the press event.
  const pickerOwner=owner.current;
  pending.current=true;setBusy(true);setError('');setSettings(false);Keyboard.dismiss();
  try{
   if(camera&&Platform.OS!=='web'){
    const permission=await ImagePicker.requestCameraPermissionsAsync();
    if(!mounted.current||pickerOwner!==owner.current)return;
    if(!permission.granted){setSettings(!permission.canAskAgain);setError('Camera access is off. Allow access or choose a photo instead.');return;}
   }
   const options:ImagePicker.ImagePickerOptions={mediaTypes:['images'],quality:1,allowsEditing:false,exif:true,base64:false};
   const result=await (camera?ImagePicker.launchCameraAsync(options):ImagePicker.launchImageLibraryAsync(options));
   if(!mounted.current||result.canceled||pickerOwner!==owner.current)return;
   const asset=result.assets[0];
   if(!asset?.uri||!(asset.width>0&&asset.height>0)){setError('Couldn’t read that photo. Try another one.');return;}
   const detected=photoLensCalibration(asset.exif,asset.width,asset.height);setLensIdentity(photoLensIdentity(asset.exif));
   setExpanded(false);pixelCache.current.clear();photoUriRef.current=asset.uri;captureGroup.current='photo-'+Date.now()+'-'+Math.random().toString(36).slice(2,12);setPhoto({...asset,exif:undefined});setFocal(String(detected.focal35??26));setLensFromPhoto(detected.focal35!=null&&!detected.warning);setLensSource(detected.source);setPhotoLensHint(detected.focal35);setLensWarning(detected.warning);
   setKnown('');setReferenceTolerance('');setRangeTolerance('');setReferenceAngle(false);setLensRange('');setLensSetup(false);setDistance('');setSecondDistance('');setDistanceMode('axis');setDistanceBasisOpen(false);setYaw('0');setPitch('0');setRoll('0');setHeight('');setTilt('');setName('');clearMarks();
  }catch{
   if(mounted.current&&pickerOwner===owner.current)setError(camera?'The camera couldn’t open. Try again or choose a photo.':'The photo couldn’t open. Try another one.');
  }finally{pending.current=false;if(mounted.current)setBusy(false);}
 };
 const frame=useMemo(()=>photo&&fitPhoto(box.width,box.height,photo.width,photo.height),[box.width,box.height,photo?.width,photo?.height]);
 const frameRef=useRef(frame);frameRef.current=frame;
 const reference=referenceMillimetres(known,unit);
 const lens=decimalValue(focal,8,300);
 const distanceM=decimalValue(distance,.05,50),secondDistanceM=decimalValue(secondDistance,.05,50);
 const heightM=decimalValue(height,.1,10);
 const yawDeg=decimalValue(yaw,-75,75),pitchDeg=decimalValue(pitch,-75,75),tiltDeg=decimalValue(tilt,5,90);
 const rollDeg=decimalValue(roll,-90,90);
 const widthMm=decimalValue(rectangleWidth,1,100000),rectangleHeightMm=decimalValue(rectangleHeight,1,100000);
 const lensRangeM=decimalValue(lensRange,.1,20);
 const toleranceLimit=method==='rectangle'?Math.min(widthMm??0,rectangleHeightMm??0)/4:reference!=null?reference/4:0;
 const toleranceMm=referenceTolerance.trim()?decimalValue(referenceTolerance,0,toleranceLimit):null;
 const toleranceInvalid=(method==='rectangle'||method==='reference')&&!!referenceTolerance.trim()&&toleranceMm==null;
 const lensFit=method==='rectangle'&&lensSetup&&lensRangeM!=null&&!lensWarning?calibratePhotoLens(points.slice(0,4),widthMm??NaN,rectangleHeightMm??NaN,lensRangeM*1000,frame):null;
 const samePresetAspect=!!frame&&!!lensPreset&&Math.abs(Math.max(frame.w,frame.h)/Math.min(frame.w,frame.h)/lensPreset.aspect-1)<.015;
 const presetEligible=samePresetAspect&&!lensWarning&&matchingLensIdentity(lensIdentity,lensPreset?.identity)&&(photoLensHint==null||!!lensPreset&&Math.abs(photoLensHint/lensPreset.focal35-1)<.1);
 const rangeToleranceMm=rangeTolerance.trim()?decimalValue(rangeTolerance,1,Math.min(10000,(distanceM??0)*500,distanceMode==='both'?(secondDistanceM??0)*500:10000)):null;
 const rangeToleranceInvalid=method==='quick'&&!!rangeTolerance.trim()&&rangeToleranceMm==null;
 const posePresetEligible=presetEligible&&!!lensPreset&&(photoLensHint==null||Math.abs(photoLensHint/lensPreset.focal35-1)<.03);
 const lensAssistEligible=method==='rectangle'&&(lensFromPhoto||lensSource==='reference-calibrated'&&posePresetEligible)&&!lensWarning&&lens!=null&&lens>=20;
 const useMetricPose=lensAssist&&lensAssistEligible;
 const metricPlaneCache=useMemo(()=>createCalibratedPlaneCache(),[photo?.uri]);
 const metricPose=useMemo(()=>useMetricPose?calibratedRectangleMeasurement(points,widthMm??NaN,rectangleHeightMm??NaN,frame,lens??NaN,metricPlaneCache):null,[useMetricPose,points,widthMm,rectangleHeightMm,frame,lens,metricPlaneCache]);
 const calibration=useMemo(()=>({mode:method,focal35:lens??NaN,distanceMm:(distanceM??NaN)*1000,secondDistanceMm:(secondDistanceM??NaN)*1000,distanceMode,yaw:yawDeg??NaN,pitch:pitchDeg??NaN,roll:rollDeg??NaN,heightMm:(heightM??NaN)*1000,downAngle:tiltDeg??NaN,lensFromPhoto,referenceMm:reference??NaN,widthMm:widthMm??NaN,rectangleHeightMm:rectangleHeightMm??NaN,referenceAngle,precision,referenceToleranceMm:toleranceMm,rangeToleranceMm,useMetricPose}),[method,rangeToleranceMm,useMetricPose,lens,distanceM,secondDistanceM,distanceMode,yawDeg,pitchDeg,rollDeg,heightM,tiltDeg,lensFromPhoto,reference,widthMm,rectangleHeightMm,referenceAngle,precision,toleranceMm]);
 const result=useMemo(()=>useMetricPose?(metricPose?.mm??null):method==='reference'?(referenceAngle?estimateReferencePlaneMillimetres(points,reference??NaN,frame,calibration):estimateMillimetres(points,reference??NaN,frame)):method==='rectangle'?(precision?estimatePrecisionRectangleMillimetres(points,widthMm??NaN,rectangleHeightMm??NaN,frame):estimateRectangleMillimetres(points,widthMm??NaN,rectangleHeightMm??NaN,frame)):estimateCameraMillimetres(points,frame,calibration),[method,referenceAngle,precision,points,reference,widthMm,rectangleHeightMm,frame,calibration,useMetricPose,metricPose]);
 const standardComparison=useMemo(()=>useMetricPose&&metricPose?(precision?estimatePrecisionRectangleMillimetres(points,widthMm??NaN,rectangleHeightMm??NaN,frame):estimateRectangleMillimetres(points,widthMm??NaN,rectangleHeightMm??NaN,frame)):null,[useMetricPose,metricPose,precision,points,widthMm,rectangleHeightMm,frame]);
 const modelsDisagree=!!metricPose&&standardComparison!=null&&Math.abs(standardComparison/metricPose.mm-1)>.05;
 const geometryAdvice=useMemo(()=>result==null?[]:photoGeometryAdvice(points,frame,method),[result,points,frame,method]);
 const sensitivity=useMemo(()=>result==null||toleranceInvalid||rangeToleranceInvalid?null:useMetricPose?calibratedPlaneSensitivity(points,widthMm??NaN,rectangleHeightMm??NaN,frame,lens??NaN,toleranceMm,lensSource==='reference-calibrated' ? .05 : .03,metricPlaneCache):estimateSensitivity(points,frame,method==='rectangle'?{...calibration,heightMm:rectangleHeightMm??NaN}:calibration),[result,points,frame,method,calibration,rectangleHeightMm,toleranceInvalid,rangeToleranceInvalid,useMetricPose,widthMm,lens,toleranceMm,lensSource,metricPlaneCache]);
 const sensitivityText=sensitivity?.unstable?'Sensitive to small changes. Retake closer and straighter, or use a larger known rectangle.':sensitivity?'Input sensitivity: '+formatMeasurement(sensitivity.lowMm,outputUnit)+' to '+formatMeasurement(sensitivity.highMm,outputUnit)+'.':'';
 const sensitivityNote=(useMetricPose?'Selected scenarios: ±2 screen-pixel reference and independent target marks, plus ±'+(lensSource==='reference-calibrated'?'5':'3')+'% lens FOV.':method==='quick'&&distanceMode==='both'?'Range illustrates independent '+(rangeToleranceMm!=null?'±'+rangeToleranceMm+' mm measured range tolerance':'±10% endpoint range errors')+', lens uncertainty and ±2 screen-pixel marks.':method==='quick'?'Range illustrates '+(rangeToleranceMm!=null?'±'+rangeToleranceMm+' mm measured range tolerance':'±10% distance')+', small lens/angle changes and ±2 screen-pixel marks.':method==='floor'?'Range illustrates ±5% height, small lens/angle changes and ±2 screen-pixel marks.':method==='reference'&&referenceAngle?'Range illustrates small lens/angle changes and ±2 screen-pixel marks.':'Range illustrates ±2 screen-pixel marks.')+((method==='reference'||method==='rectangle')&&toleranceMm!=null?' Also includes entered ±'+toleranceMm+' mm reference dimension tolerance.':(method==='reference'||method==='rectangle')?' Reference-dimension error is not included.':'');
 const formatted=result==null?null:formatMeasurement(result,outputUnit);
 const keepLensCalibration=()=>{
   if(!lensFit||!photo)return;
   if(photoLensHint!=null&&Math.abs(lensFit.focal35/photoLensHint-1)>.10){setNotice('The measured lens calibration differs substantially from the photo metadata. Check the reference dimensions, range and camera alignment before keeping it.');return;}
   const captureId=photo.assetId?'asset:'+photo.assetId:'uri:'+photo.uri;
   const candidate:LensCalibrationSample={...lensFit,captureId,identity:lensIdentity};
   const prior=lensSamples.filter(v=>v.captureId!==captureId);
   const next=[...prior,candidate];
   const summary=summarizeLensCalibrations(next);
   if(!summary){setNotice('Calibration samples disagree or use different lenses. Retake a straight-on photo at a measured distance, or clear the saved lens before changing lens.');return;}
   setLensSamples(next);setNotice(summary.count===1?'Lens calibration available for another photo in this session.':summary.count+' photo calibrations kept for the same lens.');
 };
 const referenceSizeHint=recommendedReferenceSizeMm(frame,lens??NaN,metricPose?.rangeMm??(distanceM??NaN)*1000);
 const approximateScale=averageTargetScaleMm(points,frame,result??NaN);
 const key=JSON.stringify([photo?.uri,method,points,result,outputUnit,name,calibration,lensSource,snapApplied,targetApplied]);
 const calibrationText=method==='rectangle'?rectangleWidth+' × '+rectangleHeight+' mm planar reference'+(precision?' · 8 measured reference points':'')+(useMetricPose?' · lens-assisted metric plane · '+focal+' mm equivalent':''):method==='reference'?String(known)+' '+unit+' reference'+(referenceAngle?' · lens '+focal+' mm equivalent · angles '+yaw+'° / '+pitch+'° / roll '+roll+'°':''):method==='floor'?height+' m camera height · '+tilt+'° down · '+focal+' mm equivalent · roll '+roll+'°':distanceMode==='both'?distance+' m to start · '+secondDistance+' m to end · lens '+focal+' mm equivalent':distance+' m camera distance ('+distanceLabels[distanceMode]+') · '+focal+' mm equivalent · angles '+yaw+'° / '+pitch+'° / roll '+roll+'°';
 const snapProvenance=method==='rectangle'&&snapApplied?' · image-refined reference corners accepted by you':'';
 const targetProvenance=targetApplied.length?' · '+targetApplied.length+' image-refined target mark'+(targetApplied.length===1?'':'s')+' accepted by you':'';
 const rangeProvenance=method==='quick'&&rangeToleranceMm!=null?' · entered range tolerance ±'+rangeToleranceMm+' mm':'';
 const lensProvenance=lensSource==='reference-calibrated'&&(method==='quick'||method==='floor'||method==='reference'&&referenceAngle)?' · same-lens reference calibration used':'';
 const needed=method==='rectangle'?(precision?10:6):method==='reference'?4:2;
 const referenceMode=method==='reference'||method==='rectangle';
 const referenceCount=method==='rectangle'?(precision?8:4):method==='reference'?2:0;
 const activeProposal=snapProposal&&snapProposal.uri===photo?.uri&&snapProposal.marks===markRef.current?snapProposal:null;
 const activeTarget=targetProposal&&targetProposal.uri===photo?.uri&&targetProposal.marks===markRef.current&&targetProposal.index===selectedPoint&&refine?targetProposal:null;
 const baseCheckKey=method==='rectangle'?referenceCheckKey({photoId:photo?.uri,photoWidth:photo?.width,photoHeight:photo?.height,points,referenceCount,widthMm, heightMm:rectangleHeightMm,precision}):'';
 const checkKey=baseCheckKey?baseCheckKey+':'+(useMetricPose?focal:'projective'):'';
 const check=recordedCheck?.key===checkKey&&checkKey?recordedCheck.summary:null;
 const checkDraft=method==='rectangle'&&referenceCheckEligible(points,referenceCount,frame)?referenceCheckSummary(result,checkKnown,checkTolerance):null;
 const checkNote=check?' · '+referenceCheckText(check):'';
 const anotherTarget=()=>{
  if(method!=='rectangle'||points.length<referenceCount||snapBusy||activeProposal||activeTarget)return;
  setTargetProposal(null);setTargetApplied([]);setSnapProposal(null);markRef.current=markRef.current.slice(0,referenceCount);setPoints(markRef.current);setSelectedPoint(Math.max(0,markRef.current.length-1));setRefine(false);setCheckKnown('');setCheckTolerance('');setName('');setMarkError('');setSavedKey('');setNotice('Mark another length on the same reference plane.');
 };
 const targetPreviewMarks=activeTarget?points.map((p,i)=>i===activeTarget.index?activeTarget.point:p):null;
 const previewMarks=activeProposal?[...activeProposal.corners,...points.slice(4)]:null;
 const previewResult=previewMarks?(useMetricPose?calibratedRectangleMeasurement(previewMarks,widthMm??NaN,rectangleHeightMm??NaN,frame,lens??NaN,metricPlaneCache)?.mm??null:precision?estimatePrecisionRectangleMillimetres(previewMarks,widthMm??NaN,rectangleHeightMm??NaN,frame):estimateRectangleMillimetres(previewMarks,widthMm??NaN,rectangleHeightMm??NaN,frame)):null;
 const targetPreviewResult=targetPreviewMarks?(method==='reference'?(referenceAngle?estimateReferencePlaneMillimetres(targetPreviewMarks,reference??NaN,frame,calibration):estimateMillimetres(targetPreviewMarks,reference??NaN,frame)):method==='rectangle'?(useMetricPose?calibratedRectangleMeasurement(targetPreviewMarks,widthMm??NaN,rectangleHeightMm??NaN,frame,lens??NaN,metricPlaneCache)?.mm??null:precision?estimatePrecisionRectangleMillimetres(targetPreviewMarks,widthMm??NaN,rectangleHeightMm??NaN,frame):estimateRectangleMillimetres(targetPreviewMarks,widthMm??NaN,rectangleHeightMm??NaN,frame)):estimateCameraMillimetres(targetPreviewMarks,frame,calibration)):null;
 const status=points.length<needed?(method==='rectangle'?(precision?precisionSteps:rectangleSteps)[points.length]:method==='reference'?steps[points.length]:points.length===0?'Tap the start of the length.':'Tap the end of the length.'):formatted?'Length calculated. Adjust calibration to refine it.':method==='quick'&&distanceMode==='both'&&(distanceM==null||secondDistanceM==null)?'Enter the straight-line range from the camera lens to both marks.':method==='quick'&&distanceM==null?'Two points marked. Enter your approximate camera-to-surface distance below.':method==='reference'&&reference==null?'Enter the known reference length below.':method==='rectangle'?(precision?'Check the four corners and four physically marked midpoints. A wrong mark or bent reference can invalidate the fit. Use Refine points or turn precision mode off.':'Check the four corners, dimensions and same-plane target. Retake with a larger reference if needed.'):method==='floor'&&(heightM==null||tiltDeg==null)?'Enter your actual camera height and tilt below.':'Check the calibration and angles. The selected rays may not reach the surface.';
 const lines=method==='rectangle'?[[0,1],[1,2],[2,3],[3,0],[referenceCount,referenceCount+1]]:[[0,1],[2,3]];
 const screenPoint=(p:Point)=>frame?{x:frame.x+p.x*frame.w,y:frame.y+p.y*frame.h}:{x:0,y:0};
 const addPoint=(p:Point)=>{
  if(!frame||pending.current||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>1||p.y<0||p.y>1)return;
  const previous=markRef.current;if(previous.length>=needed)return;setTargetProposal(null);
  const prior=previous[previous.length-1];
  const isReference=previous.length>0&&previous.length<referenceCount;
  if((isReference||previous.length%2===1)&&prior&&lengthInPhoto(prior,p,frame)<(isReference?(useMetricPose?Math.max(3,Math.min(frame.w,frame.h)*.0125):Math.max(16,Math.min(frame.w,frame.h)*.06)):8)){
   setMarkError(isReference?'Reference marks are too close. Use a larger visible reference or expand the photo to refine the marks.':'Place the second point farther from the first.');return;
  }
  setMarkError('');setNotice('');setSavedKey('');markRef.current=[...previous,p];setPoints(markRef.current);setSelectedPoint(previous.length);
 };
 const add=(x:number,y:number)=>{const p=frame&&photoPoint(x,y,frame);if(p)addPoint(p);};
 const proposeReferenceRefinement=async()=>{
  if(!photo||!frame||method!=='rectangle'||markRef.current.length<4||snapPending.current||pending.current)return;
  const source=photo,original=markRef.current,expectedOwner=owner.current,cacheVersion=pixelCache.current.version();
  snapPending.current=true;setSnapBusy(true);setSnapProposal(null);setTargetProposal(null);setMarkError('');
  const current=()=>mounted.current&&owner.current===expectedOwner&&photoUriRef.current===source.uri&&frameRef.current===frame&&pixelCache.current.version()===cacheVersion&&markRef.current===original;
  try{
   const {readReferencePixels}=await import('./lib/cameraPhotoPixels');
   const image=await pixelCache.current.read(expectedOwner,source,(p:ImagePicker.ImagePickerAsset)=>readReferencePixels(p,useMetricPose),useMetricPose?'long-range':'standard');if(!current())return;
   const result=suggestReferenceCorners(image,original.slice(0,4),frame,{longRange:useMetricPose});
   if(!result){setMarkError('Could not find four unambiguous reference edges. Your original marks are unchanged; use the manual magnifier instead.');return;}
   const corners=result.corners.filter((p):p is Point=>p!=null);if(corners.length!==4)return;
   setSnapProposal({uri:source.uri,marks:original,corners,displacementPx:result.displacementPx});
  }catch(e){if(current())setMarkError('Image refinement unavailable for this photo or build. Your original marks are unchanged. Use Refine points instead.');}
  finally{snapPending.current=false;if(mounted.current)setSnapBusy(false);}
 };
 const applyProposal=()=>{if(!activeProposal||!previewMarks)return;setTargetProposal(null);markRef.current=previewMarks;setPoints(previewMarks);setSnapApplied(true);setSnapProposal(null);setSavedKey('');setNotice('Reference corners updated; verify the reference and target.');setMarkError('');};
 const proposeTargetRefinement=async()=>{
  if(!photo||!frame||!refine||selectedPoint<referenceCount||!markRef.current[selectedPoint]||snapPending.current||pending.current)return;
  const source=photo,original=markRef.current,i=selectedPoint,expectedOwner=owner.current,cacheVersion=pixelCache.current.version();
  snapPending.current=true;setSnapBusy(true);setSnapProposal(null);setTargetProposal(null);setMarkError('');
  const current=()=>mounted.current&&owner.current===expectedOwner&&photoUriRef.current===source.uri&&frameRef.current===frame&&pixelCache.current.version()===cacheVersion&&markRef.current===original&&selectedPointRef.current===i&&refiningRef.current;
  try{
   const {readReferencePixels,readHighDetailTarget}=await import('./lib/cameraPhotoPixels');
   let suggestion=typeof readHighDetailTarget==='function'?await readHighDetailTarget(source,original[i],frame).catch(()=>undefined):undefined;if(!current())return;
   if(suggestion===undefined){
    const image=await pixelCache.current.read(expectedOwner,source,(p:ImagePicker.ImagePickerAsset)=>readReferencePixels(p,useMetricPose),useMetricPose?'long-range':'standard');if(!current())return;
    suggestion=suggestTargetCorner(image,original[i],frame);
   }
   if(!suggestion){setMarkError('No clear nearby corner detected. Your mark is unchanged; use the magnifier for other endpoints.');return;}
   setTargetProposal({uri:source.uri,marks:original,index:i,point:suggestion.point,displacementPx:suggestion.displacementPx});
  }catch(e){if(current())setMarkError('Local corner refinement unavailable. Your original mark is unchanged.');}
  finally{snapPending.current=false;if(mounted.current)setSnapBusy(false);}
 };
 const applyTargetProposal=()=>{
  if(!activeTarget||!targetPreviewMarks)return;
  const i=activeTarget.index;markRef.current=targetPreviewMarks;setPoints(targetPreviewMarks);setTargetApplied(old=>[...old.filter(n=>n!==i),i]);setTargetProposal(null);setSavedKey('');setNotice('Selected target corner accepted. Verify the physical feature.');setMarkError('');
 };
 const movePoint=(index:number,p:Point)=>{
  if(!markRef.current[index]||!Number.isFinite(p.x)||!Number.isFinite(p.y)||pending.current)return;
  const next={x:Math.max(0,Math.min(1,p.x)),y:Math.max(0,Math.min(1,p.y))};
  if(next.x===markRef.current[index].x&&next.y===markRef.current[index].y)return;
  setSnapProposal(null);setTargetProposal(null);setTargetApplied(old=>old.filter(i=>i!==index));if(index<4)setSnapApplied(false);
  markRef.current=markRef.current.map((v,i)=>i===index?next:v);setPoints(markRef.current);setSelectedPoint(index);setSavedKey('');setNotice('');setMarkError('');
 };
 const nudge=(dx:number,dy:number)=>{
  const p=markRef.current[selectedPoint];if(!frame||!p)return;
  movePoint(selectedPoint,{x:p.x+dx/frame.w,y:p.y+dy/frame.h});
 };
 const numeric=(label:string,value:string,onChange:(v:string)=>void,placeholder:string,signed=false)=><View style={s.field}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} keyboardType={signed?(Platform.OS==='ios'?'numbers-and-punctuation':'default'):'decimal-pad'} value={value} maxLength={10} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={C.muted} style={s.input}/></View>;
 const unitsRow=(selected:Unit,change:(u:Unit)=>void,prefix:string)=><View style={s.row}>{units.map(u=><Pressable key={u} style={[s.unit,u===selected&&s.primary]} accessibilityRole="button" accessibilityState={{selected:u===selected}} accessibilityLabel={prefix+' '+u} onPress={()=>change(u)}><Text style={u===selected?s.white:s.link}>{u}</Text></Pressable>)}</View>;
 const lensFields=<>
  {numeric('35 mm equivalent focal length',focal,v=>{setFocal(v);setLensFromPhoto(false);setLensSource('manual');},'26')}
  <View style={s.row}>{[['13','0.5×'],['26','1×'],['52','2×']].map(([f,label])=><Pressable key={f} accessibilityRole="button" accessibilityState={{selected:focal===f}} style={[s.unit,focal===f&&s.primary]} onPress={()=>{setFocal(f);setLensFromPhoto(false);setLensSource('manual');}}><Text style={focal===f?s.white:s.link}>{label}</Text></Pressable>)}</View>
  <Text style={s.body}>Presets are approximate. Use your actual lens equivalent; avoid cropped or digitally zoomed photos.</Text>
  {lensPreset&&<><Pressable accessibilityRole="button" accessibilityLabel="Use calibrated lens" disabled={!presetEligible} style={[s.action,s.secondary,!presetEligible&&s.disabled]} onPress={()=>{if(!presetEligible)return;setFocal(lensPreset.focal35.toFixed(2));setLensFromPhoto(false);setLensSource('reference-calibrated');}}><Text style={s.link}>Use {lensPreset.focal35.toFixed(2)} mm reference-calibrated lens</Text></Pressable><Text style={s.body}>{presetEligible?'Only select if this is the same camera, physical lens, zoom and uncropped photo mode.':'Calibration does not match this photo’s camera, lens metadata, aspect or crop warning.'} The calibration is kept only while this tool is open.</Text></>}

  {lens==null&&<Text style={s.error}>Enter a lens equivalent between 8 and 300 mm.</Text>}
 </>;
 const angleFields=<><View style={s.row}>{numeric('Side angle (°)',yaw,setYaw,'0',true)}{numeric('Vertical angle (°)',pitch,setPitch,'0',true)}</View><Text style={s.body}>0° for straight-on. Positive angles mean the right/bottom edge is closer; negative means farther.</Text></>;
 const rollField=<>{numeric('Image roll (°)',roll,setRoll,'0',true)}<Text style={s.body}>Positive roll means a level edge slopes down to the right in the photo; negative slopes up.</Text></>;
 const liveAvailable=hasLiveMeasureBuild();
 const Live=live;
 return <ScrollView style={s.base} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
  <View style={s.inner}>
   <Pressable accessibilityRole="button" accessibilityLabel="Back to tools" onPress={goBack} style={s.back}><ArrowLeft size={20} color={C.teal}/><Text style={s.link}>Back to tools</Text></Pressable>
   <View style={s.hero}><View style={s.heroIcon}><Ruler size={26} color="#BDEFE6"/></View><Text style={s.kicker}>SITE TOOL · DISTANCE</Text><Text accessibilityRole="header" style={s.title}>Camera Measure</Text><Text style={s.heroCopy}>Estimate a length from two points on a photo, or measure in live AR.</Text></View>
   {liveAvailable?<View style={s.panel}>
    <Text style={s.heading}>Live measure</Text>
    <Text style={s.body}>Find a flat surface, then mark two points in the camera view. No reference object needed.</Text>
    <View style={s.row}><Pressable style={[s.action,s.primary,busy&&s.disabled]} accessibilityRole="button" disabled={busy} onPress={()=>void openLive()}><Camera size={18} color="white"/><Text style={s.white}>Open live camera</Text></Pressable></View>
   </View>:<Text style={s.foot}>Live AR is unavailable in this build. Photo estimates work here.</Text>}
   {Live&&<Live onSave={(values,liveUnit,details,perLine,livePhoto)=>saveEntries(values,'live',liveUnit,'Live camera measurement',details,perLine,livePhoto)} onClose={()=>setLive(null)} onUnavailable={reason=>{setLive(null);setError(reason);}}/>}
   <View style={s.panel}>
    <Text style={s.heading}>Photo measure</Text>
    <View style={s.row}>{(['quick','floor','reference','rectangle'] as const).map(mode=><Pressable key={mode} accessibilityRole="button" accessibilityState={{selected:method===mode}} onPress={()=>setMode(mode)} style={[s.mode,method===mode&&s.primary]}><Text style={method===mode?s.white:s.link}>{mode==='quick'?'Quick estimate':mode==='floor'?'Floor':mode==='reference'?'Known reference':'4-corner reference'}</Text></Pressable>)}</View>
    <Text style={s.body}>{method==='quick'?'Take an uncropped 1× photo. Keep the length near the middle of the frame. Enter the distance along the centre of the image, or choose a different distance basis.':method==='floor'?'Photograph a flat floor. Enter the actual camera height and downward tilt.':method==='rectangle'?'Best photo option for angled surfaces: put a flat A4 sheet or known rectangle on the same surface, with all four corners visible. No camera distance or lens input needed.':'Place an object of known length on the same flat surface. Photograph it straight on.'}</Text>
    {(method!=='rectangle'||!lensAssist)&&<Pressable accessibilityRole="button" accessibilityLabel="Start long-range reference" style={[s.action,s.secondary]} onPress={startLongRange}><Text style={s.link}>Measuring from 1–4 metres? Start long-range reference</Text></Pressable>}
    {method==='rectangle'&&lensAssist&&<Text style={s.body}>{useMetricPose?'Long-range lens assistance ready. Use a large measured reference, keep it on the target plane and mark its four corners.':'Long-range reference selected. Use the normal 1× camera; lens assistance will activate only if suitable metadata or a matching calibration is available. The standard reference still works without it.'}</Text>}
    {method==='rectangle'&&<View style={s.refinement}>
     <Pressable accessibilityRole="button" accessibilityLabel="Precision reference" accessibilityState={{selected:precision}} style={[s.action,s.secondary]} onPress={()=>{setPrecision(v=>!v);setTargetProposal(null);setTargetApplied([]);markRef.current=markRef.current.slice(0,4);setPoints(markRef.current);setSelectedPoint(Math.max(0,markRef.current.length-1));setRefine(false);setMarkError('');setSavedKey('');setNotice('');}}><Text style={s.link}>{precision?'✓ 8-point precision on':'Use 8-point precision'}</Text></Pressable>
     <Text style={s.body}>{precision?'Before the photo, use a ruler to mark the exact halfway point of each edge of a flat rectangle. Mark the 4 corners, then the 4 marked midpoints clockwise from the top. Do not guess midpoints on an angled photo.':'Optional: 4 extra measured edge midpoints can reduce the effect of small tapping errors. Use a ruler to mark the physical midpoints first.'}</Text>
    </View>}
    <View style={s.row}>
     {Platform.OS!=='web'&&<Pressable style={[s.action,s.primary,busy&&s.disabled]} accessibilityRole="button" disabled={busy} onPress={()=>void choose(true)}><Camera size={18} color="white"/><Text style={s.white}>{photo?'Retake photo':'Take photo'}</Text></Pressable>}
     <Pressable style={[s.action,s.secondary,busy&&s.disabled]} accessibilityRole="button" disabled={busy} onPress={()=>void choose(false)}><ImageIcon size={18} color={C.teal}/><Text style={s.link}>{photo?'Replace photo':'Choose photo'}</Text></Pressable>
    </View>
    {!!error&&<Text accessibilityLiveRegion="polite" style={s.error}>{error}</Text>}
    {settings&&<Pressable style={s.back} accessibilityRole="button" onPress={()=>void Linking.openSettings().catch(()=>setError('Open Settings for Tradar to allow the camera.'))}><Text style={s.link}>Open camera settings</Text></Pressable>}
   </View>
   {!!photo&&<View style={s.panel}>
    <View style={s.savedHeader}><Text style={[s.heading,{flex:1}]}>{referenceMode?'Mark reference and length':'Mark two points'}</Text><Pressable accessibilityRole="button" accessibilityLabel="Expand photo" style={s.expandButton} onPress={()=>{Keyboard.dismiss();setSnapProposal(null);setTargetProposal(null);setExpanded(true);}}><Maximize2 size={17} color={C.teal}/><Text style={s.link}>Expand</Text></Pressable></View>
    <Text accessibilityLiveRegion="polite" style={s.body}>{status}</Text>
    <Pressable accessible={false} onLayout={e=>{const {width,height}=e.nativeEvent.layout;if(width!==box.width||height!==box.height){setSnapProposal(null);setTargetProposal(null);}setBox({width,height});}} onPress={e=>add(e.nativeEvent.locationX,e.nativeEvent.locationY)} style={[s.canvas,{aspectRatio:Math.max(.75,Math.min(1.5,photo.width/photo.height))}]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
       <Image key={photo.uri} source={{uri:photo.uri}} style={StyleSheet.absoluteFill} resizeMode="contain" onLoad={event=>{
        if(photoUriRef.current!==photo.uri)return;
        const source=event.nativeEvent.source;
        if(!source||![source.width,source.height].every(v=>Number.isFinite(v)&&v>0))return;
        const w=source.width,h=source.height;
        if(Math.abs((w/h)/(photo.width/photo.height)-1)<.015)return;
        const oldRatio=Math.max(photo.width,photo.height)/Math.min(photo.width,photo.height);
        const newRatio=Math.max(w,h)/Math.min(w,h);
        if(Math.abs(newRatio/oldRatio-1)>.015){setLensFromPhoto(false);setLensWarning('Displayed photo dimensions differ from the original. Use a reference for scale.');}
        setLensAssist(false);pixelCache.current.clear();setPhoto(current=>current?.uri===photo.uri?{...current,width:w,height:h}:current);
        clearMarks();
       }} onError={()=>{if(photoUriRef.current!==photo.uri)return;pixelCache.current.clear();photoUriRef.current=null;captureGroup.current=null;setPhoto(null);setExpanded(false);clearMarks();setError('This photo couldn’t be displayed. Choose another one.');}}/>
       <Svg width={box.width} height={box.height} style={StyleSheet.absoluteFill}>
        {lines.map(([i,j])=>{if(!points[i]||!points[j])return null;const a=screenPoint(points[i]),b=screenPoint(points[j]);return <Line key={i+'-'+j} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={i<referenceCount&&j<referenceCount?'#FFD77B':'#72FFDB'} strokeWidth={3}/>;})}
        {activeProposal?.corners.map((p,i)=>{const a=screenPoint(p),b=screenPoint(activeProposal.corners[(i+1)%4]);return <React.Fragment key={'proposal-'+i}><Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#58B7FF" strokeWidth={2} strokeDasharray="5 4"/><Circle cx={a.x} cy={a.y} r={9} fill="none" stroke="#58B7FF" strokeWidth={3}/></React.Fragment>;})}
        {points.map((p,i)=>{const a=screenPoint(p);return <React.Fragment key={i}><Circle cx={a.x} cy={a.y} r={refine&&i===selectedPoint?11:7} fill={i<referenceCount?'#FFD77B':'#72FFDB'} stroke={refine&&i===selectedPoint?'white':'#101C2A'} strokeWidth={2}/><SvgText x={a.x} y={a.y+3.5} fill="#101C2A" fontSize={10} fontWeight="bold" textAnchor="middle">{i+1}</SvgText></React.Fragment>;})}
        {activeTarget&&<Circle cx={screenPoint(activeTarget.point).x} cy={screenPoint(activeTarget.point).y} r={10} fill="none" stroke="#58B7FF" strokeWidth={3}/>}
       </Svg>
      </View>
    </Pressable>
    <View style={s.row}><Text style={s.body}>{points.length} / {needed} points</Text>
     <Pressable disabled={!points.length} accessibilityRole="button" style={[s.action,s.secondary,!points.length&&s.disabled]} onPress={undo}><Undo2 size={17} color={C.teal}/><Text style={s.link}>Undo point</Text></Pressable>
     {referenceMode&&points.length===needed&&<Pressable accessibilityRole="button" style={[s.action,s.secondary]} onPress={()=>{setTargetProposal(null);setTargetApplied([]);markRef.current=markRef.current.slice(0,referenceCount);setPoints(markRef.current);setSelectedPoint(referenceCount-1);setRefine(false);setMarkError('');setSavedKey('');setNotice('');}}><Text style={s.link}>New distance, same reference</Text></Pressable>}
     {!!points.length&&<Pressable accessibilityRole="button" style={[s.action,s.secondary]} onPress={clearMarks}><Text style={s.link}>Clear points</Text></Pressable>}
    </View>
    {method==='rectangle'&&points.length>=4&&<View style={s.refinement}>
     <Pressable accessibilityRole="button" accessibilityLabel="Refine reference edges" disabled={snapBusy||!!activeProposal||!!activeTarget||busy} style={[s.action,s.secondary,(snapBusy||!!activeProposal||!!activeTarget||busy)&&s.disabled]} onPress={()=>void proposeReferenceRefinement()}><Text style={s.link}>{snapBusy?'Checking photo edges…':'Refine reference edges'}</Text></Pressable>
     <Text style={s.body}>Optional local photo analysis. Use a flat, high-contrast reference with all four corners visible. {useMetricPose?'Long-range mode uses extra native photo detail to check distant corners. ':''}It proposes blue corner marks; yours stay yellow until you accept.</Text>
     {activeProposal&&<><Text style={s.label}>Check proposed blue corners</Text><Text style={s.body}>Maximum movement: {activeProposal.displacementPx.toFixed(1)} screen pixels. {formatted&&previewResult!=null?'Manual '+formatted+' · proposed '+formatMeasurement(previewResult,outputUnit)+'. ':''}Only accept if all four blue circles match the actual corners.</Text>
      {precision&&points.length>=8&&previewResult==null&&formatted&&<Text style={s.body}>The existing midpoint marks may need checking after a corner change.</Text>}
      <View style={s.row}><Pressable accessibilityRole="button" style={[s.action,s.primary]} onPress={applyProposal}><Text style={s.white}>Use proposed corners</Text></Pressable><Pressable accessibilityRole="button" style={[s.action,s.secondary]} onPress={()=>setSnapProposal(null)}><Text style={s.link}>Keep my marks</Text></Pressable></View></>}
     {snapApplied&&!activeProposal&&<Text style={s.body}>Image-refined reference corners accepted. This reduces marking error, not lens or surface error.</Text>}
    </View>}
    {!!points.length&&<Pressable accessibilityRole="button" accessibilityState={{expanded:refine}} style={[s.action,s.secondary]} onPress={()=>{setSelectedPoint(Math.min(selectedPoint,points.length-1));setTargetProposal(null);setRefine(v=>!v);}}><Text style={s.link}>{refine?'Hide point refinement':'Refine points'}</Text></Pressable>}
    {refine&&frame&&points[selectedPoint]&&<View style={s.refinement}>
     <Text style={s.label}>Select a point, tap the magnified detail or use small steps</Text>
     <View style={s.row}>{[3,6,9,12].map(z=><Pressable key={z} style={[s.unit,magnify===z&&s.primary]} accessibilityRole="button" accessibilityLabel={'Refinement zoom '+z+'x'} accessibilityState={{selected:magnify===z}} onPress={()=>setMagnify(z)}><Text style={magnify===z?s.white:s.link}>{z}×</Text></Pressable>)}</View>
     <View style={s.row}>{points.map((_,i)=><Pressable key={i} accessibilityRole="button" accessibilityLabel={'Select point '+(i+1)} accessibilityState={{selected:i===selectedPoint}} style={[s.unit,i===selectedPoint&&s.primary]} onPress={()=>{setTargetProposal(null);setSelectedPoint(i);}}><Text style={i===selectedPoint?s.white:s.link}>{i+1}</Text></Pressable>)}</View>
     <View style={s.row}>
      <Pressable style={s.magnifier} accessibilityRole="button" accessibilityLabel={'Magnified point '+(selectedPoint+1)} accessibilityHint="Tap the exact feature to align the crosshair or use the arrow buttons" onPress={event=>nudge((event.nativeEvent.locationX-70)/magnify,(event.nativeEvent.locationY-56)/magnify)}>
       <View pointerEvents="none" style={StyleSheet.absoluteFill}><Image source={{uri:photo.uri}} resizeMode="stretch" style={{position:'absolute',width:frame.w*magnify,height:frame.h*magnify,left:70-points[selectedPoint].x*frame.w*magnify,top:56-points[selectedPoint].y*frame.h*magnify}}/></View>
       <View pointerEvents="none" style={s.crossH}/><View pointerEvents="none" style={s.crossV}/>
       {activeTarget&&<View pointerEvents="none" style={{position:'absolute',left:70+(activeTarget.point.x-points[selectedPoint].x)*frame.w*magnify-5,top:56+(activeTarget.point.y-points[selectedPoint].y)*frame.h*magnify-5,width:10,height:10,borderWidth:2,borderRadius:5,borderColor:'#58B7FF'}}/>}
      </Pressable>
      <View style={s.nudge}>
       <Pressable style={s.unit} accessibilityRole="button" accessibilityLabel="Move point up" onPress={()=>nudge(0,-.75*3/magnify)}><Text style={s.link}>↑</Text></Pressable>
       <View style={s.row}>{[[-.75,0,'left','←'],[.75,0,'right','→']].map(([dx,dy,direction,glyph])=><Pressable key={direction} style={s.unit} accessibilityRole="button" accessibilityLabel={'Move point '+direction} onPress={()=>nudge(Number(dx)*3/magnify,Number(dy)*3/magnify)}><Text style={s.link}>{glyph}</Text></Pressable>)}</View>
       <Pressable style={s.unit} accessibilityRole="button" accessibilityLabel="Move point down" onPress={()=>nudge(0,.75*3/magnify)}><Text style={s.link}>↓</Text></Pressable>
      </View>
     </View>
     {selectedPoint>=referenceCount&&<><Pressable accessibilityRole="button" accessibilityLabel="Find nearby target corner" disabled={snapBusy||!!activeProposal||!!activeTarget||busy} style={[s.action,s.secondary,(snapBusy||!!activeProposal||!!activeTarget||busy)&&s.disabled]} onPress={()=>void proposeTargetRefinement()}><Text style={s.link}>{snapBusy?'Checking image…':'Find nearby target corner'}</Text></Pressable>
      <Text style={s.body}>Optional for a visible physical corner only. Blue shows a nearby detected corner, not an inferred measurement point. No image is uploaded.</Text>
      {activeTarget&&<><Text style={s.label}>Check proposed blue target</Text><Text style={s.body}>Movement {activeTarget.displacementPx.toFixed(1)} screen pixels. {formatted&&targetPreviewResult!=null?'Manual '+formatted+' · proposed '+formatMeasurement(targetPreviewResult,outputUnit)+'. ':''}Accept only if the blue mark is exactly the feature you intended.</Text><View style={s.row}><Pressable accessibilityRole="button" style={[s.action,s.primary]} onPress={applyTargetProposal}><Text style={s.white}>Use proposed target</Text></Pressable><Pressable accessibilityRole="button" style={[s.action,s.secondary]} onPress={()=>setTargetProposal(null)}><Text style={s.link}>Keep my target mark</Text></Pressable></View></>}
     </>}
    </View>}
    {!!markError&&<Text accessibilityLiveRegion="polite" style={s.error}>{markError}</Text>}
    {formatted&&<View style={s.inlineResult}><Text style={s.link}>Estimated length</Text><Text style={s.number}>{formatted}</Text></View>}
   </View>}
   {!!photo&&<View style={s.panel}>
    <Text style={s.heading}>{method==='rectangle'?'Reference dimensions':method==='reference'?'Known reference length':'Camera calibration'}</Text>
    {method==='rectangle'?<>
      <Text style={s.body}>Choose the dimensions across the first and second edges you marked. Both target points must be on the reference plane.</Text>
      <View style={s.row}>{[['210','297','A4 portrait'],['297','210','A4 landscape'],['148','210','A5 portrait'],['297','420','A3 portrait'],['420','594','A2 portrait']].map(([w,h,label])=><Pressable key={label} accessibilityRole="button" accessibilityState={{selected:rectangleWidth===w&&rectangleHeight===h}} style={[s.unit,rectangleWidth===w&&rectangleHeight===h&&s.primary]} onPress={()=>{setRectangleWidth(w);setRectangleHeight(h);}}><Text style={rectangleWidth===w&&rectangleHeight===h?s.white:s.link}>{label}</Text></Pressable>)}</View>
      <View style={s.row}>{numeric('Reference width (mm)',rectangleWidth,setRectangleWidth,'210')}{numeric('Reference height (mm)',rectangleHeight,setRectangleHeight,'297')}</View>
      <Text style={s.body}>Use blank, flat paper or a precisely measured rectangle. Keep it large and near the length, flat against the surface; avoid the outer edges of an ultra-wide photo.</Text>
      <View style={s.refinement}><Text style={s.heading}>Measuring from 1–4 metres?</Text><Text style={s.body}>For best results use a larger, measured flat reference (for example a 600 × 400 mm board), near the span you are measuring. Keep the same plane, use the normal 1× camera, and expand the photo to mark its exact corners.</Text>{useMetricPose&&metricPose&&referenceSizeHint!=null&&<Text style={s.label}>At this fitted distance, aim for a reference with a shortest side around {referenceSizeHint} mm or larger. Tilt may need a bigger reference.</Text>}
       {lensPreset&&posePresetEligible&&lensSource!=='reference-calibrated'&&<><Pressable accessibilityRole="button" accessibilityLabel="Use saved lens for long range" style={[s.action,s.secondary]} onPress={()=>{setFocal(lensPreset.focal35.toFixed(2));setLensFromPhoto(false);setLensSource('reference-calibrated');setRecordedCheck(null);setSavedKey('');}}><Text style={s.link}>Use saved {lensPreset.focal35.toFixed(2)} mm lens calibration</Text></Pressable><Text style={s.body}>Only choose this if you used the same physical camera lens, zoom and uncropped photo mode.</Text></>}
       {lensAssistEligible?<><Pressable accessibilityRole="button" accessibilityLabel="Lens-assisted long-range mode" accessibilityState={{selected:useMetricPose}} style={[s.action,s.secondary,useMetricPose&&s.primary]} onPress={()=>{pixelCache.current.clear();setSnapProposal(null);setTargetProposal(null);setLensAssist(v=>!v);setRecordedCheck(null);setSavedKey('');}}><Text style={useMetricPose?s.white:s.link}>{useMetricPose?'✓ Lens-assisted long-range mode':'Use lens-assisted long-range mode'}</Text></Pressable><Text style={s.body}>Uses your {focal} mm equivalent {lensSource==='reference-calibrated'?'measured lens calibration':'photo lens metadata'} to fit a rigid three-dimensional plane. It does not need you to guess the camera distance. Use an uncropped, unzoomed photo.</Text></>:<Text style={s.body}>Lens-assisted mode needs reliable standard-lens metadata or a matching measured lens calibration. The usual 4-corner reference works without either.</Text>}
       {useMetricPose&&points.length===(precision?10:6)&&(!metricPose?<Text style={s.error}>The lens-assisted geometry is inconsistent or ambiguous. Use a larger reference, move closer, or switch back to the standard reference method.</Text>:<Text style={s.label}>Estimated reference range: {(metricPose.rangeMm/1000).toFixed(2)} m · reference fit {metricPose.rmsResidualPx.toFixed(2)} screen pixels. Fit quality is not an accuracy guarantee.</Text>)}
      </View>
      {(widthMm==null||rectangleHeightMm==null)&&<Text style={s.error}>Enter both dimensions between 1 mm and 100 m.</Text>}
      <Pressable accessibilityRole="button" accessibilityLabel="Calibrate lens from reference" accessibilityState={{expanded:lensSetup}} style={[s.action,s.secondary]} onPress={()=>setLensSetup(v=>!v)}><Text style={s.link}>{lensSetup?'Hide lens calibration':'Calibrate lens for another photo (optional)'}</Text></Pressable>
      {lensSetup&&<View style={s.refinement}>
       <Text style={s.body}>Use an uncropped, unzoomed photo of a large flat rectangle near the centre, square to the camera. Measure the perpendicular distance from the lens to its surface with a tape or laser. This estimates the effective field of view only; it does not correct lens distortion.</Text>
       {numeric('Measured perpendicular reference distance (m)',lensRange,setLensRange,'e.g. 0.6')}
       {!!lensWarning&&<Text style={s.error}>Retake an uncropped, unzoomed calibration photo. {lensWarning}</Text>}
       {lensFit?<><Text style={s.label}>Estimated lens: {lensFit.focal35.toFixed(2)} mm equivalent</Text><Text style={s.body}>Four side estimates agree within {(lensFit.sideSpread*100).toFixed(1)}%. This is a geometry consistency check, not an accuracy guarantee.</Text><Pressable accessibilityRole="button" accessibilityLabel="Keep lens calibration" style={[s.action,s.primary]} disabled={lensSamples.length>=5&&!lensSamples.some(v=>v.captureId===(photo?.assetId?'asset:'+photo.assetId:'uri:'+photo?.uri))} onPress={keepLensCalibration}><Text style={s.white}>{lensSamples.length?'Add / update lens sample':'Keep lens calibration'}</Text></Pressable></>:<Text style={s.body}>Need four clearly marked corners, actual dimensions and measured range. If no result, take a larger, straighter photo.</Text>}
       {lensPreset&&<><Text style={s.label}>Calibration kept: {lensPreset.focal35.toFixed(2)} mm · {lensPreset.count} photo{lensPreset.count===1?'':'s'} · {(lensPreset.spread*100).toFixed(1)}% spread.</Text><Text style={s.body}>Take two or more separate straight-on photos at different accurately measured distances using the same lens. Adding the same selected photo updates its reading rather than increasing the count. Agreement is not a guarantee of accuracy.</Text><Pressable accessibilityRole="button" accessibilityLabel="Clear lens calibration" style={[s.action,s.secondary]} onPress={()=>{setLensSamples([]);setRecordedCheck(null);pixelCache.current.clear();setSnapProposal(null);setTargetProposal(null);if(lensSource==='reference-calibrated'){setFocal(String(photoLensHint??26));setLensFromPhoto(photoLensHint!=null&&!lensWarning);setLensSource(photoLensHint!=null?'metadata':'assumed');setLensAssist(false);}setSavedKey('');}}><Text style={s.link}>Clear calibration</Text></Pressable></>}
      </View>}

    </>:method==='reference'?<>
      {numeric('Known reference length in '+unit,known,setKnown,'e.g. 30')}
      {unitsRow(unit,setUnit,'Reference unit')}
      {!!known&&reference==null&&<Text style={s.error}>Enter a length between 1 mm and 100 m.</Text>}
      <Pressable accessibilityRole="button" accessibilityState={{selected:referenceAngle}} style={[s.action,s.secondary]} onPress={()=>setReferenceAngle(v=>!v)}><Text style={s.link}>{referenceAngle?'✓ Surface angle correction on':'Correct an angled surface (optional)'}</Text></Pressable>
      {referenceAngle&&<><Text style={s.body}>Use angles only if you know them. The known line still supplies scale, so no camera-distance estimate is needed. A four-corner reference corrects perspective automatically.</Text>{!!lensWarning&&<Text style={s.error}>{lensWarning}</Text>}{lensFields}{angleFields}{rollField}</>}
    </>:<>
      {method==='quick'?<>
       {numeric(distanceMode==='axis'?'Distance to centre of surface (m)':distanceMode==='midpoint'?'Camera to middle of length (m)':(distanceMode==='first'||distanceMode==='both')?'Camera to first mark (m)':distanceMode==='second'?'Camera to second mark (m)':'Perpendicular camera distance (m)',distance,setDistance,'e.g. 2.5')}
       {distanceMode==='both'&&numeric('Camera to second mark (m)',secondDistance,setSecondDistance,'e.g. 3.2')}
       {numeric('Measured distance tolerance (mm, optional)',rangeTolerance,setRangeTolerance,'e.g. 20')}
       <Text style={s.body}>At 1–4 m, enter a tape or laser measured range where possible, not a guess. The optional tolerance is the largest expected error in the entered range{distanceMode==='both'?' for each endpoint':''}; if blank, the tool illustrates ±10%. For a flat surface, use the 4-corner reference instead to avoid distance guesses.</Text>
       {(distanceM??0)>=1&&referenceSizeHint!=null&&<Text style={s.label}>At roughly {distanceM} m, aim for a reference at least {referenceSizeHint} mm on its shorter side, for a straight-on photo.</Text>}
       {(distanceM??0)>=1&&<Pressable accessibilityRole="button" accessibilityLabel="Use reference for longer distance" style={[s.action,s.secondary]} onPress={startLongRange}><Text style={s.link}>Use a measured reference instead (recommended for a flat surface)</Text></Pressable>}
       {rangeToleranceInvalid&&<Text style={s.error}>Enter a tolerance of at least 1 mm and less than half the entered distance.</Text>}
       <View style={s.row}>{['0.5','1','2','3','4','5'].map(d=><Pressable key={d} accessibilityRole="button" accessibilityState={{selected:distance===d}} style={[s.unit,distance===d&&s.primary]} onPress={()=>setDistance(d)}><Text style={distance===d?s.white:s.link}>{d} m</Text></Pressable>)}</View>
       <Text style={s.body}>{distanceMode==='both'?'Measure both straight-line distances from the same camera-lens position. Works for points at different depths without assuming a flat surface. Guessed ranges can be very inaccurate.':distanceMode==='axis'?'Estimate along the camera’s centre line, not to the nearest endpoint.':distanceMode==='perpendicular'?'Use the shortest distance from the camera to the plane.':distanceMode==='midpoint'?'Use the straight-line distance from the camera lens to the physical middle of the length.':'Use the straight-line distance from the camera lens to the selected mark.'}{distanceMode==='both'?'':' A 10% distance error creates about a 10% length error.'}</Text>
       <Pressable accessibilityRole="button" accessibilityLabel="Choose distance basis" accessibilityState={{expanded:distanceBasisOpen}} style={[s.action,s.secondary]} onPress={()=>setDistanceBasisOpen(v=>!v)}><Text style={s.link}>Distance basis: {distanceLabels[distanceMode]} {distanceBasisOpen?'▴':'▾'}</Text></Pressable>
       {distanceBasisOpen&&<View style={s.row}>{(['axis','midpoint','first','second','perpendicular','both'] as const).map(kind=><Pressable key={kind} accessibilityRole="button" accessibilityState={{selected:distanceMode===kind}} style={[s.mode,distanceMode===kind&&s.primary]} onPress={()=>{if(distanceMode!==kind){setDistanceMode(kind);setDistance('');setSecondDistance('');}}}><Text style={distanceMode===kind?s.white:s.link}>{distanceLabels[kind]}</Text></Pressable>)}</View>}
      </>:<>
       <View style={s.row}>{numeric('Camera height (m)',height,setHeight,'1.5')}{numeric('Downward tilt (°)',tilt,setTilt,'45')}</View>
       <Text style={s.body}>Height measured vertically from the floor. 90° means looking straight down; 0° is the horizon. Use actual height and tilt, not the examples. Avoid measurements near the horizon.</Text>
      </>}
      <Pressable accessibilityRole="button" accessibilityState={{expanded:advanced}} style={[s.action,s.secondary]} onPress={()=>setAdvanced(v=>!v)}><Text style={s.link}>{advanced?'Hide lens & angle settings':'Lens & angle settings'} · {focal} mm {lensFromPhoto?(lensSource==='focal-plane'?'(calibrated from metadata)':'(photo metadata)'):lensSource==='reference-calibrated'?'(reference-calibrated estimate)':'(approximate)'}</Text></Pressable>
      {!!lensWarning&&<Text style={s.error}>{lensWarning}</Text>}
      {advanced&&<>{lensFields}{method==='quick'&&distanceMode!=='both'&&angleFields}{!(method==='quick'&&distanceMode==='both')&&rollField}</>}
      {!advanced&&lens==null&&<Text style={s.error}>Enter a lens equivalent between 8 and 300 mm.</Text>}
    </>}
    {referenceMode&&<View style={s.refinement}>{numeric('Reference dimension tolerance (mm, optional)',referenceTolerance,setReferenceTolerance,'e.g. 1')}<Text style={s.body}>Enter the possible error in your measured reference dimensions. Leave blank if you do not know; the sensitivity range then excludes reference-size uncertainty.</Text>{toleranceInvalid&&<Text style={s.error}>Enter a non-negative tolerance up to one-quarter of the smallest reference dimension.</Text>}</View>}
    <View style={s.result}>
     <Text style={s.link}>ESTIMATED LENGTH</Text>
     <Text accessibilityLiveRegion="polite" style={s.number}>{formatted??'—'}</Text>
     <Text style={s.body}>{formatted?method==='rectangle'?(precision?'Perspective fit using eight marked reference points on the same flat plane.':'Perspective-corrected length on the same flat plane as the reference.'):method==='reference'?(referenceAngle?'Scaled to your reference and corrected for the entered surface angles.':'Scaled to your reference object on the same plane.'):method==='floor'?'Calculated from camera height, tilt and lens.':distanceMode==='both'?'Calculated from the two entered endpoint ranges and lens. Not automatically measured depth.':'Calculated from camera distance, lens and surface angle. Not automatically measured depth.':status}</Text>
     {geometryAdvice.map(hint=><Text key={hint} style={s.body}>{hint}</Text>)}
     {approximateScale!=null&&approximateScale>=3&&<Text style={s.body}>On this preview, one screen pixel represents about {approximateScale.toFixed(1)} mm along the estimated length. Expand and zoom to refine the marks; zoom does not create new image detail.</Text>}
     {modelsDisagree&&<Text style={s.error}>The lens-assisted and standard reference models differ by more than 5%. Recheck the actual lens and reference marks, or use a larger reference. This is not independent verification.</Text>}
     {!!sensitivityText&&<View style={s.accuracy}><Text style={sensitivity?.unstable?s.error:s.label}>{sensitivityText}</Text><Text style={s.body}>{sensitivityNote} Not a guaranteed error bound; camera crop, distortion and non-flat surfaces may add error.</Text></View>}
     {method==='rectangle'&&check&&<View style={s.accuracy}><Text style={s.heading}>Recorded reference check</Text><Text style={check.withinTolerance===false?s.error:s.body}>{referenceCheckText(check)}</Text></View>}
     {method==='rectangle'&&formatted&&result!=null&&<View style={s.refinement}><Text style={s.heading}>Check a second known span (optional)</Text><Text style={s.body}>Measure a different length on the same flat plane with a tape or laser, then mark its two endpoints in this photo. Compare that known length with the camera estimate; do not use the calibration rectangle’s own marks as a check.</Text>{numeric('Measured check length (mm)',checkKnown,setCheckKnown,'e.g. 500')}{numeric('Acceptable difference (mm, optional)',checkTolerance,setCheckTolerance,'Your job tolerance')}{checkDraft?<Text style={checkDraft.withinTolerance===false?s.error:s.body}>{referenceCheckText(checkDraft)}</Text>:!!checkKnown.trim()?<Text style={s.error}>Use two distinct endpoints away from the calibration marks, a valid length and valid tolerance.</Text>:null}<Pressable accessibilityRole="button" accessibilityLabel="Record reference check" disabled={!checkKey||!checkDraft||!!activeProposal||!!activeTarget||snapBusy||!!sensitivity?.unstable||toleranceInvalid} style={[s.action,s.secondary,(!checkKey||!checkDraft||!!activeProposal||!!activeTarget||snapBusy||!!sensitivity?.unstable||toleranceInvalid)&&s.disabled]} onPress={()=>{if(checkDraft){setRecordedCheck({key:checkKey,summary:checkDraft});setNotice('Check recorded for this unchanged reference. It does not guarantee other measurements.');}}}><Text style={s.link}>Record check for this reference</Text></Pressable>
     <Pressable accessibilityRole="button" accessibilityLabel="New length, same reference" disabled={snapBusy||!!activeProposal||!!activeTarget} style={[s.action,s.secondary]} onPress={anotherTarget}><Text style={s.link}>Measure another length · keep reference</Text></Pressable></View>}
     {unitsRow(outputUnit,setOutputUnit,'Output unit')}
     {formatted&&result!=null&&<>
      <TextInput accessibilityLabel="Measurement name" value={name} maxLength={80} onChangeText={setName} placeholder="Name (optional, e.g. TV width)" placeholderTextColor={C.muted} style={s.input}/>
      <Pressable accessibilityRole="button" disabled={saving||savedKey===key||toleranceInvalid||rangeToleranceInvalid||!!activeProposal||!!activeTarget||snapBusy} style={[s.action,s.primary,(saving||savedKey===key||toleranceInvalid||rangeToleranceInvalid||!!activeProposal||!!activeTarget||snapBusy)&&s.disabled]} onPress={()=>void saveEntries([result],method,outputUnit,name,calibrationText+snapProvenance+targetProvenance+lensProvenance+rangeProvenance+checkNote+(sensitivityText?' · '+sensitivityText:'')).then(ok=>{if(ok)setSavedKey(key);})}><Bookmark size={18} color="white"/><Text style={s.white}>{saving?'Saving…':savedKey===key?'Saved':'Save measurement'}</Text></Pressable>
      <Pressable accessibilityRole="button" style={[s.action,s.secondary,(toleranceInvalid||rangeToleranceInvalid||!!activeProposal||!!activeTarget||snapBusy)&&s.disabled]} disabled={toleranceInvalid||rangeToleranceInvalid||!!activeProposal||!!activeTarget||snapBusy} onPress={()=>void Share.share({message:'Tradar · '+(name.trim()||'Camera estimate')+'\n'+formatted+'\n'+calibrationText+snapProvenance+targetProvenance+lensProvenance+rangeProvenance+checkNote+(sensitivityText?'\n'+sensitivityText:'')+'\nRough estimate — verify before cutting or fitting.'}).catch(()=>setNotice('Could not share. Try again.'))}><Text style={s.link}>Share estimate</Text></Pressable>
     </>}
    </View>
   </View>}
   <View style={s.panel}>
    <Pressable accessibilityRole="button" accessibilityLabel="Saved measurements" accessibilityState={{expanded:showSaved}} style={s.savedHeader} onPress={()=>setShowSaved(v=>!v)}><Bookmark size={19} color={C.teal}/><Text style={s.heading}>Saved measurements ({records.length})</Text><Text style={s.link}>{showSaved?'Hide':'View'}</Text></Pressable>
    {!!notice&&<Text accessibilityLiveRegion="polite" style={s.body}>{notice}</Text>}
    {showSaved&&<><Text style={s.body}>New camera measurements include the image and marked points, saved privately on this device for this account. Older readings may only contain the estimate.</Text>
     {!records.length&&<Text style={s.body}>No saved measurements yet.</Text>}
     {!!records.length&&<><TextInput accessibilityLabel="Find saved measurements" value={recordSearch} onChangeText={v=>{setRecordSearch(v);setRecordPage(0);}} placeholder="Find a measurement" style={s.input} placeholderTextColor={C.muted}/>
      <Text style={s.body}>Select two or more independent readings of the same physical length to compare repeatability.</Text>
      {repeatSummary&&<View style={s.accuracy}><Text style={s.heading}>Repeat check · {repeatSummary.count} readings</Text><Text style={s.number}>{formatMeasurement(repeatSummary.medianMm,outputUnit)}</Text><Text style={s.body}>Observed {formatMeasurement(repeatSummary.minMm,outputUnit)} to {formatMeasurement(repeatSummary.maxMm,outputUnit)} · spread {repeatSummary.spreadMm.toFixed(1)} mm ({repeatSummary.spreadPercent.toFixed(1)}%)</Text><Text style={s.body}>Median describes only the selected readings, not guaranteed accuracy. {repeatSummary.methods.length>1?'Mixed methods may have different systematic errors. ':''}{repeatSummary.samePhotoReadings?'Some readings reused the same photo; they are not independent. ':''}{repeatSummary.unknownCaptureCount?'Capture independence is unknown for some readings. ':''}Check the same physical span with a tape or laser.</Text>
       <Pressable accessibilityRole="button" disabled={saving} style={[s.action,s.primary,saving&&s.disabled]} onPress={()=>void saveEntries([repeatSummary.medianMm],'repeat',outputUnit,'Repeat check',repeatSummary.count+' manually selected same-span estimates'+(repeatSummary.samePhotoReadings?' · reused photo, not independent':'')+' · observed '+repeatSummary.minMm.toFixed(1)+'–'+repeatSummary.maxMm.toFixed(1)+' mm · '+repeatSummary.spreadPercent.toFixed(1)+'% spread, not accuracy').then(ok=>{if(ok)setRepeatIds([]);})}><Text style={s.white}>Save repeat median</Text></Pressable>
       <Pressable accessibilityRole="button" style={[s.action,s.secondary]} onPress={()=>setRepeatIds([])}><Text style={s.link}>Clear comparison</Text></Pressable></View>}
      {!!recordSearch&&filteredRecords.length===0&&<Text style={s.body}>No matching measurements.</Text>}</>}
     {visibleRecords.map(r=><View key={r.id} style={s.savedRow}><Text style={s.heading}>{r.name}</Text><Text style={s.number}>{formatMeasurement(r.mm,r.unit)}</Text><Text style={s.body}>{methodNames[r.method]} · {new Date(r.createdAt).toLocaleDateString('en-GB')}</Text>{!!r.calibration&&<Text style={s.body}>{r.calibration}</Text>}{r.photo&&owner.current&&<Pressable accessibilityRole="button" accessibilityLabel={"View saved photo for "+r.name} onPress={()=>setOpenSavedPhoto(r)}><SavedMeasurementPhoto owner={owner.current} photo={r.photo}/><Text style={s.link}>View marked photo</Text></Pressable>}{r.method!=='repeat'&&<Pressable accessibilityRole="checkbox" accessibilityState={{checked:repeatIds.includes(r.id)}} accessibilityLabel={'Compare '+r.name} style={[s.action,s.secondary]} disabled={repeatIds.length>=12&&!repeatIds.includes(r.id)} onPress={()=>toggleRepeat(r)}><Text style={s.link}>{repeatIds.includes(r.id)?'✓ Selected for comparison':'Compare this reading'}</Text></Pressable>}<View style={s.row}><Pressable accessibilityRole="button" style={[s.action,s.secondary]} onPress={()=>shareRecord(r)}><Text style={s.link}>Share</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={'Delete '+r.name} style={[s.action,s.secondary]} onPress={()=>removeRecord(r.id)}><Trash2 size={17} color={C.teal}/><Text style={s.link}>Delete</Text></Pressable></View></View>)}
     {recordPages>1&&<View style={s.row}>
      <Pressable accessibilityRole="button" accessibilityLabel="Previous saved measurements" disabled={visiblePage===0} style={[s.action,s.secondary,visiblePage===0&&s.disabled]} onPress={()=>setRecordPage(Math.max(0,visiblePage-1))}><Text style={s.link}>Previous</Text></Pressable>
      <Text style={s.body}>{visiblePage*PAGE_SIZE+1}–{Math.min((visiblePage+1)*PAGE_SIZE,filteredRecords.length)} of {filteredRecords.length}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Next saved measurements" disabled={visiblePage>=recordPages-1} style={[s.action,s.secondary,visiblePage>=recordPages-1&&s.disabled]} onPress={()=>setRecordPage(Math.min(recordPages-1,visiblePage+1))}><Text style={s.link}>Next</Text></Pressable>
     </View>}
    </>}
   </View>
   {openSavedPhoto?.photo&&owner.current&&<Modal animationType="slide" visible onRequestClose={()=>setOpenSavedPhoto(null)}><SafeAreaView style={[s.base,{padding:16}]}><ScrollView contentContainerStyle={{gap:12,paddingBottom:24}}><View style={s.savedHeader}><Text style={s.heading}>{openSavedPhoto.name}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close saved photo" style={s.expandButton} onPress={()=>setOpenSavedPhoto(null)}><X size={21} color={C.teal}/></Pressable></View><Text style={s.number}>{formatMeasurement(openSavedPhoto.mm,openSavedPhoto.unit)}</Text><SavedMeasurementPhoto owner={owner.current} photo={openSavedPhoto.photo} large/><Text style={s.body}>{openSavedPhoto.calibration}</Text></ScrollView></SafeAreaView></Modal>}
   {expanded&&photo&&frame&&<ExpandedPhotoMeasure key={photo.uri+':'+photo.width+':'+photo.height} photo={photo} points={points} selected={Math.min(selectedPoint,points.length-1)} needed={needed} referenceCount={referenceCount} lines={lines} status={status} formatted={formatted} error={markError} onAdd={addPoint} onSelect={i=>{setTargetProposal(null);setSelectedPoint(i);}} onMove={movePoint} onUndo={undo} onClose={()=>setExpanded(false)}/>}
   <Text style={s.foot}>Use measurements for rough planning. Check with a tape or laser before cutting, ordering or fitting. Tradar doesn’t upload your camera or photo data in this tool.</Text>
  </View>
 </ScrollView>;
}
export function SavedMeasurementPhoto({owner,photo,large=false}:{owner:string;photo:SavedPhoto;large?:boolean}){
 const [box,setBox]=useState({width:0,height:0});
 const [failed,setFailed]=useState(false);
 const uri=measurementPhotoUri(owner,photo.id);
 const frame=fitPhoto(box.width,box.height,photo.width,photo.height);
 if(!uri||failed)return <Text style={s.body}>Saved image is unavailable on this device. The measurement is still saved.</Text>;
 const at=(p:Point)=>({x:(frame?.x??0)+p.x*(frame?.w??0),y:(frame?.y??0)+p.y*(frame?.h??0)});
 return <View style={[s.canvas,{aspectRatio:Math.max(.65,Math.min(1.8,photo.width/photo.height)),maxWidth:large?680:480,maxHeight:large?660:280}]} onLayout={e=>setBox(e.nativeEvent.layout)}>
  <Image source={{uri}} resizeMode="contain" style={StyleSheet.absoluteFill} onError={()=>setFailed(true)}/>
  {!!frame&&<Svg width={box.width} height={box.height} style={StyleSheet.absoluteFill} pointerEvents="none">
   {photo.lines.map(([i,j])=>{const a=at(photo.points[i]),b=at(photo.points[j]);return <Line key={i+'-'+j} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={i<photo.referenceCount&&j<photo.referenceCount?'#FFD77B':'#72FFDB'} strokeWidth={3}/>;})}
   {photo.points.map((p,i)=>{const a=at(p);return <React.Fragment key={i}><Circle cx={a.x} cy={a.y} r={7} fill={i<photo.referenceCount?'#FFD77B':'#72FFDB'} stroke="#101C2A" strokeWidth={2}/><SvgText x={a.x} y={a.y+3.5} fill="#101C2A" fontSize={10} fontWeight="bold" textAnchor="middle">{i+1}</SvgText></React.Fragment>;})}
  </Svg>}
 </View>;
}
const s=StyleSheet.create({
 base:{flex:1,backgroundColor:C.white},scroll:{padding:16,paddingBottom:26,...toolInterface.content},inner:{width:'100%',maxWidth:680,alignSelf:'center',gap:12},
 back:{flexDirection:'row',alignItems:'center',gap:8,...toolInterface.breadcrumb},
 hero:{backgroundColor:C.darkTeal,padding:14,gap:5,...toolInterface.hero},heroIcon:{width:46,height:46,borderRadius:14,alignItems:'center',justifyContent:'center',backgroundColor:'#235B55'},
 kicker:{color:'#BDEFE6',fontWeight:'500',fontSize:11,letterSpacing:.4},title:{color:'white',fontSize:28,fontWeight:'600',fontFamily:theme.font.heading},heroCopy:{color:'#E0F2EF',fontSize:15,lineHeight:22},
 panel:{backgroundColor:C.white,padding:14,gap:10,...toolInterface.panel},heading:{fontSize:17,fontWeight:'600',color:C.ink},body:{fontSize:14,lineHeight:20,color:C.muted,flexShrink:1},
 inlineResult:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',backgroundColor:C.tealTint,borderRadius:12,padding:12},field:{flexGrow:1,flexBasis:126,gap:5},label:{fontSize:13,color:C.muted,fontWeight:'500'},mode:{paddingHorizontal:10,minHeight:44,justifyContent:'center',borderRadius:24,backgroundColor:C.tealTint},savedHeader:{flexDirection:'row',gap:8,alignItems:'center',justifyContent:'space-between'},savedRow:{paddingTop:12,borderTopWidth:1,borderTopColor:C.line,gap:5},
 row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},action:{minHeight:48,borderRadius:13,paddingHorizontal:12,paddingVertical:8,flexDirection:'row',alignItems:'center',gap:7},
 link:{color:C.teal,fontWeight:'600',flexShrink:1},white:{color:'white',fontWeight:'600',flexShrink:1},primary:{backgroundColor:C.teal},secondary:{backgroundColor:C.tealTint},disabled:{opacity:0.5},
 expandButton:{flexDirection:'row',gap:6,alignItems:'center',justifyContent:'center',minHeight:44,paddingHorizontal:11,borderRadius:12,backgroundColor:C.tealTint},
 canvas:{width:'100%',aspectRatio:1,alignSelf:'center',maxWidth:480,maxHeight:560,borderRadius:14,overflow:'hidden',backgroundColor:'#132630'},
 input:{color:C.ink,...toolInterface.input},unit:{minHeight:44,minWidth:46,paddingHorizontal:9,alignItems:'center',justifyContent:'center',backgroundColor:C.tealTint,borderRadius:10},
 result:{backgroundColor:C.tealTint,borderRadius:16,padding:13,gap:4},number:{fontSize:29,fontWeight:'600',color:C.ink},foot:{fontSize:13,lineHeight:20,color:C.muted,paddingHorizontal:4},
 refinement:{backgroundColor:C.tealTint,borderRadius:12,padding:10,gap:8},magnifier:{width:140,height:112,backgroundColor:'#132630',borderRadius:12,overflow:'hidden'},crossH:{position:'absolute',width:20,height:1,left:60,top:56,backgroundColor:'white'},crossV:{position:'absolute',width:1,height:20,left:70,top:46,backgroundColor:'white'},nudge:{alignItems:'center',gap:2},accuracy:{borderTopWidth:1,borderTopColor:C.line,paddingTop:8,gap:4},
 error:{color:'#9B2E24',fontWeight:'600',fontSize:13,lineHeight:19},
});



// The photo coordinates remain normalized to the original image. The editor
// viewport is only a display transform; zoom never changes camera calibration.
type PhotoRect={x:number;y:number;w:number;h:number};
type PhotoView={zoom:number;offset:Point};
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
const centreView:PhotoView={zoom:1,offset:{x:0,y:0}};
export function expandedPhotoFrame(base:PhotoRect,view:PhotoView,box:{width:number;height:number}):PhotoRect{
 const w=base.w*view.zoom,h=base.h*view.zoom;
 return {w,h,x:(box.width-w)/2+clamp(view.offset.x,-Math.max(0,(w-box.width)/2),Math.max(0,(w-box.width)/2)),y:(box.height-h)/2+clamp(view.offset.y,-Math.max(0,(h-box.height)/2),Math.max(0,(h-box.height)/2))};
}
export function zoomPhotoAt(base:PhotoRect,box:{width:number;height:number},view:PhotoView,zoom:number,anchor:Point,destination=anchor):PhotoView{
 const old=expandedPhotoFrame(base,view,box);
 zoom=clamp(zoom,1,12);
 const p={x:clamp((anchor.x-old.x)/old.w,0,1),y:clamp((anchor.y-old.y)/old.h,0,1)};
 const w=base.w*zoom,h=base.h*zoom;
 const offset={x:clamp(destination.x-box.width/2-(p.x-.5)*w,-Math.max(0,(w-box.width)/2),Math.max(0,(w-box.width)/2)),y:clamp(destination.y-box.height/2-(p.y-.5)*h,-Math.max(0,(h-box.height)/2),Math.max(0,(h-box.height)/2))};
 return {zoom,offset};
}
export function pointOnExpandedPhoto(p:Point,frame:PhotoRect):Point{
 return {x:clamp((p.x-frame.x)/frame.w,0,1),y:clamp((p.y-frame.y)/frame.h,0,1)};
}
type ExpandedProps={
 photo:ImagePicker.ImagePickerAsset;points:Point[];selected:number;needed:number;referenceCount:number;lines:number[][];
 status:string;formatted:string|null;error:string;onAdd:(p:Point)=>void;onSelect:(i:number)=>void;onMove:(i:number,p:Point)=>void;onUndo:()=>void;onClose:()=>void;
};
type PhotoGesture={start:Point;page:Point;frame:PhotoRect;view:PhotoView;index:number;point:Point|null;moved:boolean;pinch?:{distance:number;anchor:Point;view:PhotoView};multi?:boolean};
export function ExpandedPhotoMeasure({photo,points,selected,needed,referenceCount,lines,status,formatted,error,onAdd,onSelect,onMove,onUndo,onClose}:ExpandedProps){
 const [box,setBox]=useState({width:0,height:0});
 const [view,setView]=useState<PhotoView>(centreView);
 const viewRef=useRef(view);
 const gesture=useRef<PhotoGesture|null>(null);
 const [draft,setDraft]=useState<{index:number;point:Point}|null>(null);
 const draftRef=useRef<typeof draft>(null);
 const base=fitPhoto(box.width,box.height,photo.width,photo.height);
 const frame=base?expandedPhotoFrame(base,view,box):null;
 const setViewport=(next:PhotoView)=>{viewRef.current=next;setView(next);};
 const updateDraft=(next:typeof draft)=>{draftRef.current=next;setDraft(next);};
 const clearGesture=()=>{gesture.current=null;updateDraft(null);};
 const displayPoints=draft?points.map((p,i)=>i===draft.index?draft.point:p):points;
 const at=(p:Point,f:PhotoRect)=>({x:f.x+p.x*f.w,y:f.y+p.y*f.h});
 const buttonZoom=(factor:number)=>{
  if(!base)return;
  clearGesture();
  const anchor={x:box.width/2,y:box.height/2};
  const next=clamp(viewRef.current.zoom*factor,1,12);
  setViewport(zoomPhotoAt(base,box,viewRef.current,next,anchor));
 };
 const twoTouches=(e:GestureResponderEvent,g:PhotoGesture)=>{
  const touches=e.nativeEvent.touches??[];
  if(touches.length<2)return null;
  const a=touches[0],b=touches[1];
  return {distance:Math.hypot(a.pageX-b.pageX,a.pageY-b.pageY),anchor:{x:(a.pageX+b.pageX)/2-g.page.x+g.start.x,y:(a.pageY+b.pageY)/2-g.page.y+g.start.y}};
 };
 const begin=(e:GestureResponderEvent)=>{
  if(!frame)return;
  const n=e.nativeEvent,start={x:n.locationX,y:n.locationY};
  let index=-1,best=22;
  points.forEach((p,i)=>{const a=at(p,frame),d=Math.hypot(a.x-start.x,a.y-start.y);if(d<best){index=i;best=d;}});
  const g:PhotoGesture={start,page:{x:n.pageX,y:n.pageY},frame,view:viewRef.current,index,point:points[index]??null,moved:false};
  const touch=twoTouches(e,g);
  if(touch&&touch.distance>0){g.multi=true;g.pinch={...touch,view:viewRef.current};}
  gesture.current=g;
 };
 const startAdditionalTouch=(e:GestureResponderEvent)=>{
  const g=gesture.current;if(!g)return;
  const touch=twoTouches(e,g);
  if(touch){g.multi=true;updateDraft(null);if(touch.distance>0&&!g.pinch)g.pinch={...touch,view:viewRef.current};}
 };
 const move=(e:GestureResponderEvent)=>{
  const g=gesture.current;if(!g||!base)return;
  const touch=twoTouches(e,g);
  if(touch&&touch.distance>0){
   if(!g.pinch){g.multi=true;g.pinch={...touch,view:viewRef.current};updateDraft(null);}
   const initial=g.pinch;
   setViewport(zoomPhotoAt(base,box,initial.view,initial.view.zoom*touch.distance/initial.distance,initial.anchor,touch.anchor));
   return;
  }
  if(g.multi)return; // Ending a pinch must never add or move a measurement mark.
  const dx=e.nativeEvent.pageX-g.page.x,dy=e.nativeEvent.pageY-g.page.y;
  if(!g.moved&&Math.hypot(dx,dy)<4)return;
  g.moved=true;
  if(g.index>=0&&g.point){
   updateDraft({index:g.index,point:pointOnExpandedPhoto({x:g.frame.x+g.point.x*g.frame.w+dx,y:g.frame.y+g.point.y*g.frame.h+dy},g.frame)});
  }else if(g.view.zoom>1){
   const next={zoom:g.view.zoom,offset:{x:g.view.offset.x+dx,y:g.view.offset.y+dy}};
   const bounded=expandedPhotoFrame(base,next,box);
   setViewport({zoom:next.zoom,offset:{x:bounded.x-(box.width-bounded.w)/2,y:bounded.y-(box.height-bounded.h)/2}});
  }
 };
 const finish=(e:GestureResponderEvent)=>{
  const g=gesture.current;if(!g)return;
  if((e.nativeEvent.touches?.length??0)>0)return;
  if(!g.multi){
   if(g.moved&&draftRef.current){const d=draftRef.current;onMove(d.index,d.point);}
   else if(!g.moved){
    if(g.index>=0)onSelect(g.index);
    else {const p=photoPoint(g.start.x,g.start.y,g.frame);if(p)onAdd(p);}
   }
  }
  clearGesture();
 };
 const fine=(dx:number,dy:number)=>{
  if(!frame||!points[selected])return;
  const p=points[selected];onMove(selected,{x:p.x+dx/frame.w,y:p.y+dy/frame.h});
 };
 const picked=points[selected];
 const marker=(i:number)=>{onSelect(i);if(base&&view.zoom>1){const f=expandedPhotoFrame(base,viewRef.current,box);setViewport(zoomPhotoAt(base,box,viewRef.current,viewRef.current.zoom,at(points[i],f),{x:box.width/2,y:box.height/2}));}};
 const loupe=draft&&frame?at(draft.point,frame):null;
 const control=(label:string,content:React.ReactNode,action:()=>void,disabled=false)=><Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={action} style={[ex.control,disabled&&ex.dim]}>{content}</Pressable>;
 return <Modal visible transparent animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait','landscape']}>
  <SafeAreaView style={ex.backdrop}>
  <View style={ex.overlay}>
   <Pressable accessibilityRole="button" accessibilityLabel="Close expanded photo" onPress={onClose} style={StyleSheet.absoluteFill}/>
   <View accessibilityViewIsModal style={ex.sheet}>
    <View style={ex.header}><View style={ex.headerText}><Text accessibilityRole="header" style={ex.title}>Mark points</Text><Text style={ex.subtitle}>{points.length} of {needed} points placed</Text></View>{control('Close photo workspace',<X size={23} color={C.ink}/>,onClose)}</View>
    <Text accessibilityLiveRegion="polite" style={[ex.hint,!!error&&s.error]} numberOfLines={2}>{error|| (points.length<needed?status:'Drag a point or use the arrow controls to refine.')}</Text>
    <View accessibilityLabel="Expanded measurement photo" accessible={false} style={ex.photo} onLayout={e=>{const {width,height}=e.nativeEvent.layout;if(width!==box.width||height!==box.height){clearGesture();setViewport(centreView);setBox({width,height});}}}
     onStartShouldSetResponder={()=>true} onMoveShouldSetResponder={()=>true} onResponderGrant={begin} onTouchStart={startAdditionalTouch} onResponderMove={move} onResponderRelease={finish} onResponderTerminate={clearGesture} onResponderTerminationRequest={()=>false}>
     {frame&&<View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image source={{uri:photo.uri}} resizeMode="stretch" style={{position:'absolute',left:frame.x,top:frame.y,width:frame.w,height:frame.h}}/>
      <Svg width={box.width} height={box.height} style={StyleSheet.absoluteFill}>
       {lines.map(([i,j])=>{if(!displayPoints[i]||!displayPoints[j])return null;const a=at(displayPoints[i],frame),b=at(displayPoints[j],frame);return <Line key={i+'-'+j} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={i<referenceCount&&j<referenceCount?'#FFD77B':'#72FFDB'} strokeWidth={2.5}/>;})}
       {displayPoints.map((p,i)=>{const a=at(p,frame),active=i===(draft?.index??selected);return <React.Fragment key={i}>{active&&<Circle cx={a.x} cy={a.y} r={16} fill="none" stroke="white" strokeWidth={1.5}/>}<Circle cx={a.x} cy={a.y} r={10} fill={i<referenceCount?'#FFD77B':'#72FFDB'} stroke="#10262C" strokeWidth={2}/><SvgText x={a.x} y={a.y+4} fontSize={11} fontWeight="bold" textAnchor="middle" fill="#10262C">{i+1}</SvgText></React.Fragment>;})}
      </Svg>
      {loupe&&draft&&<View style={[ex.loupe,loupe.x<box.width/2?{right:10}:{left:10}]}><Image source={{uri:photo.uri}} resizeMode="stretch" style={{position:'absolute',width:frame.w*2.5,height:frame.h*2.5,left:44-draft.point.x*frame.w*2.5,top:44-draft.point.y*frame.h*2.5}}/><View style={ex.loupeHorizontal}/><View style={ex.loupeVertical}/></View>}
     </View>}
    </View>
    <View style={ex.toolbar}>
     {control('Zoom out',<Minus size={20} color={C.teal}/>,()=>buttonZoom(1/1.5),view.zoom<=1)}
     <Text style={ex.zoom}>{view.zoom.toFixed(1)}×</Text>
     {control('Zoom in',<Plus size={20} color={C.teal}/>,()=>buttonZoom(1.5),view.zoom>=12)}
     {control('Fit photo',<Text style={ex.controlText}>Fit</Text>,()=>{clearGesture();setViewport(centreView);})}
     <View style={{flex:1}}/>
     {control('Undo expanded point',<><Undo2 size={17} color={C.teal}/><Text style={ex.controlText}>Undo</Text></>,onUndo,!points.length)}
    </View>
    <View style={ex.precisionRow}>
     <Pressable accessibilityRole="button" accessibilityLabel="Select next measurement point" disabled={!picked} style={[ex.pointPicker,!picked&&ex.dim]} onPress={()=>marker((selected+1)%points.length)}><Text style={ex.controlText}>{picked?'Point '+(selected+1)+' ›':'Point —'}</Text></Pressable>
     <View style={{flex:1}}/>
     {([[-1,0,'left','←'],[0,-1,'up','↑'],[0,1,'down','↓'],[1,0,'right','→']] as const).map(([dx,dy,name,glyph])=><React.Fragment key={name}>{control('Nudge point '+name,<Text style={ex.arrow}>{glyph}</Text>,()=>fine(dx,dy),!picked)}</React.Fragment>)}
    </View>
    <View style={ex.footer}><View style={{flex:1}}><Text style={ex.footerText}>{formatted?'Estimated length':view.zoom>1?'Drag background to pan':'Pinch to zoom'}</Text>{formatted&&<Text style={ex.result}>{formatted}</Text>}</View><Pressable accessibilityRole="button" accessibilityLabel="Done marking points" onPress={onClose} style={ex.done}><Text style={ex.doneText}>Done</Text></Pressable></View>
   </View>
  </View>
  </SafeAreaView>
 </Modal>;
}
const ex=StyleSheet.create({
 backdrop:{flex:1,backgroundColor:'rgba(13,36,43,0.46)'},overlay:{flex:1,alignItems:'center',justifyContent:'center',paddingHorizontal:10,paddingVertical:18},
 sheet:{flex:1,width:'100%',maxWidth:700,maxHeight:880,borderRadius:26,padding:12,gap:6,backgroundColor:'rgba(249,252,251,0.97)',borderWidth:1,borderColor:'rgba(255,255,255,0.95)',shadowColor:'#061C22',shadowOffset:{width:0,height:12},shadowOpacity:.24,shadowRadius:25,elevation:12},
 header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:3},headerText:{flex:1},title:{fontFamily:theme.font.heading,fontSize:22,fontWeight:'700',color:C.ink},subtitle:{fontSize:13,color:C.muted},hint:{color:C.muted,fontSize:13,lineHeight:17,minHeight:36,paddingHorizontal:3},
 photo:{flex:1,minHeight:84,borderRadius:16,overflow:'hidden',backgroundColor:'#132630'},
 toolbar:{flexDirection:'row',alignItems:'center',gap:5},control:{minHeight:42,minWidth:40,paddingHorizontal:9,borderRadius:12,backgroundColor:'#E5EFEC',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4},dim:{opacity:.4},controlText:{fontSize:13,fontWeight:'600',color:C.teal},zoom:{minWidth:36,textAlign:'center',fontSize:13,fontWeight:'600',color:C.ink},
 precisionRow:{flexDirection:'row',alignItems:'center',gap:5},pointPicker:{minHeight:42,justifyContent:'center',paddingHorizontal:10,backgroundColor:'#E5EFEC',borderRadius:12},arrow:{fontSize:19,fontWeight:'600',color:C.teal},
 footer:{flexDirection:'row',alignItems:'center',gap:10,paddingTop:3,minHeight:50},footerText:{fontSize:12,color:C.muted},result:{fontSize:20,fontWeight:'700',color:C.ink},done:{minHeight:46,minWidth:96,paddingHorizontal:22,borderRadius:24,alignItems:'center',justifyContent:'center',backgroundColor:C.darkTeal},doneText:{fontSize:15,fontWeight:'700',color:'white'},
 loupe:{position:'absolute',top:10,width:90,height:90,borderRadius:17,borderWidth:1,borderColor:'white',overflow:'hidden',backgroundColor:'#132630'},loupeHorizontal:{position:'absolute',left:34,top:44,width:20,height:1,backgroundColor:'white'},loupeVertical:{position:'absolute',left:44,top:34,width:1,height:20,backgroundColor:'white'},
});

