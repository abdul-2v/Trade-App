// Positive horizontal travel goes back; negative travel goes forward.
export function adjacentTabs(tabs,current,navigate){
 const i=tabs.indexOf(current);if(i<0)return {};
 return {back:i>0?()=>navigate(tabs[i-1]):undefined,forward:i<tabs.length-1?()=>navigate(tabs[i+1]):undefined};
}
export function swipeDirection(dx,dy,touches=1){
 if(touches!==1||!Number.isFinite(dx)||!Number.isFinite(dy)||Math.abs(dx)<10||Math.abs(dx)<Math.abs(dy)*1.65)return null;
 return dx>0?'back':'forward';
}
export function canStartSwipe({dx,dy,touches,startX,width,edgeOnly=false,blocked=false,actions}){
 const direction=swipeDirection(dx,dy,touches);if(blocked||!direction||typeof actions?.[direction]!=='function')return null;
 if(edgeOnly&&(direction==='back'?startX>24:startX<width-24))return null;
 return direction;
}
export function shouldFinishSwipe({dx,dy,vx,width,direction}){
 if(swipeDirection(dx,dy)!==direction)return false;
 const threshold=Math.max(42,Math.min(76,width*.15));
 return Math.abs(dx)>=threshold||(Math.abs(dx)>=24&&Math.abs(vx)>=.65&&Math.sign(vx)===Math.sign(dx));
}
