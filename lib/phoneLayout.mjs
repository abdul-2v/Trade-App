// Layout values are React Native points/dp, not pixel resolution or a device
// model. Insets belong to the actual window (including cutouts in landscape).
const amount=(n,fallback=0)=>typeof n==='number'&&Number.isFinite(n)&&n>=0?n:fallback;
export function phoneViewport({width,height,insets={},fontScale=1,pixelRatio=1}){
 const safeWidth=Math.max(0,amount(width)-amount(insets.left)-amount(insets.right));
 const safeHeight=Math.max(0,amount(height)-amount(insets.top)-amount(insets.bottom));
 return {width:safeWidth,height:safeHeight,fontScale:Math.max(1,amount(fontScale,1)),
  pixelRatio:Math.max(1,amount(pixelRatio,1)),compact:safeWidth<350,short:safeHeight<470};
}

export function bottomTabLayout({width,height,fontScale},count=6,target=44){
 const gap=2;
 // Preserve the regular pill. Reduce outer whitespace before dropping touch
 // target size. If one row physically cannot fit, use a second row.
 const horizontalMargin=Math.max(2,Math.min(12,Math.floor((width-(count*target+12+(count-1)*gap))/2)));
 const sidePadding=6;
 const rowCapacity=Math.max(1,Math.floor((width-2*(horizontalMargin+sidePadding)+gap)/(target+gap)));
 const columns=rowCapacity>=count?count:Math.min(Math.ceil(count/2),rowCapacity);
 const rows=Math.ceil(count/columns);
 const innerWidth=width-2*(horizontalMargin+sidePadding)-(columns-1)*gap;
 const itemWidth=Math.max(0,Math.floor(innerWidth/columns));
 // The selected label gets the existing wider pill only when both text and
 // all five other targets fit without shrinking dynamic text.
 const expandedWidth=Math.max(Math.ceil(35+72*fontScale),Math.floor(innerWidth*2.12/(count-1+2.12)));
 const expanded=rows===1&&fontScale<=1.25&&innerWidth-expandedWidth>=(count-1)*target;
 const short=height<470;
 const itemHeight=short?target:Math.max(50,target);
 const verticalPadding=short?4:6;
 return {expanded,expandedWidth,columns,rows,itemWidth,horizontalMargin,itemHeight,sidePadding,
  verticalPadding,gap,barHeight:rows===1&&!short?64:rows*itemHeight+(rows-1)*gap+verticalPadding*2};
}

// Android's tradesperson capsule has a label below every icon. Keep a
// single row only if six 48dp targets fit, and use the existing accessible
// icon-only layout when text scaling or narrow windows make labels impractical.
export function androidTradeTabLayout(viewport){
 const base=bottomTabLayout(viewport,6,48);
 const labelled=base.rows===1&&viewport.fontScale<=1.25;
 return {...base,labelled,barHeight:labelled?Math.max(base.barHeight,66):base.barHeight,
  itemHeight:labelled?54:base.itemHeight};
}

// Keep the six trade destinations stable and labelled at ordinary text sizes.
export function tradeTabLabels(viewport){
 const base=bottomTabLayout(viewport,6,44);
 return base.rows===1&&base.itemWidth>=48&&viewport.fontScale<=1.2&&viewport.height>=470;
}

export function authLayout({width,height,fontScale}){
 const compact=width<360||fontScale>1.25;
 const padding=width<360?16:25;
 const maxWidth=560;
 const columnSpace=Math.min(width,maxWidth)-padding*2;
 return {padding,maxWidth,stackFields:compact,
  stackRoles:columnSpace<245||fontScale>1.4||(columnSpace<310&&fontScale>1.15),
  tight:height<540};
}

export function overflowCanScroll(viewport,content,pixelRatio=1,compactFallback=false){
 // Missing a layout event must not trap controls in a small or large-text view.
 if(viewport<=0||content<=0)return compactFallback;
 // Measure in physical pixels to avoid toggling from sub-pixel layout jitter.
 const scale=Math.max(1,amount(pixelRatio,1));
 return Math.round(content*scale)>Math.round(viewport*scale);
}

export function chatAttachmentLayout(width){
 // Message list: 14pt sides; bubble: max 87%, 14pt padding + border per side.
 const imageWidth=Math.max(0,Math.min(220,Math.floor((width-28)*.87-30)));
 return {width:imageWidth,height:Math.round(imageWidth*190/220)};
}

export function keyboardOffset(measuredTop){
 return Math.round(amount(measuredTop));
}

/** Reserve space for the full customer dashboard before the decorative map.
 * measuredHeight is the scroll viewport after both the safe area and bottom nav.
 * Keep full-size text, links and accessible scrolling on unusually small views.
 */
export function customerHomeLayout({width,height,fontScale},measuredHeight=0){
 const compact=width<350||fontScale>1.25;
 const available=measuredHeight>0?measuredHeight:Math.max(0,height-77);
 const tight=!compact&&available<750;
 const reserve=554+Math.max(0,fontScale-1)*80;
 const mapHeight=compact?154:tight?Math.max(100,Math.min(154,Math.floor(available-reserve))):154;
 return {compact,tight,mapHeight};
}

/** A second pass responds to real native layout (long address, long request
 * title, font metrics etc.). Only shrink the illustration, never touch targets.
 * If even the minimum artwork does not fit, normal scrolling remains enabled.
 */
export function fitCustomerHomeMap(mapHeight,viewport,content){
 if(viewport<=0||content<=viewport+1)return mapHeight;
 return Math.min(mapHeight,Math.max(100,Math.floor(mapHeight-(content-viewport)-2)));
}


/** Trade Home's first fold is the actual scroll viewport above the native tab
 * bar. Reserve the complete request block (including its footer) first;
 * the map is the flexible part. A physical minimum keeps map controls usable.
 * On exceptionally short windows or large-text mode, allow normal scrolling.
 */
export function tradeHomeFirstFold({width,height,fontScale,android=false,viewport=0,headerHeight=0,requestHeight=0,requestEstimate=0}){
 const nav=android?androidTradeTabLayout({width,height,fontScale}):bottomTabLayout({width,height,fontScale});
 const available=viewport>0?viewport:Math.max(0,height-nav.barHeight-16);
 const compact=available<670||width<350;
 const topPadding=android?0:(available<630?5:6);
 const gap=compact?6:8;
 const foldHeight=Math.max(0,Math.floor(available-topPadding));
 const header=headerHeight>0?headerHeight:Math.ceil((android?68:56)*Math.max(1,fontScale));
 const requests=requestHeight>0?requestHeight:requestEstimate>0?requestEstimate:Math.ceil((compact?300:330)*Math.max(1,fontScale));
 const mapBudget=Math.floor(foldHeight-header-requests-gap*2-6);
 const minMapHeight=compact?180:190;
 const maxMapHeight=Math.max(minMapHeight,Math.min(390,Math.round(width*.88)));
 const mapHeight=Math.max(minMapHeight,Math.min(maxMapHeight,mapBudget));
 return {mapHeight,foldHeight,compact,topPadding,gap,fits:header+requests+mapHeight+gap*2+6<=foldHeight};
}
