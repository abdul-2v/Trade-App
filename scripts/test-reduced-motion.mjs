import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createMotionPreference} from '../lib/motionPreference.mjs';
import {MAP_MOTION_BRIDGE,updateMapMotionScript} from '../lib/mapMotionBridge.mjs';

const pending=[];
const preference=createMotionPreference(()=>new Promise((resolve,reject)=>pending.push({resolve,reject})));
const changes=[];
const unsubscribe=preference.subscribe(()=>changes.push(preference.snapshot()));
assert.equal(preference.snapshot(),true,'Cold start must be still');
let read=preference.refresh();
preference.change(true);pending[0].resolve(false);await read;
assert.equal(preference.snapshot(),true,'A stale initial snapshot must not undo a Settings event');
read=preference.refresh();pending[1].resolve(false);await read;
assert.equal(preference.snapshot(),false,'Normal animation resumes when OS enables motion');
const stale=preference.refresh(),latest=preference.refresh();
pending[3].resolve(true);await latest;pending[2].resolve(false);await stale;
assert.deepEqual(changes,[false,true]);
read=preference.refresh();pending[4].reject(Error('native read failed'));await read;
assert.equal(preference.snapshot(),true);
unsubscribe();preference.change(false);assert.deepEqual(changes,[false,true]);

function webView(initial,mediaInitially){
 const calls=[],classes=new Set();
 let mediaListener;
 const media={matches:mediaInitially,addEventListener:(_,cb)=>{mediaListener=cb}};
 const map={
  setView:(point,zoom,opts)=>calls.push(['still',point,zoom,opts.animate]),
  flyTo:(point,zoom,opts)=>calls.push(['flight',point,zoom,opts.duration]),
  stop:()=>calls.push(['stop']),
 };
 const viewport={map,window:{matchMedia:()=>media},document:{documentElement:{classList:{toggle:(name,active)=>active?classes.add(name):classes.delete(name)}}}};
 const bridge=runInNewContext(MAP_MOTION_BRIDGE+'\ncreateTradarrMapMotion(map,'+initial+');',viewport);
 return {calls,classes,bridge,native:next=>runInNewContext(updateMapMotionScript(next),viewport),browser:next=>{media.matches=next;mediaListener()}};
}

const test=webView(true,false);
const point=[52.6,-1.1];
const reducedClass='tradarr-reduced-motion';
assert.ok(test.classes.has(reducedClass));
test.bridge.move(point,15,{duration:.68});
assert.deepEqual(test.calls,[['still',point,15,false]]);
test.native(false);
assert.ok(!test.classes.has(reducedClass));
test.bridge.move(point,14,{duration:.62});
assert.deepEqual(test.calls.at(-1),['flight',point,14,.62]);
test.native(true);
assert.deepEqual(test.calls.at(-1),['stop'],'Changing the setting stops a flight already in progress');
test.native(true);
assert.equal(test.calls.filter(c=>c[0]==='stop').length,1);
test.native(false);
test.browser(true);
test.bridge.move(point,12,{duration:.72});
assert.deepEqual(test.calls.at(-1),['still',point,12,false]);
test.native(false);
assert.ok(test.bridge.isReduced(),'Native updates cannot override a browser reduced preference');
test.browser(false);
assert.ok(!test.bridge.isReduced());
test.bridge.move(point,13,{duration:.72});
assert.deepEqual(test.calls.at(-1),['flight',point,13,.72]);

const readSource=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
for(const file of ['App.tsx','TradeSuppliersMap.tsx']){
 const source=readSource(file);
 const js=source.match(/<script>([\s\S]*?)<\/script>/)[1];
 assert.match(js,/createTradarrMapMotion\(map,\$\{reducedMotion\}\)/);
 assert.match(js,/mapMotion\.isReduced\(\)/);
 assert.doesNotMatch(js,/\bmap\.(flyTo|panTo|fitBounds)\(/,'Every programmatic camera move must use the shared switch');
 assert.ok((js.match(/mapMotion\.move\(/g)||[]).length>3);
 assert.match(source,/injectJavaScript\(updateMapMotionScript\(reducedMotion\)\)/);
 assert.match(source,/html\.tradarr-reduced-motion /);
}
const supplier=readSource('TradeSuppliersMap.tsx');
assert.match(supplier,/window\.focusSupplier=function\(id,moveCamera\)/);
assert.match(supplier,/return s\.id===id;/);
assert.match(supplier,/if\(moveCamera===false\)/);assert.match(supplier,/'\,false\)\}\;true;'/);
assert.equal((supplier.match(/window\.focusSupplier\('/g)||[]).length,1,'A nearest-supplier tap may issue only one focus command');
const inbox=readSource('InboxEmptyMotion.tsx');
assert.match(inbox,/if \(reducedMotion \|\| !foreground\)/);
assert.match(inbox,/duration: 1850/,'Keep the original inbox animation');
console.log('PASS OS preference race, still startup, live WebView motion setting, and non-animated camera moves');
