// Shared, deterministic innovation toolkit. Keep this file byte-identical in native and web.
const f=(key,label,type='text',placeholder='',options=[])=>({key,label,type,placeholder,options});
const n=(key,label,placeholder='')=>f(key,label,'number',placeholder);
const pick=(key,label,options)=>f(key,label,'select','',options);
const t=(id,title,summary,fields,extra={})=>({id,title,summary,fields,...extra});
export const innovationTools=[
 t('part','PartLens','Read a label and find the exact manufacturer reference.',[f('brand','Manufacturer'),f('model','Exact model / revision'),f('serial','Serial or product number'),f('part','Part needed'),f('reference','Confirmed manufacturer part reference')],{photo:true,ocr:true}),
 t('cover','BeforeCover','Record exposed services before they are covered. Never use this as a drilling guide.',[f('room','Room / wall'),f('anchor','Permanent reference point'),n('x','Horizontal distance from reference (cm)'),n('y','Vertical distance from reference (cm)'),f('notes','Observed service and orientation','multiline'),n('overlay','Comparison opacity (%)'),n('shiftX','Comparison horizontal shift (%)'),n('shiftY','Comparison vertical shift (%)'),n('scale','Comparison scale (%)')],{photo:true,compare:true}),
 t('room','RoomBuild','Turn measured room surfaces into a material basket.',[f('material','Material / product name'),f('polygon','Optional floor outline (x,y metres, one corner per line)','multiline'),pick('surface','Surface',['Floor','Walls']),n('length','Room length (m)'),n('width','Room width (m)'),n('height','Wall height (m)'),n('openings','Area to exclude (m²)'),n('coverage','Coverage per pack (m²)'),n('waste','Waste allowance (%)'),n('price','Price per pack (£)')]),
 t('fit','RouteFit','Check an object against measured openings and right-angle turns.',[n('length','Object long side (cm)'),n('width','Object short side (cm)'),n('height','Object height (cm)'),n('door','Narrowest doorway width (cm)'),n('doorHeight','Lowest doorway height (cm)'),n('hallA','First corridor width (cm)'),n('hallB','Second corridor width (cm)'),n('margin','Extra clearance each side (cm)')]),
 t('supplier','SupplierCheck','Compare ordered, delivered and invoiced lines by exact SKU.',[f('order','Order: SKU,quantity,unit price','multiline'),f('delivery','Delivery: SKU,quantity','multiline'),f('invoice','Invoice: SKU,quantity,unit price','multiline')],{tradeOnly:true,photo:true,ocr:true,example:'ABC123,10,2.50'}),
 t('van','VanReady','Match required QR-labelled equipment against items checked into your van.',[f('job','Job / route'),f('required','Required IDs, one per line','multiline'),f('packed','Checked-in IDs, one per line','multiline')],{tradeOnly:true,scan:true}),
 t('recall','Recall Radar','Check exact product identifiers against official published alerts.',[f('brand','Manufacturer'),f('model','Model'),f('serial','Serial / batch'),f('checked','Official alert URL or check date'),pick('watch','Check when Smart workspace opens',['Off','On']),pick('finding','Your reviewed result',['Not checked','Potential match','No matching alert found'])],{photo:true,ocr:true}),
 t('weather','WeatherWindow','Compare forecast hours with a product’s stated application and drying limits.',[f('location','Location / postcode'),f('forecastSource','Forecast source and issued time'),n('min','Minimum temperature (°C)'),n('max','Maximum temperature (°C)'),n('rain','Maximum rain probability (%)'),n('hours','Required continuous hours'),f('forecast','Hourly forecast: ISO timestamp,temperature °C,rain %','multiline')]),
 t('instrument','InstrumentLens','Import observed instrument readings into a comparable record.',[f('device','Instrument / model'),f('calibration','Calibration reference or date'),f('point','Test point / asset'),f('unit','Unit'),f('readAt','Observed reading timestamp (for photo capture)'),f('readings','Readings: timestamp,value (CSV)','multiline')],{tradeOnly:true,photo:true,ocr:true}),
 t('finish','Finish Preview','Preview a colour over part of a room photo, then retain the chosen specification.',[f('product','Product / finish reference'),pick('previewMode','Preview type',['Colour tint','Reference texture']),f('colour','Colour hex','text','#D9D2C3'),n('left','Region left (%)'),n('top','Region top (%)'),n('width','Region width (%)'),n('height','Region height (%)'),n('opacity','Tint intensity (%)')],{photo:true,tint:true})
];
export const innovationFeatures=[
 t('relay','Trade Relay','Invite a specialist to review a specific job requirement; customer approval is still required.',[f('job','Job reference / title'),f('scope','Share only the relevant scope','multiline'),f('trade','Specialist trade'),f('area','Search outward postcode'),pick('consent','Customer permission',['Not confirmed','Confirmed permission to share this scope']),f('proposed','Proposed visit / next step')],{workflow:true}),
 t('stock','StockLock','Track a merchant’s actual confirmation and collection reference.',[f('merchant','Branch'),f('sku','Exact product / SKU'),n('quantity','Quantity'),f('orderUrl','Official product or order URL'),f('reference','Confirmed order / reservation reference'),f('readyAt','Confirmed collection-ready date or time'),f('expires','Reservation expiry (optional ISO date or timestamp)'),pick('status','Merchant confirmation',['Not checked','Availability checked','Confirmed reserved','Ready for collection','Collected'])],{workflow:true}),
 t('circle','Assist Circle','Invite a trusted person to one selected project with revocable view or coordination access.',[f('job','Project / job reference'),f('scope','Specific information to share','multiline'),pick('permission','Access',['View only','Coordinate discussions'])],{workflow:true}),
 t('live','LiveFix','Arrange a video consultation and keep the agreed next steps together.',[f('job','Issue / job reference'),f('scope','Brief, no sensitive details','multiline'),f('when','Proposed appointment'),f('area','Search outward postcode'),f('meeting','Existing HTTPS video meeting link'),f('next','Agreed next steps','multiline')],{workflow:true}),
 t('surplus','Surplus Local','Offer unused non-hazardous surplus to another local user.',[f('product','Exact product / SKU'),n('quantity','Quantity'),pick('condition','Condition',['Unopened','Unused intact']),pick('category','Category',['Tiles','Non-structural flooring','Decorative trim','Unused non-safety-critical dry materials']),pick('attestation','Safe materials confirmation',['Not confirmed','Confirmed unused and non-hazardous']),f('area','Approximate town / outward postcode'),n('price','Asking total (£)'),f('expiry','Offer expiry'),f('notes','Safe materials and condition notes','multiline')],{workflow:true})
];
export const innovationCatalog=[...innovationFeatures,...innovationTools];
export const innovationById=Object.fromEntries(innovationCatalog.map(x=>[x.id,x]));
export function applicable(role){return innovationCatalog.filter(x=>role==='tradesperson'||!x.tradeOnly);}
export const uuidLike=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const num=(d,key,min=0,max=1e7,optional=false)=>{
 const raw=d[key];if(optional&&(raw==null||String(raw).trim()===''))return null;
 if(raw==null||String(raw).trim()===''||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(String(raw).trim()))throw Error('Enter a valid '+key+'.');
 const v=Number(raw);if(!Number.isFinite(v)||v<min||v>max)throw Error('Check '+key+' is between '+min+' and '+max+'.');return v;
};
const req=(d,k)=>{const v=String(d[k]??'').trim();if(!v)throw Error('Enter '+k+'.');return v;};
const round=x=>Math.round(x*100)/100;
const money=x=>'£'+(x/100).toFixed(2);
const lines=x=>String(x||'').split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
const csv=x=>lines(x).map(l=>l.split(',').map(v=>v.trim()));
const link=(label,url)=>({label,url});
const result=(headline,rows=[],links=[],warning='')=>({headline,rows,links,warning});
export function safeHttps(s){try{const u=new URL(String(s));return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}}
const manufacturerLinks={bosch:'https://www.bosch-home.co.uk/products/spare-parts',worcester:'https://www.worcester-bosch.co.uk/professional/products/boilers',miele:'https://www.miele.co.uk/',samsung:'https://www.samsung.com/uk/support/',beko:'https://www.beko.co.uk/support',hotpoint:'https://www.hotpoint.co.uk/service',whirlpool:'https://www.whirlpool.co.uk/service',makita:'https://www.makitauk.com/',dewalt:'https://www.dewalt.co.uk/support'};
export function labelCandidates(text){return lines(text).filter(s=>/[a-z]/i.test(s)&&/\d/.test(s)).slice(0,15);}
export function cleanPayload(id,raw){
 const cfg=innovationById[id];if(!cfg)throw Error('Unknown tool.');
 const d={};for(const field of cfg.fields){const v=String(raw?.[field.key]??'').slice(0,field.type==='multiline'?16000:1000);if(field.type==='select'&&v&&!field.options.includes(v))throw Error('Invalid '+field.label);d[field.key]=v;}
 if(raw?.jobId&&['relay','circle','live','stock','room','part','cover','supplier','van','instrument','finish'].includes(id)){if(!uuidLike(raw.jobId))throw Error('Invalid job reference.');d.jobId=raw.jobId;if(raw.jobSource==='urgent')d.jobSource='urgent';else d.jobSource='job';}
 for(const key of ['photo','secondPhoto']){if(raw?.[key]){const v=String(raw[key]);if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v)||v.length>700000)throw Error('Photo is not a supported size.');d[key]=v;}}
 return d;
}
function skuRows(raw,prices){const map=new Map();for(const row of csv(raw)){if(row.length!==(prices?3:2)||!row[0])throw Error('Each line must have the stated CSV columns.');const sku=row[0].toUpperCase();const quantity=num({q:row[1]},'q',0,100000);const p=prices?Math.round(num({p:row[2]},'p',0,100000)*100):0;let old=map.get(sku)||{qty:0,pence:0};old.qty+=quantity;old.pence+=Math.round(quantity*p);map.set(sku,old);}if(!map.size)throw Error('Enter at least one line.');if(map.size>300)throw Error('Use 300 or fewer SKUs.');return map;}
export function evaluate(id,d){
 switch(id){
 case 'part':{const brand=req(d,'brand'),model=req(d,'model');const site=manufacturerLinks[brand.toLowerCase()]||Object.entries(manufacturerLinks).find(([k])=>brand.toLowerCase().includes(k))?.[1];return result('Exact label: '+brand+' '+model,[['Part needed',d.part||'Not specified'],['Verified part reference',d.reference||'Not confirmed'],['Serial / revision',d.serial||'Not provided']],site?[link('Manufacturer support / parts',site)]:[],'Only use the manufacturer’s confirmed reference. A similar model or OCR guess is not compatibility evidence.');}
 case 'cover':{req(d,'room');req(d,'anchor');return result('Recorded reference position',[['Room',d.room],['Reference',d.anchor],['Position',num(d,'x',-10000,10000)+' cm horizontal · '+num(d,'y',-10000,10000)+' cm vertical'],['Photo',d.photo?'Attached':'Not attached'],['Observed',d.notes||'Not entered'] ],[],'Historical, user-recorded evidence only. Not a detector or clearance to drill.');}
 case 'room':{const shape=roomGeometry(d),walls=d.surface==='Walls',h=walls?num(d,'height',.01,20):0;const gross=walls?shape.perimeter*h:shape.area;const exclude=num(d,'openings',0,gross,true)||0;const net=gross-exclude;if(net<=0)throw Error('Excluded area must be less than measured area.');const coverage=num(d,'coverage',.001,1000),waste=num(d,'waste',0,100,true)||0,need=net*(1+waste/100),packs=Math.ceil(need/coverage-1e-10),price=num(d,'price',0,1e6,true);return result(packs+' packs estimated',[['Gross surface',round(gross)+' m²'],['Net surface',round(net)+' m²'],['With waste',round(need)+' m²'],['Purchased coverage',round(packs*coverage)+' m²'],['Materials estimate',price===null?'Price not entered':money(packs*Math.round(price*100))]],[],'Measured editable outline. Confirm every dimension, pack coverage, pattern and product before ordering.');}
 case 'fit':{const L=num(d,'length',.1,2000),W=num(d,'width',.1,2000),H=num(d,'height',.1,2000),dw=num(d,'door',.1,2000),dh=num(d,'doorHeight',.1,2000),a=num(d,'hallA',.1,2000,true),b=num(d,'hallB',.1,2000,true),m=num(d,'margin',0,100,true)||0;const short=Math.min(L,W)+2*m,long=Math.max(L,W)+2*m,door=dw-short,vertical=dh-H-2*m;let corner='Not measured';let pass=door>=0&&vertical>=0;if(a!==null&&b!==null){if(short>Math.min(a,b)){corner='Width blocks turn';pass=false;}else {const lim=Math.pow(Math.pow(Math.max(0,a-short),2/3)+Math.pow(Math.max(0,b-short),2/3),1.5);corner='Conservative straight-axis turn screening: '+round(lim-long)+' cm margin';if(lim<long)pass=false;}}return result(pass?'Preliminary opening check clear':'Possible obstruction',[['Door width clearance',round(door)+' cm'],['Height clearance',round(vertical)+' cm'],['Turn',corner]],[],'Not a 3D movement guarantee. Check handles, stairs, diagonal rotations, obstacles and safe lifting separately.');}
 case 'supplier':{const a=skuRows(d.order,true),b=skuRows(d.delivery,false),c=skuRows(d.invoice,true);const skus=new Set([...a.keys(),...b.keys(),...c.keys()]);let count=0,delta=0,undelivered=0;const rows=[];for(const k of skus){const o=a.get(k)||{qty:0,pence:0},r=b.get(k)||{qty:0,pence:0},i=c.get(k)||{qty:0,pence:0};const cost=i.pence-o.pence;delta+=cost;const missing=i.qty>r.qty&&i.qty>0?Math.round(i.pence*(i.qty-r.qty)/i.qty):0;undelivered+=missing;if(o.qty!==r.qty||i.qty!==r.qty||cost!==0){count++;rows.push([k,'Ordered '+o.qty+' · delivered '+r.qty+' · billed '+i.qty+' · invoice vs order '+money(cost)+' · billed not delivered '+money(missing)]);}}return result(count+' SKU discrepancies',[['Invoice minus order',money(delta)],['Billed but not recorded delivered (estimate)',money(undelivered)],...rows],[],'Enter unit prices on the same net/VAT basis. Verify partial deliveries and credits; no payment or ledger entry is made.');}
 case 'van':{const norm=x=>new Set(lines(x).map(v=>v.toUpperCase()));const a=norm(d.required),b=norm(d.packed);if(!a.size)throw Error('Enter required tool IDs.');const missing=[...a].filter(k=>!b.has(k));return result(missing.length?missing.length+' items not checked in':'Required IDs checked in',[['Checked in',a.size-missing.length+' / '+a.size],...missing.map(k=>['Missing',k])],[],'Presence is based on recorded check-ins, not GPS or equipment safety inspection.');}
 case 'recall':{const brand=req(d,'brand'),model=req(d,'model');return result(d.finding||'Not checked',[['Product',brand+' '+model],['Serial / batch',d.serial||'Unknown'],['Reviewed source',d.checked||'Not recorded']],[link('Search official UK alerts for this model','https://www.gov.uk/search/all?keywords='+encodeURIComponent(brand+' '+model+' product recall')),link('All official recalls','https://www.gov.uk/product-safety-alerts-reports-recalls')],'Manually confirm affected serial ranges and the official instructions. No match is not proof of safety.');}
 case 'weather':{req(d,'location');const min=num(d,'min',-60,60),max=num(d,'max',min,70),rain=num(d,'rain',0,100),hours=num(d,'hours',1,72);if(!Number.isInteger(hours))throw Error('Use whole hours.');const data=csv(d.forecast).map(row=>{if(row.length!==3||!/(Z|[+-]\d{2}:\d{2})$/.test(row[0]))throw Error('Each row needs an ISO timestamp with timezone, temperature and rain probability.');let at=new Date(row[0]).getTime();if(!Number.isFinite(at))throw Error('Invalid forecast time.');return {at,temp:num({v:row[1]},'v',-80,80),rain:num({v:row[2]},'v',0,100)}}).sort((a,b)=>a.at-b.at);if(!data.length||data.length>240||new Set(data.map(x=>x.at)).size!==data.length)throw Error('Enter 1–240 unique forecast hours.');const rows=[];let start=-1;const finish=end=>{if(start>=0&&end-start+1>=hours){const group=data.slice(start,end+1);rows.push(['Candidate window',new Date(group[0].at).toISOString()+' – '+new Date(group.at(-1).at+3600000).toISOString()+' · '+group.length+' h · '+Math.min(...group.map(x=>x.temp))+'–'+Math.max(...group.map(x=>x.temp))+' °C · max rain '+Math.max(...group.map(x=>x.rain))+'%']);}start=-1;};for(let i=0;i<data.length;i++){const v=data[i];if(i&&v.at-data[i-1].at!==3600000)finish(i-1);if(v.temp<min||v.temp>max||v.rain>rain){finish(i-1);continue;}if(start<0)start=i;}finish(data.length-1);return result(rows.length+' candidate windows',[['Forecast source',d.forecastSource||'User-entered forecast'],...rows],[link('Official weather forecast','https://weather.metoffice.gov.uk/')],'Forecast/manual input, not a guarantee or site safety approval.');}
 case 'instrument':{req(d,'device');req(d,'point');req(d,'unit');const vals=csv(d.readings).map(row=>{if(row.length!==2||!row[0])throw Error('Enter timestamp,value rows.');return num({v:row[1]},'v',-1e12,1e12)});if(!vals.length||vals.length>1000)throw Error('Enter 1–1000 real readings.');let sum=0,comp=0;for(const value of vals){const next=sum+value;comp+=Math.abs(sum)>=Math.abs(value)?(sum-next)+value:(value-next)+sum;sum=next;}const avg=(sum+comp)/vals.length;return result(vals.length+' recorded readings',[['Unit',d.unit],['Min / max',String(Math.min(...vals))+' / '+String(Math.max(...vals))],['Mean',Number(avg.toPrecision(12))],['Calibration',d.calibration||'Not recorded']],[],'Descriptive statistics only. No regulatory pass/fail or safety certification.');}
 case 'finish':{req(d,'product');if(d.previewMode==='Reference texture'&&!d.secondPhoto)throw Error('Choose a reference texture image.');if(!/^#[0-9A-Fa-f]{6}$/.test(d.colour||''))throw Error('Enter a six-digit hex colour, e.g. #D9D2C3.');const left=num(d,'left',0,100),top=num(d,'top',0,100),width=num(d,'width',1,100-left),height=num(d,'height',1,100-top),opacity=num(d,'opacity',0,100);return result('Finish selected',[['Product',d.product],['Colour',d.colour],['Region',width+'% × '+height+'%'],['Preview type',d.previewMode||'Colour tint'],['Opacity',opacity+'%']],[],'Illustrative rectangular tint only; confirm physical samples and material finish in real light.');}
 case 'relay':req(d,'job');req(d,'scope');req(d,'trade');return result('Specialist handover prepared',[['Job',d.job],['Specialist',d.trade],['Shared scope',d.scope]],[],'Share only authorised information. Separate quote and customer approval are required; no automatic reassignment.');
 case 'stock':{req(d,'merchant');req(d,'sku');const q=num(d,'quantity',1,100000);if(!Number.isInteger(q))throw Error('Enter a whole quantity.');const confirmed=['Confirmed reserved','Ready for collection','Collected'].includes(d.status);if(confirmed&&!String(d.reference||'').trim())throw Error('Enter an actual merchant confirmation reference.');const url=safeHttps(d.orderUrl);if(d.orderUrl&&!url)throw Error('Enter a valid HTTPS merchant link.');if(d.expires&&!Number.isFinite(Date.parse(d.expires)))throw Error('Enter a valid expiry date.');if(d.readyAt&&!Number.isFinite(Date.parse(d.readyAt)))throw Error('Enter a valid ready date.');if(d.readyAt&&d.expires&&Date.parse(d.readyAt)>Date.parse(d.expires))throw Error('The ready time cannot follow expiry.');return result(d.expires&&Date.parse(d.expires)<Date.now()&& !['Collected','Not checked'].includes(d.status)?'Recorded confirmation may have expired':d.status||'Not checked',[['Branch',d.merchant],['SKU / quantity',d.sku+' × '+q],['Reference',d.reference||'Not confirmed'],['Ready to collect',d.readyAt||'Not known'],['Reservation expiry',d.expires||'Not known']],url?[link('Open merchant page',url)]:[],'Confirmation is user-recorded from the merchant, not live stock or an automatic reservation.');}
 case 'circle':req(d,'job');req(d,'scope');return result('Project access prepared',[['Project',d.job],['Permission',d.permission||'View only'],['Scope',d.scope]],[],'Invitation shares this record only. Does not grant payment or legal authority.');
 case 'live':{req(d,'job');req(d,'scope');const url=safeHttps(d.meeting);if(d.meeting&&!url)throw Error('Enter a valid HTTPS meeting link.');return result('Consultation prepared',[['Issue',d.job],['Proposed time',d.when||'Not agreed'],['Next steps',d.next||'Not agreed']],url?[link('Open provided video link',url)]:[],'Uses an existing meeting link. No automatic video room or emergency service.');}
 case 'surplus':{req(d,'product');req(d,'area');let q=num(d,'quantity',1,100000),p=num(d,'price',0,1e6,true);if(!['Unopened','Unused intact'].includes(d.condition))throw Error('Only unused safe items can be offered.');return result('Surplus offer prepared',[['Product',d.product],['Quantity',String(q)],['Condition',d.condition],['Area',d.area],['Asking price',p===null?'Not specified':money(Math.round(p*100))]],[],'Only safe, unused materials; no hazardous, regulated or safety-critical items. No payment taken.');}
 default:throw Error('Unknown tool.');
 }
}
export function defaultPayload(id){const d={};const cfg=innovationById[id];for(const field of cfg?.fields||[])if(field.type==='select')d[field.key]=field.options[0];if(id==='cover')Object.assign(d,{overlay:'50',shiftX:'0',shiftY:'0',scale:'100'});if(id==='finish')Object.assign(d,{colour:'#D9D2C3',left:'10',top:'10',width:'80',height:'60',opacity:'45'});return d;}
export function recordTitle(id,d){return (d.job||d.product||d.material||[d.brand,d.model].filter(Boolean).join(' ')||d.room||d.merchant||d.device||innovationById[id]?.title||'Record').slice(0,120);}

export function materialDraft(id,d){
 evaluate(id,d);
 if(id==='room'){
  const name=req(d,'material'),shape=roomGeometry(d),gross=d.surface==='Walls'?shape.perimeter*num(d,'height',.01,20):shape.area;
  const qty=Math.ceil((gross-(num(d,'openings',0,gross,true)||0))*(1+(num(d,'waste',0,100,true)||0)/100)/num(d,'coverage',.001,1000)-1e-10),price=num(d,'price',0,1e6,true);
  return {name,qty,unit:'pack',unit_cost:price??0,merchant:'',done:false,price_known:price!==null,quantity_confirmed:false};
 }
 if(id==='part'){const ref=req(d,'reference');return {name:(d.brand+' '+ref+' '+(d.part||'')).slice(0,160),qty:1,unit:'each',unit_cost:0,merchant:'',done:false,price_known:false,quantity_confirmed:false};}
 if(id==='stock'){return {name:d.sku,qty:num(d,'quantity',1,100000),unit:'each',unit_cost:0,merchant:d.merchant,done:false,price_known:false,quantity_confirmed:false};}
 throw Error('This tool does not create materials.');
}

export function safeTagId(value){const t=String(value||'').trim();return /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/.test(t)&&!t.includes('://')?t.toUpperCase():null;}
export function appendTag(packed,value){const tag=safeTagId(value);if(!tag)throw Error('This QR does not contain a simple equipment ID. Enter an ID manually.');const tags=new Set(lines(packed).map(x=>x.toUpperCase()));tags.add(tag);return [...tags].join('\n');}
export function supplierOcrLines(text,target){
 if(!['order','delivery','invoice'].includes(target))return [];
 const price=target!=='delivery';return lines(text).flatMap(line=>{
  // Only explicit SKU + quantity + price columns. Never infer a missing SKU or amount.
  const m=line.match(price?/^([A-Z0-9][A-Z0-9_-]{2,30})[\s,]+(\d+(?:\.\d+)?)\s*[, ]+\s*£?(\d+(?:\.\d{1,2})?)$/i:/^([A-Z0-9][A-Z0-9_-]{2,30})[\s,]+(\d+(?:\.\d+)?)$/i);
  return m&&/[0-9]/.test(m[1])?[m.slice(1).join(',')]:[];
 }).slice(0,300);
}
export function readingCandidates(text){return lines(text).flatMap(l=>{const m=l.match(/^\s*(-?\d{1,10}(?:[.,]\d{1,6})?)\s*([a-zA-ZµΩ%°]{0,8})\s*$/);return m?[{value:m[1].replace(',','.'),unit:m[2]||''}]:[];}).slice(0,15);}
export function appendReading(readings,when,value){if(!String(when||'').trim()||String(when).includes(',')||/[\r\n]/.test(when))throw Error('Enter the actual reading timestamp before adding the observed value.');num({v:value},'v',-1e12,1e12);return [...lines(readings),String(when).trim()+','+value].join('\n');}
export const measurementFields={room:[['length','Room length'],['width','Room width'],['height','Wall height']],fit:[['length','Object length'],['width','Object width'],['height','Object height'],['door','Doorway width'],['doorHeight','Doorway height'],['hallA','First corridor'],['hallB','Second corridor']],cover:[['x','Horizontal reference distance'],['y','Vertical reference distance']]};
export function measurementValue(kind,mm){if(!Number.isFinite(mm)||mm<=0)throw Error('Invalid saved measurement.');return String(Math.round(mm/(kind==='room'?1000:10)*1000)/1000);}

// Bounded configuration-space search for an upright rectangular object in a measured L-turn.
// Finds a sampled path only; unmodelled obstacles, stairs, height or tilting are not covered.
export function simulateTurn(d){
 const a=num(d,'hallA',1,2000),b=num(d,'hallB',1,2000),margin=num(d,'margin',0,100,true)||0;
 const L=Math.max(num(d,'length',1,2000),num(d,'width',1,2000))+2*margin,W=Math.min(num(d,'length',1,2000),num(d,'width',1,2000))+2*margin;
 if(W>Math.min(a,b))return {status:'blocked',reason:'Object width exceeds at least one corridor.',path:[],a,b,L,W};
 const step=Math.max(2,Math.min(12,Math.max(a,b,L)/55)),angleStep=Math.PI/12;
 // Corridor is union of horizontal y=0..a, x<=b and vertical x=0..b, y<=a.
 const inside=(x,y,theta,padding=0)=>{
  const cos=Math.cos(theta),sin=Math.sin(theta),l=L/2+padding,w=W/2+padding;const p=[[-l,-w],[l,-w],[l,w],[-l,w]].map(([dx,dy])=>[x+dx*cos-dy*sin,y+dx*sin+dy*cos]);
  if(p.some(([px,py])=>px>b+1e-8||py>a+1e-8||(px<-1e-8&&py<-1e-8)))return false;
  // Check each straight edge against the forbidden inside quadrant. Four corners alone are insufficient.
  for(let i=0;i<4;i++){const [x1,y1]=p[i],[x2,y2]=p[(i+1)%4],dx=x2-x1,dy=y2-y1;let lo=0,hi=1;
   for(const [v,dv] of [[x1,dx],[y1,dy]]){if(Math.abs(dv)<1e-10){if(v>=-1e-8){lo=2;break;}}else if(dv>0){hi=Math.min(hi,(-1e-8-v)/dv);}else lo=Math.max(lo,(-1e-8-v)/dv);}
   if(lo+1e-9<hi&&hi>0&&lo<1)return false;
  }return true;
 };
 const minX=-L-2*step,minY=-L-2*step;
 const nx=Math.ceil((b-minX)/step)+1,ny=Math.ceil((a-minY)/step)+1,grid=(x,y)=>[Math.round((x-minX)/step),Math.round((y-minY)/step)];
 const [sx,sy]=grid(-L/2-step,a/2),[gx,gy]=grid(b/2,-L/2-step);
 const xy=(ix,iy)=>[minX+ix*step,minY+iy*step],key=(i,j,k)=>(i*ny+j)*12+k;
 const start=[sx,sy,0],target=[gx,gy,6],startP=xy(sx,sy);
 if(!inside(...startP,0))return {status:'uncertain',reason:'The starting position is too tight for the sampling grid; measure with a larger margin or use finer manual dimensions.',path:[],a,b,L,W};
 const radius=Math.hypot(L/2,W/2);
 const queue=[start],seen=new Map([[key(...start),null]]);let end=null,expanded=0;
 const moves=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
 for(let head=0;head<queue.length&&expanded<50000;head++){const cur=queue[head];expanded++;const [i,j,k]=cur,[x,y]=xy(i,j);if(Math.abs(i-target[0])<=1&&j<=target[1]&&k===target[2]){end=cur;break;}
  for(const [di,dj,dk] of moves){const ni=i+di,nj=j+dj,nk=(k+dk+12)%12;if(ni<0||ni>=nx||nj<0||nj>=ny)continue;const nkkey=key(ni,nj,nk);if(seen.has(nkkey))continue;const [xx,yy]=xy(ni,nj);
   if(!inside(xx,yy,nk*angleStep))continue;const motion=Math.hypot(xx-x,yy-y)+radius*Math.abs(dk*angleStep),segments=Math.min(24,Math.max(4,Math.ceil(motion/2))),pad=motion/(2*segments)+.03;
   let valid=true;for(let z=0;z<=segments;z++){const t=z/segments;if(!inside(x+(xx-x)*t,y+(yy-y)*t,(k+dk*t)*angleStep,pad)){valid=false;break;}}
   if(valid){seen.set(nkkey,key(i,j,k));queue.push([ni,nj,nk]);}
  }
 }
 if(!end)return {status:'uncertain',reason:'No valid sampled turn found. This does not prove the item cannot pass.',path:[],a,b,L,W,expanded};
 const points=[];let index=key(...end);while(index!=null){const k=index%12,j=Math.floor(index/12)%ny,i=Math.floor(index/12/ny);const [x,y]=xy(i,j);points.push({x:round(x),y:round(y),angle:k*15});index=seen.get(index);}
 points.reverse();
 // Certify the displayed sampled route conservatively. Between nearest samples, any point of
 // the rectangle can move by no more than translation + radius*angle. Expand the rectangle
 // by half that interval bound, so a too-tight interpolation is withheld instead of claimed clear.
 for(let i=0;i<points.length;i++){const p=points[i],q=points[i+1];if(!q){if(!inside(p.x,p.y,p.angle*Math.PI/180,.02))return {status:'uncertain',reason:'Final clearance is too tight to verify. Check on site.',path:[],a,b,L,W,expanded};break;}
  let degrees=q.angle-p.angle;if(degrees>90)degrees-=180;if(degrees<-90)degrees+=180;const radians=degrees*Math.PI/180,motion=Math.hypot(q.x-p.x,q.y-p.y)+radius*Math.abs(radians),samples=Math.min(256,Math.max(16,Math.ceil(motion/.5))),pad=motion/(2*samples)+.02;
  for(let j=0;j<=samples;j++){const t=j/samples;if(!inside(p.x+(q.x-p.x)*t,p.y+(q.y-p.y)*t,p.angle*Math.PI/180+radians*t,pad))return {status:'uncertain',reason:'A candidate route was found, but a tight intermediate clearance could not be verified. Check on site.',path:[],a,b,L,W,expanded};}}
 return {status:'found',reason:'A conservatively verified sampled upright route was found with the chosen clearance. Confirm on site.',path:points,a,b,L,W,expanded,step:round(step)};
}

export function roomGeometry(d){
 if(!String(d.polygon||'').trim()){
  const l=num(d,'length',.01,100),w=num(d,'width',.01,100);return {area:l*w,perimeter:2*(l+w),points:[[0,0],[l,0],[l,w],[0,w]]};
 }
 const points=csv(d.polygon).map(row=>{if(row.length!==2)throw Error('Enter x,y coordinates in metres.');return [num({v:row[0]},'v',-100,100),num({v:row[1]},'v',-100,100)];});
 if(points.length<3||points.length>24)throw Error('Use 3–24 corners, without repeating the starting point.');
 if(new Set(points.map(p=>p.join(','))).size!==points.length)throw Error('Duplicate floor corners.');
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const on=(a,b,c)=>Math.min(a[0],b[0])-1e-9<=c[0]&&c[0]<=Math.max(a[0],b[0])+1e-9&&Math.min(a[1],b[1])-1e-9<=c[1]&&c[1]<=Math.max(a[1],b[1])+1e-9;
 const intersects=(a,b,c,d)=>{const c1=cross(a,b,c),c2=cross(a,b,d),c3=cross(c,d,a),c4=cross(c,d,b);return (c1*c2<0&&c3*c4<0)||Math.abs(c1)<1e-9&&on(a,b,c)||Math.abs(c2)<1e-9&&on(a,b,d)||Math.abs(c3)<1e-9&&on(c,d,a)||Math.abs(c4)<1e-9&&on(c,d,b);};
 let twice=0,perimeter=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];twice+=a[0]*b[1]-b[0]*a[1];perimeter+=Math.hypot(a[0]-b[0],a[1]-b[1]);for(let j=i+2;j<points.length;j++){if(i===0&&j===points.length-1)continue;if(intersects(a,b,points[j],points[(j+1)%points.length]))throw Error('Floor outline crosses itself. Enter corners in boundary order.');}}
 const area=Math.abs(twice)/2;if(area<.0001||area>10000)throw Error('Check floor outline area.');return {area,perimeter,points};
}
