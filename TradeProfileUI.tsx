import React from 'react';
import {Image,StyleSheet,Switch,Text,View} from 'react-native';
import {CheckCircle2,ChevronRight,Clock3,MapPin,Pencil,ShieldCheck,SlidersHorizontal,TrendingUp,UserRound,Zap,LockKeyhole} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {SettingsGroup,SettingsRow} from './AccountSettingsUI';
import {theme} from './theme';

const C=theme.colors;
type OverviewProps={
 displayName:string;primaryTrade:string;avatarUrl:string|null;progress:number;completed:number;total:number;missing:number;
 workAreaSaved:boolean;workAreaLabel:string;serviceRadius:number;guide?:React.ReactNode;
 onEdit:()=>void;onStudio?:()=>void;onPreview:()=>void;onSetup:()=>void;onPreferences:()=>void;
 onVerification:()=>void;onInsights:()=>void;onAccount:()=>void;onSwitch:()=>void;
};
export function TradeProfileOverview(p:OverviewProps){
 return <>
  <View style={s.pageHeading}><View style={s.flex}><Text style={s.eyebrow}>Your business</Text><Text accessibilityRole="header" style={s.pageTitle}>Profile</Text></View>{p.guide}</View>
  <View style={s.identity}>
   <View style={s.identityTop}>
    {p.avatarUrl?<Image source={{uri:p.avatarUrl}} style={s.avatar}/>:<View style={s.avatar}><Text style={s.avatarLetter}>{p.displayName.charAt(0).toUpperCase()}</Text></View>}
    <View style={s.flex}><Text style={s.identityName}>{p.displayName}</Text><Text style={s.identityTrade}>{p.primaryTrade}</Text><Text style={s.caption}>Your customer-facing profile</Text></View>
   </View>
   <View style={s.identityActions}>
    <MotionPressable onPress={p.onStudio??p.onEdit} accessibilityRole="button" accessibilityLabel={p.onStudio?"Design your public profile":"Edit business profile"} style={s.primary}><Pencil size={17} color={C.white}/><Text style={s.primaryText}>{p.onStudio?"Design profile":"Edit profile"}</Text></MotionPressable>
    <MotionPressable onPress={p.onPreview} accessibilityRole="button" accessibilityLabel="Preview public trade profile" style={s.secondary}><UserRound size={17} color={C.teal}/><Text style={s.secondaryText}>Preview</Text></MotionPressable>
   </View>
  </View>
  {p.onStudio?<MotionPressable accessibilityRole="button" accessibilityLabel="Edit business profile" onPress={p.onEdit} style={s.studioCard}><View style={s.completionIcon}><Pencil size={22} color={C.teal}/></View><View style={s.flex}><Text style={s.completionTitle}>Business details</Text><Text style={s.caption}>Name, trade, bio and contact details</Text></View><ChevronRight size={20} color={C.teal}/></MotionPressable>:null}
  <MotionPressable style={s.completion} onPress={p.onSetup} accessibilityRole="button" accessibilityLabel="Show incomplete profile setup steps">
   <View style={s.completionTop}><View style={s.completionIcon}><CheckCircle2 size={23} color={C.teal}/></View><View style={s.flex}><Text style={s.completionTitle}>{p.progress===100?'Profile setup complete':'Complete your profile'}</Text><Text style={s.caption}>{p.completed} of {p.total} steps done{p.missing?' · '+p.missing+' left':''}</Text></View><ChevronRight size={20} color={C.teal}/></View>
   <View style={s.progressTrack} accessibilityRole="progressbar" accessibilityLabel="Profile setup" accessibilityValue={{min:0,max:100,now:p.progress}}><View style={[s.progressFill,{width:(Math.max(0,Math.min(100,p.progress))+'%') as `${number}%`}]}/></View>
  </MotionPressable>
  <SettingsGroup title="Manage your business">
   <SettingsRow icon={<SlidersHorizontal size={20} color={C.teal}/>} title="Work preferences" detail={p.workAreaSaved?(p.workAreaLabel||'Service area saved')+' · '+p.serviceRadius+' mi radius':'Service area, travel and working hours'} onPress={p.onPreferences}/>
   <SettingsRow icon={<ShieldCheck size={20} color={C.teal}/>} title="Credentials & verification" detail="Insurance, identity and qualifications" onPress={p.onVerification}/>
   <SettingsRow icon={<TrendingUp size={20} color={C.teal}/>} title="Business insights" detail="Your profile reach and customer activity" onPress={p.onInsights} last/>
  </SettingsGroup>
  <SettingsGroup title="Your account">
   <SettingsRow icon={<LockKeyhole size={20} color={C.teal}/>} title="Account & settings" detail="Notifications, membership, privacy and help" onPress={p.onAccount}/>
   <SettingsRow icon={<UserRound size={20} color={C.teal}/>} title="Switch to customer view" detail="Keep the same account and business details" onPress={p.onSwitch} last/>
  </SettingsGroup>
 </>;
}
type PreferencesProps={
 areaSaved:boolean;areaLabel:string;radius:number;locationMode:'work_area'|'live';hoursConfigured:boolean;
 emergency:boolean;saving:boolean;onLocation:()=>void;onHours:()=>void;onEmergency:(value:boolean)=>void;
};
export function TradeWorkPreferences(p:PreferencesProps){
 return <>
  <View style={s.preferenceNote}><View style={s.completionIcon}><SlidersHorizontal size={22} color={C.teal}/></View><View style={s.flex}><Text style={s.completionTitle}>Work that fits you</Text><Text style={s.preferenceCopy}>Choose where and when you work. Going online or offline is still controlled on Home and Jobs.</Text></View></View>
  <SettingsGroup title="Where you work">
   <SettingsRow icon={<MapPin size={20} color={C.teal}/>} title="Service area & map location" detail={(p.areaSaved?(p.areaLabel||'Saved work area')+' · '+p.radius+' miles':'Set your work area and travel radius')+' · '+(p.locationMode==='live'?'Nearby Now':'Work area mode')} onPress={p.onLocation} last/>
  </SettingsGroup>
  <SettingsGroup title="When you work">
   <SettingsRow icon={<Clock3 size={20} color={C.teal}/>} title="Working hours" detail="Times customers can request appointments" status={p.hoursConfigured?'Set':'Not set'} onPress={p.onHours} last/>
  </SettingsGroup>
  <SettingsGroup title="Types of work">
   <SettingsRow icon={<Zap size={20} color={C.coralDark}/>} title="Emergency call-outs" detail="Receive emergency requests when available" control={<Switch value={p.emergency} onValueChange={p.onEmergency} disabled={p.saving} accessibilityRole="switch" accessibilityLabel="Toggle emergency job requests" trackColor={{false:'#B7C1C0',true:C.success}}/>} last/>
  </SettingsGroup>
  <Text style={s.footnote}>Saving work preferences does not automatically make you available for urgent jobs.</Text>
 </>;
}

