import React,{useState} from 'react';
import {StyleSheet,Text,TextInput,View} from 'react-native';
import {MotionPressable} from './Motion';
import {theme} from './theme';
import {collectiveCostScenario} from './lib/collectiveScenario.mjs';
const C=theme.colors,money=(v:number)=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(v/100);
export default function CollectiveCostPlanner({advertised,target,interested}:{advertised:unknown;target?:unknown;interested?:unknown}){
 const [open,setOpen]=useState(false),[values,setValues]=useState({revenue:'',variable:'',fixed:'',count:''});
 const result=collectiveCostScenario({...values,advertised,target,interested});
 return <View style={s.card}><MotionPressable accessibilityRole="button" accessibilityLabel="Private group cost scenario" accessibilityState={{expanded:open}} onPress={()=>setOpen(v=>!v)}><Text style={s.heading}>Private cost scenario {open?' −':' +'}</Text><Text style={s.meta}>Check whether fewer households still cover your costs.</Text></MotionPressable>
 {open?<><Text style={s.meta}>Only on this screen, never part of your public offer. Enter retained revenue (excluding any VAT payable), direct costs per home and shared costs for the run on a consistent tax basis. Enter 0 only when you know the cost is zero.</Text>
 {([['revenue','Retained revenue per home (£)'],['variable','Direct cost per home (£)'],['fixed','Shared cost for the run (£)'],['count','Assumed paying households (1–250)']] as const).map(([key,label])=><View key={key}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} value={values[key]} onChangeText={v=>setValues(old=>({...old,[key]:v}))} keyboardType={key==='count'?'number-pad':'decimal-pad'} maxLength={12} style={s.input}/></View>)}
 {result.state==='incomplete'?<Text style={s.meta}>Enter all four amounts to check the scenario.</Text>:result.state==='invalid'?<Text accessibilityRole="alert" style={s.meta}>Use valid non-negative money amounts with up to two decimals and 1–250 whole households.</Text>:<>
 <Text style={s.heading}>At {result.scenario.count} paying homes</Text><Text style={s.meta}>Revenue {money(result.scenario.revenuePence)} · entered costs {money(result.scenario.costPence)}</Text><Text style={[s.heading,{color:result.scenario.balancePence<0?C.coralDark:C.teal}]}>{money(result.scenario.balancePence)} remaining after these costs</Text>
 <Text style={s.meta}>{result.breakEven===null?'No break-even at entered revenue and direct cost.':result.breakEven>250?'Break-even is beyond the 250-home scenario limit.':'Cover entered costs at '+result.breakEven+' paying home'+(result.breakEven===1?'':'s')+'.'} Minimum retained revenue at your assumed count: {money(result.scenario.neededPence)} per home.</Text>
 {result.netExceedsAdvertised?<Text accessibilityRole="alert" style={s.meta}>Your retained revenue is higher than the advertised per-home number. Check the tax and price basis.</Text>:null}
 {result.options.map(row=><Text key={row.count} style={s.meta}>{row.count} paying {row.count===1?'home':'homes'} · {money(row.balancePence)} after entered costs</Text>)}
 <Text style={s.meta}>These are scenarios, not booked homes, guaranteed profit or a tax calculation. Include labour, travel, overhead and any other costs yourself.</Text></>}
 <MotionPressable accessibilityRole="button" accessibilityLabel="Clear private group scenario" onPress={()=>setValues({revenue:'',variable:'',fixed:'',count:''})}><Text style={s.link}>Clear scenario</Text></MotionPressable></>:null}</View>;
}
const s=StyleSheet.create({card:{padding:14,borderWidth:1,borderColor:C.line,borderRadius:14,gap:10,marginVertical:10},heading:{fontSize:16,fontWeight:'600',color:C.ink},label:{fontSize:13,color:C.muted,marginBottom:5},meta:{fontSize:13,lineHeight:19,color:C.muted},input:{borderColor:C.line,borderWidth:1,borderRadius:9,padding:10,minHeight:44,color:C.ink,fontSize:15},link:{fontSize:14,fontWeight:'600',color:C.teal,paddingVertical:8}});
