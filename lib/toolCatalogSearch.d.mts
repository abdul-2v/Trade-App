export function normalizeToolText(value:unknown):string;
export function toolQueryWords(query:unknown):string[];
export function rankToolCatalog<T>(items:T[],query:unknown,fields:(item:T)=>unknown[]):T[];
