export type HistoryRow={created_at:string;id:string|number};
export function historyBefore(row:HistoryRow):string;
export function compareHistory(a:HistoryRow,b:HistoryRow):number;
export function mergeHistory<T extends HistoryRow>(previous:T[],latest:T[],limit?:number,maxRows?:number):{rows:T[];preserved:boolean;trimmed?:boolean};
