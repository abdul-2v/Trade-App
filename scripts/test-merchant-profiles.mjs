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
const handlerCode=source.slice(source.indexOf('  const point='),source.indexOf('  const dragHandlers=')).replaceAll(':GestureResponderEvent','').replace(',onTap?:()=>void',',onTap');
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
