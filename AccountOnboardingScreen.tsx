import React,{useRef,useState} from 'react';
import {ActivityIndicator,ScrollView,type ScrollViewInstance,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {ArrowLeft,ArrowRight,BriefcaseBusiness,Check,ClipboardList,Home,MapPin,MessageCircle,ShieldCheck,UserRound,Wrench,Users} from 'lucide-react-native';
import {FadeSlideIn,MotionPressable} from './Motion';
import TradarMark from './TradarMark';
import {theme} from './theme';

type Props={role:'customer'|'tradesperson'|'crew';finish:(visitProfile:boolean)=>Promise<void>};

/** First-use introduction. Profile edits are deliberately handed off to the existing
 * account editor, so there is only one source of truth for account information. */
export default function AccountOnboardingScreen({role,finish}:Props){
  const trade=role==='tradesperson';
  const crew=role==='crew';
  const [step,setStep]=useState(0);
  const [working,setWorking]=useState(false);
  const [error,setError]=useState('');
  const lock=useRef(false);
  const scroll=useRef<ScrollViewInstance>(null);
  const go=(next:number)=>{if(lock.current)return;setError('');setStep(next);scroll.current?.scrollTo({y:0,animated:false});};
  const complete=async(profile:boolean)=>{
    if(lock.current)return;
    lock.current=true;setWorking(true);setError('');
    try{await finish(profile);}
    catch{setError('Could not finish your setup. Check your connection and try again.');}
    finally{lock.current=false;setWorking(false);}
  };
  const rows=trade?[
    {Icon:BriefcaseBusiness,title:'Find work',text:'Review nearby requests and accept the jobs that suit you.'},
    {Icon:MapPin,title:'Manage your area',text:'Choose your working area and go online when you are available.'},
    {Icon:ClipboardList,title:'Run your business',text:'Manage jobs, quotes, invoices and messages in one place.'},
  ]:crew?[
    {Icon:Users,title:'Find Crew opportunities',text:'Explore work as a helper, mate or apprentice.'},
    {Icon:BriefcaseBusiness,title:'Review the role',text:'Check the trade, requirements and location before applying.'},
    {Icon:MessageCircle,title:'Stay connected',text:'Keep track of your applications and replies.'},
  ]:[
    {Icon:MapPin,title:'Find local trades',text:'Explore tradespeople and choose the right help for your job.'},
    {Icon:Home,title:'Make a request',text:'Describe what you need and arrange the work with a tradesperson.'},
    {Icon:MessageCircle,title:'Keep everything together',text:'Follow your bookings, quotes and conversations in Tradar.'},
  ];
  return <SafeAreaView style={styles.safe}>
    <ScrollView ref={scroll} contentContainerStyle={styles.page}>
      <View style={styles.brand}><TradarMark size={42}/><Text style={styles.brandName}>Tradar</Text><Text style={styles.step}>{crew?'Crew':'Step '+(step+1)+' of 2'}</Text></View>
      <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{min:0,max:crew?1:2,now:trade?step:step+1}}>
        {(crew?[0]:[0,1]).map(i=><View key={i} style={[styles.segment,(trade?i<step:i<=step)&&styles.segmentActive,trade&&i===step&&styles.segmentCurrent]}/>)}
      </View>
      {step>0?<MotionPressable accessibilityRole="button" disabled={working} style={styles.back} onPress={()=>go(0)}><ArrowLeft size={20} color={theme.colors.teal}/><Text style={styles.backText}>Back</Text></MotionPressable>:null}
      <FadeSlideIn key={step}>
        <View style={styles.heroIcon}>{step===0?(trade?<Wrench color="#FFFFFF" size={30}/>:crew?<Users color="#FFFFFF" size={30}/>:<Home color="#FFFFFF" size={30}/>):<UserRound color="#FFFFFF" size={30}/>}</View>
        <Text accessibilityRole="header" style={styles.title}>{step===0?'Welcome to Tradar':trade?'Get your business ready':'Make your profile yours'}</Text>
        <Text style={styles.sub}>{step===0?(trade?'Your work, customers and business tools in one workspace.':crew?'Find local opportunities and manage your applications.':'Everything you need to manage local trade work, in one place.'):(trade?'Add the details customers need before you start taking work.':'Check your name and account details so tradespeople can recognise you.')}</Text>
        {step===0?<View style={styles.list}>{rows.map(({Icon,title,text})=><View style={styles.row} key={title}><View style={styles.icon}><Icon size={23} color={theme.colors.teal}/></View><View style={styles.copy}><Text style={styles.rowTitle}>{title}</Text><Text style={styles.rowText}>{text}</Text></View></View>)}</View>:
          <View style={styles.list}>{(trade?['Business name and services','Work area and travel radius','Working hours and contact details']:['Your name and contact details','Account preferences']).map(value=><View style={styles.row} key={value}><View style={styles.icon}>{trade?<UserRound size={21} color={theme.colors.teal}/>:<Check size={21} color={theme.colors.teal}/>}</View><Text style={[styles.rowTitle,{flex:1}]}>{value}</Text></View>)}</View>}
        <View style={styles.privacy}><ShieldCheck size={20} color={theme.colors.teal}/><Text style={styles.privacyText}>{trade?'Your personal signup number stays private, and your published work area is approximate.':'Your personal contact details are managed securely in your account.'}</Text></View>
        {error?<Text accessibilityRole="alert" style={styles.error}>{error}</Text>:null}
      </FadeSlideIn>
      <View style={styles.actions}>
        <MotionPressable accessibilityRole="button" accessibilityState={{busy:working,disabled:working}} disabled={working} style={[styles.primary,working&&{opacity:.55}]} onPress={()=>{if(crew)void complete(false);else if(step===0)go(1);else void complete(true);}}>
          <Text style={styles.primaryText}>{working?'Please wait…':crew?'Explore Crew':step===0?'Get started':'Set up my profile'}</Text>{trade&&working?<ActivityIndicator color="#FFFFFF"/>:<ArrowRight size={20} color="#FFFFFF"/>}
        </MotionPressable>
        <MotionPressable accessibilityRole="button" disabled={working} style={styles.skip} onPress={()=>{void complete(false);}}><Text style={styles.backText}>{step===0?'Skip introduction':trade?'Go to dashboard':'Complete later'}</Text></MotionPressable>
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const styles=StyleSheet.create({
  safe:{flex:1,backgroundColor:theme.colors.proBackground},
  page:{width:'100%',maxWidth:520,alignSelf:'center',flexGrow:1,paddingHorizontal:22,paddingTop:24,paddingBottom:24},
  brand:{flexDirection:'row',alignItems:'center',gap:8},brandName:{fontSize:26,fontWeight:'800',letterSpacing:-.8,color:theme.colors.ink},step:{marginLeft:'auto',fontSize:13,color:theme.colors.muted},
  track:{flexDirection:'row',gap:6,marginTop:18,marginBottom:24},segment:{flex:1,height:5,borderRadius:5,backgroundColor:'#DCE5E1'},segmentActive:{backgroundColor:theme.colors.teal},segmentCurrent:{backgroundColor:'#FFFFFF',borderWidth:1,borderColor:theme.colors.teal},
  back:{minHeight:44,alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:8,marginBottom:10},backText:{fontSize:15,fontWeight:'700',color:theme.colors.teal},
  heroIcon:{width:65,height:65,borderRadius:22,backgroundColor:theme.colors.darkTeal,alignItems:'center',justifyContent:'center',marginBottom:16},
  title:{fontFamily:theme.font.heading,fontSize:34,fontWeight:'800',lineHeight:41,letterSpacing:-.7,color:theme.colors.ink},
  sub:{fontSize:15,lineHeight:23,color:theme.colors.muted,marginTop:9,marginBottom:22},
  list:{backgroundColor:'#FFFFFF',borderRadius:22,borderWidth:1,borderColor:theme.colors.line,paddingHorizontal:15},
  row:{flexDirection:'row',alignItems:'center',gap:13,paddingVertical:15,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:theme.colors.line},
  icon:{width:45,height:45,borderRadius:14,backgroundColor:theme.colors.tealTint,alignItems:'center',justifyContent:'center'},
  copy:{flex:1,minWidth:0,gap:4},rowTitle:{fontSize:16,fontWeight:'800',color:theme.colors.ink},rowText:{fontSize:13,lineHeight:20,color:theme.colors.muted},
  privacy:{flexDirection:'row',alignItems:'flex-start',gap:10,padding:15,marginTop:15,backgroundColor:theme.colors.tealTint,borderRadius:16},
  privacyText:{flex:1,fontSize:12,lineHeight:19,color:theme.colors.teal},
  error:{fontSize:14,lineHeight:20,color:theme.colors.coralText,backgroundColor:theme.colors.coralTint,padding:12,borderRadius:12,marginTop:12},
  actions:{marginTop:'auto',paddingTop:24,gap:6},primary:{minHeight:56,borderRadius:28,backgroundColor:theme.colors.darkTeal,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,padding:12},
  primaryText:{color:'#FFFFFF',fontSize:16,fontWeight:'800',textAlign:'center',flexShrink:1},
  skip:{minHeight:48,justifyContent:'center',alignItems:'center'},
});
