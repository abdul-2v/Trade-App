import assert from 'node:assert/strict';
import {merchantFields,merchantPhone,merchantEmail,safeMerchantWebsite,merchantCategories,merchantDelivery,merchantOsmId} from '../lib/merchantProfile.mjs';
const data=merchantFields({'contact:phone':'+44 116 123 4567','contact:email':'branch@example.com','contact:website':'https://example.com/branch',opening_hours:'Mo-Fr 08:00-17:00',description:'Local supplies',delivery:'yes'});
assert.equal(data.phone,'+44 116 123 4567');
assert.equal(data.email,'branch@example.com');
assert.equal(data.openingHours,'Mo-Fr 08:00-17:00');
assert.equal(data.delivery,'yes');
assert.equal(merchantPhone(data.phone).href,'tel:+441161234567');
assert.equal(merchantPhone('tel:123;evil'),null);
assert.equal(merchantEmail('branch@example.com?subject=bad'),'');
assert.equal(safeMerchantWebsite('javascript:alert(1)'),'');
assert.equal(safeMerchantWebsite('https://user:pass@example.com'),'');
assert.equal(merchantFields({}).delivery,undefined);
assert.equal(merchantDelivery(undefined),'Delivery availability not published');
assert.ok(merchantCategories(['Mechanic'],false).includes('Vehicle parts & services'));
assert.ok(!merchantCategories(['Mechanic'],false).includes('Plumbing supplies'));
assert.equal(merchantOsmId('way/123'),'osm-way-123');
assert.equal(merchantOsmId('osm-node-456'),'osm-node-456');
assert.equal(merchantOsmId('leicester-mkm'),'');
console.log('Merchant contact fields, safe actions, categories and bookmark IDs passed.');

/* Regression: both list and merchant content must have nonzero, bounded
 * native layout dimensions. Do not rely on implicit absolute-fill flex
 * constraints: they produced a blank merchant sheet in Expo Go on iOS. */
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../TradeSuppliersMap.tsx',import.meta.url),'utf8');
assert.match(source,/S\.sharedDetailLayer,\{height:bodyHeight,opacity:detailOpacity\}/);
assert.match(source,/selected=\{selected\} height=\{bodyHeight\}/);
assert.match(source,/P\.surface,\{height\}/);
assert.match(source,/sharedTitleGesture.*\.\.\.dragHandlers/);
assert.match(source,/sharedHeaderLayer.*height:headerHeight/);
assert.match(source,/sharedMerchantHeader.*height:headerHeight/);
assert.doesNotMatch(source,/StyleSheet\.absoluteFillObject/);
const geometry=source.slice(source.indexOf('  const sheetTop='),source.indexOf('  const offset='));
const sizes=new Function('rootHeight','listHeight',geometry+'return {sheetTop,sheetHeight,grabHeight,headerHeight,bodyHeight,listOffset};');
for(const root of [460,520,640,700,780]){
  const m=sizes(root,116);
  assert.ok(m.bodyHeight>300);
  assert.equal(m.sheetTop+m.sheetHeight,root);
  assert.equal(m.sheetTop+m.listOffset,root-116);
  assert.equal(m.grabHeight+m.headerHeight+m.bodyHeight,m.sheetHeight);
}
const handlerCode=source.slice(source.indexOf('  const point='),source.indexOf('  const dragHandlers=')).replaceAll(':GestureResponderEvent','').replace(': {x:number;y:number}','').replace(':{x:number;y:number}','').replace(',onTap?:()=>void',',onTap');
const makeGesture=new Function('selected','nearbyExpanded',`
  const currentOffset={current:selected?0:520},closing={current:false},drag={current:null};
  const listOnly=false,sheetHeight=636,expandedSheetHeight=340,compactSheetHeight=116,listOffset=520;
  let closed=false;
  const offset={stopAnimation(){},setValue(v){currentOffset.current=v;}};
  const setListDragging=()=>{},setNearbyExpanded=()=>{};
  const animateTo=v=>{currentOffset.current=v;};
  const collapseMerchant=()=>{closed=true;animateTo(listOffset);};
  ${handlerCode}
  return {startDrag,moveDrag,endDrag,position:()=>currentOffset.current,closed:()=>closed};
`);
const gesturePoint=y=>({nativeEvent:{pageX:100,pageY:y}});
let g=makeGesture(true,false);
g.startDrag(gesturePoint(100));g.moveDrag(gesturePoint(140));assert.equal(g.position(),40);
g.moveDrag(gesturePoint(260));assert.equal(g.position(),160);
g.endDrag(gesturePoint(260));assert.equal(g.position(),520);assert.equal(g.closed(),true);
g=makeGesture(true,false);
g.startDrag(gesturePoint(100));g.moveDrag(gesturePoint(110));g.endDrag(gesturePoint(110));
assert.equal(g.position(),0);assert.equal(g.closed(),false);
console.log('Merchant sheet explicit layout and drag regression checks passed.');