const s=StyleSheet.create({
 flex:{flex:1,minWidth:0,gap:4},
 pageHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,marginBottom:18},
 eyebrow:{fontFamily:theme.font.body,fontSize:13,lineHeight:18,color:C.muted},
 pageTitle:{fontFamily:theme.font.heading,fontSize:32,fontWeight:'700',letterSpacing:-.8,color:C.ink},
 identity:{padding:17,borderWidth:1,borderColor:C.line,borderRadius:23,backgroundColor:C.white,marginBottom:12,gap:18},
 identityTop:{flexDirection:'row',alignItems:'center',gap:15},
 avatar:{width:66,height:66,borderRadius:20,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center',overflow:'hidden'},
 avatarLetter:{fontFamily:theme.font.heading,fontWeight:'600',fontSize:26,color:C.teal},
 identityName:{fontFamily:theme.font.heading,fontWeight:'600',fontSize:22,lineHeight:28,letterSpacing:-.4,color:C.ink},
 identityTrade:{fontFamily:theme.font.body,fontWeight:'500',fontSize:14,lineHeight:20,color:C.teal},
 caption:{fontFamily:theme.font.body,fontSize:13,lineHeight:18,color:C.muted},
 identityActions:{flexDirection:'row',flexWrap:'wrap',gap:9},
 primary:{flexGrow:1,flexBasis:'44%',minWidth:96,minHeight:46,borderRadius:14,backgroundColor:C.darkTeal,justifyContent:'center',alignItems:'center',flexDirection:'row',gap:7,paddingHorizontal:9,paddingVertical:10},
 primaryText:{fontFamily:theme.font.body,fontSize:14,fontWeight:'600',color:C.white,flexShrink:1,textAlign:'center'},
 secondary:{flexGrow:1,flexBasis:'44%',minWidth:96,minHeight:46,borderRadius:14,borderWidth:1,borderColor:C.line,backgroundColor:C.white,justifyContent:'center',alignItems:'center',flexDirection:'row',gap:7,paddingHorizontal:9,paddingVertical:10},
 secondaryText:{fontFamily:theme.font.body,fontSize:14,fontWeight:'600',color:C.teal,flexShrink:1,textAlign:'center'},
 studioCard:{padding:16,borderRadius:19,borderWidth:1,borderColor:C.line,backgroundColor:'#fff',flexDirection:'row',alignItems:'center',gap:12,marginBottom:12,minHeight:76},
 completion:{padding:14,backgroundColor:C.tealTint,borderRadius:19,marginBottom:23,gap:13},
 completionTop:{flexDirection:'row',alignItems:'center',gap:11},
 completionIcon:{width:42,height:42,borderRadius:13,backgroundColor:C.white,alignItems:'center',justifyContent:'center'},
 completionTitle:{fontFamily:theme.font.heading,fontSize:15,fontWeight:'600',lineHeight:20,color:C.ink},
 progressTrack:{height:5,backgroundColor:'#D0DFDB',borderRadius:3,overflow:'hidden'},
 progressFill:{height:'100%',backgroundColor:C.teal,borderRadius:3},
 preferenceNote:{flexDirection:'row',alignItems:'flex-start',gap:13,padding:15,backgroundColor:C.tealTint,borderRadius:18,marginBottom:22},
 preferenceCopy:{fontFamily:theme.font.body,fontSize:13,lineHeight:19,color:C.muted},
 footnote:{fontFamily:theme.font.body,fontSize:12,lineHeight:18,color:C.muted,marginHorizontal:2,marginBottom:14},
});
