// Shared job artwork catalogue. Photo IDs reference licensed Pexels stock photos.
// These are illustrative, never customer-uploaded photos. Keep in sync with the other client.
const catalog = {
 tap:3787025, pipe:16509869, toilet:12329141, shower:4194866, heating:12036091,
 lock:7641991, door:830899, keys:333837, electrical:257736, wiring:3615731,
 roof:11255232, roofer:9431615, carpentry:6790937, wood:5974236, paint:994164,
 decorating:5798972, fence:8967390, garden:16265609, patio:36866669,
 masonry:7078629, building:5291411, appliance:5591463, cooling:16592625,
 cleaning:4440540, general:7540625, bathroom:6987729
};
const rules = [
 ['lock', /\b(locksmith|lockout|locked out|jammed lock|lock jammed|door lock|broken lock|cylinder lock|mortice|deadbolt)\b/i],
 ['keys', /\b(lost keys?|key cutting|snapped key|broken key)\b/i],
 ['toilet', /\b(toilet|cistern|wc|flush valve|ballcock)\b/i],
 ['tap', /\b(tap|taps|faucet|mixer|dripping tap)\b/i],
 ['shower', /\b(shower|showerhead|shower head)\b/i],
 ['heating', /\b(boiler|radiator|central heating|heating|gas engineer|gas safe|hot water|thermostat)\b/i],
 ['cooling', /\b(air conditioning|air conditioner|hvac|heat pump|ventilation|extractor fan)\b/i],
 ['appliance', /\b(washing machine|dishwasher|tumble dryer|appliance|oven|fridge|freezer)\b/i],
 ['pipe', /\b(pipe|pipes|pipework|plumbing|under sink|blocked sink|blocked drain|drainage|drain|water leak|stopcock)\b/i],
 ['electrical', /\b(fuse box|consumer unit|circuit breaker|socket|power cut|electrical panel|switchboard|tripping)\b/i],
 ['wiring', /\b(wiring|rewire|light fitting|lighting|electrical|electrician|switch|ceiling light|ev charger)\b/i],
 ['roof', /\b(roof tile|roof tiles|roof leak|gutter|guttering|chimney|fascia|soffit|flat roof)\b/i],
 ['roofer', /\b(roof|roofing|roofer)\b/i],
 ['fence', /\b(fence|fencing|gate|fence panel)\b/i],
 ['patio', /\b(patio|paving|driveway|decking|slabs)\b/i],
 ['garden', /\b(lawn|hedge|grass|garden|gardener|landscap|landscaping|tree|pruning|turf)\b/i],
 ['paint', /\b(paint|painting|painter|paintwork|wallpaper|decorator|decorating)\b/i],
 ['decorating', /\b(plaster|plastering|skim|render|drywall|ceiling repair)\b/i],
 ['masonry', /\b(brick|brickwork|bricklayer|repoint|pointing|masonry|stone wall)\b/i],
 ['cleaning', /\b(cleaning|cleaner|window clean|glazing|glazier|window repair|glass)\b/i],
 ['door', /\b(door|hinge|handle|doorframe|door frame)\b/i],
 ['wood', /\b(flooring|floorboard|laminate|wood|timber|skirting|woodwork)\b/i],
 ['carpentry', /\b(carpenter|carpentry|joiner|joinery|cabinet|cupboard|shelving|kitchen fitting)\b/i],
 ['bathroom', /\b(bathroom|bath|tiling|tiler|tiles)\b/i],
 ['building', /\b(builder|building|construction|extension|renovation|structural|groundwork|concrete|scaffold|demolition)\b/i],
] as const;
const tradeRules = [
 ['pipe',/plumb|drain/i],['lock',/locksmith|security/i],['electrical',/electric/i],
 ['heating',/gas|heat/i],['cooling',/air condition|hvac|ventilation/i],['roofer',/roof/i],
 ['carpentry',/carpent|joiner|joinery|kitchen fitter/i],['paint',/paint|decor/i],
 ['decorating',/plaster|render/i],['garden',/garden|landscap|tree surgeon/i],['fence',/fenc/i],
 ['patio',/pav|driveway/i],['masonry',/brick|mason/i],['building',/build|construct|groundwork/i],
 ['bathroom',/bathroom|tiler|tiling/i],['cleaning',/clean|glaz|window/i],['appliance',/appliance/i],
] as const;
export function jobArtwork(trade : unknown, title : unknown, description : unknown) {
 const text = String(title || '');
 const detail = String(description || '');
 const match = rules.find(([,pattern])=>pattern.test(text))
   || rules.find(([,pattern])=>pattern.test(detail))
   || tradeRules.find(([,pattern])=>pattern.test(String(trade || '')));
 const key = match ? match[0] : 'general';
 const id = catalog[key];
 return {key,id,source:'https://www.pexels.com/photo/'+id+'/',uri:'https://images.pexels.com/photos/'+id+'/pexels-photo-'+id+'.jpeg?auto=compress&cs=tinysrgb&w=480'};
}
