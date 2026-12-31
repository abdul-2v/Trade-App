import {toolInterface} from './ToolInterface';
import React,{useEffect,useRef,useState} from 'react';
import {Image,Keyboard,Linking,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View,Share} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {ArrowLeft,Camera,Image as ImageIcon,Ruler,Undo2,Bookmark,Trash2} from 'lucide-react-native';
import Svg,{Circle,Line,Text as SvgText} from 'react-native-svg';
import {theme} from './theme';
import {hasLiveMeasureBuild,loadLiveMeasure,type LiveMeasureComponent} from './LiveCameraMeasure';
import {estimateMillimetres,fitPhoto,lengthInPhoto,photoPoint,referenceMillimetres,photoLensEquivalent,decimalValue,estimateCameraMillimetres,formatMeasurement} from './lib/cameraMeasure.mjs';

import {supabase} from './lib/supabase';
import {readMeasurements,appendMeasurements,deleteMeasurement} from './lib/cameraMeasureRecords.mjs';
type Method='quick'|'floor'|'reference'|'live';
type RecordItem={id:string;name:string;mm:number;unit:Unit;method:Method;createdAt:string;calibration?:string};
const methodNames={quick:'Distance & lens',floor:'Floor estimate',reference:'Known reference',live:'Live AR'};
type Point={x:number;y:number};
type Unit='mm'|'cm'|'m'|'in';
const units:Unit[]=['mm','cm','m','in'];
const steps=['Tap one end of the known length.','Tap the other end of the known length.','Tap the first point you want to measure.','Tap the second point you want to measure.'];
const C=theme.colors;
export default function CameraMeasureScreen({goBack}:{goBack:()=>void}){
 const [live,setLive]=useState<LiveMeasureComponent|null>(null);
 const [photo,setPhoto]=useState<ImagePicker.ImagePickerAsset|null>(null);
 const [box,setBox]=useState({width:0,height:0});
 const [points,setPoints]=useState<Point[]>([]);
 const [method,setMethod]=useState<Exclude<Method,'live'>>('quick');
 const [distance,setDistance]=useState('');
 const [focal,setFocal]=useState('26');
 const [lensFromPhoto,setLensFromPhoto]=useState(false);
 const [yaw,setYaw]=useState('0');
 const [pitch,setPitch]=useState('0');
 const [height,setHeight]=useState('1.5');
 const [tilt,setTilt]=useState('45');
 const [advanced,setAdvanced]=useState(false);
 const [outputUnit,setOutputUnit]=useState<Unit>('cm');
 const [name,setName]=useState('');
 const [records,setRecords]=useState<RecordItem[]>([]);
 const [notice,setNotice]=useState('');
 const [savedKey,setSavedKey]=useState('');
 const [saving,setSaving]=useState(false);
 const [showSaved,setShowSaved]=useState(false);
 const owner=useRef<string|null>(null);
 const savingRef=useRef(false);
 const markRef=useRef<Point[]>([]);
 const [known,setKnown]=useState('');
 const [unit,setUnit]=useState<Unit>('cm');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [settings,setSettings]=useState(false);
 const [markError,setMarkError]=useState('');
 const pending=useRef(false);
 const mounted=useRef(true);
 useEffect(()=>{
  mounted.current=true;
  let active=true,receivedEvent=false;
  const load=(id:string|null)=>{
   if(!active)return;
   if(owner.current===id&&id!==null)return;
   if(owner.current&&owner.current!==id){setPhoto(null);markRef.current=[];setPoints([]);setName('');setSavedKey('');}
   owner.current=id;setRecords([]);setNotice('');
   if(id)try{setRecords(readMeasurements(localStorage,id));}catch{setNotice('Could not read saved measurements on this device.');}
  };
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{receivedEvent=true;load(session?.user.id??null);});
  supabase.auth.getSession().then(({data})=>{if(!receivedEvent)load(data.session?.user.id??null);}).catch(()=>{if(active)setNotice('Sign in to save measurements.');});
  return()=>{active=false;mounted.current=false;subscription.unsubscribe();};
 },[]);
 const clearMarks=()=>{markRef.current=[];setPoints([]);setMarkError('');setSavedKey('');setNotice('');};
 const undo=()=>{markRef.current=markRef.current.slice(0,-1);setPoints(markRef.current);setMarkError('');setSavedKey('');setNotice('');};
 const setMode=(mode:Exclude<Method,'live'>)=>{if(method!==mode){setMethod(mode);clearMarks();}};
 const saveEntries=async(mmValues:number[],kind:Method,displayUnit:Unit,label:string,calibration?:string)=>{
  if(savingRef.current)return false;
  savingRef.current=true;setSaving(true);setNotice('');
  try{
   const {data,error}=await supabase.auth.getSession();
   const id=data.session?.user.id;
   if(error||!id||id!==owner.current)throw new Error('Sign in to save measurements.');
   const stamp=new Date().toISOString();
   const entries=mmValues.map((mm,i)=>({id:stamp+'-'+Math.random().toString(36).slice(2,10)+'-'+i,name:label.trim()||('Measurement '+new Date(stamp).toLocaleDateString('en-GB')+(mmValues.length>1?' · Line '+(i+1):'')),mm,unit:displayUnit,method:kind,createdAt:stamp,calibration}));
   const next=appendMeasurements(localStorage,id,entries);
   if(mounted.current&&owner.current===id){setRecords(next);setNotice(entries.length===1?'Measurement saved on this device.':entries.length+' measurements saved on this device.');}
   return true;
  }catch(e){
   if(mounted.current)setNotice(e instanceof Error?e.message:'Could not save the measurement. Try again.');
   return false;
  }finally{savingRef.current=false;if(mounted.current)setSaving(false);}
 };
 const removeRecord=(id:string)=>{
  if(!owner.current)return;
  try{setRecords(deleteMeasurement(localStorage,owner.current,id));setNotice('Measurement removed.');setSavedKey('');}
  catch{setNotice('Could not remove this measurement.');}
 };
 const shareRecord=(r:RecordItem)=>void Share.share({message:'Tradar · '+r.name+'\n'+formatMeasurement(r.mm,r.unit)+'\n'+methodNames[r.method]+' — rough estimate. Check with a tape or laser.'}).catch(()=>setNotice('Could not share. Try again.'));

 const openLive=async()=>{
  if(pending.current)return;
  pending.current=true;setBusy(true);setError('');setSettings(false);Keyboard.dismiss();
  try{
   const permission=await ImagePicker.requestCameraPermissionsAsync();
   if(!mounted.current)return;
   if(!permission.granted){setSettings(!permission.canAskAgain);setError('Camera access is off. Allow camera access or choose a photo instead.');return;}
   const Component=await loadLiveMeasure();
   if(!mounted.current)return;
   if(Component)setLive(()=>Component);
   else setError('Live measuring isn’t available right now. You can still use Photo Estimate below.');
  }catch{
   if(mounted.current)setError('Live measuring couldn’t open. You can still use Photo Estimate.');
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
    if(!mounted.current)return;
    if(!permission.granted){setSettings(!permission.canAskAgain);setError('Camera access is off. Allow access or choose a photo instead.');return;}
   }
   const options:ImagePicker.ImagePickerOptions={mediaTypes:['images'],quality:0.9,exif:true,base64:false};
   const result=await (camera?ImagePicker.launchCameraAsync(options):ImagePicker.launchImageLibraryAsync(options));
   if(!mounted.current||result.canceled||pickerOwner!==owner.current)return;
   const asset=result.assets[0];
   if(!asset?.uri||!(asset.width>0&&asset.height>0)){setError('Couldn’t read that photo. Try another one.');return;}
   const detected=photoLensEquivalent(asset.exif);
   setPhoto({...asset,exif:undefined});setFocal(String(detected??26));setLensFromPhoto(detected!=null);
   setKnown('');setDistance('');setYaw('0');setPitch('0');setHeight('1.5');setTilt('45');setName('');clearMarks();
  }catch{
   if(mounted.current)setError(camera?'The camera couldn’t open. Try again or choose a photo.':'The photo couldn’t open. Try another one.');
  }finally{pending.current=false;if(mounted.current)setBusy(false);}
 };
 const frame=photo&&fitPhoto(box.width,box.height,photo.width,photo.height);
 const reference=referenceMillimetres(known,unit);
 const lens=decimalValue(focal,8,300);
 const distanceM=decimalValue(distance,.05,50);
 const heightM=decimalValue(height,.1,10);
 const yawDeg=decimalValue(yaw,-75,75),pitchDeg=decimalValue(pitch,-75,75),tiltDeg=decimalValue(tilt,5,90);
 const calibration={mode:method,focal35:lens??NaN,distanceMm:(distanceM??NaN)*1000,yaw:yawDeg??NaN,pitch:pitchDeg??NaN,heightMm:(heightM??NaN)*1000,downAngle:tiltDeg??NaN};
 const result=method==='reference'?estimateMillimetres(points,reference??NaN,frame):estimateCameraMillimetres(points,frame,calibration);
 const formatted=result==null?null:formatMeasurement(result,outputUnit);
 const key=JSON.stringify([photo?.uri,method,points,result,outputUnit,name]);
 const calibrationText=method==='reference'?String(known)+' '+unit+' reference':method==='floor'?height+' m camera height · '+tilt+'° down · '+focal+' mm equivalent':distance+' m camera distance · '+focal+' mm equivalent · angles '+yaw+'° / '+pitch+'°';
 const needed=method==='reference'?4:2;
 const status=points.length<needed?(method==='reference'?steps[points.length]:points.length===0?'Tap the start of the length.':'Tap the end of the length.'):formatted?'Length calculated. Adjust calibration to refine it.':method==='quick'&&distanceM==null?'Two points marked. Enter your approximate camera-to-surface distance below.':method==='reference'&&reference==null?'Enter the known reference length below.':'Check the calibration and angles. The selected rays may not reach the surface.';
 const screenPoint=(p:Point)=>frame?{x:frame.x+p.x*frame.w,y:frame.y+p.y*frame.h}:{x:0,y:0};
 const add=(x:number,y:number)=>{
  if(!frame||pending.current)return;
  const p=photoPoint(x,y,frame);if(!p)return;
  const previous=markRef.current;if(previous.length>=needed)return;
  const prior=previous[previous.length-1];
  const isReference=method==='reference'&&previous.length===1;
  if(previous.length%2===1&&lengthInPhoto(prior,p,frame)<(isReference?Math.max(16,Math.min(frame.w,frame.h)*0.06):8)){
   setMarkError(isReference?'Reference marks are too close. Use a longer visible reference.':'Place the second point farther from the first.');return;
  }
  setMarkError('');setNotice('');setSavedKey('');markRef.current=[...previous,p];setPoints(markRef.current);
 };
 const numeric=(label:string,value:string,onChange:(v:string)=>void,placeholder:string,signed=false)=><View style={s.field}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} keyboardType={signed?(Platform.OS==='ios'?'numbers-and-punctuation':'default'):'decimal-pad'} value={value} maxLength={10} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={C.muted} style={s.input}/></View>;
 const unitsRow=(selected:Unit,change:(u:Unit)=>void,prefix:string)=><View style={s.row}>{units.map(u=><Pressable key={u} style={[s.unit,u===selected&&s.primary]} accessibilityRole="button" accessibilityState={{selected:u===selected}} accessibilityLabel={prefix+' '+u} onPress={()=>change(u)}><Text style={u===selected?s.white:s.link}>{u}</Text></Pressable>)}</View>;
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
   {Live&&<Live onSave={(values,liveUnit)=>saveEntries(values,'live',liveUnit,'Live camera measurement')} onClose={()=>setLive(null)} onUnavailable={reason=>{setLive(null);setError(reason);}}/>}
   <View style={s.panel}>
    <Text style={s.heading}>Photo measure</Text>
    <View style={s.row}>{(['quick','floor','reference'] as const).map(mode=><Pressable key={mode} accessibilityRole="button" accessibilityState={{selected:method===mode}} onPress={()=>setMode(mode)} style={[s.mode,method===mode&&s.primary]}><Text style={method===mode?s.white:s.link}>{mode==='quick'?'Quick estimate':mode==='floor'?'Floor':'Known reference'}</Text></Pressable>)}</View>
    <Text style={s.body}>{method==='quick'?'Take a photo with your usual 1× camera. Estimate how far you were from the centre of the surface.':method==='floor'?'Photograph a flat floor with the phone held level side-to-side. Enter the camera height and downward tilt.':'Place an object of known length on the same flat surface. Photograph it straight on.'}</Text>
    <View style={s.row}>
     {Platform.OS!=='web'&&<Pressable style={[s.action,s.primary,busy&&s.disabled]} accessibilityRole="button" disabled={busy} onPress={()=>void choose(true)}><Camera size={18} color="white"/><Text style={s.white}>{photo?'Retake photo':'Take photo'}</Text></Pressable>}
     <Pressable style={[s.action,s.secondary,busy&&s.disabled]} accessibilityRole="button" disabled={busy} onPress={()=>void choose(false)}><ImageIcon size={18} color={C.teal}/><Text style={s.link}>{photo?'Replace photo':'Choose photo'}</Text></Pressable>
    </View>
    {!!error&&<Text accessibilityLiveRegion="polite" style={s.error}>{error}</Text>}
    {settings&&<Pressable style={s.back} accessibilityRole="button" onPress={()=>void Linking.openSettings().catch(()=>setError('Open Settings for Tradar to allow the camera.'))}><Text style={s.link}>Open camera settings</Text></Pressable>}
   </View>
   {!!photo&&<View style={s.panel}>
    <Text style={s.heading}>{method==='reference'?'Mark reference and length':'Mark two points'}</Text>
    <Text accessibilityLiveRegion="polite" style={s.body}>{status}</Text>
    <Pressable accessible={false} onLayout={e=>{const {width,height}=e.nativeEvent.layout;setBox({width,height});}} onPress={e=>add(e.nativeEvent.locationX,e.nativeEvent.locationY)} style={s.canvas}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
       <Image key={photo.uri} source={{uri:photo.uri}} style={StyleSheet.absoluteFill} resizeMode="contain" onError={()=>{setPhoto(null);clearMarks();setError('This photo couldn’t be displayed. Choose another one.');}}/>
       <Svg width={box.width} height={box.height} style={StyleSheet.absoluteFill}>
        {([0,2] as const).map((i)=>{if(!points[i]||!points[i+1])return null;const a=screenPoint(points[i]),b=screenPoint(points[i+1]);return <Line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={method==='reference'&&i===0?'#FFD77B':'#72FFDB'} strokeWidth={3}/>;})}
        {points.map((p,i)=>{const a=screenPoint(p);return <React.Fragment key={i}><Circle cx={a.x} cy={a.y} r={9} fill={method==='reference'&&i<2?'#FFD77B':'#72FFDB'} stroke="#101C2A" strokeWidth={2}/><SvgText x={a.x} y={a.y+3.5} fill="#101C2A" fontSize={10} fontWeight="bold" textAnchor="middle">{i+1}</SvgText></React.Fragment>;})}
       </Svg>
      </View>
    </Pressable>
    <View style={s.row}><Text style={s.body}>{points.length} / {needed} points</Text>
     <Pressable disabled={!points.length} accessibilityRole="button" style={[s.action,s.secondary,!points.length&&s.disabled]} onPress={undo}><Undo2 size={17} color={C.teal}/><Text style={s.link}>Undo point</Text></Pressable>
     {method==='reference'&&points.length===4&&<Pressable accessibilityRole="button" style={[s.action,s.secondary]} onPress={()=>{markRef.current=markRef.current.slice(0,2);setPoints(markRef.current);setMarkError('');setSavedKey('');setNotice('');}}><Text style={s.link}>New distance, same reference</Text></Pressable>}
     {!!points.length&&<Pressable accessibilityRole="button" style={[s.action,s.secondary]} onPress={clearMarks}><Text style={s.link}>Clear points</Text></Pressable>}
    </View>
    {!!markError&&<Text accessibilityLiveRegion="polite" style={s.error}>{markError}</Text>}
    {formatted&&<View style={s.inlineResult}><Text style={s.link}>Estimated length</Text><Text style={s.number}>{formatted}</Text></View>}
   </View>}
   {!!photo&&<View style={s.panel}>
    <Text style={s.heading}>{method==='reference'?'Known reference length':'Camera calibration'}</Text>
    {method==='reference'?<>
      {numeric('Known reference length in '+unit,known,setKnown,'e.g. 30')}
      {unitsRow(unit,setUnit,'Reference unit')}
      {!!known&&reference==null&&<Text style={s.error}>Enter a length between 1 mm and 100 m.</Text>}
    </>:<>
      {method==='quick'?<>
       {numeric('Distance to centre of surface (m)',distance,setDistance,'e.g. 2.5')}
       <View style={s.row}>{['0.5','1','2','3','5'].map(d=><Pressable key={d} accessibilityRole="button" accessibilityState={{selected:distance===d}} style={[s.unit,distance===d&&s.primary]} onPress={()=>setDistance(d)}><Text style={distance===d?s.white:s.link}>{d} m</Text></Pressable>)}</View>
       <Text style={s.body}>Estimate the distance from the camera to the surface when you took the photo. An angled surface can be corrected below.</Text>
      </>:<>
       <View style={s.row}>{numeric('Camera height (m)',height,setHeight,'1.5')}{numeric('Downward tilt (°)',tilt,setTilt,'45')}</View>
       <Text style={s.body}>Height measured vertically from the floor. 90° means looking straight down; 0° is the horizon. Use your actual height and tilt, not the example values.</Text>
      </>}
      <Pressable accessibilityRole="button" accessibilityState={{expanded:advanced}} style={[s.action,s.secondary]} onPress={()=>setAdvanced(v=>!v)}><Text style={s.link}>{advanced?'Hide lens & angle settings':'Lens & angle settings'} · {focal} mm {lensFromPhoto?'(photo metadata)':'(assumed)'}</Text></Pressable>
      {advanced&&<>
       {numeric('35 mm equivalent focal length',focal,v=>{setFocal(v);setLensFromPhoto(false);},'26')}
       <View style={s.row}>{[['13','0.5×'],['26','1×'],['52','2×']].map(([f,label])=><Pressable key={f} accessibilityRole="button" style={[s.unit,focal===f&&s.primary]} onPress={()=>{setFocal(f);setLensFromPhoto(false);}}><Text style={focal===f?s.white:s.link}>{label}</Text></Pressable>)}</View>
       <Text style={s.body}>Presets are approximations. Use your actual lens equivalent; avoid cropped or digitally zoomed photos.</Text>
       {method==='quick'&&<><View style={s.row}>{numeric('Side angle (°)',yaw,setYaw,'0',true)}{numeric('Vertical angle (°)',pitch,setPitch,'0',true)}</View><Text style={s.body}>0° for straight-on. Positive side/vertical angles mean the right/bottom edge is closer; negative means farther. Keep the camera level sideways.</Text></>}
      </>}
      {lens==null&&<Text style={s.error}>Enter a lens equivalent between 8 and 300 mm.</Text>}
    </>}
    <View style={s.result}>
     <Text style={s.link}>ESTIMATED LENGTH</Text>
     <Text accessibilityLiveRegion="polite" style={s.number}>{formatted??'—'}</Text>
     <Text style={s.body}>{formatted?method==='reference'?'Scaled to your reference object on the same plane.':method==='floor'?'Calculated from camera height, tilt and lens.':'Calculated from camera distance, lens and surface angle. Not automatically measured depth.':status}</Text>
     {unitsRow(outputUnit,setOutputUnit,'Output unit')}
     {formatted&&result!=null&&<>
      <TextInput accessibilityLabel="Measurement name" value={name} maxLength={80} onChangeText={setName} placeholder="Name (optional, e.g. TV width)" placeholderTextColor={C.muted} style={s.input}/>
      <Pressable accessibilityRole="button" disabled={saving||savedKey===key} style={[s.action,s.primary,(saving||savedKey===key)&&s.disabled]} onPress={()=>void saveEntries([result],method,outputUnit,name,calibrationText).then(ok=>{if(ok)setSavedKey(key);})}><Bookmark size={18} color="white"/><Text style={s.white}>{saving?'Saving…':savedKey===key?'Saved':'Save measurement'}</Text></Pressable>
      <Pressable accessibilityRole="button" style={[s.action,s.secondary]} onPress={()=>void Share.share({message:'Tradar · '+(name.trim()||'Camera estimate')+'\n'+formatted+'\n'+calibrationText+'\nRough estimate — verify before cutting or fitting.'}).catch(()=>setNotice('Could not share. Try again.'))}><Text style={s.link}>Share estimate</Text></Pressable>
     </>}
    </View>
   </View>}
   <View style={s.panel}>
    <Pressable accessibilityRole="button" accessibilityLabel="Saved measurements" accessibilityState={{expanded:showSaved}} style={s.savedHeader} onPress={()=>setShowSaved(v=>!v)}><Bookmark size={19} color={C.teal}/><Text style={s.heading}>Saved measurements ({records.length})</Text><Text style={s.link}>{showSaved?'Hide':'View'}</Text></Pressable>
    {!!notice&&<Text accessibilityLiveRegion="polite" style={s.body}>{notice}</Text>}
    {showSaved&&<><Text style={s.body}>Saved privately on this device, for this account. Photos are not saved.</Text>
     {!records.length&&<Text style={s.body}>No saved measurements yet.</Text>}
     {records.map(r=><View key={r.id} style={s.savedRow}><Text style={s.heading}>{r.name}</Text><Text style={s.number}>{formatMeasurement(r.mm,r.unit)}</Text><Text style={s.body}>{methodNames[r.method]} · {new Date(r.createdAt).toLocaleDateString('en-GB')}</Text>{!!r.calibration&&<Text style={s.body}>{r.calibration}</Text>}<View style={s.row}><Pressable accessibilityRole="button" style={[s.action,s.secondary]} onPress={()=>shareRecord(r)}><Text style={s.link}>Share</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={'Delete '+r.name} style={[s.action,s.secondary]} onPress={()=>removeRecord(r.id)}><Trash2 size={17} color={C.teal}/><Text style={s.link}>Delete</Text></Pressable></View></View>)}
    </>}
   </View>
   <Text style={s.foot}>Use measurements for rough planning. Check with a tape or laser before cutting, ordering or fitting. Tradar doesn’t upload your camera or photo data in this tool.</Text>
  </View>
 </ScrollView>;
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
 canvas:{width:'100%',aspectRatio:1,alignSelf:'center',maxWidth:480,borderRadius:14,overflow:'hidden',backgroundColor:'#132630'},
 input:{color:C.ink,...toolInterface.input},unit:{minHeight:44,minWidth:46,paddingHorizontal:9,alignItems:'center',justifyContent:'center',backgroundColor:C.tealTint,borderRadius:10},
 result:{backgroundColor:C.tealTint,borderRadius:16,padding:13,gap:4},number:{fontSize:29,fontWeight:'600',color:C.ink},foot:{fontSize:13,lineHeight:20,color:C.muted,paddingHorizontal:4},
 error:{color:'#9B2E24',fontWeight:'600',fontSize:13,lineHeight:19},
});

