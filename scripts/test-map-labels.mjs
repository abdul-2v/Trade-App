import assert from 'node:assert/strict';
import {layoutMapLabels} from '../lib/mapLabelLayout.mjs';
const candidates=[{id:'a',name:'Screwfix Leicester',x:100,y:90,radius:16},{id:'b',name:'City Plumbing',x:120,y:100,radius:16},{id:'c',name:'Toolstation',x:285,y:140,radius:16,selected:true}];
const obstacles=candidates.map(p=>({x:p.x-16,y:p.y-16,w:32,h:32}));
const labels=layoutMapLabels(candidates,obstacles,400,300);
assert(labels.length>=2);assert.equal(labels[0].id,'c');
for(const r of labels){assert(r.x>=5&&r.y>=5&&r.x+r.w<=395&&r.y+r.h<=295);assert(!obstacles.some(o=>r.x<o.x+o.w&&r.x+r.w>o.x&&r.y<o.y+o.h&&r.y+r.h>o.y));}
for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++){const a=labels[i],b=labels[j];assert(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y)}
assert.equal(layoutMapLabels([{id:'x',name:'',x:50,y:50}],[],200,200).length,0);
assert.equal(layoutMapLabels(candidates,[],400,300,{limit:1})[0].id,'c');
console.log('Map label priority, collision, edge and density checks passed');
