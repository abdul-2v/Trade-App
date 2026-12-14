// Shared merchant relevance policy (mobile and web). No blanket all-trades assignment.
// A retailer can serve several professions, but only documented product families qualify.
const construction=['Builder','Carpenter','Joiner','Handyman','Bricklayer','Plasterer','Groundworker','Landscaper','Roofer','Tiler','Flooring Fitter'];
const generalTools=['Plumber','Electrician','Builder','Heating','Locksmith','Carpenter','Roofer','Gas Engineer','Handyman','Painter & Decorator','Plasterer','Tiler','Bricklayer','Landscaper','Groundworker','Glazier','Flooring Fitter','Drainage Engineer','HVAC Engineer','Joiner'];
const hardware=['Builder','Carpenter','Joiner','Handyman','Painter & Decorator','Locksmith'];
const diy=['Plumber','Electrician','Builder','Carpenter','Joiner','Handyman','Painter & Decorator','Plasterer','Tiler','Bricklayer','Landscaper','Flooring Fitter'];
const plumbing=['Plumber','Heating','Gas Engineer'];
const rules=[
 [ /halfords|euro car parts|gsf car parts|motor parts direct|napa auto parts|parkers.*parts people|kwik[ -]?fit|ats euromaster|protyre|national tyres|eden tyres|motor factors|motor spares|car spares|auto parts|car parts|vehicle parts|car breakers|vehicle dismantlers|car repair|auto repair|mot cent(?:re|er)/i,['car_parts','tyres','car_repair','car_accessories','vehicle_inspection','auto_parts','vehicle_parts'],['Mechanic']],
 [ /welding supplies|welding equipment|welding superstore|weld uk|welders warehouse|industrial gases|boc gases|air products|air liquide|weldability|welding consumables/i,['welding_supplies','welding_equipment','industrial_gases'],['Welder','Engineer']],
 [ /bearing supplies|bearing services|bearing centre|bearing king|brammer|rubix|rs components|engineering supplies|engineering tools|machine tools|hydraulic supplies|hydraulics|pneumatic supplies|pirtek|steel stockholder|metal supplies|metal stockholder|metal supermarket|metal supermarket[s]?|steel supplies/i,['engineering_supplies','industrial_supplies','bearings','hydraulics','pneumatics','metal_supplies','metal_stockholder','machine_tools'],['Engineer','Welder']],
 [ /appliance spares|appliance parts|appliance repair|domestic appliance repairs|domestic appliance spares|white goods spares|white goods repair|espares|buyspares|partmaster|masterpart/i,['appliance_parts','appliance_repair','white_goods_repair'],['Appliance Repair']],
 [ /refrigeration supplies|refrigeration parts|air conditioning supplies|air conditioning wholesal|ventilation supplies|ventilation merchant|hvac supplies|hvac wholesal|hrp refrigeration|beijer ref|a[ -]?gas|climate centre|climate center|pumps and ventilation/i,['hvac','refrigeration','air_conditioning','ventilation','hvac_supplies'],['HVAC Engineer','Engineer']],
 [ /drainage supplies|drainage merchant|drainage centre|drainage superstore|civils and drainage|civils & drainage|drainage materials|underground drainage|burdens|pipe and drainage|pipe & drainage|drainage pipe/i,['drainage','drainage_supplies','civils','civil_engineering_supplies'],['Drainage Engineer','Groundworker','Plumber','Builder']],
 [ /boiler spares|boiler parts|heating spares|heating parts|heating merchant|heating supplies|gas spares|gas supplies|gas fittings|heating centre|heating center|heating controls|plumbase spares/i,['heating','heating_supplies','boiler_parts','boiler_spares','gas_supplies'],plumbing],
 [ /city plumbing|wolseley|plumbase|plumbing trade|plumbing supplies|plumb cent(?:re|er)|graham plumbers|james hargreaves|pts plumbing|\bpts\b|uk plumbing supplies|williams trade supplies|\bhps\b|pochin|plumbworld|plumbing merchant|plumbers merchant|plumbing and heating|plumbing & heating/i,['plumbing','plumbing_supplies','plumbing_merchant'],plumbing],
 [ /\bcef\b|city electrical factors|yesss|rexel|edmundson|denmans|electrical wholesale|electrical supplies|electric cent(?:re|er)|tlc electrical|electrical distributor|electrical merchant|newey|wilts electrical|qvs electrical|bew electrical/i,['electrical','electrical_wholesaler','electrical_wholesale','electrical_supplies','lighting'],['Electrician']],
 [ /ironmong|lock supplies|lock cent(?:re|er)|locksmith supplies|security hardware|door hardware|lock wholesal|lock merchant|locksmith|locks and keys|locks & keys|key cutting|keycutting|aldridge security|duffells/i,['ironmonger','locksmith','security_hardware','locks','key_cutting'],['Locksmith','Carpenter','Joiner']],
 [ /sig roofing|roofing supplies|roofing merchant|roofing cent(?:re|er)|roofing depot|burton roofing|roofbase|magma roofing|roofing materials|roofing superstore|roof tiles|roofline supplies/i,['roofing','roofing_supplies','roofing_merchant'],['Roofer','Builder']],
 [ /plastering supplies|plaster supplies|drylining supplies|drywall supplies|dry lining|drylining|ceilings and partitions|ceilings & partitions|siniat|british gypsum|ccf\b|insulation and drylining/i,['plastering_supplies','plaster','drylining','drywall','insulation_supplies'],['Plasterer','Builder']],
 [ /brick merchant|brick supplies|brick centre|brick center|brick library|brick and block|bricks and blocks|brick express|brick specialist|brickworks|brickability|brick hunter/i,['brick','bricks','brick_supplies','brick_merchant'],['Bricklayer','Builder']],
 [ /tile giant|topps tiles|tile mountain|tile choice|tile shop|tile showroom|tile supplies|tile centre|tile center|tile merchant|ceramic tiles|porcelain tiles|emc tiles|ctd tiles/i,['tiles','tile_supplies','ceramic_tiles'],['Tiler','Builder']],
 [ /flooring supplies|flooring trade|flooring merchant|flooring centre|flooring center|flooring superstore|flooring distributor|flooring wholesal|carpet and flooring|carpet & flooring|flooring accessories|headlam|tradechoice carpet|flooring megastore/i,['flooring','flooring_supplies','carpet'],['Flooring Fitter','Carpenter','Joiner']],
 [ /brewers|dulux decorator|johnstone.?s decorating|crown decorating|paintwell|decorating centre|decorating center|decorating supplies|paint supplies|paint merchant|paint shop|craftmaster paints|trade paint|paint distributor/i,['paint','paint_supplies','decorating_supplies'],['Painter & Decorator','Handyman']],
 [ /glass merchant|glass supplies|glass centre|glass center|glass and glazing|glass & glazing|glazing supplies|glaziers|glass cutting|glass processing|glass works|glassworks|sealed units|double glazing supplies|window supplies|window manufacturer|window trade centre/i,['glaziery','glass','glass_supplies','windows','glazing','glazier'],['Glazier','Carpenter','Joiner','Builder']],
 [ /howdens|benchmarx|timber merchant|timber centre|timber center|timber yard|wood supplier|joinery supplies|timber supplies|timber and plywood|wood yard|wood merchant|alsford|kj howells|chandlers timber|joinery manufacturer|sheet materials/i,['timber','timber_supplies','joinery','wood','doors'],['Carpenter','Joiner','Builder']],
 [ /landscape supplies|landscaping supplies|garden supplies|garden centre|garden center|paving supplies|paving centre|paving center|fencing supplies|fencing merchant|turf supplies|turf supplier|topsoil|garden machinery|landscape merchant/i,['garden_centre','landscaping_supplies','landscape_supplies','paving','fencing','garden_machinery','turf'],['Landscaper','Groundworker','Builder']],
 [ /sand and gravel|sand & gravel|aggregate supplies|aggregates|quarry|ready.mix concrete|concrete supplies|concrete merchant|civils merchant|groundworks supplies|plant hire|digger hire|excavator hire/i,['aggregates','aggregate_supplies','quarry','concrete','groundworks_supplies','plant_hire'],['Groundworker','Bricklayer','Builder','Landscaper']],
 [ /travis perkins|jewson|selco|\bmkm\b|huws gray|huws grey|buildbase|builders.? merchant|building supplies|building materials|bradfords|eh smith|jt atkinson|j t atkinson|lbs builders/i,['building_materials','builders_merchant','building_supplies','construction','construction_supplies'],construction],
 [ /bathroom showroom|bathroom supplies|bathroom merchant|bathrooms/i,['bathroom_furnishing'],['Plumber','Tiler']],
];
const toolNames=/screwfix|toolstation/i;
const diyNames=/b\s*&\s*q|wickes|homebase|tradepoint|trade point|home hardware/i;
const hardwareNames=/hardware|fixings and fasteners|fixings & fasteners|tool supplies|tool hire|hire station|speedy hire|hss hire|power tools/i;
const toolsTags=['hardware','power_tools','tool','tools','tool_hire','fixings','fasteners'];
const norm=v=>String(v||'').toLowerCase().trim().replace(/[\s-]+/g,'_');
function result(trades,general=false){return {trades:[...new Set(trades)],general};}
export function classifyMerchant(tags){
 const name=[tags.name,tags.brand,tags.operator].filter(Boolean).join(' ');
 const shop=norm(tags.shop);
 const tagValues=[shop,tags.trade,tags.wholesale,tags['shop:trade'],tags.craft,tags.amenity].map(norm).filter(Boolean);
 if(!name||tags.highway||tags.public_transport||tags.railway||tags['disused:shop']||tags['disused:craft']||['vacant','closed','disused','abandoned'].includes(shop)||['disused','abandoned','closed'].some(k=>tags[k]==='yes'))return null;
 const automotive=tagValues.some(x=>rules[0][1].includes(x));
 if(!shop&&!tags.trade&&!tags.wholesale&&!automotive&&!['retail','warehouse','commercial','industrial','garage'].includes(tags.building||''))return null;
 // Known retailers win over broad tags such as hardware/doityourself.
 for(const [pattern,types,trades] of rules)if(pattern.test(name)||tagValues.some(x=>types.includes(x)))return result(trades);
 if(toolNames.test(name))return result(generalTools,true);
 if(diyNames.test(name)||shop==='doityourself')return result(diy,true);
 if(hardwareNames.test(name)||tagValues.some(x=>toolsTags.includes(x)))return result(hardware,true);
 // Unknown trade/wholesale outlets are NOT presumed to supply every profession.
 return null;
}
export function merchantMatches(trades,general,filter,primary,secondary=[]){
 if(filter==='all'||filter==='saved')return true;
 if(filter==='general')return general;
 if(filter==='specialist')return !general;
 const requested=filter==='mine'?[primary,...secondary]:[filter];
 const selected=requested.filter(x=>x&&x!=='Other'&&x!=='Multi-trade');
 if(!Array.isArray(trades))return false;
 if(selected.length)return selected.some(t=>trades.includes(t)&&!(general&&['Mechanic','Engineer','Welder','Appliance Repair'].includes(t)));
 // An unqualified multi-trade profile uses the common building maintenance trades,
 // never automotive or unrelated industrial suppliers. Other needs a chosen trade.
 return requested.includes('Multi-trade')&&trades.some(t=>construction.includes(t)||['Plumber','Electrician','Heating','Locksmith','Painter & Decorator'].includes(t));
}
export const merchantShopTypes=[...new Set(['trade','wholesale','doityourself',...toolsTags,...rules.flatMap(r=>r[1])])];
export const merchantBrandPattern=[...rules.map(r=>r[0].source),toolNames.source,diyNames.source,hardwareNames.source].join('|').replace(/\\b/g,'').replace(/\(\?:/g,'(');
// Older web snapshots only stored broad classifications: reclassify by name when
// evidence is available; never use an old general label as proof of trade relevance.
export function refreshLegacyMerchant(item){
 const classified=classifyMerchant({name:item.name,shop:'trade'});
 if(classified)return {...item,trade:classified.trades,kind:classified.general?'General supplies':'Trade specialist'};
 return {...item,trade:[]};
}
