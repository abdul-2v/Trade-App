import {documentPricePence,documentQuantity,linePence} from './documentMoney.mjs';
import {londonDay,civilUKDay,addCivilDays} from './businessSuiteWorkflows.mjs';
// Automotive tools use manually entered vehicle information; no registration lookup or paid catalogue.
import {validateAutomotiveRecordPurpose,maintenanceTimeline,runningExpenseSummary} from './automotiveRecords.mjs';
const f=(key,label,type='text',options)=>({key,label,type,...(options?{options}:{})});
const tool=(id,title,description,fields=[],extra={})=>({id,title,description,fields,...extra});
const checks=['Not checked','Good','Attention','Urgent attention'];
const inspection=['Tyres & wheels','Brakes','Steering','Suspension','Lights','Battery','Fluid leaks','Wipers','Other'];
const service=['Oil & filter','Air filter','Cabin filter','Fluid checks','Tyres','Brakes','Lights','Service reset'];
export const damageAreas=['Front bumper','Bonnet','Front left wing','Front right wing','Left front door','Right front door','Left rear door','Right rear door','Roof','Left rear quarter','Right rear quarter','Boot / tailgate','Rear bumper'];
export const mechanicTools=[
 tool('health','Digital health check','Mark observed condition, not a roadworthiness certificate.',inspection.map((x,i)=>f('check'+i,x,'choice',checks)),{notes:true,attachment:true,share:true}),
 tool('damage','Vehicle damage mapping','Select areas on the body diagram and record observed damage.',[f('damageType','Damage type','choice',['Scratch','Dent','Crack','Other']),f('details','Location and condition')],{map:true,attachment:true,share:true}),
 tool('fault','OBD scan comparator','Compare actual scanner codes from two readings to see what remains, is new or has cleared. No diagnosis or external lookup.',[f('previous','Previous scan codes (or NONE)'),f('codes','Current scan codes (or NONE)'),f('reference','Scanner/module and conditions')],{calc:'fault',share:true}),
 tool('tyre','Tyre size calculator','Compare nominal sizes and theoretical speed difference. Confirm approved fitments with the vehicle manufacturer.',[f('width','Original width (mm)','number'),f('aspect','Original aspect (%)','number'),f('rim','Original rim (in)','number'),f('width2','Proposed width (mm)','number'),f('aspect2','Proposed aspect (%)','number'),f('rim2','Proposed rim (in)','number'),f('speed','Indicated speed (mph)','number')],{calc:'tyre'}),
 tool('wheel','Wheel fitment calculator','Compare nominal inner and outer position; actual clearance must be checked in person.',[f('width','Original wheel width (in)','number'),f('offset','Original offset ET (mm)','signed'),f('width2','New wheel width (in)','number'),f('offset2','New offset ET (mm)','signed')],{calc:'wheel'}),
 tool('battery','Battery test analyser','Compare measured low-voltage auxiliary readings and record test conditions. Do not use on high-voltage systems. Results alone do not establish battery or alternator health.',[f('rest','Resting voltage (V)','number'),f('crank','Cranking voltage (V)','number'),f('running','Running voltage (V)','number'),f('temp','Temperature / conditions'),f('reference','Manufacturer specification or tester result')],{calc:'battery',share:true}),
 tool('compression','Compression test analyser','Compare cylinder readings from a consistent test. Confirm manufacturer limits.',[f('readings','Cylinder readings, same unit (comma separated)'),f('unit','Unit','choice',['psi','bar','kPa']),f('conditions','Test conditions / specification')],{calc:'compression',share:true}),
 tool('repair-cost','Repair cost calculator','Estimate labour, parts, mark-up and gross profit before overheads and VAT.',[f('hours','Labour hours','number'),f('rate','Labour charge per hour (£)','number'),f('costRate','Internal labour cost per hour (£)','number'),f('parts','Parts cost (£)','number'),f('markup','Parts mark-up (%)','number'),f('extras','Other direct costs passed through at cost (£)','number')],{calc:'cost'}),
 tool('parts','Parts organiser','Record part references, quantities and supplier quotes.',[f('part','Part / OEM reference'),f('supplier','Supplier'),f('qty','Quantity','number'),f('price','Unit cost (£)','number'),f('status','Status','choice',['Needed','Ordered','Received','Fitted']),f('fitment','Fitment confirmation')],{calc:'parts'}),
 tool('service-check','Service checklist','Mark completed checks and record outstanding work.',service.map((x,i)=>f('service'+i,x,'choice',['Not done','Completed','Not applicable','Needs attention'])),{attachment:true,share:true}),
 tool('evidence','Repair evidence','Attach before or after photographs and record the work.',[f('stage','Evidence stage','choice',['Before','During','After']),f('component','Component / area'),f('description','Work / finding')],{attachment:true,share:true}),
 tool('approval','Additional repair approval','Prepare an itemised extra-work request, then send it using Tradar’s existing job quote / ScopeGuard workflow.',[f('scope','Additional work'),f('reason','Reason / evidence'),f('price','Proposed price (£)','number'),f('time','Extra time / availability')],{attachment:true,share:true,action:'approval'}),
 tool('handover','Vehicle handover','Record mileage, fuel, condition and customer acknowledgement. This is not a digital signature system.',[f('miles','Mileage','number'),f('fuel','Fuel level'),f('condition','Condition at collection / handover'),f('ack','Acknowledgement reference'),f('keys','Keys / items returned')],{attachment:true,share:true}),
 tool('service-history','Digital service history','Record completed work and next service due date.',[f('date','Service date','date'),f('miles','Mileage','number'),f('work','Work completed'),f('parts','Parts / fluids used'),f('due','Next service due','date')],{attachment:true,share:true}),
 tool('progress','Repair progress tracker','Save dated progress updates and share a snapshot with the customer.',[f('stage','Stage','choice',['Awaiting inspection','Diagnosing','Awaiting parts','Repair in progress','Quality check','Ready for collection','Completed']),f('update','Progress update'),f('expected','Expected completion date','date')],{share:true,action:'jobs'})
];
export const customerTools=[
 tool('vehicles','My vehicles','Add, edit and manage your household vehicles.',[],{action:'vehicles'}),
 tool('warning','Dashboard warning lights','Record what the warning light looks like, its colour and handbook guidance; the app does not diagnose faults.',[f('symbol','Warning symbol'),f('colour','Colour','choice',['Red','Amber','Green / blue','Unknown']),f('behaviour','When it appears'),f('manual','Owner handbook guidance')],{attachment:true,share:true}),
 tool('symptom','Vehicle symptom checker','Prepare a clear fault brief for the mechanic, including repeat conditions and warning lights.',[f('symptom','What is happening?'),f('when','When it happens'),f('sound','Noise / smell / vibration (if any)'),f('history','Recent repairs / events')],{attachment:true,share:true}),
 tool('reminders','MOT & service reminders','Set your recorded MOT and service due dates, and review upcoming or overdue items.',[f('name','Reminder title'),f('due','Due date','date'),f('reference','Source / reference')],{due:true}),
 tool('running','Running cost tracker','Log actual vehicle expenses and see total recorded spending.',[f('date','Date','date'),f('category','Expense type','choice',['Fuel','Insurance','Tax','Service','Repair','MOT','Other']),f('cost','Amount (£)','number'),f('description','Description')],{calc:'running',attachment:true}),
 tool('fuel','Fuel economy calculator','Calculate UK MPG and fuel cost per mile from a measured trip or full-to-full fuel entry.',[f('distance','Miles driven','number'),f('litres','Litres used','number'),f('cost','Fuel cost (£)','number')],{calc:'fuel'}),
 tool('journey','Journey fuel cost calculator','Estimate fuel or electricity for a trip using your measured efficiency and price.',[f('distance','Journey miles','number'),f('powerMode','Energy type','choice',['Fuel (UK MPG)','Electric (mi/kWh)']),f('mpg','Measured UK mpg','number'),f('price','Fuel price (£/L)','number'),f('efficiency','Measured efficiency (mi/kWh)','number'),f('tariff','Electricity tariff (£/kWh)','number'),f('chargingOverhead','Extra energy at charger (%)','number')],{calc:'journey'}),
 tool('annual-cost','Annual vehicle cost calculator','Estimate annual and monthly running costs from your mileage, measured fuel or electric efficiency, and entered expenses.',[f('miles','Annual miles','number'),f('powerMode','Energy type','choice',['Fuel (UK MPG)','Electric (mi/kWh)']),f('mpg','Measured UK mpg','number'),f('price','Fuel price (£/L)','number'),f('efficiency','Measured efficiency (mi/kWh)','number'),f('tariff','Electricity tariff (£/kWh)','number'),f('chargingOverhead','Extra energy at charger (%)','number'),f('insurance','Annual insurance (£)','number'),f('tax','Annual tax (£)','number'),f('maintenance','Annual maintenance & other costs (£)','number'),f('depreciation','Optional annual depreciation (£)','number')],{calc:'annual-cost'}),
 tool('compare','Repair quote comparison','Compare itemised prices, inclusions and totals before accepting a quote.',[f('a','Garage A'),f('priceA','Quote A (£)','number'),f('scopeA','Scope A'),f('vatA','Price A includes VAT and mandatory fees?','choice',['Confirmed total','Excluded / unknown']),f('b','Garage B'),f('priceB','Quote B (£)','number'),f('scopeB','Scope B'),f('vatB','Price B includes VAT and mandatory fees?','choice',['Confirmed total','Excluded / unknown'])],{calc:'compare',action:'quotes'}),
 tool('service-history','Digital service book','Save completed service and repair history with supporting documents.',[f('date','Service date','date'),f('miles','Mileage','number'),f('work','Work completed'),f('garage','Garage / mechanic'),f('due','Next service due','date')],{attachment:true}),
 tool('documents','Vehicle document vault','Save a private PDF or photo with a vehicle and a document label.',[f('name','Document name'),f('category','Type','choice',['MOT','Invoice','Service','Insurance','Other']),f('date','Document date','date')],{attachment:true}),
 tool('breakdown','Breakdown assistant','If unsafe, stop safely where possible and seek appropriate assistance. Record the location and symptoms for your recovery provider.',[f('location','Location / landmark'),f('symptoms','What happened?'),f('provider','Recovery provider / reference'),f('contact','Contact details')],{action:'mechanics'}),
 tool('used','Used car inspection','Record your observations and arrange a professional check before buying; not a safety or roadworthiness certificate.',['Bodywork','Interior','Tyres','Lights','Service history','Warning lights','Test drive','Independent inspection'].map((x,i)=>f('used'+i,x,'choice',['Not checked','Observed','Concern','Needs professional check'])),{attachment:true}),
 tool('progress','Repair progress','Review real Tradar job status and any explicitly shared repair progress reports.',[],{action:'jobs',inbox:true}),
 tool('health','Vehicle health reports','Read inspection snapshots explicitly shared on your assigned vehicle repair jobs.',[],{inbox:true}),
 tool('tyres','Tyre maintenance tracker','Record measurements by tyre location and compare with the handbook or tyre placard.',[f('position','Tyre position','choice',['Front left','Front right','Rear left','Rear right','Spare']),f('tread','Lowest measured tread (mm, if checked)','number'),f('vehicleClass','Tyre type','choice',['Car / light van','Motorcycle / other','Not confirmed']),f('pressure','Measured pressure (psi)','number'),f('target','Handbook pressure (psi)','number'),f('date','Check date','date')],{calc:'pressure'}),
 tool('maintenance','Maintenance schedule','Store a confirmed maintenance interval and upcoming date or mileage.',[f('item','Maintenance item'),f('due','Next due date','date'),f('mileage','Next due mileage','number'),f('reference','Manufacturer / mechanic reference')],{due:true})
];
export const groups={
 mechanic:[['Inspections','health','damage'],['Diagnostics','fault','battery','compression'],['Technical tools','tyre','wheel','repair-cost'],['Parts & materials','parts'],['Repair management','approval','progress','evidence'],['My vehicles','vehicles'],['Service records','service-check','service-history'],['Vehicle handover','handover']],
 customer:[['Vehicle health','health','used','tyres','symptom'],['Service history','service-history'],['Warning lights','warning','breakdown'],['Repair tracker','progress','compare'],['Running costs','running','fuel','journey','annual-cost'],['MOT & reminders','reminders','maintenance'],['Vehicle documents','documents'],['My vehicles','vehicles']]
};
export function fieldsForAutomotive(def,data){
 if(!['journey','annual-cost'].includes(def.calc))return def.fields;
 const electric=data?.powerMode==='Electric (mi/kWh)';
 return def.fields.filter(field=>electric?!['mpg','price'].includes(field.key):!['efficiency','tariff','chargingOverhead'].includes(field.key));
}
export const vehicleFields=[f('registration','Registration (optional)'),f('make','Make'),f('model','Model'),f('year','Year','number'),f('fuel','Fuel','choice',['Petrol','Diesel','Hybrid','Electric','Other']),f('mileage','Mileage','number'),f('mot_due','MOT due date','date'),f('service_due','Service due date','date'),f('label','Vehicle nickname / customer reference (optional)')];
export const getTools=role=>role==='mechanic'?mechanicTools:customerTools;
export const titleForVehicle=v=>v?[v.make,v.model].filter(Boolean).join(' ')||v.label||'Vehicle':'No vehicle selected';
const numeric=(x,allowNegative=false)=>{let text=String(x??'').trim().replace(',','.');if(!/^-?(?:\d+(?:\.\d{1,6})?|\.\d{1,6})$/.test(text))throw Error('Enter the required numeric values.');let n=Number(text);if(!Number.isFinite(n)||(!allowNegative&&n<0)||Math.abs(n)>100000000)throw Error('Enter realistic values.');return n;};
const positive=n=>{if(!(n>0))throw Error('Enter values greater than zero.');return n;};
const range=(value,min,max,label)=>{if(value<min||value>max)throw Error(label+' is outside this calculator’s supported range. Check units and figures.');return value;};
const fmt=n=>Number(n.toFixed(2)).toString();
const optional=(d,k,fallback=0)=>String(d[k]??'').trim()===''?fallback:numeric(d[k]);
const pence=(value,label,max=100000000)=>{const result=documentPricePence(value,max);if(result===null)throw Error('Enter '+label+' as a valid amount with up to two decimal places.');return result;};
const rowMoney=(label,cents)=>({label,value:fmt(cents/100)+' GBP'});
const energy=(distance,d)=>{
 if(d.powerMode==='Electric (mi/kWh)'){
  const efficiency=range(positive(numeric(d.efficiency)),.01,100,'Efficiency'),tariff=range(numeric(d.tariff),0,10,'Tariff'),overhead=range(optional(d,'chargingOverhead'),0,100,'Extra charger energy');
  const delivered=distance/efficiency,billed=delivered*(1+overhead/100);
  return {electric:true,quantity:billed,delivered,cost:billed*tariff,perMile:(1+overhead/100)*tariff/efficiency,overhead};
 }
 const mpg=range(positive(numeric(d.mpg)),.01,1000,'UK MPG'),price=range(numeric(d.price),0,20,'Fuel price');
 const litres=distance*4.54609/mpg;
 return {electric:false,quantity:litres,cost:litres*price,perMile:4.54609/mpg*price};
};
export function automotiveCalculate(id,d){
 try{
  const n=k=>numeric(d[k]), p=k=>positive(n(k)), s=k=>numeric(d[k],true), row=(label,value,unit='')=>({label,value:fmt(value)+(unit?' '+unit:'')});let results=[];
  switch(id){
   case 'fault':{
    const read=value=>{const input=String(value??'').trim().toUpperCase();if(!input)throw Error('Enter both scans. Use NONE if a scan has no codes.');if(input==='NONE')return [];
     const codes=input.split(/[,;\s]+/).filter(Boolean);
     if(codes.length>150)throw Error('Use at most 150 codes.');
     if(codes.some(code=>!/^([PBCU][0-3][0-9A-F]{3})(?:[-:][0-9A-F]{2})?$/.test(code)))throw Error('Enter actual P/B/C/U scan codes (e.g. P0300 or P0300-00), or NONE alone. Other scanner formats need manual review.');
     return [...new Set(codes.map(code=>code.replace(':','-')))];
    };
    const before=read(d.previous),after=read(d.codes);const persistent=after.filter(x=>before.includes(x)),introduced=after.filter(x=>!before.includes(x)),absent=before.filter(x=>!after.includes(x));
    results=[{label:'Persistent codes',value:persistent.join(', ')||'None'},{label:'New codes',value:introduced.join(', ')||'None'},{label:'No longer present in this scan',value:absent.join(', ')||'None'},{label:'Unique codes in current scan',value:String(after.length)},{label:'Interpretation',value:'A code disappearing does not prove the fault is repaired. Compare the same modules and scan conditions.'}];break;
   }
   case 'journey':{
    const distance=range(n('distance'),0,100000,'Journey distance'),estimate=energy(distance,d);
    results=[row(estimate.electric?'Estimated charger energy':'Estimated fuel',estimate.quantity,estimate.electric?'kWh':'L'),row('Estimated journey cost',estimate.cost,'GBP'),row('Energy cost per mile',estimate.perMile,'GBP'),row('If efficiency is 10% lower',estimate.cost/0.9,'GBP')];
    if(estimate.electric)results.push(row('Energy used by vehicle',estimate.delivered,'kWh'),{label:'Charging assumption',value:estimate.overhead+'% extra energy at charger; fixed fees excluded.'});
    break;
   }
   case 'annual-cost':{
    const miles=range(n('miles'),0,1000000,'Annual miles'),estimate=energy(miles,d),costs=pence(d.insurance,'annual insurance')+pence(d.tax,'annual tax')+pence(d.maintenance,'annual maintenance and other costs')+(String(d.depreciation??'').trim()?pence(d.depreciation,'depreciation'):0);
    const fuelPence=Math.round(estimate.cost*100),total=fuelPence+costs;
    results=[rowMoney(estimate.electric?'Estimated annual electricity':'Estimated annual fuel',fuelPence),rowMoney('Annual entered fixed/other costs',costs),rowMoney('Annual total',total),rowMoney('Monthly average',Math.round(total/12)),...(miles?[row('Average cost per mile',total/100/miles,'GBP')]:[]),rowMoney('If efficiency is 10% lower',Math.round(estimate.cost/0.9*100)+costs)];
    if(!String(d.depreciation??'').trim())results.push({label:'Cost coverage',value:'Depreciation not included. Other excluded expenses are not assumed to be zero.'});
    break;
   }
   case 'tyre':{
    const size=(w,a,r)=>{w=range(p(w),80,550,'Tyre width (mm)');a=range(p(a),15,120,'Aspect ratio (%)');r=range(p(r),8,36,'Rim diameter (inches)');return {sidewall:w*a/100,diameter:r*25.4+2*w*a/100};};
    const a=size('width','aspect','rim'),b=size('width2','aspect2','rim2'),speed=range(n('speed'),0,300,'Indicated speed');
    results=[row('Original sidewall height',a.sidewall,'mm'),row('New sidewall height',b.sidewall,'mm'),row('Original diameter',a.diameter,'mm'),row('New diameter',b.diameter,'mm'),row('Circumference change',(b.diameter/a.diameter-1)*100,'%'),row('Theoretical speed',speed*b.diameter/a.diameter,'mph'),row('Nominal ride-height change',(b.diameter-a.diameter)/2,'mm'),{label:'Fitment',value:'Geometry only. Confirm manufacturer-approved size, load/speed rating and measured clearance; no percentage is a fitment approval.'}];break;
   }
   case 'wheel':{
    const width=range(p('width'),2,20,'Original wheel width'),width2=range(p('width2'),2,20,'New wheel width'),offset=range(s('offset'),-150,150,'Original offset'),offset2=range(s('offset2'),-150,150,'New offset');
    const delta=(width2-width)*25.4/2,shift=offset2-offset;
    results=[row('Inner encroachment (+ means less clearance)',delta+shift,'mm'),row('Outer extension (+ means further out)',delta-shift,'mm'),row('Offset change',shift,'mm'),{label:'Check actual fitment',value:'This excludes tyre bulge, brake and suspension clearance, load and wheel fastener compatibility.'}];break;
   }
   case 'battery':{
    const rest=range(n('rest'),0,60,'Auxiliary resting voltage'),crank=range(n('crank'),0,60,'Auxiliary cranking voltage'),running=range(n('running'),0,60,'Auxiliary running voltage');
    results=[row('Resting to cranking voltage drop',rest-crank,'V'),row('Running minus resting voltage',running-rest,'V'),...(rest?[row('Cranking change relative to resting',(rest-crank)/rest*100,'%')]:[]),{label:'Interpretation',value:'Use the vehicle and tester specifications and recorded temperature. These readings alone do not diagnose a battery or charging fault.'}];break;
   }
   case 'compression':{
    if(!['psi','bar','kPa'].includes(d.unit))throw Error('Choose the unit for all cylinders.');
    const vals=String(d.readings??'').split(/[,;]+/).map(x=>numeric(x));if(vals.length<2||vals.length>16)throw Error('Enter two to sixteen cylinder readings.');
    const max={psi:1500,bar:110,kPa:11000}[d.unit];if(vals.some(x=>x>max))throw Error('Reading outside the supported range. Check the unit and measurement.');
    const lo=Math.min(...vals),hi=Math.max(...vals);
    results=[row('Highest reading',hi,d.unit),row('Lowest reading',lo,d.unit),row('Average reading',vals.reduce((a,b)=>a+b,0)/vals.length,d.unit),{label:'Lowest reading cylinder(s)',value:vals.map((v,i)=>v===lo?i+1:null).filter(Boolean).join(', ')},hi?row('Spread relative to highest',(hi-lo)/hi*100,'%'):{label:'Spread relative to highest',value:'Unavailable: all readings zero'},{label:'Interpretation',value:lo===0?'Zero was entered; verify measurement and test conditions with the mechanic.':'Compare with the manufacturer’s test procedure and limits, not a universal threshold.'}];break;
   }
   case 'cost':{
    const hours=documentQuantity(d.hours),rate=pence(d.rate,'labour charge'),costRate=pence(d.costRate,'internal labour rate'),parts=pence(d.parts,'parts cost'),extras=pence(d.extras,'other direct costs'),markup=pence(d.markup,'markup percentage',100000);
    const h=/^0(?:[.,]0{1,4})?$/.test(String(d.hours).trim())?0:hours;
    if(h===null||h>10000)throw Error('Enter labour hours from 0 to 10,000.');
    const labour=h===0?0:linePence({quantity:h,unit_price:rate/100}),labourCost=h===0?0:linePence({quantity:h,unit_price:costRate/100}),partsCharge=Math.round(parts*(10000+markup)/10000),direct=labourCost+parts+extras,total=labour+partsCharge+extras;
    if(!Number.isSafeInteger(total)||!Number.isSafeInteger(direct))throw Error('Review the amounts.');
    results=[rowMoney('Quoted total before VAT',total),rowMoney('Direct cost',direct),rowMoney('Estimated gross profit',total-direct),total?row('Gross margin',(total-direct)/total*100,'%'):{label:'Gross margin',value:'Unavailable with zero revenue'},rowMoney('Labour charge',labour),rowMoney('Parts charge after markup',partsCharge),{label:'Scope',value:'Before overheads, finance and applicable VAT. Other direct costs are charged at cost.'}];break;
   }
   case 'parts':{const qty=p('qty');if(!Number.isInteger(qty)||qty>100000)throw Error('Use a whole part quantity between 1 and 100,000.');results=[rowMoney('Total part cost',qty*pence(d.price,'unit cost')),{label:'Fitment',value:'Check the exact part reference against the vehicle’s manufacturer catalogue.'}];break;}
   case 'running':results=[rowMoney('Recorded expense',pence(d.cost,'expense amount'))];break;
   case 'fuel':{const miles=range(p('distance'),.01,1000000,'Distance'),litres=range(p('litres'),.01,1000000,'Fuel used'),cost=pence(d.cost,'actual fuel cost');results=[row('UK miles per gallon',miles*4.54609/litres,'mpg'),row('Litres per 100 km',litres/(miles*1.609344)*100,'L/100 km'),row('Fuel cost per mile',cost/100/miles,'GBP'),row('Average fuel price',cost/100/litres,'GBP/L')];break;}
   case 'compare':{
    const a=pence(d.priceA,'quote A'),b=pence(d.priceB,'quote B'),scope=x=>String(x??'').trim().toLowerCase().replace(/\s+/g,' ');
    const equivalent=scope(d.scopeA)&&scope(d.scopeA)===scope(d.scopeB)&&d.vatA==='Confirmed total'&&d.vatB==='Confirmed total';
    results=[rowMoney('Absolute price difference',Math.abs(a-b)),{label:equivalent?'Lower entered total for matching stated scope':'Compare scope and total first',value:equivalent?(a===b?'Equal':a<b?'Quote A':'Quote B'):'Check written scope, VAT, mandatory fees, parts and warranty; no best-value recommendation.'}];break;
   }
   case 'pressure':{
    const reading=range(n('pressure'),0,180,'Measured pressure'),target=range(p('target'),1,180,'Handbook pressure');
    results=[row('Measured minus handbook pressure',reading-target,'psi'),row('Measured pressure',reading*6.894757,'kPa'),row('Handbook pressure',target*6.894757,'kPa'),{label:'Reference',value:'Use the correct manufacturer pressure for tyre, load and cold measurement conditions.'}];
    if(String(d.tread??'').trim()){const mm=range(n('tread'),0,40,'Tread depth');results.push(row('Lowest measured tread',mm,'mm'));
     if(d.vehicleClass==='Car / light van')results.push({label:'Tread reference',value:mm<1.6?'Below 1.6 mm at the measured point. Do not drive on an unsafe tyre; seek professional advice.':mm===1.6?'At the 1.6 mm reference at this point. Arrange a professional check.':'Above 1.6 mm at this one measured point only; check around the entire circumference and central three-quarters.'});
     else results.push({label:'Tread reference',value:'Limits vary by vehicle class. Confirm the correct requirements; a point reading cannot establish roadworthiness.'});
    }break;
   }
   default:return {results:[],error:''};
  }
  return {results,error:''};
 }catch(e){return {results:[],error:e instanceof Error?e.message:'Check inputs.'};}
}
export const automotiveExamples={
 fault:{previous:'P0300, P0100',codes:'P0300, P0420'},tyre:{width:'205',aspect:'55',rim:'16',width2:'215',aspect2:'50',rim2:'17',speed:'60'},wheel:{width:'7',offset:'40',width2:'8',offset2:'45'},battery:{rest:'12.5',crank:'10.3',running:'14.1'},compression:{readings:'150, 145, 138, 150',unit:'psi'},cost:{hours:'2',rate:'65',costRate:'25',parts:'120',markup:'15',extras:'10'},parts:{qty:'4',price:'26'},running:{cost:'48'},fuel:{distance:'230',litres:'30',cost:'43'},compare:{a:'Garage A',priceA:'180',scopeA:'Same written service',vatA:'Confirmed total',b:'Garage B',priceB:'220',scopeB:'Same written service',vatB:'Confirmed total'},pressure:{tread:'4',vehicleClass:'Car / light van',pressure:'32',target:'35'},journey:{distance:'180',mpg:'42',price:'1.45'},'annual-cost':{miles:'10000',mpg:'42',price:'1.45',insurance:'720',tax:'195',maintenance:'500'}
};
export function validDate(value){return !value||Boolean(civilUKDay(value)&&value<='2100-12-31');}
export function validateVehicle(data){
 const make=String(data.make??'').trim(),model=String(data.model??'').trim(),registration=String(data.registration??'').trim(),year=String(data.year??'').trim(),mileage=String(data.mileage??'').trim();
 if(!make||!model||make.length>100||model.length>100)throw Error('Enter make and model, each up to 100 characters.');
 if(registration.length>20)throw Error('Keep the registration to 20 characters.');
 const maxYear=Number(londonDay().slice(0,4))+1;
 if(year&&(!/^\d{4}$/.test(year)||Number(year)<1886||Number(year)>maxYear))throw Error('Enter a realistic vehicle model year.');
 if(mileage&&!/^\d{1,8}$/.test(mileage))throw Error('Enter actual whole mileage.');
 if(data.fuel&&!vehicleFields.find(x=>x.key==='fuel').options.includes(data.fuel))throw Error('Choose a listed fuel type.');
 for(const k of ['mot_due','service_due'])if(!validDate(data[k]))throw Error('Dates must be valid YYYY-MM-DD.');
 return Object.fromEntries(vehicleFields.map(x=>[x.key,(x.key==='registration'?registration.toUpperCase():String(data[x.key]??'').trim()).slice(0,200)]));
}
export function validateRecord(def,data){
 for(const field of fieldsForAutomotive(def,data)){
  const v=data[field.key];
  if(field.type==='date'&&!validDate(v))throw Error('Dates must be valid YYYY-MM-DD.');
  if(v!==undefined&&v!==null&&String(v).trim()!==''&&(field.type==='number'||field.type==='signed'))numeric(v,field.type==='signed');
  if(v&&field.type==='choice'&&!field.options.includes(v))throw Error('Choose a listed value.');
  if(field.type==='text'&&String(v??'').length>2000)throw Error('Keep the entered text to 2,000 characters.');
 }
 if(String(data.notes??'').length>2000)throw Error('Keep private notes to 2,000 characters.');
 if(def.calc){const c=automotiveCalculate(def.calc,data);if(c.error)throw Error(c.error);}
 if(def.map&&(!Array.isArray(data.areas)||data.areas.some(x=>!damageAreas.includes(x))))throw Error('Select valid vehicle damage areas.');
 if(!Object.values(data).some(v=>typeof v==='string'?v.trim():Array.isArray(v)&&v.length))throw Error('Enter a finding or value before saving.');
 return validateAutomotiveRecordPurpose(def,data);
}
export function dueItems(vehicle,records,today=londonDay()){return maintenanceTimeline(vehicle,records,today);}
export function recordText(def,vehicle,data){const lines=[def.title,titleForVehicle(vehicle),vehicle?.registration?'Registration: '+vehicle.registration:'',...fieldsForAutomotive(def,data).filter(f=>data[f.key]!=null&&String(data[f.key]).trim()!=='').map(f=>f.label+': '+data[f.key]),data.areas?.length?'Selected areas: '+data.areas.join(', '):'',data.notes?'Notes: '+data.notes:''];if(def.calc)lines.push(...automotiveCalculate(def.calc,data).results.map(x=>x.label+': '+x.value));return lines.filter(Boolean).join('\n');}
export function sumRunning(records){return runningExpenseSummary(records).pence/100;}

