const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const a=fs.readFileSync('App.tsx','utf8');const parsed=ts.createSourceFile('App.tsx',a,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);assert.equal(parsed.parseDiagnostics.length,0,parsed.parseDiagnostics.map(d=>d.messageText).join('\n'));
const screen=n=>{const i=a.indexOf('function '+n+'(');assert(i>=0);return a.slice(i,a.indexOf('\nfunction ',i+10))};
const home=screen('TradeHomeScreen'),jobs=screen('TradeJobsScreen'),frame=screen('CompactDashboardFrame');
// White Home canvas must cover content, the scroll viewport and the outer
// safe area behind the floating tab bar, without changing other trade tabs.
const tradeShell=screen('TradeShell');
const shellBackground=tradeShell.match(/const backgroundColor=([^;]+);/)[1];
const theme={colors:{white:'#FFFFFF',proBackground:'#F3F5F4'}};
const resolveBackground=new Function('theme','hideNavigation','current','bottomBackgroundColor','return '+shellBackground);
for(const route of ['tradeHome','tradeJobs','tradeMap','tradeMessages','tradeTools','tradeProfile']){
 assert.equal(resolveBackground(theme,false,route),route==='tradeHome'?theme.colors.white:theme.colors.proBackground);
 assert.equal(resolveBackground(theme,true,route),theme.colors.white);
}
assert.equal(resolveBackground(theme,false,'tradeTools','#FFFFFF'),'#FFFFFF','Approved Tools canvas override is respected');
assert(tradeShell.includes('WorkspaceSafeArea backgroundColor={backgroundColor} topBackgroundColor={headerBackground}'));
assert(tradeShell.includes('darkAndroidHeader?theme.colors.darkTeal:'),'Preserve the approved dark Android header');
assert(home.includes('<CompactDashboardFrame backgroundColor={theme.colors.white} onViewport={setHomeViewport}'));
assert(frame.includes('style={{flex:1,minHeight:0,backgroundColor}}'),'White viewport extends beyond short content');
assert(a.includes('refinedHomePage:{paddingHorizontal:16,paddingTop:6,paddingBottom:14,flexGrow:1,gap:9,backgroundColor:theme.colors.white}'));
assert(/referenceHomeQuickTile:\{[^}]*backgroundColor:theme\.colors\.white,borderWidth:1,borderColor:theme\.colors\.line/.test(a),'White shortcut cards retain their outlines');
assert(/premiumTabBar: \{[^}]*backgroundColor: theme\.colors\.darkTeal/.test(a),'Keep the dark floating tab bar');
console.log('Trade Home white background, safe area, shortcut outlines and other tabs passed');
if(process.argv.includes('--home-background-only'))process.exit(0);

