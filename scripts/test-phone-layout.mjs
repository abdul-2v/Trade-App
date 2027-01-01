import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {androidTradeTabLayout,authLayout,bottomTabLayout,chatAttachmentLayout,keyboardOffset,overflowCanScroll,phoneViewport} from '../lib/phoneLayout.mjs';

const matrix=[
 {name:'small iPhone',width:320,height:568,insets:{top:20},family:'ios',fontScale:1,pixelRatio:2},
 {name:'narrow Android',width:360,height:760,insets:{top:24,bottom:24},family:'android',fontScale:1,pixelRatio:3},
 {name:'standard notched iPhone',width:390,height:844,insets:{top:47,bottom:34},family:'ios',fontScale:1,pixelRatio:3},
 {name:'tall iPhone',width:393,height:852,insets:{top:59,bottom:34},family:'ios',fontScale:1,pixelRatio:3},
 {name:'large Android',width:480,height:1040,insets:{top:24,bottom:28},family:'android',fontScale:1,pixelRatio:2.5},
 {name:'narrow with side insets',width:320,height:568,insets:{top:25,left:24,right:24,bottom:20},family:'android',fontScale:1.4},
 {name:'wide but short window',width:844,height:390,insets:{left:47,right:47,bottom:21},family:'ios',fontScale:1.1},
 {name:'large text',width:390,height:844,insets:{top:47,bottom:34},family:'ios',fontScale:2.7},
 {name:'resized Android keyboard window',width:360,height:260,insets:{top:24,bottom:24},family:'android',fontScale:1.35},
];
for(const input of matrix){
 const target=input.family==='android'?48:44;
 const area=phoneViewport(input),tabs=bottomTabLayout(area,6,target),form=authLayout(area),image=chatAttachmentLayout(area.width);
 assert.equal(area.width,input.width-(input.insets.left||0)-(input.insets.right||0));
 assert.equal(area.height,input.height-(input.insets.top||0)-(input.insets.bottom||0));
 assert.ok(tabs.itemWidth>=target,input.name+' keeps usable touch targets');
 assert.ok(tabs.itemHeight>=target,input.name+' keeps usable touch targets');
 assert.ok(tabs.rows*tabs.columns>=6,input.name+' keeps all 6 controls available');
 const space=area.width-2*(tabs.horizontalMargin+tabs.sidePadding)-(tabs.columns-1)*tabs.gap;
 assert.ok(tabs.itemWidth*tabs.columns<=space,input.name+' cannot clip the trailing item');
 if(tabs.expanded)assert.ok(tabs.expandedWidth+5*target<=space,input.name+' has room for the selected label and five other controls');
 assert.ok(image.width<=Math.floor((area.width-28)*.87-30),input.name+' fits attachments inside chat bubbles');
 if(input.width<360||input.fontScale>1.25)assert.ok(form.stackFields);
 if(input.fontScale>1.4)assert.ok(form.stackRoles);
 if(input.fontScale>1.25)assert.ok(!tabs.expanded,'Do not cram a label into a fixed-height pill at large text');
 if(input.height<470)assert.equal(tabs.itemHeight,target);
 console.log('PASS '+input.name+': '+area.width+'×'+area.height+' safe points, '+tabs.columns+'×'+tabs.rows+' tab layout');
}
assert.equal(bottomTabLayout(phoneViewport(matrix[2])).expanded,true,'Keep the standard expanded selected tab');
assert.equal(bottomTabLayout(phoneViewport(matrix[5]),6,48).rows,2,'Use a centered two-row fallback with severely narrowed insets');
// Match Android’s six labelled tabs on normal devices, but never squeeze
// accessibility text or sacrifice the 48dp targets in narrow windows.
for(const width of [320,360,393,412,480,600]){
 const area=phoneViewport({width,height:800,insets:{top:24,bottom:24},fontScale:1});
 const tabs=androidTradeTabLayout(area);
 assert.equal(tabs.labelled,true,'Android labels at '+width+'dp');
 assert.equal(tabs.rows,1);
 assert.ok(tabs.itemWidth>=48);
 assert.ok(tabs.itemHeight>=48);
 assert.ok(tabs.barHeight>=tabs.itemHeight+12);
}
assert.equal(androidTradeTabLayout(phoneViewport({width:360,height:800,fontScale:1.5})).labelled,false);
assert.equal(androidTradeTabLayout(phoneViewport({width:320,height:800,insets:{left:24,right:24}})).labelled,false);
assert.equal(overflowCanScroll(650,650.1,2,false),false);
assert.equal(overflowCanScroll(650,650.5,2,false),true,'A real physical pixel of overflow enables scroll');
assert.equal(overflowCanScroll(500,700,2,false),true);
assert.equal(overflowCanScroll(500,400,2,true),false,'No unneeded scroll once measured');
assert.equal(overflowCanScroll(0,0,2,true),true,'Compact layout remains reachable before native measurements');
assert.equal(keyboardOffset(86.9),87);
assert.equal(keyboardOffset(-2),0);

const contents=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const app=contents('App.tsx'),auth=contents('AuthScreen.tsx'),recovery=contents('PasswordRecoveryScreen.tsx'),
 phone=contents('PhoneLayout.tsx'),chat=contents('UnifiedMessagesScreen.tsx'),config=JSON.parse(contents('app.json'));