export const warningGuide=[{symbol:'Oil pressure',colour:'Red',detail:'Possible loss of oil pressure. If this stays illuminated while driving, stop safely and seek assistance.'},{symbol:'Brake warning',colour:'Red',detail:'If the warning remains after the parking brake is released or braking feels abnormal, stop safely and seek assistance.'},{symbol:'Battery / charging',colour:'Red',detail:'May indicate a charging fault. Stop safely and arrange assistance.'},{symbol:'Coolant temperature',colour:'Red',detail:'Possible overheating. Stop safely and arrange assistance.'},{symbol:'Engine management',colour:'Amber',detail:'A fault may be present. Check the handbook and arrange professional diagnosis; flashing or severe symptoms need urgent attention.'},{symbol:'Tyre pressure',colour:'Amber',detail:'Check the handbook and have tyre pressures and condition checked.'}];
export const WARNING_SOURCE='https://www.theaa.com/breakdown-cover/advice/dashboard-warning-lights';
export function calendarReminder(title,due,context=''){
 if(!due||!validDate(due))throw Error('Enter a valid due date first.');
 const label=String(title||'Vehicle maintenance').replace(/[\r\n,;\\]/g,' ').slice(0,100);
 const key=String(context)+'|'+due+'|'+label;
 let hash=2166136261;for(let i=0;i<key.length;i++)hash=Math.imul(hash^key.charCodeAt(i),16777619);
 const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
 const fold=line=>{let output='',length=0;for(const c of line){const point=c.codePointAt(0),bytes=point<=0x7f?1:point<=0x7ff?2:point<=0xffff?3:4;if(length+bytes>75){output+='\r\n ';length=1;}output+=c;length+=bytes;}return output;};
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Tradar//Vehicle reminder//EN','BEGIN:VEVENT','UID:'+due+'-'+(hash>>>0).toString(16)+'@tradar','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+due.replace(/-/g,''),'DTEND;VALUE=DATE:'+addCivilDays(due,1).replace(/-/g,''),'SUMMARY:'+label,'BEGIN:VALARM','TRIGGER:-P2D','ACTION:DISPLAY','DESCRIPTION:Vehicle maintenance reminder','END:VALARM','END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n');
}
