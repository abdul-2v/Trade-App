export function withRequestDeadline<T>(work:()=>T|PromiseLike<T>,limitMs:number,message:string):Promise<T>;
