// Protect the chosen system typography and category-first Tradarr Tools design.
// The map and Inbox fixes have separate regression checks.
// Source checks cannot replace screenshots on a real iPhone.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const app=read('App.tsx');
const theme=read('theme.ts');
const map=read('TradeSuppliersMap.tsx');
const inbox=read('InboxEmptyMotion.tsx');
const hub=read('TradeToolsHub.tsx');
const catalog=read('lib/tradeToolsCatalog.ts');
assert.ok(app.includes('<TradeToolsHub')&&hub.includes("section:'category'")&&hub.includes('categoryTools.slice(currentPage*pageSize,(currentPage+1)*pageSize)'),'Keep the category-first tool workspace');
assert.ok(hub.includes('overflowCanScroll(viewport,content')&&hub.includes('fontScale>1.2'),'Only let fitted Tools content scroll when needed; retain large text');
assert.ok(catalog.indexOf("route:'tradeInvoices'")<catalog.indexOf("route:'tradeQuotes'"),'Invoices must remain before quotes');
assert.ok(app.includes("tradeScreen === 'tradeDocuments'"),'Trade document screen route must work');
assert.ok(app.includes("customerScreen === 'customerDocuments'"),'Customer document screen route must work');
// Execute native JSX actions rather than relying on source regex for destinations.
require('node:child_process').execFileSync(process.execPath,['scripts/test-tools-entrypoints.mjs'],{stdio:'inherit'});
assert.ok(!theme.includes("'Georgia'"),'Restore original native sans-serif: no Georgia');
assert.ok(!theme.includes("'Menlo'"),'Restore familiar number styles: no monospaced Menlo');
for(const token of ['editorial','heading','body','numeric']){
 assert.ok(theme.includes(token+": Platform.OS==='ios'?'System':'sans-serif'"),
  token+' must use iPhone system font');
}
assert.ok(map.includes('styles/positron'),'Keep the light merchant map');
assert.ok(!map.includes('brightness(.91) contrast(.99)'),'Do not retint the merchant map');
assert.ok(map.includes('onSubmitEditing={submitMapSearch}')&&map.includes('nearbyExpanded')&&map.includes('data={visible}')&&map.includes('keyExtractor={shop=>shop.id}')&&map.includes('dragHandlers(toggleSheet)')&&!map.includes('scrollEnabled={nearbyExpanded}'),
 'Keep compact map search and expandable supplier results');
assert.ok(map.includes('openDirections={()=>openDirections(selected)}')||map.includes('openDirections(selected)'),'Keep merchant directions intact');
assert.ok(inbox.includes('const receiveScale = flight.interpolate('),'Keep Inbox animation');
assert.ok(!inbox.includes('recipientAura')&&!inbox.includes('receiveGlow'),
 'Keep unwanted receiver orange glow removed');
// Shortcuts use the real existing composers, rather than opening a list.
for(const [route,file,guard] of [
 ['tradeInvoices','TradeInvoicesScreen.tsx',"if(!initialPreviewId&&screen==='list'){\n      startNew()"],
 ['tradeQuotes','TradeQuotesScreen.tsx',"if(!initialDraft&&screen==='list')newQuote()"],
 ['tradeDiary','TradeDiaryScreen.tsx',"if(!editing)startNew(initialDay)"],
]){
 assert.ok(app.includes("initialCreate={tradeCreateEntry==='"+route+"'}"),'Create intent must reach '+route);
 const composer=read(file);
 assert.ok(composer.includes('handledCreate.current=true')&&composer.includes(guard)&&composer.includes('onCreateOpened?.()'),
  'Create mode must wait, open the original composer and consume its intent: '+route);
}
const orbit=app.slice(app.indexOf('function TradeToolsOrbit'),app.indexOf('function CompactDashboardFrame'));
assert.ok(orbit.includes('useNativeDriver:true')&&orbit.includes('isInteraction:false'),'Native decoration must not block user interaction');
assert.ok(orbit.includes('if(reduced||!foreground)return')&&orbit.includes('animation.stop()'),'Animation must pause and clean up');
console.log('PASS: system fonts, category-first Tools, invoices first, unique actions, light map and clean Inbox');

 // Jobs layout and direct availability controls: protect matching and location preferences.
