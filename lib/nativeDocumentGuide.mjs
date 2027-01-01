import {validateDocument} from './professionalDocuments.mjs';

// Blank prompts help users record facts; examples are never prefilled or exported.
const guidance={
 job:{purpose:'Leave a clear record of why you attended, what you did, and who needs to act next.',
  groups:['Identify this visit so the customer can match it to the job.', 'Record who attended and who can confirm instructions.', 'Separate the requested work from what was actually completed.', 'Keep instructions, evidence and acknowledgement together.', 'Record the authority given and checks made during the visit.'],
  prompts:{title:'e.g. Kitchen sink leak call-out',scope:'What did the customer ask you to investigate or repair?',work:'What was done, where, and what was the outcome?',materials:'One line per part: item, size or model, and quantity',authority:'Who authorised the work, which work, and any cost limit or written reference?',outstanding:'What remains, who owns it, and when is it due?',checks:'Check performed, actual result, and any action still needed',arrival:'e.g. 09:00–10:30; 1.5 hours chargeable'}},
 inspection:{purpose:'Record observed conditions and evidence without overstating what was tested.',
  groups:['Identify the site and date the observations were made.', 'Define the equipment or area in scope.', 'Log the evidence, urgency and anything you could not inspect.', 'Set out the recommended action separately from observations.', 'Record how you inspected and what you did about any immediate concern.'],
  prompts:{area:'Which rooms, assets or systems were inspected?',findings:'One finding per line: location, observed condition and evidence',limitations:'What was inaccessible, excluded or not tested?',recommendations:'What should be done, by whom, and how soon?',defectRefs:'One line per defect: reference, location, severity, evidence and recommended action',unsafe:'Record the concern and the action you actually took'}},
 completion:{purpose:'Give the customer a record of completed work, checks, aftercare and open items.',
  groups:['Identify the job being handed over.', 'Summarise what was completed and list installed products.', 'Record checks actually made and what still needs attention.', 'Explain aftercare and any agreed workmanship cover.', 'List records supplied and assign the next actions.'],
  prompts:{completed:'Describe the completed work and where it was done',checks:'Record the check, actual outcome and any limitation',aftercare:'Explain what the customer should do, when and who to contact',documents:'List manuals, receipts and references to authentic certificates actually supplied',actions:'One line per item: action, owner and target date'}},
 variation:{purpose:'Show the original scope beside the change, the revised price and the actual approval status.',
  groups:['Identify the job and site for this change.', 'Use the original quote or written agreement as your reference.', 'Describe the change and its cost and timing separately.', 'Record actual approval only if you have the date and evidence.', 'Give the change a revision and show its effect on the full job.'],
  prompts:{original:'Quote reference and original work affected',change:'What is changing? Include quantities and locations.',cost:'Additional cost and whether VAT is included or applies',notes:'Reference to the approval email, message or signed record',beforePrice:'Original contract total and VAT status',afterPrice:'Revised contract total and VAT status'}},
 service:{purpose:'Build a useful maintenance record from the equipment, work, actual readings and next visit.',
  groups:['Identify where and when the service happened.', 'Identify the equipment and earlier records.', 'Record the work and actual results, not assumptions.', 'List recommended actions and the next planned visit.', 'Record asset identifiers and any limits or defects.'],
  prompts:{equipment:'Equipment type and exact site location',work:'List service tasks actually performed',measurements:'One reading per line: test, result, unit, limit and procedure',recommendations:'Action, owner and suggested timescale',unsafe:'State what was observed and the action actually taken'}},
 guarantee:{purpose:'Record only the workmanship cover agreed with the customer.',
  prompts:{covered:'What work and locations does this guarantee cover?',claims:'How does the customer contact you and what evidence should they provide?'}},
};
export const featuredJobDocuments=['job','inspection','completion','variation','service'];
export function documentGuide(template,section){
 const guide=guidance[template.id],group=template.groups[section],title=group?.title?.toLowerCase()||'';
 const context=/hazard|risk|safety|method|emergency|management/.test(title)?'Record actual site conditions, who could be affected, evidence of controls, responsibility and when they will be reviewed. Seek competent advice where required.':/price|payment|financial|cost/.test(title)?'Record agreed amounts, VAT treatment, payment milestones and what is confirmed versus estimated.':/programme|schedule|time|period|date/.test(title)?'Enter actual or proposed dates explicitly; identify dependencies and who must confirm them.':/work|scope|specification|procurement/.test(title)?'Specify actual locations, products, quantities, limitations and evidence. Do not assume unconfirmed specifications.':/cancellation|consumer|agreement|parties|signature/.test(title)?'Record the actual agreement, parties and reference evidence. This draft does not establish consent or legal compliance.':/handover|checks|inspection|service/.test(title)?'Record checks actually performed, results and limitations, then list next actions and the responsible person.':'Record facts specific to this job, identify who supplied them and note what still needs confirmation.';
 return {purpose:guide?.purpose??template.intro,section:guide?.groups?.[section]??context};
}
export function documentPrompt(template,field){
 return guidance[template.id]?.prompts?.[field.key]||field.hint||
  (field.date?'YYYY-MM-DD':field.amount?'GBP amount, 0 only if genuinely zero':field.key==='reference'?'e.g. JOB-1042':field.key==='address'?'Street, town and postcode':/evidence|ref|certificate/i.test(field.key)?'Actual document or evidence reference; do not invent it':/responsib|owner|duties/i.test(field.label)?'Who is responsible, what is agreed and when is it due?':/check|inspect|test|result/i.test(field.label)?'What was actually checked, result, reference and limitations':field.multi?'Record specific details, sources and anything not yet agreed':'Enter the confirmed detail');
}
export function documentProgress(template,values){
 return template.groups.map(group=>{
  const fields=group.fields,entered=fields.filter(f=>String(values[f.key]??'').trim()).length;
  const required=fields.filter(f=>f.required);
  const remaining=required.filter(f=>!String(values[f.key]??'').trim()).length;
  const errors=validateDocument(template,values,group);
  return {done:!errors.length,entered,remaining,optional:!required.length,
   status:errors.length?(remaining?`${remaining} required ${remaining===1?'field':'fields'} left`:'Check entries'):entered?`${entered} ${entered===1?'entry':'entries'}`:'Optional — not started'};
 });
}
export function documentReview(template,values){
 const errors=validateDocument(template,values);
 const section=template.groups.findIndex(group=>validateDocument(template,values,group).length);
 if(section>=0)return {errors:validateDocument(template,values,template.groups[section]),section};
 // These checks span more than one schema field. Put the user on the section that resolves the problem.
 const related=errors[0];
 const hazard=related?.match(/field for hazard (\d+)/i)?.[1];
 const field=hazard?'hazard'+hazard:
  related?.includes('payment stage')||related?.includes('fixed total')?'finalAmount':
  related?.includes('Deposit cannot')?'deposit':
  related?.includes('company registration number')?'companyNumber':
  related?.includes('valid business email')?'traderEmail':
  related?.includes('end date')||related?.startsWith('End date')?'end':
  related?.includes('Requested start')?'start':
  related?.includes('Attendance fee')?'calloutFee':
  related?.includes('approval date')?'approvalDate':
  related?.includes('payment received')?'paidAmount':
  related?.includes('net hours')||related?.includes('Total net hours')?'hours':related?.includes('timesheet shifts')||related?.includes('Recorded shifts')?'entries':related?.includes('Received date')?'paidDate':related?.includes('Actual completion date')?'completionDate':related?.includes('Certificate issue date')?'issued':related?.includes('Next review date')?'review':related?.includes('Suggested next service')?'nextVisit':related?.includes('Actual approval date')?'approvalDate':null;
 return {errors,section:field?template.groups.findIndex(group=>group.fields.some(f=>f.key===field)):-1};
}
export function documentPdfName(title){
 const name=String(title??'').normalize().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,85).replace(/-+$/,'');
 return (name||'Trade-document')+'.pdf';
}