// Top-of-content gesture arbitration: leave native scrolling and taps alone,
// hand off a downward pull at the top to the already-tested sheet gesture.
const decisionCode=source.slice(source.indexOf('function merchantBodyPullDecision('),source.indexOf('\nfunction SelectedSupplierDetails('))
 .replace(':BodyPullTouch','').replace(':BodyPullPoint','').replace(':number','');
const decide=new Function(decisionCode+'return merchantBodyPullDecision;')();
const touch=(y,atTop=true)=>({anchor:{x:100,y},atTop,active:false,lastMoveY:null,lastMoveX:null});
let body=touch(100);
assert.equal(decide(body,{x:100,y:103},0),'scroll'); // tap / minimal jitter
assert.equal(decide(body,{x:125,y:108},0),'scroll'); // horizontal gesture
assert.equal(decide(body,{x:101,y:134},0),'begin');  // pull from top
body.active=true;
assert.equal(decide(body,{x:100,y:117},0),'sheet'); // direction reversal remains one sheet gesture
body=touch(250);
assert.equal(decide(body,{x:100,y:220},0),'scroll'); // upward swipe scrolls content
body=touch(100,false);
assert.equal(decide(body,{x:100,y:145},80),'scroll'); // scrolled content moves normally
assert.equal(decide(body,{x:100,y:200},0),'scroll');  // reaching top rebases without jumping
assert.equal(body.anchor.y,200);
assert.equal(decide(body,{x:100,y:225},0),'begin'); // remaining pull moves the sheet
assert.match(source,/onMoveShouldSetResponderCapture=\{trackBodyPull\}/);
assert.match(source,/onTouchMove=\{trackBodyPull\}/);
assert.match(source,/bodyScrollY\.current=Math\.max\(0,e\.nativeEvent\.contentOffset\.y\)/);
assert.match(source,/bodyDrag=\{\{point,start:startDragAt,move:moveDrag,end:endDrag,cancel:cancelDrag\}\}/);
console.log('Merchant content pull handoff, scrolling direction and top boundary passed.');

import {createMerchantResearch,mergeMerchantMissing} from '../lib/merchantResearch.mjs';
const researchedData=JSON.parse(readFileSync(new URL('../data/merchant-research.json',import.meta.url),'utf8'));
const enrich=createMerchantResearch(researchedData);
const cran=enrich({id:'node/7478453645',name:'Cranbrook DIY',address:'39 High Street, Cranbrook, TN17 3EE'});
assert.equal(cran.phone,'01580 712076');assert.equal(cran.email,'cranbrookdiyltd@live.co.uk');assert.ok(cran.researchedProducts.includes('Glass cutting'));
const redhill=enrich({id:'osm-node-9460690667',name:'B&Q',address:'Redhill RH1 6QL',phone:'01737 789849'});
assert.equal(redhill.phone,'01737 763569');assert.equal(redhill.productScope,'mixed');assert.ok(redhill.researchedProducts.includes('Paint mixing'));
const otherBQ=enrich({id:'way/123',name:'B&Q',address:'Bristol BS1 1AA'});
assert.equal(otherBQ.phone,undefined);assert.equal(otherBQ.openingHours,undefined);assert.equal(otherBQ.websiteScope,'Brand website');assert.equal(otherBQ.deliveryScope,'brand');
assert.equal(enrich({id:'node/9460690667',name:'B&Q',address:'Wrong branch BS1 1AA'}).phone,undefined);
assert.equal(enrich({id:'node/7478453645',name:'Different Store',address:'TN17 3EE'}).email,undefined);
assert.equal(enrich({id:'way/1',name:'Screwfix independent repair'}).brandSource,undefined);
const saved=enrich({id:'leicester-travis-ravensbridge',name:'Travis Perkins Ravensbridge',address:'Leicester LE4 0BX'});
assert.equal(saved.email,'leicsraven@travisperkins.co.uk');assert.equal(saved.delivery,'yes');
assert.equal(mergeMerchantMissing({id:'way/123',name:'Fixture',phone:'0116 1234567',openingHours:undefined},{id:'way/123',name:'Fixture',phone:'0123 1234567',openingHours:'09:00–17:00'}).openingHours,'09:00–17:00');
assert.equal(mergeMerchantMissing({id:'way/123',name:'Fixture',phone:'0116 1234567'},{id:'way/123',name:'Fixture',phone:'0123 1234567'}).phone,'0116 1234567');
const ids=new Set();
for(const b of researchedData.branches){assert.ok(safeMerchantWebsite(b.source));for(const id of b.ids){assert.ok(!ids.has(id));ids.add(id);}}
for(const b of Object.values(researchedData.brands)){assert.ok(safeMerchantWebsite(b.source));if(b.website)assert.ok(safeMerchantWebsite(b.website));else assert.ok(b.statusNotice || (b.description && b.products?.length));}
console.log('Sourced merchant branch and brand enrichment, scope guards and missing-field merge passed.');
assert.equal(safeMerchantWebsite('www.example.com/branch'),'https://www.example.com/branch');
assert.equal(safeMerchantWebsite('example.com@evil.com'),'');
assert.equal(merchantFields({'contact:phone':'unknown',phone:'01234 567890'}).phone,'01234 567890');
assert.equal(merchantFields({'contact:website':'invalid',website:'www.example.com'}).website,'https://www.example.com/');
assert.equal(enrich({id:'leicester-cef',name:'CEF Leicester Central',address:'55 Parker Drive, LE4 0JP'}).phone,'0116 253 1542');
assert.equal(enrich({id:'way/1291167570',name:'GSF Car Parts',address:'7-9 Parker Drive LE4 0JP'}).address,'7–9 Parker Drive, Leicester, LE4 0JD');
assert.equal(enrich({id:'way/1291167570',name:'GSF Car Parts',address:'Wrong location LE2 7SZ'}).branchSource,undefined);

