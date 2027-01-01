export type PhoneViewport={width:number;height:number;fontScale:number;pixelRatio:number;compact:boolean;short:boolean};
export function phoneViewport(input:{width:number;height:number;fontScale?:number;pixelRatio?:number;
 insets?:Partial<{top:number;right:number;bottom:number;left:number}>}):PhoneViewport;
export function bottomTabLayout(viewport:Pick<PhoneViewport,'width'|'height'|'fontScale'>,count?:number,target?:number):{
 expanded:boolean;expandedWidth:number;columns:number;rows:number;itemWidth:number;horizontalMargin:number;itemHeight:number;sidePadding:number;
 verticalPadding:number;gap:number;barHeight:number;
};
export function androidTradeTabLayout(viewport:Pick<PhoneViewport,'width'|'height'|'fontScale'>):ReturnType<typeof bottomTabLayout>&{labelled:boolean};
export function tradeTabLabels(viewport:Pick<PhoneViewport,'width'|'height'|'fontScale'>):boolean;
export function authLayout(viewport:Pick<PhoneViewport,'width'|'height'|'fontScale'>):{
 padding:number;maxWidth:number;stackFields:boolean;stackRoles:boolean;tight:boolean;
};
export function overflowCanScroll(viewport:number,content:number,pixelRatio?:number,compactFallback?:boolean):boolean;
export function chatAttachmentLayout(width:number):{width:number;height:number};
export function keyboardOffset(measuredTop:number):number;

export function customerHomeLayout(viewport:Pick<PhoneViewport,'width'|'height'|'fontScale'>,measuredHeight?:number):{compact:boolean;tight:boolean;mapHeight:number};
export function fitCustomerHomeMap(mapHeight:number,viewport:number,content:number):number;

export function tradeHomeFirstFold(input:Pick<PhoneViewport,'width'|'height'|'fontScale'>&{android?:boolean;viewport?:number;headerHeight?:number;requestHeight?:number;requestEstimate?:number}):{mapHeight:number;foldHeight:number;compact:boolean;topPadding:number;gap:number;fits:boolean};