const jobsStart=app.indexOf('function TradeJobsScreen(');
const jobsEnd=app.indexOf('function TradeMapScreen(',jobsStart);
const jobs=app.slice(jobsStart,jobsEnd);
const writer=jobs.slice(jobs.indexOf('const changeJobsAvailability='),jobs.indexOf('const loadJobs ='));
assert.ok(writer.includes(".from('trade_availability')")&&writer.includes(".eq('user_id',user.id)"),'Jobs must persist availability for the authenticated trader');
assert.ok(writer.includes('is_available:next')&&writer.includes('available_until:next?')&&!writer.includes('radius_miles')&&!writer.includes('location_mode'),'Toggle must preserve saved radius and location privacy');
assert.ok(writer.includes('availabilityRequest.current+=1')&&writer.includes('availabilityWrite.current=true'),'Pending reads and duplicate writes must be guarded');
assert.ok(writer.indexOf('setIsReceivingOffers(confirmed)')>writer.indexOf('if(error||!saved)'),'Online label must follow server confirmation');
assert.ok(jobs.includes('changeJobsAvailability(!isReceivingOffers)')&&jobs.includes('Go offline'),'Jobs availability is actionable on the page');
assert.ok(jobs.indexOf("['offers','Find work']")<jobs.indexOf('changeJobsAvailability(!isReceivingOffers)',jobs.indexOf("['offers','Find work']"))&&jobs.indexOf('<JobsNearMap')<jobs.indexOf('nearRows.map(row=>'),'Compact availability precedes the scrollable job list');
assert.ok(jobs.includes('nearRows.map(row=>')&&jobs.includes('visibleJobs.map(row=>')&&jobs.includes('<JobBoardCard')&&jobs.includes('loading||loadingMarket?')&&jobs.includes('offersLoadError?'),'Show all matching jobs; empty state requires a successful load');
assert.ok(jobs.includes('<TradeJobsEmptyMotion online={isReceivingOffers}/>'),'Empty state must have native motion');
const emptyArt=app.slice(app.indexOf('function TradeJobsEmptyMotion('),jobsStart);
assert.ok(emptyArt.includes('useNativeDriver:true')&&emptyArt.includes('isInteraction:false')&&emptyArt.includes('if(reduce||!foreground)return')&&emptyArt.includes('loop.stop()'),'Empty animation must be native, nonblocking and respect accessibility/background');
assert.ok(jobs.includes('height:mapVisible?(ANDROID_TRADE_UI?Math.min(240,Math.max(190,Math.round(jobsWidth*.58))):190):ANDROID_TRADE_UI?58:44')&&read('JobsNearMap.tsx').includes('flex:1,overflow:'),'Expanded Jobs map must fill its taller container');
console.log('PASS: direct Jobs availability, preserved privacy settings, compact layout and accessible animation');

// Actual loader failures are exercised in test-native-assigned-jobs.mjs.
assert.ok(jobs.includes('urgentRequest.current')&&jobs.includes('marketRequest.current'),'Stale refresh responses must not overwrite newer requests');
assert.ok(jobs.includes('Go offline')&&!jobs.includes('onValueChange={()=>{}}'),'Availability card itself is the one real switch action');

// Supplier map uses the same native type hierarchy as the Tools and Jobs screens.
// Reference redesign: retain native font hierarchy, responsive viewport and anchored sheet.
const supplierStyle=(name)=>map.split('\n').find(line=>line.trimStart().startsWith(name+':'));
assert.ok(supplierStyle('title').includes('fontFamily:theme.font.editorial')&&supplierStyle('title').includes('fontWeight:theme.type.titleWeight'),'Map title must match the native app heading');
assert.ok(supplierStyle('panelTitle').includes('fontWeight: theme.type.sectionWeight'),'Nearby suppliers heading must use the shared bold section weight');
assert.ok(supplierStyle('chipText').includes("fontWeight:'600'")&&supplierStyle('chipText').includes('fontFamily:theme.font.heading')&&supplierStyle('chipTextActive').includes("fontWeight:'800'"),'Supplier filter typography must match the app');
assert.ok(supplierStyle('radiusNumber').includes("fontWeight:'700'")&&supplierStyle('radiusNumber').includes('fontFamily:theme.font.numeric'),'Radius numeral must match the app');
assert.ok(supplierStyle('panelHint').includes('fontFamily: theme.font.body')&&supplierStyle('subtitle').includes('fontFamily:theme.font.body'),'Use the native body font');
assert.ok(map.includes('mapArea:{flex:1,minHeight:0')&&map.includes('bottomPanel:{flexShrink:0')&&map.includes('height:sheetHeight')&&map.includes('onResponderMove:moveDrag')&&map.includes('onResponderRelease:(e:GestureResponderEvent)=>endDrag')&&map.includes('style={[S.mapArea,listOnly&&')&&map.includes('style={[S.bottomPanel,'),'Keep a full-width flexible map with an anchored results sheet');
const tradeShell=app.slice(app.indexOf('function TradeShell('),app.indexOf('/** Decorative native motion',app.indexOf('function TradeShell(')));
const phone=read('PhoneLayout.tsx');
const workspaceSafeArea=phone.slice(phone.indexOf('export function WorkspaceSafeArea'),phone.indexOf('// Native Modals'));
assert.ok(workspaceSafeArea.includes("edges={['left','right','bottom']}")&&workspaceSafeArea.includes("edges={['top']} style={{backgroundColor:topBackgroundColor")&&workspaceSafeArea.includes('<StatusBar barStyle={barStyle}/>')&&workspaceSafeArea.includes('topBackgroundColor=backgroundColor'),'Status bar must fill exactly the top inset without recolouring the bottom navigation surround');
assert.ok(tradeShell.includes('<WorkspaceSafeArea backgroundColor={backgroundColor} topBackgroundColor={headerBackground} barStyle=')&&tradeShell.includes('darkAndroidHeader?theme.colors.darkTeal:')&&tradeShell.includes("current==='tradeMap'||current==='tradeMessages'?theme.colors.white:backgroundColor"),'Map and Inbox must match their white headers and other tabs retain their page background');
assert.ok(jobs.includes('topBackgroundColor={theme.colors.jobsBackground}')&&jobs.includes('backgroundColor:theme.colors.jobsBackground'),'Jobs safe area and header must use the same colour token');
const customerShell=app.slice(app.indexOf('function CustomerShell('),app.indexOf('function CustomerNav('));
assert.ok(customerShell.includes('<WorkspaceSafeArea')&&customerShell.includes("current==='messages'?theme.colors.white:backgroundColor"),'Customer Inbox must match its white header too');
const inboxScreen=read('TradarrInboxScreen.tsx');
assert.ok(inboxScreen.includes('<View style={s.titleRow}><View style={s.titleGroup}>')&&inboxScreen.includes('>Inbox</Text><GuideButton role={role} topic="inbox" light={androidHeader}/>')&&inboxScreen.includes("titleGroup:{flexDirection:'row',alignItems:'center'")&&inboxScreen.includes("marginLeft:'auto'"),'Inbox guide must sit beside the left-aligned title while Test stays on the right');
console.log('PASS: shared status bar colours and left-aligned Inbox guide');
assert.ok(map.includes('compactSheetMax=android?Math.round(128*Math.min(viewport.fontScale,1.35)):viewport.fontScale>1.2?')&&map.includes('ListFooterComponent={visible.length?')&&map.includes('straight-line miles</Text>:undefined}'),'Keep compact default sheet and a correctly typed optional footer');
console.log('PASS: matching supplier map typography, flexible rounded map frame and anchored supplier drawer');

