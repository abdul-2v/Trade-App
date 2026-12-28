const fs=require('node:fs');const assert=require('node:assert/strict');const ts=require('typescript');
const app=fs.readFileSync('App.tsx','utf8'),hero=fs.readFileSync('CustomerHomeMapHero.tsx','utf8');
for(const [file,source] of [['App.tsx',app],['CustomerHomeMapHero.tsx',hero]])assert.equal(ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX).parseDiagnostics.length,0);
assert(app.includes('<CustomerHomeMapHero onPost={()=>beginFlow()}'));
assert(app.includes("navigate('savedTrades')")&&app.includes("navigate('addressSettings')")&&app.includes('onOpenRequest(currentRequest)'));
assert(hero.includes('useReducedMotion()')&&hero.includes('anim.stop()')&&!hero.includes('Illustrated preview'));
assert(app.includes("supabase.rpc('tradarr_unread_conversation_counts')"));
console.log('Customer homepage design and action contract passed.');

assert(hero.includes('height:154')&&hero.includes('pointerEvents="none" accessibilityElementsHidden'));
assert(hero.includes('onPress={onPost}')&&hero.includes('onPress={()=>onExplore()}'));
assert(!/PanResponder|onPress=\{switchGroup\}|More trades|Recenter trade map|selectedPin/.test(hero));
assert(hero.includes('useNativeDriver:true')&&hero.includes('Easing.linear')&&hero.includes('!foreground'));
const vm=require('node:vm');const motionSource=fs.readFileSync('lib/homeMapMotion.ts','utf8');const moduleBox={exports:{}};vm.runInNewContext(ts.transpileModule(motionSource,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:moduleBox.exports});const {HOME_MAP_DURATION,HOME_MAP_SIGNALS,HOME_MAP_ORIGIN}=moduleBox.exports;
assert.equal(HOME_MAP_DURATION,6800);assert.equal(HOME_MAP_SIGNALS.length,3);
for(const signal of HOME_MAP_SIGNALS){assert(signal.start>0&&signal.start+.18+.16<1);assert(signal.x>=0&&signal.x<=360&&signal.y>=0&&signal.y<=165);}
assert.equal(HOME_MAP_ORIGIN.x,173);
console.log('Decorative network animation, scroll isolation and clear homepage actions contract passed.');

const extract=name=>{const start=app.indexOf('function '+name+'(');return app.slice(start,app.indexOf('\nfunction ',start+1));};
const home=extract('MarketplaceHomeScreen'),nav=extract('CustomerNav'),map=extract('MapScreen'),discover=extract('CustomerDiscoverScreen');
assert(home.includes('onViewport={setCustomerViewport}')&&home.includes('mapHeight={heroMapHeight}')&&home.includes('mapHomePanelTight'));
assert(home.includes('CompactDashboardFrame')&&hero.includes('{height:mapHeight}'));
for(const label of ['Your requests','Active','Recent','Urgent callout','Book a visit','Saved trades','Messages','Activity','Tools','No requests yet'])assert(home.includes(label));
assert(home.includes("setRequestTab(tab)")&&home.includes("visibleTab=requestTab??(activeRequests.length?'active':'recent')"));
assert(home.includes("onPress={onOpenActivity}")&&app.includes("setNativeActivity(true);setCustomerScreen('messages')"));
assert(home.includes('backgroundColor={CUSTOMER_HOME_BACKGROUND}')&&app.includes("CUSTOMER_HOME_BACKGROUND='#EDF3F2'"));
assert(home.includes("navigate('discover')")&&home.includes('beginFlow(undefined,true)')&&home.includes('onPress={onOpenRoute}'));
assert(home.includes("'Requests unavailable'")&&home.includes("'Paid / aftercare'"));
assert(nav.includes('styles.premiumTabBar')&&nav.includes('styles.referenceTabActive')&&nav.includes('onTabReselect()'));
assert(discover.includes('CompactDashboardFrame')&&discover.includes('minHeight:138'));
assert(map.includes('styles.customerMapReferenceFrame')&&map.includes('styles.customerMapTradeChips')&&map.includes('Choose from all trades')&&map.includes('<MapMock trades={filtered}'));
assert(!map.includes('<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>'));
console.log('Customer compact Home, Discover, matching navigation and preserved Explore map contract passed.');

assert(home.includes('onContentHeight={fitMeasuredContent}')&&home.includes('fitCustomerHomeMap(heroMapHeight,customerViewport,contentHeight)'));
assert(home.includes("mapFit?.key===fitKey")&&home.includes('mapHomeShortcutGlyphTight'));
assert(app.includes('mapHomePanelTight:{padding:8,gap:4}')&&app.includes('mapHomeRecentTight:{minHeight:56,padding:7}'));
(async()=>{
 const {customerHomeLayout,fitCustomerHomeMap,phoneViewport,bottomTabLayout,overflowCanScroll}=await import('../lib/phoneLayout.mjs');
 const viewport=phoneViewport({width:390,height:844,insets:{top:47,bottom:34},fontScale:1,pixelRatio:3});
 const visible=viewport.height-bottomTabLayout(viewport).barHeight-13;
 const fit=customerHomeLayout(viewport,visible);
 assert.equal(visible,686);
 assert.equal(fit.tight,true);
 assert.equal(fit.mapHeight,132);
 assert.equal(fitCustomerHomeMap(fit.mapHeight,visible,visible),132);
 assert.equal(fitCustomerHomeMap(fit.mapHeight,visible,visible+18),112);
 assert.equal(fitCustomerHomeMap(fit.mapHeight,visible,visible+60),100);
 assert.equal(overflowCanScroll(visible,visible,3),false);
 assert.equal(overflowCanScroll(visible,visible+12,3),true,'Preserve scrolling if minimum map cannot fit');
 assert.equal(customerHomeLayout({...viewport,fontScale:1.6},visible).compact,true);
 assert.equal(customerHomeLayout({...viewport,width:320},visible).compact,true);
 assert.deepEqual(customerHomeLayout({...viewport,height:900},823),{compact:false,tight:false,mapHeight:154});
 console.log('Customer home single-screen sizing, measured overflow and accessible fallback passed.');
})().catch(error=>{console.error(error);process.exitCode=1});