assert(home.includes('showHomePulse&&<TradarrPulse')&&home.includes('showHomeMore&&<>'));
const homeSheet=home.indexOf('<Modal visible={active&&showHomeExtras}');
assert(homeSheet>0&&home.includes('onViewport={setHomeViewport}'));
const mainHome=home.slice(0,homeSheet),moreHome=home.slice(homeSheet);
for(const feature of ['View job offers','Urgent call-outs','Flexible jobs','Active jobs','Merchants','Route jobs'])assert(mainHome.includes(feature));
for(const feature of ['A gap in your diary?','Urgent job matches','Tradar Pulse','Business & settings','Work Preferences','Admin Tools'])assert(moreHome.includes(feature));
assert(!mainHome.includes('A gap in your diary?')&&!mainHome.includes('Urgent job matches'),'No duplicated secondary rows on the main screen');
const availability=fs.readFileSync('HomeReferenceUI.tsx','utf8');
assert(mainHome.includes('WorkAreaMapPreview')&&mainHome.includes('onToggle={()=>changeAvailable(homeOnline!==true)}')&&availability.includes('Go offline')&&availability.includes('Go online'));
assert(mainHome.includes('setShowHomeExtras(true)')&&moreHome.includes('setShowHomeExtras(false)'));
assert(mainHome.includes('incomingOffers.length')&&moreHome.includes('setOffersRefreshKey'),'Urgent matches and refresh remain accessible');
assert(mainHome.includes('setShowHomeOffers(true)')&&mainHome.includes("openJobs('offers',offer.source==='urgent'?'urgent':'flexible',offer.source+':'+offer.offerId)")&&mainHome.includes("openJobs('offers', 'urgent')")&&mainHome.includes("openJobs('offers', 'flexible')")&&mainHome.includes("openJobs('active', 'all')")&&mainHome.includes("navigate('tradeMap')"));
assert(mainHome.includes('<HomeAvailabilityButton online={homeOnline} busy={savingAvailability}')&&availability.includes('onPress={onToggle} disabled={disabled}'),'Keep the single-press availability button on the map');
assert(mainHome.includes('styles.referenceHomeQuickGrid')&&mainHome.includes('styles.referenceActiveJobs')&&mainHome.includes('onPress={openActivity}'),'Home shortcuts, active jobs and notification action must be present');
assert(mainHome.indexOf('styles.referenceHomeMapCard')<mainHome.indexOf('Find your next job')&&mainHome.indexOf('styles.referenceHomeQuickGrid')<mainHome.indexOf('styles.referenceActiveJobs'),'Reference home layout order');
assert(mainHome.includes("navigate('tradeRoutes')"),'Route jobs shortcut opens journey tools');
assert(home.includes('homeViewport>0&&homeViewport<630')&&home.includes('homeMapHeight'),'Map size follows actual safe-area height');
assert(frame.includes('scrollEnabled={overflow}'),'Other compact dashboards retain adaptive overflow');
assert(jobs.includes('<ScrollView style={{flex:1,minHeight:0')&&jobs.includes('nearRows.map(row=>')&&jobs.includes('timedRows.map(row=>renderAgenda')&&jobs.includes('visibleJobs.map(row=>')&&jobs.includes('<JobBoardCard'),'Jobs must render every matching job in a scrollable full-width list');
assert(!jobs.includes('visibleJobs[currentPage]')&&!jobs.includes('Previous job'),'No one-at-a-time pagination');
for(const action of ['respondToOffer','respondToMarketOffer','advanceMarketJob','advanceJob','openDirections','setMarketJourneyEta','loadMarketJobs','changeJobsAvailability',"navigate('tradeAssurance')","navigate('tradePulse')","navigate('tradeRoutes')"])assert(jobs.includes(action));
assert(jobs.includes('<GuideButton role="tradesperson" topic="jobs" light={ANDROID_TRADE_UI} offerMode={jobsView===\'offers\'?currentKind:undefined} onShowOffers=')&&jobs.includes('visible={showJobFilters}')&&jobs.includes('visible={Boolean(selectedJob||acceptedTarget)}'));
assert(jobs.includes('<JobDetailOverview')&&jobs.includes('<TestJobToolPanel')&&jobs.includes('jobBucket(row.job)'));
assert(jobs.includes('accessibilityLabel="Search jobs"')&&jobs.includes('View job history'),'Search and history remain available');
assert(jobs.includes('<JobsNearMap')&&jobs.includes('dayStrip(agendaStart)')&&jobs.includes("linkRow('Open opportunities'"),'Map and schedule use the approved compact workspace');
assert(jobs.includes("['offers','Find work'],['active','My jobs']")&&jobs.includes('changeJobsAvailability(!isReceivingOffers)'),'Compact selector and direct availability');
assert.equal((jobs.match(/linkRow\('Open opportunities'/g)||[]).length,1,'Opportunity action appears once');
const workspace=fs.readFileSync('JobWorkspace.tsx','utf8');
for(const section of ['Job brief','Job progress','Pricing & payment','Open conversation','jobNext(stage)','RECENT CONVERSATION','Job reference'])assert(workspace.includes(section));
assert(workspace.includes("listJobCard:{width:'100%'")&&workspace.includes('activityTrade(job.request.trade)')&&workspace.includes('onPress={onOpen}')&&workspace.includes('s.listJobSegments')&&workspace.includes('onPress={onSave}'),'Full-width trade cards retain real stages and separate view/save actions');
assert(jobs.includes('savedJobKeys.includes(row.key)')&&jobs.includes('tradarr:saved-jobs:')&&jobs.includes('setSavedJobsOnly'),'Saved job filter uses account-scoped local bookmarks');
const artSource=fs.readFileSync('lib/jobArtwork.ts','utf8');
const artJs=ts.transpileModule(artSource,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const artExports={};new Function('exports',artJs)(artExports);
for(const [trade,title,key] of [['Plumbing','Kitchen mixer dripping','tap'],['Plumbing','Water leaking under sink','pipe'],['Locksmith','Front door lock jammed','lock'],['Plumbing','Toilet cistern overflowing','toilet'],['Electrician','Consumer unit replacement','electrical'],['Roofer','Gutter repair','roof'],['Unknown','Odd job','general']])assert.equal(artExports.jobArtwork(trade,title,'').key,key);
assert(a.includes('tradeJobsEmptyArt:{width:146,height:95'),'Preserve the original animation size');
// The Tools hub is now a standalone component. The behavioral fixture exercises it
// and the unchanged customer Discover screen across five viewports via real JSX.
assert(a.includes('<TradeToolsHub'), 'Tools hub stays wired to the app shell');
require('node:child_process').execFileSync(process.execPath,[require('node:path').join(__dirname,'test-tools-entrypoints.mjs')],{stdio:'inherit'});
console.log('Home and Jobs searchable list, history and detail actions passed');

assert(home.includes("from('job_offers')")&&home.includes("from('urgent_request_offers')")&&home.includes('trade-home-all-offers-')&&home.includes('15000')&&home.includes('reviewIncoming(newestOffer)')&&home.includes('<HomeReferenceRequestCard'),'Home visibly reconciles both real offer feeds with direct job review');

assert(home.includes('availableHomeOffers.length===0&&!homeOffersLoading&&!homeOffersError')&&home.includes('<HomeQuietRadar/>'),'Only a confirmed empty feed shows the radar');
const quietRadar=screen('HomeQuietRadar');
assert(quietRadar.includes('Animated.loop')&&quietRadar.includes("outputRange:['0deg','360deg']")&&quietRadar.includes('useReducedMotion()')&&quietRadar.includes('useAppForeground()'),'Radar loops only in foreground and respects reduced motion');
assert(home.includes("openJobs('history','all')")&&home.includes('changeRadius(value)')&&home.includes('While you wait'),'Quiet home actions retain actual job history and radius');
