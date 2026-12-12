// Pure, screen-space name placement; shared by both native map WebViews and web map.
export function layoutMapLabels(candidates, obstacles, width, height, options={}) {
 const margin=5, occupied=(obstacles||[]).slice(), placed=[];
 const overlaps=(a,b)=>a.x<b.x+b.w+3&&a.x+a.w+3>b.x&&a.y<b.y+b.h+3&&a.y+a.h+3>b.y;
 const valid=r=>r.x>=margin&&r.y>=margin&&r.x+r.w<=width-margin&&r.y+r.h<=height-margin;
 const ordered=[...candidates].sort((a,b)=>Number(!!b.selected)-Number(!!a.selected)||Math.hypot(a.x-width/2,a.y-height/2)-Math.hypot(b.x-width/2,b.y-height/2)||String(a.id).localeCompare(String(b.id)));
 for(const p of ordered){
  if(placed.length>=(options.limit||40))break;
  const name=String(p.name||'').trim();if(!name||!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;
  const w=Math.max(64,Math.min(options.maxWidth||168,Math.ceil(name.length*6.8+18)));
  const h=name.length*6.8+18>w?38:24;
  const offset=p.radius||20;
  const variants=[{x:p.x+offset+4,y:p.y-h/2},{x:p.x-offset-w-4,y:p.y-h/2},{x:p.x-w/2,y:p.y+offset+4},{x:p.x-w/2,y:p.y-offset-h-4}];
  for(const v of variants){
   const r={...v,w,h};
   if(!valid(r)||occupied.some(o=>overlaps(r,o)))continue;
   occupied.push(r);placed.push({...r,id:p.id,name,anchorX:p.x-r.x,anchorY:p.y-r.y,selected:!!p.selected});break;
  }
 }
 return placed;
}
export const MAP_LABEL_LAYOUT_SOURCE="function layoutMapLabels(candidates, obstacles, width, height, options={}) {\n const margin=5, occupied=(obstacles||[]).slice(), placed=[];\n const overlaps=(a,b)=>a.x<b.x+b.w+3&&a.x+a.w+3>b.x&&a.y<b.y+b.h+3&&a.y+a.h+3>b.y;\n const valid=r=>r.x>=margin&&r.y>=margin&&r.x+r.w<=width-margin&&r.y+r.h<=height-margin;\n const ordered=[...candidates].sort((a,b)=>Number(!!b.selected)-Number(!!a.selected)||Math.hypot(a.x-width/2,a.y-height/2)-Math.hypot(b.x-width/2,b.y-height/2)||String(a.id).localeCompare(String(b.id)));\n for(const p of ordered){\n  if(placed.length>=(options.limit||40))break;\n  const name=String(p.name||'').trim();if(!name||!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;\n  const w=Math.max(64,Math.min(options.maxWidth||168,Math.ceil(name.length*6.8+18)));\n  const h=name.length*6.8+18>w?38:24;\n  const offset=p.radius||20;\n  const variants=[{x:p.x+offset+4,y:p.y-h/2},{x:p.x-offset-w-4,y:p.y-h/2},{x:p.x-w/2,y:p.y+offset+4},{x:p.x-w/2,y:p.y-offset-h-4}];\n  for(const v of variants){\n   const r={...v,w,h};\n   if(!valid(r)||occupied.some(o=>overlaps(r,o)))continue;\n   occupied.push(r);placed.push({...r,id:p.id,name,anchorX:p.x-r.x,anchorY:p.y-r.y,selected:!!p.selected});break;\n  }\n }\n return placed;\n}";
