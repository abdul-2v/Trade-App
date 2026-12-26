export type ProfileFields={
 user_id?:string;display_name?:string|null;business_name?:string|null;primary_trade?:string|null;
 secondary_trades?:string[]|null;public_phone?:string|null;bio?:string|null;updated_at?:string|null;
};
export type PublicTradeDraft={name:string;primaryTrade:string;secondaryTrades:string[];phone:string;bio:string};
export function publicTradeDraft(row:ProfileFields|null|undefined):PublicTradeDraft;
export function tradeProfilePatch(baseline:ProfileFields|null,current:ProfileFields|null,desired:PublicTradeDraft):ProfileFields;
