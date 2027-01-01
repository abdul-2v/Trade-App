export type GuideRole='customer'|'tradesperson'; export type GuideTopic='home'|'jobs'|'job'|'map'|'inbox'|'tools'|'profile'|'all'; export type UserGuide={id:string;role:GuideRole|'both';topic:Exclude<GuideTopic,'all'>;title:string;description:string;steps:string[];stepTitles:string[];note:string;keywords:string}; export const guides:UserGuide[]; export const topicLabels:Record<Exclude<GuideTopic,'all'>,string>; export function guidesForRole(role:GuideRole):UserGuide[]; export function topicForScreen(screen:string,role:GuideRole):GuideTopic; export function findGuides(role:GuideRole,topic?:GuideTopic,query?:string):UserGuide[];
export function guideCategories(role:GuideRole):{id:Exclude<GuideTopic,'all'>;label:string;count:number}[];

export type OfferGuideMode='urgent'|'flexible'|'route'|'street_run';
export const offerGuideLabels:Record<OfferGuideMode,string>;
export function offerModeForGuide(id?:string|null):OfferGuideMode|null;
export function guideForOfferMode(role:GuideRole,mode?:string|null):UserGuide|null;
