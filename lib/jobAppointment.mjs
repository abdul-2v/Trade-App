// Requested dates can exist before anyone actually confirms the visit.
export function appointmentWindow({appointment_id,requested_start,requested_end}={}){
 const start=typeof requested_start==='string'?Date.parse(requested_start):NaN;
 const end=typeof requested_end==='string'?Date.parse(requested_end):NaN;
 const valid=Number.isFinite(start)&&Number.isFinite(end)&&end>start;
 return {requested:Number.isFinite(start)?requested_start:null,
  confirmed:typeof appointment_id==='string'&&appointment_id.length>0&&valid,
  end:valid?requested_end:null};
}

// Website posts encode title and optional details in the existing issue field.
export function postedBrief(issue){
 const text=typeof issue==='string'?issue.trim().replace(/^\[TEST\]\s*/,''):'';
 const split=text.indexOf(' — ');
 if(split<1)return {title:text,body:''};
 return {title:text.slice(0,split).trim(),body:text.slice(split+3).trim()};
}
