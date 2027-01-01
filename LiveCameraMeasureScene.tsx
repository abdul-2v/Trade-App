import React,{createContext,useCallback,useContext,useEffect,useRef,useState} from 'react';
import {AppState,Image,Modal,PixelRatio,Pressable,StyleSheet,Text,View,ScrollView,Share} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {ViroARScene,ViroARSceneNavigator,ViroMaterials,ViroPolyline,ViroSphere,ViroText,type ViroAnchor,type ViroCameraTransform,ViroTelemetry,ViroTrackingStateConstants,isARSupportedOnDevice} from '@reactvision/react-viro';
import {Crosshair,Undo2,X,Plus,Check} from 'lucide-react-native';
import {cleanupLiveMeasurementScreenshot} from './lib/cameraMeasurePhoto';
import type {LiveMeasureProps} from './LiveCameraMeasure';
import {measuredSurfaceSample,stableSurfaceSamples,distanceMetres,cameraPose,cameraPoseMoved,cameraPoseExcursion,observedRayMotion,observedSpread,longRangeSamplingPolicy} from './lib/liveCameraMeasure.mjs';

type Point=[number,number,number];
const normal=ViroTrackingStateConstants.TRACKING_NORMAL;
const stateCopy='Move slowly over a well-lit, textured surface, then hold still.';
const sourceCopy:Record<string,string>={plane:'Plane tracking','plane+depth':'Plane + depth check',lidar:'LiDAR depth',arcore:'ARCore depth'};
ViroTelemetry.setEnabled(false);
ViroMaterials.createMaterials({tradarMeasurePoint:{diffuseColor:'#FFFFFF',lightingModel:'Constant'},tradarMeasureOrange:{diffuseColor:'#E9633D',lightingModel:'Constant'},tradarMeasureGreen:{diffuseColor:'#287E69',lightingModel:'Constant'}});
function timed<T>(work:Promise<T>,ms:number):Promise<T>{
 return new Promise((done,fail)=>{
  const timer=setTimeout(()=>fail(new Error('AR timed out')),ms);
  work.then(value=>{clearTimeout(timer);done(value);},error=>{clearTimeout(timer);fail(error);});
 });
}
export async function checkLiveMeasure(){
 try{return (await timed(isARSupportedOnDevice(),6000)).isARSupported;}
 catch{return false;}
}
type CaptureResult={success:boolean;url?:string;errorCode?:number};
type CaptureFunction=(filename:string,saveToCameraRoll:boolean)=>Promise<CaptureResult>;
const SceneContext=createContext<{captureRef:React.RefObject<CaptureFunction|null>;points:Point[];sceneRef:React.RefObject<ViroARScene|null>;formatted:(m:number|null)=>string;onPlane:(anchor?:ViroAnchor)=>void;onPlaneRemoved:(anchor?:ViroAnchor)=>void;onCameraPose:(transform:ViroCameraTransform)=>void}|null>(null);
function MeasurementScene({arSceneNavigator}:{arSceneNavigator?:{takeScreenshot?:CaptureFunction}}={}){
 const session=useContext(SceneContext);
 const captureRef=session?.captureRef;
 useEffect(()=>{
  if(!captureRef||typeof arSceneNavigator?.takeScreenshot!=='function')return;
  const capture:CaptureFunction=(name,save)=>arSceneNavigator.takeScreenshot!(name,save);
  captureRef.current=capture;
  return ()=>{if(captureRef.current===capture)captureRef.current=null;};
 },[captureRef,arSceneNavigator]);
 if(!session)return <ViroARScene/>;
 const {points,sceneRef,formatted,onPlane,onPlaneRemoved,onCameraPose}=session;
 return <ViroARScene ref={sceneRef} anchorDetectionTypes={['PlanesHorizontal','PlanesVertical']} onAnchorFound={onPlane} onAnchorRemoved={onPlaneRemoved} onCameraTransformUpdate={onCameraPose}>
  {points.map((p,i)=><ViroSphere key={i} position={p} radius={.013} widthSegmentCount={12} heightSegmentCount={8} materials={['tradarMeasurePoint']}/>)}
  {points.filter((_,i)=>i%2===1).map((p,i)=>{
   const a=points[i*2];
   const labelPosition:Point=[(a[0]+p[0])/2,(a[1]+p[1])/2+.045,(a[2]+p[2])/2];
   return <React.Fragment key={'line'+i}>
    <ViroPolyline points={[a,p]} thickness={.005} materials={[i%2?'tradarMeasureGreen':'tradarMeasureOrange']}/>
    <ViroText position={labelPosition} transformBehaviors={['billboard']} width={.38} height={.12} text={formatted(distanceMetres(a,p))}
     color="#FFFFFF" style={{fontSize:20,fontWeight:'800',textAlign:'center',textAlignVertical:'center'}} outerStroke={{type:'Outline',width:3,color:'#102520'}} maxLines={1}/>
   </React.Fragment>;
  })}
 </ViroARScene>;
}
const initialScene={scene:MeasurementScene};

