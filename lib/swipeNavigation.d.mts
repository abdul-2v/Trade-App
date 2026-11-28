export type SwipeDirection='back'|'forward';
export type SwipeActions={back?:()=>void;forward?:()=>void};
export function adjacentTabs<T extends string>(tabs:readonly T[],current:T,navigate:(tab:T)=>void):SwipeActions;
export function swipeDirection(dx:number,dy:number,touches?:number):SwipeDirection|null;
export function canStartSwipe(input:{dx:number;dy:number;touches:number;startX:number;width:number;edgeOnly?:boolean;blocked?:boolean;actions:SwipeActions}):SwipeDirection|null;
export function shouldFinishSwipe(input:{dx:number;dy:number;vx:number;width:number;direction:SwipeDirection}):boolean;
