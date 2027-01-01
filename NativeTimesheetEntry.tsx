import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {theme} from './theme';
import {appendTimeEntry,calculateTimeEntry,timesheetSummary} from './lib/documentTime.mjs';
const C=theme.colors;
export default function NativeTimesheetEntry({value,periodStart,periodEnd,onChange,onUseHours,onEditing}:{value:string;periodStart:string;periodEnd:string;onChange:(v:string)=>void;onUseHours:(v:string)=>void;onEditing:(v:boolean)=>void}){
 const [open,setOpen]=useState(false),[date,setDate]=useState(''),[start,setStart]=useState(''),[finish,setFinish]=useState(''),[breakMinutes,setBreak]=useState('0'),[overnight,setOvernight]=useState(false),[task,setTask]=useState(''),[error,setError]=useState('');
 const form={date:date||periodStart,start,finish,breakMinutes,overnight,task},summary=timesheetSummary(value,periodStart,periodEnd),entry=calculateTimeEntry(form);
 const reset=()=>{setStart('');setFinish('');setBreak('0');setOvernight(false);setTask('');setError('');setOpen(false);onEditing(false);};
 const fields=[{label:'Work date',value:date||periodStart,set:setDate},{label:'Start time (HH:MM)',value:start,set:setStart},{label:'Finish time (HH:MM)',value:finish,set:setFinish},{label:'Break minutes',value:breakMinutes,set:setBreak},{label:'Actual task',value:task,set:setTask}];
 return <View style={s.panel}>
  <Text style={s.heading}>Time entry calculator</Text>
  <Text style={s.copy}>Enter actual shifts and breaks. The calculator does not determine payroll, overtime or employment compliance.</Text>
  <Pressable accessibilityRole="button" accessibilityLabel="Add calculated time entry" style={s.button} onPress={()=>{if(open)reset();else{setOpen(true);onEditing(true);}}}><Text style={s.buttonText}>{open?'Cancel entry':'Add calculated time entry'}</Text></Pressable>
  {open?<View style={{gap:8}}>{fields.map(f=><View key={f.label}><Text style={s.copy}>{f.label}</Text><TextInput accessibilityLabel={f.label} value={f.value} onChangeText={v=>{f.set(v);setError('');}} style={s.input}/></View>)}
   <Pressable accessibilityRole="checkbox" accessibilityLabel="Finish is next day" accessibilityState={{checked:overnight}} style={s.button} onPress={()=>setOvernight(v=>!v)}><Text style={s.buttonText}>{overnight?'✓ ':''}Finish is next day</Text></Pressable>
   {'netMinutes' in entry?<Text style={s.heading}>Net: {Math.floor(entry.netMinutes/60)}h {entry.netMinutes%60}m</Text>:<Text style={s.copy}>{entry.error}</Text>}
   <Pressable accessibilityRole="button" accessibilityLabel="Add time entry to document" style={[s.button,entry.error&&{opacity:.5}]} disabled={!!entry.error} onPress={()=>{const added=appendTimeEntry(value,form);if(added.error){setError(added.error);return;}if(!added.value)return;const next=timesheetSummary(added.value,periodStart,periodEnd);if(next.outside){setError('This shift is outside the entered timesheet period.');return;}onChange(added.value);reset();}}><Text style={s.buttonText}>Add time entry to document</Text></Pressable>
   {error?<Text accessibilityRole="alert" style={s.copy}>{error}</Text>:null}
  </View>:null}
  {summary.entries.length?<><Text style={s.heading}>Calculated entries: {Math.floor(summary.totalMinutes/60)}h {summary.totalMinutes%60}m</Text>{summary.complete?<Pressable accessibilityRole="button" accessibilityLabel="Use calculated net hours" style={s.button} onPress={()=>onUseHours(summary.hours.toFixed(2))}><Text style={s.buttonText}>Use calculated net hours ({summary.hours.toFixed(2)})</Text></Pressable>:<Text style={s.copy}>Review overlaps, dates or manual rows before using a total. Manual text is preserved.</Text>}</>:null}
 </View>;
}
const s=StyleSheet.create({panel:{padding:12,gap:8,borderRadius:12,backgroundColor:C.tealTint},heading:{fontSize:14,fontWeight:'600',color:C.ink},copy:{fontSize:12,lineHeight:18,color:C.muted},input:{backgroundColor:C.white,padding:10,minHeight:44,borderRadius:10,color:C.ink},button:{minHeight:44,justifyContent:'center',borderRadius:10,padding:9,backgroundColor:C.white},buttonText:{fontSize:13,fontWeight:'600',color:C.teal}});