const entryColumns={
 job:{
  materials:[['Part or material','e.g. 15 mm isolation valve'],['Quantity','e.g. 2']],
  outstanding:[['Next action','What remains to be done?'],['Owner','Who is responsible?'],['Target','Agreed date or timescale']],
 },
 inspection:{defectRefs:[['Reference','e.g. DEF-01'],['Location','Room, position or asset'],['Observed defect','Record what you saw'],['Recommended action','Record urgency or next step']]},
 completion:{actions:[['Action','What remains to be done?'],['Owner','Who is responsible?'],['Target','Agreed date or timescale']]},
 service:{measurements:[['Check','What did you measure?'],['Actual result','Enter the result and unit'],['Limit or reference','Procedure, manufacturer limit or source']]},
 'materials-schedule':{materials:[['Item / specification','Actual product or agreed specification'],['Quantity and unit','e.g. 4 packs'],['Supplier','Confirmed supplier'],['Price and VAT','Confirmed price and VAT basis']]},
 'certificate-register':{outstanding:[['Outstanding action','Actual missing or limited record'],['Responsible person','Owner or issuer'],['Target','Agreed date or reference']]},
 snagging:{issues:[['Location','e.g. Hallway door'],['Reported issue','Describe the observed issue'],['Evidence','Reference a photo, if available']]},
};
export function documentEntryColumns(template,field){
 return (entryColumns[template.id]?.[field.key]??[]).map(([label,hint],i)=>({label,hint,required:i<2}));
}
export function appendDocumentEntry(value,columns,parts){
 if(!columns.length)return {error:'This field does not accept structured entries.'};
 const entries=columns.map((column,i)=>({label:column.label,required:column.required,value:String(parts[i]??'').replace(/\s+/g,' ').trim()}));
 const missing=entries.find(entry=>entry.required&&!entry.value);
 if(missing)return {error:'Enter '+missing.label.toLowerCase()+' before adding the entry.'};
 const line=entries.filter(entry=>entry.value).map(entry=>entry.label+': '+entry.value).join(' · ');
 // Keep the original formatted field intact, including legacy prose entered in another app version.
 const text=value+(value&&!value.endsWith('\n')?'\n':'')+line;
 if(text.length>4000)return {error:'This field is full. Shorten the existing text before adding another entry.'};
 return {value:text};
}