assert.ok(app.includes('<SafeAreaProvider initialMetrics={initialWindowMetrics}>'));
assert.ok((app.match(/useResponsiveTabs\(\)/g)||[]).length===2,'Both existing tab bars share inset-aware layout');
assert.ok(app.includes('scrollWholeFlow')&&app.includes('<FlowOptions {...flowOptionProps}>'));
assert.ok(app.includes('overflowCanScroll(viewport,content,device.pixelRatio'));
assert.ok(auth.includes('layout.stackFields')&&auth.includes('style={styles.roleList}')&&auth.includes('roleList:{gap:10}')&&auth.includes('roleCopy:{flex:1,minWidth:0'),'Registration uses stacked identity fields on tiny screens and always-vertical role choices');
assert.ok(recovery.includes('<PhoneKeyboardFrame'));
assert.ok(phone.includes('measureInWindow')&&phone.includes('keyboardVerticalOffset={offset}'));
assert.ok(chat.includes('chatAttachmentLayout(viewport.width)')&&chat.includes('fittedImage'));
assert.equal(config.expo.android.softwareKeyboardLayoutMode,'resize');
assert.ok(phone.includes("Platform.OS==='android'&&androidLayout.labelled"));
assert.ok(phone.includes('barStyle={barStyle}'));
assert.ok(phone.includes("darkSurface?'light-content':'dark-content'"),'Restore contrasting system icons inside Android dialogs');
for(const route of ['tradeHome','tradeJobs','tradeMap','tradeMessages']){
 assert.ok(new RegExp('<TradeShell current="'+route+'"[^>]* androidHeader').test(app),route+' opts into Android headers');
}
assert.ok(app.includes("ANDROID_TRADE_UI=Platform.OS==='android'")&&app.includes("darkAndroidHeader?'light-content':'dark-content'"));
assert.ok(app.includes('androidLabelled?<Text numberOfLines={1}')&&app.includes("label: 'Tools'"),'All six original Android destinations retain readable labels');
const androidInbox=contents('TradarrInboxScreen.tsx');
assert.ok(androidInbox.includes("Platform.OS==='android'&&role==='tradesperson'")&&androidInbox.includes('light={androidHeader}'));
assert.ok(app.includes('hideNavigation={threadOpen}'), 'Conversation remains a full-screen view with a light system bar');
console.log('PASS Android dark header scope, all six labelled tabs and dialog contrast');

const form=contents('PremiumFormFlow.tsx');
assert.ok(form.includes('viewport.short||viewport.fontScale>1.4||keyboard.shown'));
assert.ok(form.includes("kind==='summary'?'26%':'52%'"),'PDF summary and action blocks must leave room for the preview itself');
assert.ok(form.includes('keyboardShouldPersistTaps="handled"'));
for(const file of ['TradeInvoicesScreen.tsx','TradeQuotesScreen.tsx','TradarrDocumentBuilderScreen.tsx']){
 const editor=contents(file);
 assert.ok(editor.includes('const inlineFooter=useInlineDocumentFooter()'));
 assert.match(editor,/\{inlineFooter&&sectionFooter\}\s*<\/ScrollView>\s*\{!inlineFooter&&sectionFooter\}/);
 assert.ok(editor.includes('<DocumentPreviewRegion kind="summary"'));
 assert.ok(editor.includes('<DocumentPreviewRegion kind="actions"'));
}
const merchants=contents('TradeSuppliersMap.tsx');
// Supplier details now share the draggable sheet, which reserves a map
// viewport and a scrollable details region instead of an old fixed 88% modal.
assert.ok(merchants.includes('availableHeight-126')&&merchants.includes('height:sheetHeight')&&merchants.includes('<SelectedSupplierDetails key={selected.id} selected={selected} height={bodyHeight}')&&merchants.includes('onScroll={'));
assert.ok(merchants.includes('stackSupplierActions&&S.stackedActions'));
assert.ok(merchants.includes('stackSupplierActions&&S.stackedPrimaryButton')&&merchants.includes('style={S.primaryButtonText}'),'Merchant actions retain accessible stacked fallback and wrapping labels');
const appointment=contents('BookingReschedulePanel.tsx');
assert.ok(appointment.includes('stackActions&&s.stackedButtons'));
console.log('PASS document editors/preview, map details and appointment action fallbacks');

// Both messaging roles share a fixed-width conversation. A tab reveal must never
// translate the entire composer off the right or left edge when keyboard layout changes.
const motion=contents('Motion.tsx');
assert.match(motion,/const fixedFrame=heavyMap\|\|route==='messages'\|\|route==='tradeMessages'/);
assert.match(motion,/if\(fixedFrame\)return <View style=\{\{flex:1,minWidth:0,minHeight:0,alignSelf:'stretch'\}\}>/);
assert.match(chat,/root:\{flex:1,minWidth:0,minHeight:0,width:'100%',alignSelf:'stretch'/);
assert.match(chat,/composer:\{width:'100%',minWidth:0,flexDirection:'row'/);
assert.match(chat,/input:\{flex:1,minWidth:0/);
assert.match(chat,/send:\{flexShrink:0,width:44,height:44/);
assert.match(chat,/quickScroller:\{width:'100%',minWidth:0/);
console.log('PASS fixed messaging route and viewport-bound composer for both roles');