const f1=enrich({id:'node/806550057',name:'Formula One Autocentres',address:'Derby DE22 3FQ'});
assert.equal(f1.phone,'01332 290009');assert.match(f1.openingHours,/Mon–Fri/);
assert.equal(enrich({id:'node/806550057',name:'Formula One Autocentres',address:'Wrong branch DE1 1AA'}).phone,undefined);
const oldTyres=enrich({id:'node/123',name:'ATS Euromaster',address:'Leicester',openingHours:'09:00-17:00'});
assert.match(oldTyres.statusNotice,/winding down/);assert.ok(oldTyres.brandSource);
assert.equal(enrich({id:'node/123',name:'ATS independent garage'}).statusNotice,undefined);
const oldTiles=enrich({id:'way/123',name:'Tile Choice'});
assert.match(oldTiles.statusNotice,/closures/);assert.equal(oldTiles.website,undefined);assert.equal(oldTiles.researchedProducts.length,0);
assert.match(source,/profile\.statusNotice/);
assert.ok(enrich({id:'way/123',name:'City Electrical Factors'}).brandSource);
assert.ok(enrich({id:'way/123',name:'MKM'}).brandSource);

// Exact branch closure must never affect other branches or carry stale contact actions.
const harrow=enrich({id:'node/2382135014',name:'Formula One Autocentres',address:'233-237 Watford Road, Harrow, HA1 3TU',phone:'020 8904 0305',email:'old@example.com',openingHours:'Mo-Fr 9:00-17:00'});
assert.equal(harrow.isClosed,true);
assert.equal(harrow.phone,undefined);assert.equal(harrow.email,undefined);assert.equal(harrow.openingHours,undefined);
assert.equal(harrow.statusSource,harrow.branchSource);
const coalville=enrich({id:'node/7502683121',name:'Formula One Autocentres'});
assert.equal(coalville.phone,'01530 831100');assert.equal(coalville.isClosed,undefined);
const denmans=enrich({id:'way/353913457',name:'Denmans Electrical Supplies',address:'Everitt Close Wellingborough NN8 2QE'});
assert.equal(denmans.email,'wellingborough@denmans.co.uk');assert.equal(denmans.openingHours,'Mon–Fri 7am–5pm; Sat–Sun closed');
const hire=enrich({id:'way/999999',name:'Brandon Hire Station'});
assert.match(hire.statusNotice,/withdrew/i);assert.equal(hire.isClosed,undefined);
assert.equal(hire.statusSource,hire.brandSource);
assert.equal(enrich({id:'node/2382135014',name:'Formula One Autocentres',address:'Other branch BS1 1AA'}).isClosed,undefined);
console.log('Exact closure status and safe contacts, new branch and brand coverage passed.');

