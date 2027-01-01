export function loadSmartDay(db:any,now?:Date,expectedOwner?:string):Promise<{owner:string;window:{today:string;start:string;end:string;minutes:number};records:Record<string,any>[]}>;
