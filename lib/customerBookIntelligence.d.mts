type ContactFields={name:string;phone:string|null;email:string|null;address:string|null;notes:string|null};
export function canonicalContactPhone(value:unknown):string|null;
export function customerSearch<T extends {name:string;phone?:string|null;email?:string|null;address?:string|null;updated_at?:string}>(contacts:T[],query:string,filter?:'all'|'noContact'|'noAddress',sort?:'name'|'recent'):T[];
export function duplicateCustomerHints(contacts:(ContactFields&{id:string})[],draft:ContactFields,excludeId?:string|null):{id:string;name:string;reasons:string[]}[];
export function validateCustomerDraft(draft:ContactFields):ContactFields;
export function contactChangedFields(baseline:ContactFields,current:ContactFields,desired:ContactFields):{conflicts:string[];patch:Partial<ContactFields>};
export function historyValue(value:unknown):number|null;

export function contactReceiptFingerprint(draft:ContactFields):string;