// Branch-level merchant services and contacts remain tied to the exact mapped address.
const wigston=enrich({id:'way/490672707',name:'Travis Perkins',address:'Chartwell Drive Wigston LE18 2FL'});
assert.equal(wigston.email,'wigstontp@travisperkins.co.uk');
assert.equal(wigston.deliveryScope,'branch');
assert.ok(wigston.researchedProducts.includes('Tool Hire'));
assert.equal(enrich({id:'way/490672707',name:'Travis Perkins',address:'Different branch LE4 8PH'}).email,undefined);
const basford=enrich({id:'way/44331795',name:'Jewson',address:'8 Mill Street Nottingham NG6 0JW'});
assert.equal(basford.phone,'0115 9786151');
assert.equal(basford.openingHours,'Mon–Fri 07:30–17:00; Sat 07:30–11:30');
assert.equal(basford.email,undefined);
const chorley=enrich({id:'way/567175513',name:'Jewson',address:'Lyons Lane Chorley PR6 0PH',phone:'01257 123456',openingHours:'Mo-Fr 07:00-17:00'});
assert.equal(chorley.isClosed,true);assert.equal(chorley.phone,undefined);assert.equal(chorley.openingHours,undefined);
assert.equal(enrich({id:'way/567175513',name:'Jewson',address:'Other branch WN5 9BX'}).isClosed,undefined);
console.log('Verified Jewson and Travis Perkins branch data and closure scope passed.');

// Official City Plumbing branches and B&Q facilities: usual hours, never holiday hours.
const grimsby=enrich({id:'node/12673444913',name:'City Plumbing',address:'Estate Road No 5 Grimsby DN31 2TX'});
assert.equal(grimsby.phone,'01472 252020');
assert.equal(grimsby.email,'cpsgrimsby@cityplumbing.co.uk');
assert.equal(grimsby.openingHours,'Mon–Fri 07:30–17:00; Sat 08:00–12:00; Sun closed');
assert.equal(grimsby.deliveryScope,'branch');
assert.ok(grimsby.researchedProducts.includes('Bathroom showroom'));
assert.equal(enrich({id:'node/12673444913',name:'City Plumbing',address:'Wrong branch DN32 9AW'}).email,undefined);
const chesterfield=enrich({id:'node/539811830',name:'B&Q',address:'Derby Road Chesterfield S40 2WG'});
assert.equal(chesterfield.openingHours,'Mon–Sat 7am–8pm; Sun 10am–4pm');
assert.ok(chesterfield.researchedProducts.includes('Timber cutting'));
assert.equal(chesterfield.phone,undefined); // shared support number is not a direct branch number
const reddit=enrich({id:'node/4136177032',name:'B&Q',address:'Jinnah Road Redditch B98 7ER'});
assert.equal(reddit.phone,'01527 591306');
const tooting=enrich({id:'node/2429830340',name:'B&Q',address:'14 Tooting High Street London SW17 0RG'});
assert.equal(tooting.deliveryScope,'branch');
assert.ok(tooting.researchedProducts.includes('Rapid delivery via Deliveroo'));
console.log('B&Q and City Plumbing exact-branch information passed.');

// Wolseley listing distinguishes normal hours from holiday hours and showroom hours.
const solihullW=enrich({id:'node/777995496',name:'Wolseley',address:'Maidwell Drive Shirley B90 4QN'});
assert.equal(solihullW.phone,'0121 746 5245');
assert.equal(solihullW.openingHours,'Mon–Fri 07:30–17:00; Sat 08:00–12:00; Sun closed');
assert.ok(solihullW.researchedProducts.includes('Showroom'));
assert.equal(enrich({id:'node/777995496',name:'Wolseley',address:'Another branch B90 4LD'}).phone,undefined);
const ludlowW=enrich({id:'node/8985664027',name:'Wolseley',address:'Orleton Road Ludlow SY8 1XF'});
assert.equal(ludlowW.openingHours,'Mon–Fri 07:30–17:00; Sat–Sun closed');
assert.equal(ludlowW.email,undefined);
const ledburyS=enrich({id:'node/7760543785',name:'Screwfix',address:'Homend Trading Estate HR8 1AR'});
assert.equal(ledburyS.openingHours,'Mon–Fri 7am–7pm; Sat 7am–6pm; Sun 9am–4pm');
assert.equal(ledburyS.phone,undefined);
assert.equal(enrich({id:'node/7760543785',name:'Screwfix',address:'Wrong branch WR14 1GS'}).openingHours,undefined);
console.log('Wolseley and Screwfix exact-location hours and service guards passed.');