// Tapping a selected bottom tab resets its local drill-down without remounting
// the entire screen or making it depend on an unchanged route state.
assert.equal((app.match(/if\(route===current&&onTabReselect\)onTabReselect\(\);else navigate\(route\);/g)||[]).length,2,'Both tab bars must handle reselect separately from navigation');
assert.ok(app.includes("onTabReselect={()=>setTradeHub(overviewHub)}"),'Tools tab must reset category, search and pagination');
assert.ok(app.includes("onTabReselect={()=>setCategory('')}"),'Discover tab must reset categories');
assert.ok(app.includes("studioLeave(()=>{clearHomePreferenceEntry();setPreferencesReturnHome(false);setProfilePage('overview')})"),'Tradesperson Profile tab must return to overview');
const profileScreen=app.split('function CustomerProfileScreen(')[1].split('function TradeShell(')[0];
assert.ok(profileScreen.includes('onTabReselect={closeProfileEditor}'),'Customer Account tab must close its local editor on reselect');
assert.ok(profileScreen.includes('onRequestClose={closeProfileEditor}'),'Native Back and tab reselect must share the guarded close path');
assert.ok(app.includes("onTabReselect={()=>setView('merchants')}"),'Map tab must return from demand without remounting merchants on repeat taps');
assert.ok(app.includes("setJobsView('offers');setOfferFilter('all');setFlexibleMode('all');setJobQuery('');setDetailKey(null)"),'Jobs tab must clear detail and filter state');
assert.ok(read('UnifiedMessagesScreen.tsx').includes('if(selected)requestCloseThread();else {setQuery(\'\');setUnreadOnly(false);}')&&read('UnifiedMessagesScreen.tsx').includes('Your unsent message or attachment will be discarded.'),'Inbox tab reset must guard unsent messages');
console.log('PASS: both bottom bars reset local sections, preserve map and protect unsent messages');

const activity=app.slice(app.indexOf('function RequestsScreen('),app.indexOf('\nfunction ',app.indexOf('function RequestsScreen(')+20));
assert.ok(activity.includes('expandedActivity?shown:shown.slice(0,8)')&&activity.includes('setExpandedActivity(x=>!x)')&&activity.includes('displayed.map(item=>'),'Customer requests remain accessible through Show all');
assert.ok(activity.includes('decisions.map(item=>')&&activity.includes('activityMatches(activityFilter')&&activity.includes('onOpen={()=>openRequest(item)}'),'Decision cards and filters use the actual request records');
const activityUI=read('JobWorkspace.tsx').split('type CustomerActivityJob=')[1].split('const milestones=')[0];
assert.ok(activityUI.includes('ActivityTimeline')&&!activityUI.includes('<Image'),'Customer Activity is photo-free and uses status timelines');
