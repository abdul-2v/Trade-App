import assert from 'node:assert/strict';
import {innovationCatalog,applicable,evaluate,cleanPayload,defaultPayload,labelCandidates,safeHttps,materialDraft,safeTagId,appendTag,supplierOcrLines,readingCandidates,appendReading,measurementValue,simulateTurn,roomGeometry} from '../lib/innovation.mjs';
assert.equal(innovationCatalog.length,15);
assert.equal(new Set(innovationCatalog.map(a=>a.id)).size,15);
assert.equal(applicable('customer').length,12);
assert.equal(applicable('tradesperson').length,15);
assert.match(evaluate('part',{brand:'Bosch',model:'WAX 100',part:'Seal'}).warning,/not compatibility/);
assert.deepEqual(labelCandidates('BOSCH\nMODEL WAX 100\nABC\nSN 12345'),['MODEL WAX 100','SN 12345']);
assert.equal(evaluate('cover',{room:'Bath',anchor:'Door',x:'50',y:'20'}).rows[2][1],'50 cm horizontal · 20 cm vertical');
assert.equal(evaluate('room',{surface:'Floor',length:'4',width:'3',coverage:'2',waste:'10',price:'20'}).headline,'7 packs estimated');
assert.equal(evaluate('room',{surface:'Walls',length:'3',width:'4',height:'2',openings:'2',coverage:'2',waste:'0'}).headline,'13 packs estimated');
assert.throws(()=>evaluate('room',{surface:'Floor',length:'4',width:'3',openings:'13',coverage:'2'}));
assert.throws(()=>evaluate('room',{surface:'Floor',length:'4',width:'3',coverage:'0'}));
assert.equal(evaluate('fit',{length:'100',width:'65',height:'100',door:'60',doorHeight:'200'}).headline,'Possible obstruction');
assert.equal(evaluate('supplier',{order:'NN,10,2.50',delivery:'NN,8',invoice:'NN,10,2.50'}).headline,'1 SKU discrepancies');
assert.equal(evaluate('supplier',{order:'NN,1,0.1\nNN,2,0.1',delivery:'NN,3',invoice:'NN,3,0.10'}).headline,'0 SKU discrepancies');
assert.equal(evaluate('van',{required:'A\nB\nA',packed:'a'}).headline,'1 items not checked in');
assert.match(evaluate('recall',{brand:'Beko',model:'abc',finding:'No matching alert found'}).warning,/not proof/);
assert.equal(evaluate('weather',{location:'Leicester',min:'5',max:'20',rain:'20',hours:'2',forecast:'2027-01-01T09:00:00Z,10,0\n2027-01-01T10:00:00Z,11,10\n2027-01-01T12:00:00Z,12,0'}).headline,'1 candidate windows');
assert.equal(evaluate('instrument',{device:'Instrument',point:'A',unit:'mm',readings:'2027-01-01,1\n2027-01-02,2'}).rows[2][1],1.5);
assert.equal(evaluate('instrument',{device:'Meter',point:'test',unit:'A',readings:'a,0.00012\nb,0.00018'}).rows[2][1],0.00015);
assert.equal(evaluate('instrument',{device:'Meter',point:'test',unit:'A',readings:'a,1000000000000\nb,0.001\nc,-1000000000000'}).rows[2][1],0.000333333333333);
assert.equal(evaluate('finish',{...defaultPayload('finish'),product:'White'}).headline,'Finish selected');
assert.throws(()=>evaluate('finish',{...defaultPayload('finish'),product:'White',left:'90',width:'50'}));
assert.equal(evaluate('relay',{job:'A',trade:'Electrician',scope:'Check issue'}).headline,'Specialist handover prepared');
assert.throws(()=>evaluate('stock',{merchant:'A',sku:'1',quantity:'3',status:'Confirmed reserved'}));
assert.equal(evaluate('stock',{merchant:'A',sku:'1',quantity:'3',status:'Confirmed reserved',reference:'ORDER1'}).headline,'Confirmed reserved');
assert.equal(evaluate('circle',{job:'A',scope:'View only'}).headline,'Project access prepared');
assert.throws(()=>evaluate('live',{job:'A',scope:'B',meeting:'javascript:alert(1)'}));
assert.equal(evaluate('live',{job:'A',scope:'B',meeting:'https://meet.example.com/abc'}).links.length,1);
assert.throws(()=>evaluate('surplus',{product:'Item',area:'Leicester',quantity:'3',condition:'Used'}));
assert.equal(evaluate('surplus',{product:'Tile',area:'Leicester',quantity:'3',condition:'Unopened'}).headline,'Surplus offer prepared');
assert.throws(()=>cleanPayload('part',{photo:'data:image/svg+xml;base64,abc'}));
assert.throws(()=>cleanPayload('stock',{status:'Ready maybe'}));
assert.equal(safeHttps('http://example.com'),null);
assert.equal(safeHttps('https://user:pw@example.com'),null);
assert.equal(materialDraft('room',{surface:'Floor',material:'Tiles',length:'4',width:'3',coverage:'2',waste:'10',price:'20'}).qty,7);
assert.equal(materialDraft('room',{surface:'Floor',material:'Tiles',length:'4',width:'3',coverage:'2'}).price_known,false);
assert.equal(safeTagId('DRILL-001'),'DRILL-001');assert.equal(safeTagId('https://example.com'),null);assert.equal(appendTag('A','a'),'A');
assert.deepEqual(supplierOcrLines('ABC123 10 2.50\nTOTAL 25', 'invoice'),['ABC123,10,2.50']);
assert.deepEqual(readingCandidates('12.34 V\nFluke 117'),[{value:'12.34',unit:'V'}]);
assert.equal(appendReading('','2027-01-01T10:00Z','12.34'),'2027-01-01T10:00Z,12.34');
assert.equal(measurementValue('room',1250),'1.25');assert.equal(measurementValue('fit',1250),'125');
assert.equal(simulateTurn({length:'100',width:'20',hallA:'150',hallB:'150',margin:'2'}).status,'found');
assert.equal(simulateTurn({length:'100',width:'80',hallA:'60',hallB:'100'}).status,'blocked');
assert.equal(roomGeometry({polygon:'0,0\n4,0\n4,3\n2,3\n2,2\n0,2'}).area,10);
assert.throws(()=>roomGeometry({polygon:'0,0\n4,4\n0,4\n4,0'}),/crosses/);
assert.equal(evaluate('supplier',{order:'NN,10,2.50',delivery:'NN,8',invoice:'NN,10,2.50'}).rows[1][1],'£5.00');
assert.equal(cleanPayload('relay',{jobId:'11111111-1111-4111-8111-111111111111',jobSource:'urgent'}).jobSource,'urgent');
// Independent denser interpolation and polygon checks catch paths that collide between coarse samples.
let seed=5123;const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/2**32);
let found=0,uncertain=0,blocked=0,violations=0;
function valid(s,p){const a=p.angle*Math.PI/180,c=Math.cos(a),d=Math.sin(a);for(let i=0;i<=12;i++)for(let j=0;j<=12;j++){const dx=(i/12-.5)*s.L,dy=(j/12-.5)*s.W,x=p.x+c*dx-d*dy,y=p.y+d*dx+c*dy;if(x>s.b+.03||y>s.a+.03||x<-.03&&y<-.03)return false;}return true;}
for(let i=0;i<80;i++){
 const d={length:String(Math.round(65+rand()*130)),width:String(Math.round(15+rand()*60)),hallA:String(Math.round(50+rand()*110)),hallB:String(Math.round(50+rand()*110)),margin:String(Math.round(rand()*5))};
 const s=simulateTurn(d);if(s.status==='found'){found++;for(let j=0;j<s.path.length;j++){if(!valid(s,s.path[j])){violations++;break;}if(j){const p=s.path[j-1],q=s.path[j];let delta=q.angle-p.angle;if(delta>90)delta-=180;if(delta<-90)delta+=180;for(let k=1;k<12;k++){const t=k/12;if(!valid(s,{x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t,angle:p.angle+delta*t})){violations++;break;}}}}}else if(s.status==='blocked')blocked++;else uncertain++;
}
console.log({found,uncertain,blocked,violations});
assert.equal(violations,0,'Independent denser sampled path verification');
for(let i=0;i<300;i++){const l=1+rand()*15,w=1+rand()*15,a=roomGeometry({polygon:'0,0\n'+l+',0\n'+l+','+w+'\n0,'+w});assert.ok(Math.abs(a.area-l*w)<1e-8);assert.ok(Math.abs(a.perimeter-2*(l+w))<1e-8);}

console.log('15 innovation workflows: role visibility, calculations, unknowns and input guards passed');

// Layout regression: the default browse view must branch before the listing form, not follow it.
const surplusScreen=(await import('node:fs')).readFileSync(new URL('../InnovationScreen.tsx',import.meta.url),'utf8');
assert.match(surplusScreen,/\[surplusMode,setSurplusMode\]=useState(?:<'find'\|'list'>)?\('find'\)/);
const browseStart=surplusScreen.indexOf("selected==='surplus'&&surplusMode==='find'?<>");
const listingForm=surplusScreen.indexOf('cfg.fields.map',browseStart);
assert.ok(browseStart>=0&&listingForm>browseStart,'Browse is a distinct, first-opening branch before form fields');
assert.ok(surplusScreen.indexOf('Local surplus offers',browseStart)<listingForm);
assert.ok(surplusScreen.indexOf('Publish your listing',listingForm)>listingForm);
const switchHandler=surplusScreen.split('\n').find(line=>line.includes('const switchSurplus='));
assert.ok(switchHandler.includes('setSurplusMode')&&!/setDraft|setRecord|resetState|fresh\(/.test(switchHandler),'Switching views preserves the listing draft');
