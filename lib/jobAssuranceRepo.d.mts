type Job={id:string;customer_id:string;accepted_tradesperson_id:string;status:string};
type Scope={id:string;title:string;details:string;amount_delta_pence:number;extra_minutes:number};
type Handover={id:string};
type Draft={work_summary:string;tested_where_applicable:boolean;site_left_tidy:boolean;customer_briefed:boolean;outstanding_items:string;aftercare_notes:string};
export function jobAssuranceRepository(client:any,storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>,role:'customer'|'tradesperson',uid:string):{
 job:(job:Job,statuses?:string[])=>Promise<Job>;
 propose:(job:Job,draft:Omit<Scope,'id'>)=>Promise<any>;
 decide:(job:Job,proposal:Scope,status:'approved'|'declined'|'withdrawn',note:string)=>Promise<any>;
 submit:(job:Job,draft:Draft,files:{mime:string;bytes:Uint8Array}[])=>Promise<any>;
 respond:(job:Job,handover:Handover,status:'acknowledged'|'followup_requested',note:string)=>Promise<any>;
 message:(job:Job,handover:Handover,body:string)=>Promise<any>;
 photo:(job:Job,handover:Handover,path:string)=>Promise<string>;
};
