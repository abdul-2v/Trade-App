import type {InlineJob} from './inlineTestJobs';

export type InlineChange={kind:'stage';stage:string}|{kind:'eta';minutes:number}|{kind:'reply';role:'customer'|'tradesperson';body:string};
export type InlineResult={ok:boolean;message:string};
export type InlineStatus='loading'|'ready'|'local'|'denied'|'offline';
type Result={data:unknown;error:unknown};
type WriteInput={p_id:string;p_expected:number;p_operation_id:string;p_change:InlineChange;p_since:number};
type Snapshot={jobs:InlineJob[];status:InlineStatus;notice:string;saving:boolean};
export function createInlineTestReplication(options:{
 seeds:InlineJob[];
 stageName:(stage:string)=>string;
 read:(since:number)=>PromiseLike<Result>;
 write:(input:WriteInput)=>PromiseLike<Result>;
 id:()=>string;
 now?:()=>string;
}):{
 getSnapshot:()=>Snapshot;
 subscribe:(listener:()=>void)=>()=>void;
 refresh:()=>Promise<boolean>;
 change:(id:string,input:InlineChange)=>Promise<InlineResult>;
};
