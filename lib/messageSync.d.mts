type Message = {id:string|number;created_at:string;conversation_id:string;read_at?:string|null};
type RetriedMessage = {conversation_id:string;sender_id:string;body:string;
 client_token?:string|null;attachment_path?:string|null;attachment_mime?:string|null;};
type EventKind='insert'|'update';
type Bookmark={scope:string|null;revision:number};
export function messageMatchesRetry(row:RetriedMessage|null,expected:RetriedMessage):boolean;
export function applyMessageUpdate<T extends Message>(previous:T[],scope:string,kind:EventKind,row:T):T[];
export function createConversationJournal<T extends Message>(capacity?:number):{
 reset:(scope:string|null)=>void;bookmark:()=>Bookmark;push:(scope:string,kind:EventKind,row:T)=>boolean;
 reconcile:(bookmark:Bookmark,previous:T[],latest:T[])=>T[];
};
export function appendOlderMessages<T extends Message>(previous:T[],older:T[],scope:string,cursorId:T['id']):T[];
export function coalesceAsyncWork(work:()=>Promise<void>,delay?:number):{schedule:()=>void;dispose:()=>void};