export default function LiveCameraMeasureScene({onClose,onUnavailable,onSave}:LiveMeasureProps){
 const [points,setPoints]=useState<Point[]>([]);
 const marks=useRef<Point[]>([]);
 const sources=useRef<string[]>([]);
 const spreads=useRef<number[]>([]);
 const sampleCounts=useRef<number[]>([]);
 const lastPose=useRef<ReturnType<typeof cameraPose>>(null);
 const capturePose=useRef<ReturnType<typeof cameraPose>>(null);
 const cameraMoved=useRef(false);
 const motion=useRef({translation:0,rotation:0});
 const captureRange=useRef(0);
 const viewportChanged=useRef(false);
 const [unit,setUnit]=useState<'cm'|'in'>('cm');
 const [review,setReview]=useState(false);
 const [saving,setSaving]=useState(false);
 const savedLines=useRef(new Set<string>());
 const savePending=useRef(false);
 const [tracking,setTracking]=useState(false);
 const [hasPlane,setHasPlane]=useState(false);
 const planes=useRef(new Set<string>());
 const ready=useRef(false);
 const [active,setActive]=useState(AppState.currentState==='active'||AppState.currentState==null);
 const [message,setMessage]=useState('');
 const [measuring,setMeasuring]=useState(false);
 const pending=useRef(false);
 const generation=useRef(0);
 const sceneRef=useRef<ViroARScene|null>(null);
 const captureRef=useRef<CaptureFunction|null>(null);
 const layout=useRef({width:0,height:0});
 const reset=useCallback(()=>{
  generation.current++;pending.current=false;setMeasuring(false);marks.current=[];sources.current=[];spreads.current=[];sampleCounts.current=[];capturePose.current=null;lastPose.current=null;cameraMoved.current=false;setPoints([]);setMessage('');setReview(false);
 },[]);
 useEffect(()=>{
  const sub=AppState.addEventListener('change',state=>{
   if(state==='active'){setActive(true);return;}
   ready.current=false;setTracking(false);planes.current.clear();setHasPlane(false);reset();setActive(false);
  });
  return ()=>{sub.remove();generation.current++;ready.current=false;};
 },[reset]);
 const track=(state:number)=>{
  const next=state===normal;
  if(ready.current&&!next)reset();
  ready.current=next;setTracking(next);
 };
 const onPlane=useCallback((anchor?:ViroAnchor)=>{
  if(anchor?.type==='plane'&&anchor.anchorId){planes.current.add(anchor.anchorId);setHasPlane(true);}
 },[]);
 const onPlaneRemoved=useCallback((anchor?:ViroAnchor)=>{
  if(anchor?.anchorId&&planes.current.delete(anchor.anchorId)&&!planes.current.size)setHasPlane(false);
 },[]);
 const onCameraPose=useCallback((transform:ViroCameraTransform)=>{
  const pose=cameraPose(transform);
  if(!pose)return;
  lastPose.current=pose;
  if(pending.current){
   if(!capturePose.current)capturePose.current=pose;
   else {
    const delta=cameraPoseExcursion(capturePose.current,pose);
    if(delta){
     motion.current={translation:Math.max(motion.current.translation,delta.translation),rotation:Math.max(motion.current.rotation,delta.rotation)};
     if(cameraPoseMoved(capturePose.current,pose)||(observedRayMotion(motion.current,captureRange.current)??0)>longRangeSamplingPolicy(captureRange.current).motion)cameraMoved.current=true;
    }
   }
  }
 },[]);
 const close=()=>{if(savePending.current)return;generation.current++;ready.current=false;onClose();};
 const unavailable=()=>{generation.current++;ready.current=false;onUnavailable('Live tracking couldn’t start. Try again, check Google Play Services for AR on Android, or use Photo Estimate.');};
 const mark=async(x:number,y:number)=>{
  const scene=sceneRef.current;
  if(!ready.current||!scene||pending.current||savePending.current||marks.current.length>=16)return;
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>=layout.current.width||y>=layout.current.height)return;
  const ticket=generation.current;
  pending.current=true;capturePose.current=lastPose.current;cameraMoved.current=false;motion.current={translation:0,rotation:0};captureRange.current=0;viewportChanged.current=false;setMeasuring(true);setMessage('');
  try{
   const px=PixelRatio.getPixelSizeForLayoutSize(x),py=PixelRatio.getPixelSizeForLayoutSize(y);
   const samples:ReturnType<typeof measuredSurfaceSample>[]=[];
   const started=Date.now();
   for(let i=0;i<longRangeSamplingPolicy(captureRange.current).samples;i++){
    if(i)await new Promise(resolve=>setTimeout(resolve,55));
    if(ticket!==generation.current||!ready.current)return;
    if(viewportChanged.current){setMessage('Camera view changed while marking. Line up the point again.');return;}
    if(cameraMoved.current){setMessage('Camera moved while marking. Hold still and tap again.');return;}
    const remaining=3500-(Date.now()-started);
    if(remaining<=0)throw new Error('AR timed out');
    const hits=await timed(Promise.resolve(scene.performARHitTestWithPoint(px,py)),remaining);
    if(ticket!==generation.current||!ready.current)return;
    if(viewportChanged.current){setMessage('Camera view changed while marking. Line up the point again.');return;}
    if(cameraMoved.current){setMessage('Camera moved while marking. Hold still and tap again.');return;}
    const sample=measuredSurfaceSample(hits,lastPose.current);
    if(sample.conflict){setMessage('Depth and the detected plane disagree. Aim at a clear surface and try again.');return;}
    if(!sample.point){setMessage('No stable surface at that point. Move slowly, then hold still and try again.');return;}
    if(capturePose.current){
     captureRange.current=Math.max(captureRange.current,Math.hypot(...sample.point.map((v,i)=>v-capturePose.current!.position[i])));
     if((observedRayMotion(motion.current,captureRange.current)??0)>longRangeSamplingPolicy(captureRange.current).motion){setMessage('Camera moved too much for this distance. Hold still or move closer.');return;}
    }
    samples.push(sample);
   }
   const stable=stableSurfaceSamples(samples,longRangeSamplingPolicy(captureRange.current).spread);
   if(!stable){setMessage('The surface moved between readings. Hold steady and mark the point again.');return;}
   const point=stable.point as Point;
   if(marks.current.length%2===1&&distanceMetres(marks.current[marks.current.length-1],point)==null){setMessage('Choose a second point a little farther away.');return;}
   spreads.current=[...spreads.current,observedSpread(samples.map(s=>s.point))??0];sampleCounts.current=[...sampleCounts.current,samples.length];sources.current=[...sources.current,stable.source??'plane'];marks.current=[...marks.current,point];setPoints(marks.current);
  }catch{
   if(ticket===generation.current)setMessage('Couldn’t place that point. Hold steady and try again.');
  }finally{
   if(ticket===generation.current){pending.current=false;setMeasuring(false);}
  }
 };
 const measurements=points.filter((_,i)=>i%2===1).map((p,i)=>distanceMetres(points[i*2],p));
 const formatted=(m:number|null)=>m==null?'—':unit==='in'?'≈ '+(m/.0254).toFixed(1)+' in':'≈ '+Math.round(m*100)+' cm';
 const undo=()=>{if(savePending.current)return;generation.current++;pending.current=false;capturePose.current=null;cameraMoved.current=false;setMeasuring(false);marks.current=marks.current.slice(0,-1);sources.current=sources.current.slice(0,-1);spreads.current=spreads.current.slice(0,-1);sampleCounts.current=sampleCounts.current.slice(0,-1);setPoints(marks.current);setMessage('');};
 const prompt=message||(measuring?'Hold still · checking point…':!tracking?stateCopy:points.length>=16?'Review your measurements or undo a point.':points.length%2?'Line up the end and tap +':points.length?'Tap + to add another':'Line up the start and tap +');
 const lineSource=(i:number)=>{const a=sources.current[i*2],b=sources.current[i*2+1];return a===b?sourceCopy[a]??'Plane tracking':'Mixed surface readings';};
 const repeatability=(i:number)=>{const a=spreads.current[i*2],b=spreads.current[i*2+1];return Number.isFinite(a)&&Number.isFinite(b)?Math.ceil((a+b)*1000):null;};
 const lineSamples=(i:number)=>[sampleCounts.current[i*2]??5,sampleCounts.current[i*2+1]??5].join(' / ');
 const lineKeys=measurements.map((_,i)=>JSON.stringify([points[i*2],points[i*2+1]]));
 const unsaved=measurements.flatMap((m,i)=>m!=null&&!savedLines.current.has(lineKeys[i])?[{mm:m*1000,key:lineKeys[i],source:lineSource(i),spread:repeatability(i),samples:lineSamples(i)}]:[]);
 const save=async()=>{
  if(!onSave||savePending.current||!unsaved.length)return;
  const ticket=generation.current;
  if(!ready.current||!captureRef.current){setMessage('Return to the camera and find a stable surface before saving the marked photo.');return;}
  savePending.current=true;setSaving(true);
  const filename='tradar-live-'+Date.now()+'-'+Math.random().toString(36).slice(2,10);
  let uri:string|undefined;
  try{
   // Viro captures the camera plus the world-space marks/labels, without the
   // review sheet. Do not request camera-roll access or upload the screenshot.
   const capture=captureRef.current;
   let abandoned=false;
   const screenshot=await timed(capture(filename,false).then(value=>{if(abandoned&&value?.url){const path=value.url.startsWith('file://')?value.url:'file://'+value.url;cleanupLiveMeasurementScreenshot(path,filename);}return value;}),7000).catch(e=>{abandoned=true;throw e;});
   if(screenshot?.url)uri=screenshot.url.startsWith('file://')?screenshot.url:'file://'+screenshot.url;
   if(!screenshot?.success||!uri||!uri.startsWith('file:///'))throw new Error('Could not capture marked photo.');
   const {width,height}=await Image.getSize(uri);
   if(!(width>0&&height>0)||ticket!==generation.current||!ready.current)throw new Error('Tracking changed before saving the photo.');
   if(await onSave(unsaved.map(v=>v.mm),unit,'5–9 stable surface hit tests per point: '+[...new Set(unsaved.map(v=>v.source))].join(', ')+' · maximum observed combined endpoint spread '+Math.max(...unsaved.map(v=>v.spread??0))+' mm (not accuracy)',unsaved.map(v=>v.samples+' stable hit tests at start / end · '+v.source+' · observed combined endpoint spread '+(v.spread??'unknown')+' mm (not accuracy)'),{uri,width,height})){
    unsaved.forEach(v=>savedLines.current.add(v.key));setMessage('Measurements and marked camera photo saved on this device.');
   }else setMessage('Could not save the marked photo and measurements. Make sure you are signed in and try again.');
  }catch{if(ticket===generation.current)setMessage('Could not save the marked camera photo. Keep the marked lines in view and try again.');}
  finally{if(uri)cleanupLiveMeasurementScreenshot(uri,filename);savePending.current=false;setSaving(false);}
 };
 const share=()=>void Share.share({message:'Tradar camera estimates\n'+measurements.map((m,i)=>'Line '+(i+1)+': '+formatted(m)+' ('+lineSource(i)+', observed combined endpoint spread '+(repeatability(i)??'unknown')+' mm; not accuracy)').join('\n')+'\nCheck with a tape or laser before cutting or fitting.'}).catch(()=>setMessage('Could not share. Please try again.'));
 return <Modal visible animationType="fade" onRequestClose={review?()=>{if(!savePending.current)setReview(false);}:close} presentationStyle="fullScreen" statusBarTranslucent>
  <View style={s.screen}>
   <View style={StyleSheet.absoluteFill} onLayout={e=>{const next=e.nativeEvent.layout;if(pending.current&&(Math.abs(next.width-layout.current.width)>1||Math.abs(next.height-layout.current.height)>1))viewportChanged.current=true;layout.current=next;}}>
    {active&&<SceneContext.Provider value={{captureRef,points,sceneRef,formatted,onPlane,onPlaneRemoved,onCameraPose}}>
     <ViroARSceneNavigator initialScene={initialScene} style={StyleSheet.absoluteFill}
      provider="none" autofocus depthCaptureEnabled onTrackingUpdated={track} onARSessionError={unavailable} />
    </SceneContext.Provider>}
    {!review&&<Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={e=>void mark(e.nativeEvent.locationX,e.nativeEvent.locationY)}>
     <View pointerEvents="none" style={s.reticle}><Crosshair size={32} color="#fff"/></View>
    </Pressable>}
   </View>
   <SafeAreaView pointerEvents="box-none" style={s.overlays}>
    <View pointerEvents="box-none" style={s.header}>
     <Pressable accessibilityRole="button" accessibilityLabel="Close live camera" onPress={close} disabled={saving} style={s.ghost}><X size={21} color="#fff"/></Pressable>
     <View pointerEvents="none" style={s.headingBox}><Text accessibilityRole="header" style={s.heading}>Measure</Text><Text style={s.copy}>{measurements.length?measurements.length+' measurement'+(measurements.length===1?'':'s'):'Camera measure'}</Text></View>
     <View style={s.units}>{(['cm','in'] as const).map(v=><Pressable key={v} accessibilityRole="button" accessibilityState={{selected:v===unit}} accessibilityLabel={v==='cm'?'Centimetres':'Inches'} onPress={()=>setUnit(v)} style={[s.unit,unit===v&&s.selected]}><Text style={unit===v?s.dark:s.white}>{v}</Text></Pressable>)}</View>
    </View>
    <View pointerEvents="none" style={[s.surface,tracking&&(hasPlane||!!points.length)&&s.surfaceFound]}><Text style={s.white}>{tracking&&(hasPlane||!!points.length)?(sources.current[sources.current.length-1]&&sources.current[sources.current.length-1]!=='plane'?'✓  '+sourceCopy[sources.current[sources.current.length-1]!]:'✓  Surface found'):'Finding a surface…'}</Text></View>
    <View pointerEvents="none" style={s.spacer}/>
    {!review&&<View style={s.footer} pointerEvents="box-none">
     {!!measurements.length&&<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>{measurements.map((m,i)=><View key={i} style={s.chip}><View style={[s.dot,{backgroundColor:i%2?'#287E69':'#E9633D'}]}/><Text style={s.dark}>Line {i+1}   {formatted(m)}</Text></View>)}</ScrollView>}
     <View style={s.hint}><Text accessibilityLiveRegion="polite" style={s.copy}>{prompt}</Text></View>
     <View style={s.dock}>
      <View style={s.modes}><Text style={s.mode}>LINE</Text><Pressable accessibilityRole="button" style={s.modeButton} onPress={close}><Text style={s.copy}>PHOTO</Text></Pressable></View>
      <View style={s.row}>
       <View style={s.side}><Pressable accessibilityLabel="Undo point" accessibilityRole="button" disabled={!points.length&&!measuring} style={[s.ghost,!points.length&&!measuring&&s.disabled]} onPress={undo}><Undo2 size={21} color="#fff"/></Pressable></View>
       <Pressable accessibilityLabel="Mark point" accessibilityRole="button" disabled={!tracking||measuring||points.length>=16} style={[s.ring,(!tracking||measuring||points.length>=16)&&s.disabled]} onPress={()=>void mark(layout.current.width/2,layout.current.height/2)}><View style={s.action}><Plus size={29} color="#fff"/></View></Pressable>
       <View style={[s.side,s.end]}>{!!measurements.length&&<Pressable accessibilityRole="button" disabled={measuring} style={[s.done,measuring&&s.disabled]} onPress={()=>setReview(true)}><Check size={15} color="#102B26"/><Text style={s.dark}>Done</Text></Pressable>}</View>
      </View>
     </View>
    </View>}
   </SafeAreaView>
   {review&&<View style={s.scrim}>
    <SafeAreaView accessibilityViewIsModal style={s.sheet} edges={['bottom']}>
     <View style={s.grabber}/><Text accessibilityRole="header" style={s.sheetTitle}>Review measurements</Text>
     <Text style={s.sheetCopy}>{measurements.length} camera estimate{measurements.length===1?'':'s'}</Text>
     <ScrollView style={s.sheetList}>{measurements.map((m,i)=><View key={i} style={s.line}><View style={[s.dot,{backgroundColor:i%2?'#287E69':'#E9633D'}]}/><View style={s.spacer}><Text style={s.dark}>Line {i+1}</Text><Text style={s.sheetCopy}>{lineSource(i)} · {lineSamples(i)} samples{m!=null&&(m<.1||m>5)?' · check this span':''}{repeatability(i)!=null?' · observed spread '+repeatability(i)+' mm':''}{m!=null&&repeatability(i)!=null&&(repeatability(i)??0)>m*1000*.05?' · recheck short span':''}</Text></View><Text style={s.dark}>{formatted(m)}</Text></View>)}</ScrollView>
     {onSave&&<Text style={s.sheetCopy}>Keep the marked lines in the camera view. Saving includes a private image of the marked scene.</Text>}
     {onSave&&<Pressable accessibilityRole="button" disabled={saving||!unsaved.length} style={[s.share,(saving||!unsaved.length)&&s.disabled]} onPress={()=>void save()}><Text style={s.white}>{saving?'Saving…':unsaved.length?'Save measurements':'Saved'}</Text></Pressable>}
     <View style={s.sheetActions}><Pressable accessibilityRole="button" style={s.done} disabled={saving} onPress={()=>setReview(false)}><Text style={s.dark}>Measure more</Text></Pressable><Pressable accessibilityRole="button" style={s.share} onPress={share}><Text style={s.white}>Share estimates</Text></Pressable></View>
     {!!message&&<Text accessibilityLiveRegion="polite" style={s.sheetCopy}>{message}</Text>}
     <Text style={s.sheetCopy}>Observed spread shows repeatability, not measurement accuracy. Check with a tape or laser before ordering, cutting or fitting.</Text>
    </SafeAreaView>
   </View>}
  </View>
 </Modal>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:'#14211F'},overlays:{flex:1},header:{padding:16,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
 headingBox:{flex:1,alignItems:'center'},heading:{color:'#fff',fontSize:20,fontWeight:'800',textShadowColor:'#111',textShadowRadius:4},white:{color:'#fff',fontWeight:'700'},dark:{color:'#102520',fontWeight:'800'},
 units:{flexDirection:'row',backgroundColor:'#263936DD',borderRadius:26,padding:2},unit:{minWidth:44,minHeight:44,borderRadius:24,alignItems:'center',justifyContent:'center'},selected:{backgroundColor:'#fff'},
 ghost:{height:48,width:48,alignItems:'center',justifyContent:'center',borderRadius:24,backgroundColor:'#33443FE8'},
 surface:{alignSelf:'flex-start',marginHorizontal:16,paddingHorizontal:12,paddingVertical:7,borderRadius:20,backgroundColor:'#263936EE'},surfaceFound:{backgroundColor:'#287E69'},
 reticle:{...StyleSheet.absoluteFill,alignItems:'center',justifyContent:'center'},spacer:{flex:1},footer:{gap:9},
 copy:{color:'#F5F5F2',fontSize:13,textAlign:'center',fontWeight:'600',textShadowColor:'#192722',textShadowRadius:3},
 hint:{alignSelf:'center',backgroundColor:'#263936DD',paddingHorizontal:13,paddingVertical:7,marginHorizontal:12,borderRadius:25},
 dock:{backgroundColor:'#0B1A18EF',paddingHorizontal:15,paddingBottom:12,gap:4},modes:{alignItems:'center',flexDirection:'row',justifyContent:'center',gap:22},mode:{color:'#FF9A76',fontWeight:'800',fontSize:13},modeButton:{minHeight:44,justifyContent:'center'},
 row:{flexDirection:'row',alignItems:'center',justifyContent:'center'},side:{flex:1,alignItems:'flex-start'},end:{alignItems:'flex-end'},
 ring:{width:76,height:76,borderRadius:38,borderColor:'#fff',borderWidth:3,padding:4},action:{flex:1,backgroundColor:'#DC502B',borderRadius:34,alignItems:'center',justifyContent:'center'},disabled:{opacity:.45},
 done:{minHeight:48,paddingHorizontal:12,borderRadius:25,alignItems:'center',justifyContent:'center',backgroundColor:'#F4F6F4',flexDirection:'row',gap:4},
 chips:{paddingHorizontal:12,gap:7},chip:{backgroundColor:'#FFF',paddingHorizontal:11,paddingVertical:7,borderRadius:20,flexDirection:'row',alignItems:'center',gap:6},dot:{width:9,height:9,borderRadius:5},
 scrim:{...StyleSheet.absoluteFill,justifyContent:'flex-end',backgroundColor:'#0C181855'},sheet:{backgroundColor:'#fff',borderTopLeftRadius:30,borderTopRightRadius:30,paddingHorizontal:19,paddingTop:10,paddingBottom:16,gap:10,maxHeight:'83%'},
 grabber:{alignSelf:'center',height:5,width:40,borderRadius:3,backgroundColor:'#CAD2CE'},sheetTitle:{color:'#102520',fontSize:22,fontWeight:'800'},sheetCopy:{color:'#51635D',fontSize:13},
 sheetList:{flexGrow:0},line:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:13,borderBottomColor:'#E3E9E6',borderBottomWidth:1},
 sheetActions:{flexDirection:'row',gap:8,flexWrap:'wrap'},share:{backgroundColor:'#102520',borderRadius:24,paddingHorizontal:14,minHeight:48,justifyContent:'center',alignItems:'center'},
});


