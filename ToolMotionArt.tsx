import React,{createContext,useContext,useEffect,useState} from 'react';
import {View} from 'react-native';
import Svg,{Circle,Ellipse,G,Line,Path,Rect,Text as SvgText} from 'react-native-svg';
import {useAppForeground,useReducedMotion} from './Motion';

// One clock for the entire hub, stopped when hidden/backgrounded or Reduce Motion is on.
const PhaseContext=createContext(.17);
export function ToolMotionProvider({enabled,children}:React.PropsWithChildren<{enabled:boolean}>){
 const reduced=useReducedMotion(),foreground=useAppForeground();
 const [phase,setPhase]=useState(.17);
 useEffect(()=>{
  if(!enabled||reduced||!foreground){setPhase(.17);return;}
  const start=Date.now();
  const timer=setInterval(()=>setPhase(((Date.now()-start)%5000)/5000),60);
  return()=>clearInterval(timer);
 },[enabled,reduced,foreground]);
 return <PhaseContext.Provider value={phase}>{children}</PhaseContext.Provider>;
}
export function ToolMotionArt({kind,height=48}:{kind:string;height?:number}){
 const phase=useContext(PhaseContext);
 const offset=['finance','jobs','paperwork','materials','people','specialist'].indexOf(kind);
 const p=(phase+Math.max(0,offset)*.14)*Math.PI*2;
 return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{height,width:'100%',flexShrink:0}}>
  <Svg width="100%" height="100%" viewBox={kind==='hero'?'0 0 174 124':'0 0 145 51'} preserveAspectRatio="xMinYMid meet">{kind==='hero'?<Dashboard p={p}/>:<CategoryArt kind={kind} p={p}/>}</Svg>
 </View>
}
// Decorative miniature tools, drawn in a fixed viewBox so animated geometry never changes layout.
const sage='#91B9A6',mint='#C4D9C9',teal='#216B61',orange='#D66B36',paper='#F7F7EF',tint='#ECF3E9';
const wave=(p: number)=>.5+.5*Math.sin(p);
const seq=(n: number)=>Array.from({length:n},(_,i)=>i);
const rect=(x:number,y:number,width:number,height:number,fill:string,rx=0,opacity=1)=><Rect x={x} y={y} width={Math.max(0,width)} height={Math.max(0,height)} fill={fill} rx={rx} opacity={opacity}/>;
const line=(x1:number,y1:number,x2:number,y2:number,stroke:string,strokeWidth=1)=><Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round"/>;
const dot=(cx:number,cy:number,r:number,fill:string,opacity=1)=><Circle cx={cx} cy={cy} r={r} fill={fill} opacity={opacity}/>;
const text=(x:number,y:number,value:string,size:number,fill:string,center=false)=><SvgText x={x} y={y} fontSize={size} fontWeight="700" fill={fill} textAnchor={center?'middle':'start'}>{value}</SvgText>;
const check=(x:number,y:number,stroke:string)=><Path d={`M${x} ${y+4}l3 3 6-6`} fill="none" stroke={stroke} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"/>;
function Dashboard({p}:{p:number}){
 return <G>
  <Ellipse cx={89} cy={60} rx={84} ry={60} fill="#E5EEE9"/>
  <Path d="M12 60H36 M150 60H167 M93 8V22 M92 98V115" fill="none" stroke="#B4CFC4" strokeWidth={1.4} strokeDasharray="3 4"/>
  <G transform="translate(107 4) rotate(8 28 27)">
   <Rect width={58} height={56} rx={10} fill="white" stroke="#DCE7E1"/>
   {rect(0,0,58,12,'#A3C0B2',8)}{line(12,0,12,7,teal,1.6)}{line(46,0,46,7,teal,1.6)}
   {seq(12).map(i=><G key={i}>{rect(8+11*(i%4),17+11*Math.floor(i/4),7.5,7.5,i===6?orange:wave(p-i*.62)>.76?'#77AD99':'#E4EEE2',1.8)}</G>)}
  </G>
  <G transform="translate(5 22) rotate(-10 27 34)">
   <Rect width={56} height={68} rx={9} fill="white" stroke="#DCE7E1"/>
   {rect(7,7,42,8,'#E1ECE4',3)}{text(9,34,'£',18,teal)}
   {rect(29,23,17,3,'#8DB0A1',1.5)}{rect(29,30,13,3,mint,1.5)}
   {rect(8,40,38,3,'#B5D0BE',1.5)}{rect(8,47,32,3,'#B5D0BE',1.5)}{rect(8,54,37,3,'#B5D0BE',1.5)}
  </G>
  <G transform="translate(46 29) rotate(-5 50 40)">
   <Rect width={103} height={78} rx={16} fill="#102F35" stroke="#315E5D" strokeWidth={1.3}/>
   {dot(13,12,3.2,'#DD845E')}{rect(21,10,39,3.5,'#ABCFBF',1.5)}{rect(21,17,24,2.5,'#608F88',1.25)}
   {line(11,49,92,49,'#426D69',.7)}{line(11,32,92,32,'#426D69',.7)}
   {[15,26,19,36,43].map((h,j)=>{const height=8+(h-8)*(.55+.45*wave(p-j*.72));return <G key={j}>{rect(15+j*15,59-height,9,height,j===4?'#DB8159':'#86BEA8',2.5)}</G>})}
   {rect(11,67,80,3.5,'#335D5E',1.7)}{rect(11,67,16+64*wave(p-.3),3.5,'#91C3B0',1.7)}
  </G>
  <Rect x={117} y={88} width={50} height={29} rx={10} fill="white" stroke="#DCE7E1"/>
  <Circle cx={131.5} cy={102.5} r={8} stroke="#DCEBE2" strokeWidth={1.7} fill="none"/>
  <Circle cx={131.5} cy={102.5} r={8} stroke="#28776B" strokeWidth={1.7} fill="none" strokeLinecap="round" strokeDasharray={`${12+38*wave(p-1.35)} 51`} transform="rotate(-90 131.5 102.5)"/>
  {check(127,98,'#28776B')}{rect(143,97,16,3,'#91B8A5',1.5)}{rect(143,103,12,2.5,'#C4D8C9',1.3)}
  {dot(18+142*wave(p+.3),118,2.8,orange,.7+.25*wave(p*2))}
 </G>
}
function CategoryArt({kind,p}:{kind:string;p:number}){
 if(kind==='finance')return <G>
  {rect(0,2,145,47,'#DBE8DC',7)}<Path d="M6 6H124L139 18V49H6Q3 49 3 46V9Q3 6 6 6Z" fill={paper}/><Path d="M124 6V18H139Z" fill="#B6CDB8"/>
  {text(15,28,'£',20,teal)}
  {[61,46,66].map((w,j)=><G key={j}>{rect(15,32+j*5,w,2.6,mint,1.3)}</G>)}
  {rect(34,13,40,2.6,mint,1.3)}{rect(34,18,33,2.6,mint,1.3)}
  {[10,17,25,33].map((h,j)=>{const hh=Math.max(4,h*(.63+.37*wave(p-j*.75)));return <G key={j}>{rect(91+j*12,48-hh,8.5,hh,j===3?orange:'#77AA94',1.5)}</G>})}
 </G>
 if(kind==='jobs')return <G>
  <Rect y={2} width={145} height={47} rx={7} fill={paper} stroke="#E1E8DF" strokeWidth={.8}/>{rect(0,2,145,10,'#9EBBAB',6)}
  {seq(5).map(j=><G key={j}>{rect(10+j*29,5,8,2,'#FFF',1)}{j>0&&line(j*29,12,j*29,49,'#DCE5DB',.7)}{rect(7+j*29,16,13,2.1,mint,1)}</G>)}
  {line(0,24,145,24,'#DCE5DB',.7)}{line(0,37,145,37,'#DCE5DB',.7)}
  {rect(30,29,30,8,'#73A99E',2.5,.7+.3*wave(p))}{rect(89,39,27,8,'#629C90',2.5,.65+.35*wave(p+2))}{dot(14+116*wave(p-.8),20,3.3,orange)}
 </G>
 if(kind==='paperwork')return <G>
  {rect(0,3,145,45,tint,7)}<Path d="M8 9H27L35 17V42H8Z" fill={paper} stroke="#AAC4B2" strokeWidth={1.3}/><Path d="M27 9V17H35" fill="#BAD2BF"/>
  {line(13,23,29,23,sage,2)}{line(13,29,25,29,sage,2)}{line(13,35,23,35,sage,2)}
  {seq(3).map(j=>{const yy=11+j*13,a=.5+.5*Math.cos(p-j*2.094);return <G key={j}>{rect(38,yy-5,103,11,'#FFF',5,.23+.77*a)}{dot(47,yy,3.2,j===1?orange:sage,.55+.45*a)}{rect(56,yy-1.6,67-12*j,3.2,'#8BB3A1',1.6)}{rect(56,yy+3,39,1.5,mint,.7)}</G>})}
 </G>
 if(kind==='materials')return <G>
  {rect(0,3,145,45,tint,7)}
  {seq(2).map(j=>{const yy=10+j*20,a=.5+.5*Math.cos(p+j*2.7);return <G key={j}><Rect x={8} y={yy} width={11} height={11} rx={2} fill={a>.48?teal:paper} stroke="#86AE99"/>{a>.48&&check(9,yy+1,'#FFF')}{rect(24,yy+1.4,43-7*j,2.8,sage,1.4)}{rect(24,yy+7,29,2,mint,1)}</G>})}
  <Path d="M98 12L121 3L135 9L112 19Z" fill="#D4E4D4"/><Path d="M98 12L112 19V43L98 35Z" fill="#A4C0AE"/><Path d="M112 19L135 9V33L112 43Z" fill="#80A994"/><Path d="M107 15L129 6L132 8L112 17V24L107 21Z" fill={orange}/>
  {dot(135,39,4.5,teal,.2+.8*wave(p+.4))}
 </G>
 if(kind==='people')return <G>
  {seq(2).map(j=>{const y=3+j*24,a=.5+.5*Math.cos(p+j*Math.PI);return <G key={j}>{rect(0,y,145,20,j===0?'#F4F6EE':'#EDF3E9',5)}{dot(12,y+10,9,j===0?teal:'#82A995')}{text(12,y+13,j===0?'JT':'RM',7,'#FFF',true)}{rect(32,y+5,65,3.5,'#82ADA0',1.75)}{rect(32,y+12,93,2.5,mint,1.25)}{dot(137,y+10,3.4,teal,.35+.65*a)}{a>.7&&<Circle cx={137} cy={y+10} r={4+2*a} fill="none" stroke="#A9CDB7"/>}</G>})}
 </G>
 return <G>
  {rect(0,3,145,45,tint,7)}{line(12,19,132,19,teal,1.5)}
  {seq(13).map(j=><G key={j}>{line(12+j*10,19,12+j*10,j%3===0?10:14,teal,j%3===0?1.4:1)}</G>)}
  {line(12+120*wave(p-.7),19,12+120*wave(p-.7),7,orange,2.2)}
  {seq(5).map(j=><G key={j}>{rect(9+j*17,28,13,7,wave(p-j*.95)>.84?'#91BAA5':'#CCDFCC',2)}{rect(9+j*17,38,13,7,'#C4D7C3',2)}</G>)}
  {rect(95,29,39,16,'#C8DCCA',4)}{rect(115,29,20,16,teal,4,.8+.2*wave(p+.7))}{text(125,40,'=',11,'#FFF',true)}
 </G>
}
