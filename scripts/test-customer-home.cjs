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
assert(discover.includes('CompactDashboardFrame')&&discover.includes('customerDiscoverCategoryRowTight'),'Discover preserves measured overflow and compact category rows');
assert.match(app,/customerDiscoverLanding:\{[^}]*flexGrow:1/,'Landing fills its measured scroll viewport');
assert.match(app,/customerDiscoverFill:\{flexGrow:1,flexShrink:0\}/,'Distribute spare height without shrinking intrinsic content');
assert(discover.includes('<FadeSlideIn style={fillLanding&&styles.customerDiscoverFill}>')&&discover.includes('<View style={fillLanding&&styles.customerDiscoverFill}>'),'The landing animation wrapper and category list both fill available space');
assert.equal((discover.match(/customerDiscoverCategoryRowTight,fillLanding&&styles\.customerDiscoverFill/g)||[]).length,2,'Each category including My Garage shares the remaining height');
assert(discover.includes('const fillLanding=!compact'),'Narrow screens and accessibility text preserve normal scrolling');
const motion=fs.readFileSync('Motion.tsx','utf8');
assert(motion.includes('FadeSlideIn({ children, delay = 0, style }')&&motion.includes('<Animated.View style={[style,{\n      opacity: progress,'),'Entrance animation preserves caller layout');
assert(discover.includes("surfaceColor={!selected?'#FFFFFF':undefined}")&&discover.includes("backgroundColor={selected?theme.colors.customerBackground:'#FFFFFF'}"),'White Discover landing covers scroll viewport and safe area');
assert(/customerDiscoverCategoryTitle:\{[^}]*fontWeight:'500'/.test(app)&&/customerDiscoverCategoryDetail:\{[^}]*fontWeight:'400'/.test(app),'Use medium category titles and regular descriptions');
assert(discover.includes('features.length+17')&&discover.includes('groups.length+1')&&discover.includes("navigate('myGarage')"),'All five category destinations and truthful counts remain available');
assert(map.includes('styles.customerMapReferenceFrame')&&map.includes('styles.customerMapTradeChips')&&map.includes('Choose from all trades')&&map.includes('<MapMock trades={filtered}'));
assert(!map.includes('<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>'));
console.log('Customer compact Home, Discover, matching navigation and preserved Explore map contract passed.');

assert(home.includes('onContentHeight={fitMeasuredContent}')&&home.includes('fitCustomerHomeMap(heroMapHeight,customerViewport,contentHeight)'));
assert(home.includes("mapFit?.key===fitKey")&&home.includes('mapHomeShortcutGlyphTight'));
assert(home.includes('styles.mapHomeBottomActions,tightHome&&styles.mapHomeBottomActionsTight'));
assert(app.includes("mapHomeBottomActions:{flexGrow:1,flexShrink:0,justifyContent:'space-evenly',gap:10}"));
assert(app.includes('mapHomeBottomActionsTight:{gap:4}'));
assert(home.indexOf('styles.mapHomeBottomActions')<home.indexOf('styles.mapHomeActionStrip')&&home.indexOf('styles.mapHomeActionStrip')<home.indexOf('styles.mapHomeShortcutRow'));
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

 // The fixed-size decorative animation is native-driven, pauses when hidden,
 // and preserves the Discover screen's measured fit and touch targets.
 const discoverArtwork=fs.readFileSync('CustomerDiscoverArtwork.tsx','utf8');
 assert.equal(ts.createSourceFile('CustomerDiscoverArtwork.tsx',discoverArtwork,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX).parseDiagnostics.length,0);
 assert(app.includes("import CustomerDiscoverArtwork from './CustomerDiscoverArtwork'")&&discover.includes('width={Math.min(152,Math.round(width*.39))}'));
 assert(discoverArtwork.includes('height:width*0.64,flexShrink:0')&&discoverArtwork.includes('pointerEvents="none"'));
 assert(discoverArtwork.includes('useNativeDriver:true,isInteraction:false')&&discoverArtwork.includes('if(reduced||!foreground)')&&discoverArtwork.includes('return()=>loop.stop()'));
 assert(!/setInterval\(|setTimeout\(|translateY|scale:/.test(discoverArtwork),'No timer-driven motion, vertical bounce or scale changes');
 const motionModule=fs.readFileSync('lib/customerDiscoverMotion.mjs','utf8');
 const motionBox={exports:{}};
 vm.runInNewContext(ts.transpileModule(motionModule,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:motionBox.exports});
 const {DISCOVER_CYCLE_MS,DISCOVER_REST_PHASE,DISCOVER_ROUTE_TIMES,DISCOVER_ROUTE_OFFSETS,DISCOVER_OPACITY}=motionBox.exports;
 assert.equal(DISCOVER_CYCLE_MS,7200);
 assert.equal(DISCOVER_REST_PHASE,.78);
 assert(DISCOVER_ROUTE_TIMES.length===DISCOVER_ROUTE_OFFSETS.length&&DISCOVER_ROUTE_TIMES[0]===0&&DISCOVER_ROUTE_TIMES.at(-1)===1);
 assert(DISCOVER_ROUTE_OFFSETS.every((x,i)=>x>=0&&x<=122&&(i===0||x>=DISCOVER_ROUTE_OFFSETS[i-1])));
 for(const {inputRange,outputRange} of Object.values(DISCOVER_OPACITY)){
  assert.equal(inputRange.length,outputRange.length);
  assert.equal(inputRange[0],0);assert.equal(inputRange.at(-1),1);
  assert.equal(outputRange[0],outputRange.at(-1),'Loop resets invisibly');
 }
 assert(DISCOVER_OPACITY.calendar.inputRange[2]<DISCOVER_OPACITY.home.inputRange[2]&&DISCOVER_OPACITY.home.inputRange[2]<DISCOVER_OPACITY.document.inputRange[2]&&DISCOVER_OPACITY.document.inputRange[2]<DISCOVER_OPACITY.check.inputRange[2]);
 console.log('Discover artwork: sequenced highlights, seamless loop, fixed drawing bounds and accessibility motion lifecycle passed.');
