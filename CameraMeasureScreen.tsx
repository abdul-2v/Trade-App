import React,{useEffect,useRef,useState} from 'react';
import {Image,Keyboard,Linking,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {ArrowLeft,Camera,Image as ImageIcon,Ruler,Undo2} from 'lucide-react-native';
import Svg,{Circle,Line,Text as SvgText} from 'react-native-svg';
import {theme} from './theme';
import {hasLiveMeasureBuild,loadLiveMeasure,type LiveMeasureComponent} from './LiveCameraMeasure';
import {estimateMillimetres,fitPhoto,lengthInPhoto,photoPoint,referenceMillimetres} from './lib/cameraMeasure.mjs';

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
 const [known,setKnown]=useState('');
 const [unit,setUnit]=useState<Unit>('cm');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [settings,setSettings]=useState(false);
 const [markError,setMarkError]=useState('');
 const pending=useRef(false);
 const mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const clearMarks=()=>{setPoints([]);setMarkError('');};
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
  pending.current=true;setBusy(true);setError('');setSettings(false);Keyboard.dismiss();
  try{
   if(camera&&Platform.OS!=='web'){
    const permission=await ImagePicker.requestCameraPermissionsAsync();
    if(!mounted.current)return;
    if(!permission.granted){setSettings(!permission.canAskAgain);setError('Camera access is off. Allow access or choose a photo instead.');return;}
   }
   const options:ImagePicker.ImagePickerOptions={mediaTypes:['images'],quality:0.75,exif:false,base64:false};
   const result=await (camera?ImagePicker.launchCameraAsync(options):ImagePicker.launchImageLibraryAsync(options));
   if(!mounted.current||result.canceled)return;
   const asset=result.assets[0];
   if(!asset?.uri||!(asset.width>0&&asset.height>0)){setError('Couldn’t read that photo. Try another one.');return;}
   setPhoto(asset);setKnown('');clearMarks();
  }catch{
   if(mounted.current)setError(camera?'The camera couldn’t open. Try again or choose a photo.':'The photo couldn’t open. Try another one.');
  }finally{pending.current=false;if(mounted.current)setBusy(false);}
 };
 const frame=photo&&fitPhoto(box.width,box.height,photo.width,photo.height);
 const reference=referenceMillimetres(known,unit);
 const result=estimateMillimetres(points,reference??NaN,frame);
 const rounded=result==null?null:Math.round(result/5)*5;
 const formatted=rounded==null?null:rounded===0?'Under 5 mm':rounded>=1000?'≈ '+(rounded/1000).toLocaleString('en-GB',{maximumFractionDigits:3})+' m':'≈ '+(rounded/10).toLocaleString('en-GB',{maximumFractionDigits:1})+' cm';
 const screenPoint=(p:Point)=>frame?{x:frame.x+p.x*frame.w,y:frame.y+p.y*frame.h}:{x:0,y:0};
 const add=(x:number,y:number)=>{
  if(!frame||pending.current)return;
  const p=photoPoint(x,y,frame);if(!p)return;
  if(points.length>=4)return;
  const prior=points[points.length-1];
  if(points.length%2===1&&lengthInPhoto(prior,p,frame)<(points.length===1?Math.max(16,Math.min(frame.w,frame.h)*0.06):8)){
   setMarkError(points.length===1?'Reference marks are too close. Use a longer visible reference.':'Place the second point farther from the first.');return;
  }
  setMarkError('');setPoints([...points,p]);
 };
 const liveAvailable=hasLiveMeasureBuild();
 const Live=live;
 return <ScrollView style={s.base} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
  <View style={s.inner}>
   <Pressable accessibilityRole="button" accessibilityLabel="Back to tools" onPress={goBack} style={s.back}><ArrowLeft size={20} color={C.teal}/><Text style={s.link}>Back to tools</Text></Pressable>
   <View style={s.hero}><View style={s.heroIcon}><Ruler size={26} color="#BDEFE6"/></View><Text style={s.kicker}>SITE TOOL · DISTANCE</Text><Text accessibilityRole="header" style={s.title}>Camera Measure</Text><Text style={s.heroCopy}>Mark two points with the live camera on supported phones, or estimate from a photo using a known length.</Text></View>
   {liveAvailable?<View style={s.panel}>
    <Text style={s.heading}>Live measure</Text>
    <Text style={s.body}>Find a flat surface, then mark two points in the camera view. No reference object needed.</Text>
    <View style={s.row}><Pressable style={[s.action,s.primary,busy&&s.disabled]} accessibilityRole="button" disabled={busy} onPress={()=>void openLive()}><Camera size={18} color="white"/><Text style={s.white}>Open live camera</Text></Pressable></View>
   </View>:<Text style={s.foot}>Live measuring requires a compatible Tradar app build and phone. Use Photo Estimate below.</Text>}
   {Live&&<Live onClose={()=>setLive(null)} onUnavailable={reason=>{setLive(null);setError(reason);}}/>}
   <View style={s.panel}>
    <Text style={s.heading}>Photo Estimate · 1. Capture the surface</Text>
    <Text style={s.body}>Put a ruler or another measured object on the same flat surface, near the points you’ll measure. Take the photo straight on, not at an angle.</Text>
    <View style={s.row}>
     {Platform.OS!=='web'&&<Pressable style={[s.action,s.primary,busy&&s.disabled]} accessibilityRole="button" disabled={busy} onPress={()=>void choose(true)}><Camera size={18} color="white"/><Text style={s.white}>{photo?'Retake photo':'Take photo'}</Text></Pressable>}
     <Pressable style={[s.action,s.secondary,busy&&s.disabled]} accessibilityRole="button" disabled={busy} onPress={()=>void choose(false)}><ImageIcon size={18} color={C.teal}/><Text style={s.link}>{photo?'Replace photo':'Choose photo'}</Text></Pressable>
    </View>
    {!!error&&<Text accessibilityLiveRegion="polite" style={s.error}>{error}</Text>}
    {settings&&<Pressable style={s.back} accessibilityRole="button" onPress={()=>void Linking.openSettings().catch(()=>setError('Open Settings for Tradar to allow the camera.'))}><Text style={s.link}>Open camera settings</Text></Pressable>}
   </View>
   {!!photo&&<View style={s.panel}>
    <Text style={s.heading}>2. Mark the reference and the distance</Text>
    <Text accessibilityLiveRegion="polite" style={s.body}>{steps[points.length]??'All four points marked. Enter the known length below.'}</Text>
    <Pressable accessible={false} onLayout={e=>{const {width,height}=e.nativeEvent.layout;setBox({width,height});}} onPress={e=>add(e.nativeEvent.locationX,e.nativeEvent.locationY)} style={s.canvas}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
       <Image key={photo.uri} source={{uri:photo.uri}} style={StyleSheet.absoluteFill} resizeMode="contain" onError={()=>{setPhoto(null);clearMarks();setError('This photo couldn’t be displayed. Choose another one.');}}/>
       <Svg width={box.width} height={box.height} style={StyleSheet.absoluteFill}>
        {([0,2] as const).map((i)=>{if(!points[i]||!points[i+1])return null;const a=screenPoint(points[i]),b=screenPoint(points[i+1]);return <Line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={i===0?'#FFD77B':'#72FFDB'} strokeWidth={3}/>;})}
        {points.map((p,i)=>{const a=screenPoint(p);return <React.Fragment key={i}><Circle cx={a.x} cy={a.y} r={9} fill={i<2?'#FFD77B':'#72FFDB'} stroke="#101C2A" strokeWidth={2}/><SvgText x={a.x} y={a.y+3.5} fill="#101C2A" fontSize={10} fontWeight="bold" textAnchor="middle">{i+1}</SvgText></React.Fragment>;})}
       </Svg>
      </View>
    </Pressable>
    <View style={s.row}><Text style={s.body}>1–2 Reference · 3–4 Distance</Text>
     <Pressable disabled={!points.length} accessibilityRole="button" style={[s.action,s.secondary,!points.length&&s.disabled]} onPress={()=>{setPoints(points.slice(0,-1));setMarkError('');}}><Undo2 size={17} color={C.teal}/><Text style={s.link}>Undo point</Text></Pressable>
     {points.length===4&&<Pressable accessibilityRole="button" style={[s.action,s.secondary]} onPress={()=>{setPoints(points.slice(0,2));setMarkError('');}}><Text style={s.link}>New distance, same reference</Text></Pressable>}
     {!!points.length&&<Pressable accessibilityRole="button" style={[s.action,s.secondary]} onPress={clearMarks}><Text style={s.link}>Clear points</Text></Pressable>}
    </View>
    {!!markError&&<Text accessibilityLiveRegion="polite" style={s.error}>{markError}</Text>}
   </View>}
   {!!photo&&<View style={s.panel}>
    <Text style={s.heading}>3. Enter the known length</Text>
    <TextInput accessibilityLabel={'Known reference length in '+unit} keyboardType="decimal-pad" value={known} maxLength={12} onChangeText={setKnown} placeholder="e.g. 30" placeholderTextColor={C.muted} style={s.input}/>
    <View style={s.row}>{units.map(u=><Pressable key={u} style={[s.unit,u===unit&&s.primary]} accessibilityRole="button" accessibilityState={{selected:u===unit}} accessibilityLabel={u==='in'?'Inches':u==='cm'?'Centimetres':u==='mm'?'Millimetres':'Metres'} onPress={()=>setUnit(u)}><Text style={u===unit?s.white:s.link}>{u}</Text></Pressable>)}</View>
    {!!known&&reference==null&&<Text accessibilityLiveRegion="polite" style={s.error}>Enter a length between 1 mm and 100 m.</Text>}
    {formatted&&<View style={s.result} accessible accessibilityLabel={'Estimated distance: '+formatted.replace('≈ ','')} accessibilityLiveRegion="polite"><Text style={s.link}>ESTIMATED DISTANCE</Text><Text style={s.number}>{formatted}</Text>{result!=null&&result>=25.4&&<Text style={s.body}>About {Number((result/25.4).toFixed(1))} in</Text>}</View>}
   </View>}
   <Text style={s.foot}>Use measurements for rough planning. Check with a tape or laser before cutting, ordering or fitting. Tradar doesn’t upload your camera or photo data in this tool.</Text>
  </View>
 </ScrollView>;
}
const s=StyleSheet.create({
 base:{flex:1,backgroundColor:C.proBackground},scroll:{padding:16,paddingBottom:26},inner:{width:'100%',maxWidth:680,alignSelf:'center',gap:12},
 back:{minHeight:44,alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:8},
 hero:{backgroundColor:C.darkTeal,borderRadius:24,padding:20,gap:7},heroIcon:{width:46,height:46,borderRadius:14,alignItems:'center',justifyContent:'center',backgroundColor:'#235B55'},
 kicker:{color:'#BDEFE6',fontWeight:'800',fontSize:11,letterSpacing:1.25},title:{color:'white',fontSize:32,fontWeight:'800',fontFamily:theme.font.heading},heroCopy:{color:'#E0F2EF',fontSize:15,lineHeight:22},
 panel:{backgroundColor:C.white,borderRadius:20,borderWidth:1,borderColor:C.line,padding:14,gap:10},heading:{fontSize:17,fontWeight:'800',color:C.ink},body:{fontSize:14,lineHeight:20,color:C.muted,flexShrink:1},
 row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},action:{minHeight:48,borderRadius:13,paddingHorizontal:12,paddingVertical:8,flexDirection:'row',alignItems:'center',gap:7},
 link:{color:C.teal,fontWeight:'800',flexShrink:1},white:{color:'white',fontWeight:'800',flexShrink:1},primary:{backgroundColor:C.teal},secondary:{backgroundColor:C.tealTint},disabled:{opacity:0.5},
 canvas:{width:'100%',aspectRatio:1,alignSelf:'center',maxWidth:480,borderRadius:14,overflow:'hidden',backgroundColor:'#132630'},
 input:{minHeight:48,borderRadius:12,borderWidth:1,borderColor:C.line,paddingHorizontal:12,color:C.ink,fontSize:18},unit:{minHeight:44,minWidth:46,paddingHorizontal:9,alignItems:'center',justifyContent:'center',backgroundColor:C.tealTint,borderRadius:10},
 result:{backgroundColor:C.tealTint,borderRadius:16,padding:13,gap:4},number:{fontSize:29,fontWeight:'800',color:C.ink},foot:{fontSize:13,lineHeight:20,color:C.muted,paddingHorizontal:4},
 error:{color:'#9B2E24',fontWeight:'700',fontSize:13,lineHeight:19},
});
