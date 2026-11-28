import type {Role,DocTemplate} from './professionalDocuments.mjs';
export type DraftMeta={id:string;workspace_role:Role;template_id:string;template_version:string;title:string;revision:number;updated_at:string};
export function listDrafts(db:any,ownerId:string,role:Role):Promise<DraftMeta[]>;
export function readDraft(db:any,ownerId:string,role:Role,id:string):Promise<DraftMeta&{payload:Record<string,string>}>;
export function saveDraft(db:any,ownerId:string,role:Role,template:DocTemplate,values:Record<string,string>,prior?:DraftMeta|null):Promise<DraftMeta>;
export function deleteDraft(db:any,ownerId:string,role:Role,prior:DraftMeta):Promise<void>;
