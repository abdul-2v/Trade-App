import React,{createContext,useCallback,useContext,useEffect,useRef,useState} from 'react';
import {AppState,Modal,PixelRatio,Pressable,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {ViroARScene,ViroARSceneNavigator,ViroMaterials,ViroPolyline,ViroSphere,ViroTelemetry,ViroTrackingStateConstants,isARSupportedOnDevice} from '@reactvision/react-viro';
import {Crosshair,RotateCw,X} from 'lucide-react-native';
import type {LiveMeasureProps} from './LiveCameraMeasure';
import {measuredPlanePoint,distanceMetres} from './lib/liveCameraMeasure.mjs';

type Point=[number,number,number];
const normal=ViroTrackingStateConstants.TRACKING_NORMAL;
const stateCopy='Move the phone slowly over a well-lit, textured surface.';
ViroTelemetry.setEnabled(false);
ViroMaterials.createMaterials({tradarMeasurePoint:{diffuseColor:'#6FFED7',lightingModel:'Constant'}});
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
const SceneContext=createContext<{points:Point[];sceneRef:React.RefObject<ViroARScene|null>}|null>(null);
function MeasurementScene(){
 const session=useContext(SceneContext);
 if(!session)return <ViroARScene/>;
 const {points,sceneRef}=session;
 return <ViroARScene ref={sceneRef} anchorDetectionTypes={['PlanesHorizontal','PlanesVertical']}>
  {points.map((p,i)=><ViroSphere key={i} position={p} radius={.013} widthSegmentCount={12} heightSegmentCount={8} materials={['tradarMeasurePoint']}/>)}
  {points.length===2&&<ViroPolyline points={points} thickness={.005} materials={['tradarMeasurePoint']}/>}
 </ViroARScene>;
}
const initialScene={scene:MeasurementScene};

export default function LiveCameraMeasureScene({onClose,onUnavailable}:LiveMeasureProps){
 const [points,setPoints]=useState<Point[]>([]);
 const marks=useRef<Point[]>([]);
 const [tracking,setTracking]=useState(false);
 const ready=useRef(false);
 const [active,setActive]=useState(AppState.currentState==='active'||AppState.currentState==null);
 const [message,setMessage]=useState('');
 const [measuring,setMeasuring]=useState(false);
 const pending=useRef(false);
 const generation=useRef(0);
 const sceneRef=useRef<ViroARScene|null>(null);
 const layout=useRef({width:0,height:0});
 const reset=useCallback(()=>{
  generation.current++;pending.current=false;setMeasuring(false);marks.current=[];setPoints([]);setMessage('');
 },[]);
 useEffect(()=>{
  const sub=AppState.addEventListener('change',state=>{
   if(state==='active'){setActive(true);return;}
   ready.current=false;setTracking(false);reset();setActive(false);
  });
  return ()=>{sub.remove();generation.current++;ready.current=false;};
 },[reset]);
 const track=(state:number)=>{
  const next=state===normal;
  if(ready.current&&!next)reset();
  ready.current=next;setTracking(next);
 };
 const close=()=>{generation.current++;ready.current=false;onClose();};
 const unavailable=()=>{generation.current++;ready.current=false;onUnavailable('Live tracking couldn’t start. Try again, check Google Play Services for AR on Android, or use Photo Estimate.');};
 const mark=async(x:number,y:number)=>{
  const scene=sceneRef.current;
  if(!ready.current||!scene||pending.current||marks.current.length>=2)return;
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>=layout.current.width||y>=layout.current.height)return;
  const ticket=generation.current;
  pending.current=true;setMeasuring(true);setMessage('');
  try{
   const hits=await timed(Promise.resolve(scene.performARHitTestWithPoint(PixelRatio.getPixelSizeForLayoutSize(x),PixelRatio.getPixelSizeForLayoutSize(y))),2500);
   if(ticket!==generation.current||!ready.current)return;
   const point=measuredPlanePoint(hits) as Point|null;
   if(!point){setMessage('No surface at that point. Move the phone slowly and aim at a flat surface.');return;}
   if(marks.current.length===1&&distanceMetres(marks.current[0],point)==null){setMessage('Choose a second point a little farther away.');return;}
   marks.current=[...marks.current,point];setPoints(marks.current);
  }catch{
   if(ticket===generation.current)setMessage('Couldn’t place that point. Hold steady and try again.');
  }finally{
   if(ticket===generation.current){pending.current=false;setMeasuring(false);}
  }
 };
 const metres=tracking&&points.length===2?distanceMetres(points[0],points[1]):null;
 const reading=metres==null?null:metres>=1?'≈ '+metres.toFixed(2)+' m':'≈ '+Math.round(metres*100)+' cm';
 return <Modal visible animationType="fade" onRequestClose={close} presentationStyle="fullScreen" statusBarTranslucent>
  <SafeAreaView style={s.screen}>
   <View style={s.header}><View style={s.grow}><Text style={s.kicker}>TRADAR · LIVE CAMERA</Text><Text accessibilityRole="header" style={s.heading}>Camera Measure</Text></View>
    <Pressable accessibilityRole="button" accessibilityLabel="Close live camera" onPress={close} style={s.ghost}><X size={23} color="#fff"/></Pressable>
   </View>
   <View style={s.viewport} onLayout={e=>{layout.current=e.nativeEvent.layout;}}>
    {active&&<SceneContext.Provider value={{points,sceneRef}}>
     <ViroARSceneNavigator initialScene={initialScene} style={StyleSheet.absoluteFill}
      provider="none" autofocus onTrackingUpdated={track} onARSessionError={unavailable} />
    </SceneContext.Provider>}
    <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={e=>void mark(e.nativeEvent.locationX,e.nativeEvent.locationY)}>
     <View pointerEvents="none" style={s.reticle}><Crosshair size={38} color={tracking?'#6FFED7':'#fff'}/></View>
    </Pressable>
   </View>
   <View style={s.footer}>
    <Text accessibilityLiveRegion="polite" style={s.reading}>{reading??(!tracking?'Finding a surface…':points.length?'Mark the second point':'Mark the first point')}</Text>
    <Text style={s.copy}>{message||(!tracking?stateCopy:reading?'Estimate only. Check critical dimensions with a tape or laser.':'Tap the surface, or line up the crosshair and tap Mark point.')}</Text>
    <View style={s.row}>
     <Pressable accessibilityRole="button" disabled={!tracking||measuring||points.length>=2}
      style={[s.action,(!tracking||measuring||points.length>=2)&&s.disabled]} onPress={()=>void mark(layout.current.width/2,layout.current.height/2)}>
      <Crosshair size={18} color="#102B26"/><Text style={s.actionText}>{measuring?'Checking…':'Mark point'}</Text>
     </Pressable>
     <Pressable accessibilityRole="button" disabled={!points.length&&!measuring} style={[s.reset,!points.length&&!measuring&&s.disabled]} onPress={reset}>
      <RotateCw size={17} color="white"/><Text style={s.resetText}>Reset</Text>
     </Pressable>
     <Pressable accessibilityRole="button" style={s.reset} onPress={close}><Text style={s.resetText}>Use photo instead</Text></Pressable>
    </View>
   </View>
  </SafeAreaView>
 </Modal>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:'#0B211F'},header:{padding:14,flexDirection:'row',alignItems:'center',gap:10},grow:{flex:1,minWidth:0},
 kicker:{color:'#6FFED7',fontSize:11,fontWeight:'800',letterSpacing:1},heading:{color:'#fff',fontSize:23,fontWeight:'800'},
 ghost:{height:48,width:48,alignItems:'center',justifyContent:'center',borderRadius:14,backgroundColor:'#203A36'},
 viewport:{flex:1,overflow:'hidden',backgroundColor:'#0A1414'},reticle:{...StyleSheet.absoluteFill,alignItems:'center',justifyContent:'center'},
 footer:{padding:14,gap:8},reading:{color:'#fff',fontSize:22,fontWeight:'800'},copy:{color:'#D8E7E3',fontSize:13,lineHeight:18},
 row:{flexDirection:'row',flexWrap:'wrap',gap:7},action:{backgroundColor:'#6FFED7',minHeight:48,padding:10,borderRadius:12,flexDirection:'row',alignItems:'center',gap:5},
 actionText:{color:'#102B26',fontWeight:'800'},disabled:{opacity:.45},reset:{minHeight:48,padding:10,borderRadius:12,backgroundColor:'#203A36',flexDirection:'row',alignItems:'center',gap:5},resetText:{color:'#fff',fontWeight:'800'},
});
