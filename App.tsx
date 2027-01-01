import GuideButton,{JobGuideHint} from './TradarGuide';
import TradarMark from './TradarMark';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {SafeAreaProvider,SafeAreaView,initialWindowMetrics} from 'react-native-safe-area-context';
import {ModalSafeArea,PhoneKeyboardFrame,WorkspaceSafeArea,usePhoneViewport,useResponsiveTabs} from './PhoneLayout';
import {customerHomeLayout,fitCustomerHomeMap,overflowCanScroll,tradeHomeFirstFold} from './lib/phoneLayout.mjs';
import {withRequestDeadline} from './lib/requestDeadline.mjs';
import {usePendingJobQuotes} from './lib/usePendingJobQuotes';
import {jobQuoteCopy,canShowJobQuote} from './lib/jobQuoteSignals.mjs';
import QuickJobQuote from './QuickJobQuote';
import JobPriceProposals from './JobPriceProposals';
import {JOB_BUDGET_RANGES,budgetRangeFromIssue,withBudgetRange,customerBudgetLabel,jobPriceGuide} from './lib/jobBudget.mjs';
import {appointmentWindow,postedBrief} from './lib/jobAppointment.mjs';
import {MAP_MOTION_BRIDGE,updateMapMotionScript} from './lib/mapMotionBridge.mjs';
import {MAP_LABEL_LAYOUT_SOURCE} from './lib/mapLabelLayout.mjs';
import SwipeNavigation from './SwipeNavigation';
import NextWorkflowScreen,{type NextFeature,type VoiceDraft} from './NextWorkflowScreen';
import {adjacentTabs,type SwipeActions} from './lib/swipeNavigation.mjs';
import type { Session } from '@supabase/supabase-js';
import AuthScreen from './AuthScreen';
import AccountOnboardingScreen from './AccountOnboardingScreen';
import LaunchTransition,{type LaunchState} from './LaunchTransition';
import AppErrorBoundary from './AppErrorBoundary';
import PasswordRecoveryScreen from './PasswordRecoveryScreen';
import TradeSuppliersMap from './TradeSuppliersMap';
import TradeInvoicesScreen from './TradeInvoicesScreen';
import TradeQuotesScreen from './TradeQuotesScreen';
import TradeCustomersScreen from './TradeCustomersScreen';
import TradeDiaryScreen from './TradeDiaryScreen';
import JobPlanning,{usePrivateJobsCalendar,useJobTimingForecasts,type PrivateCalendarJob} from './JobPlanning';
import {combineAgenda,forecastAffectsVisit} from './lib/jobPlanning.mjs';
import TradeProfitScreen from './TradeProfitScreen';
import ReceiptScannerScreen from './ReceiptScannerScreen';
import InnovationScreen from './InnovationScreen';
import {applicable as innovationApplicable} from './lib/innovation.mjs';
import CameraMeasureScreen from './CameraMeasureScreen';
import TradeMaterialsScreen from './TradeMaterialsScreen';
import TradarrDocumentBuilderScreen,{type NativeDocumentKind} from './TradarrDocumentBuilderScreen';
import JobStageActions from './JobStageActions';
import CustomerRequestOverview,{type CustomerDetailTab} from './CustomerRequestOverview';
import {activityStage,activityMatches} from './lib/customerActivity';
import {CUSTOMER_PROFILE_FIELDS,customerProfileChanges,customerProfileValues,type CustomerProfileEditor} from './lib/customerProfileEdits';
import {JobBoardCard,CustomerActivityTile,CustomerDecisionCard,JobDetailOverview,TestJobToolPanel,jobBucket,jobStage,jobDisplayStage,jobMode} from './JobWorkspace';
import {urgentRemaining,countdownLabel,jobMatch,scoreLabel} from './lib/homeRequestMatch.mjs';
import {activeMarketAssignmentStatuses,activeUrgentAssignmentStatuses,assignedJobReadLimit,knownJobEstimate,mergeAssignedJobRows,readJobIdPages} from './lib/assignedJobRows';
import {liveStage,stageActions,type JobDocumentTarget,type StageTool} from './lib/jobStageTools';
import CustomerQuotesScreen from './CustomerQuotesScreen';
import CustomerInvoicesScreen from './CustomerInvoicesScreen';
import TradeTrustScreen from './TradeTrustScreen';
import TradarrSupportScreen from './TradarrSupportScreen';
import TradarrAdminGateway from './TradarrAdminGateway';
import AdminSandboxSession from './AdminSandboxScreen';
import {sandboxStaffClaim,stageName,type SandboxView} from './lib/adminSandbox';
import {useInlinePreview,inlineOffers,inlineRequests,inlineStatus,testId,type InlinePreview,type InlineJob} from './lib/inlineTestJobs';
import TradarrJobAssuranceScreen from './TradarrJobAssuranceScreen';
import TradarrProScreen from './TradarrProScreen';
import {splitPromotedNearby} from './lib/featuredVisibility';
import {lookupUkPostcode} from './lib/postcodeLookup';
import TradarrAccountSafetyScreen from './TradarrAccountSafetyScreen';
import {SettingsHeader,SettingsGroup,SettingsRow} from './AccountSettingsUI';
import {TradeProfileOverview,TradeWorkPreferences} from './TradeProfileUI';
import {StorefrontHero,StorefrontSections,TradeStorefrontStudio,useTradeStorefront} from './TradeStorefront';
import CustomerHomePassportScreen from './CustomerHomePassportScreen';
import CustomerDiscoverArtwork from './CustomerDiscoverArtwork';
import CustomerGridScreen from './CustomerGridScreen';
import TradeGridScreen from './TradeGridScreen';
import TradeRoutePlannerScreen from './TradeRoutePlannerScreen';
import TradeWorkingHoursScreen from './TradeWorkingHoursScreen';
import CustomerOneJobScreen from './CustomerOneJobScreen';
import CustomerFirstFixScreen from './CustomerFirstFixScreen';
import CustomerRescueScreen from './CustomerRescueScreen';
import CustomerPriceLensScreen from './CustomerPriceLensScreen';
import CustomerCollectiveScreen from './CustomerCollectiveScreen';
import CustomerPlanningScreen from './CustomerPlanningScreen';
import TradeCollectiveScreen from './TradeCollectiveScreen';
import TradarrCrewScreen from './TradarrCrewScreen';
import CrewManagerScreen from './CrewManagerScreen';
import TradeBusinessSuiteScreen from './TradeBusinessSuiteScreen';
import TradeToolsHub,{overviewHub,type HubView} from './TradeToolsHub';
import AutomotiveScreen from './AutomotiveScreen';
import type {ToolDestination} from './lib/tradeToolsCatalog';
import type {BusinessFeature,QuoteDraftFromSuite,SmartGridDraft} from './TradeBusinessSuiteScreen';
import WorkAreaMapPreview from './WorkAreaMapPreview';
import JobsNearMap from './JobsNearMap';
import {coarseJobArea,groupJobAreas,jobAreaLabel,ukDayKey,offsetDay,dayStrip,dateHeading,jobTime,orderAgenda} from './lib/jobsWorkspace.mjs';
import {HomeAvailabilityButton,HomeReferenceRequestCard,homeOfferAge,homeAvailabilityTime,homePublicArea,homeRequestTitle,homeRequestDetail} from './HomeReferenceUI';
import {TradarrPulse,CustomerOpportunity,recordPulseSearch,recordPulseProfile} from './TradarrPulse';
import CustomerHomeMapHero from './CustomerHomeMapHero';
import BookingReschedulePanel from './BookingReschedulePanel';
import UnifiedMessagesScreen from './UnifiedMessagesScreen';
import TradarrInboxScreen from './TradarrInboxScreen';
import {isNativePushBuild,notificationIdFromResponse,unregisterPhoneBeforeSignOut} from './lib/pushNotifications';
import {resolveNotificationTarget} from './lib/notificationDestination';
import {confirmedWrite,createLatestRequest,createSingleFlight,runOptionalWrite} from './lib/confirmedWrite.mjs';
import {publicTradeDraft,tradeProfilePatch,type ProfileFields} from './lib/tradeProfilePatch.mjs';
import {createUrgentObservation,freshUrgentLocation,urgentLiveMaxAge,urgentStatusCanTrack,type FreshUrgentLocation} from './lib/urgentObservation.mjs';
import {APPOINTMENT_TIMES,APPOINTMENT_LENGTHS,nextUKDays,ukSlotToISO,advanceISOByMinutes,formatUKDateTime} from './lib/scheduling';
import {rankPublishedRoutes} from './lib/routeMatching';
import {ARRIVAL_ETA_PRESETS,etaAgeLabel,shareJobArrivalEstimate} from './lib/jobJourney';
import type {PublishedRoute,RouteCandidate} from './lib/routeMatching';
import { theme } from './theme';
import {customerVisual as CV,useCustomerMapGlass} from './CustomerDesign';
import { MotionPressable, FadeSlideIn, LiveStatusDot, MovingArrow, ScreenReveal, NavPill, JobMatchJourney, FlowStep, FlowProgressSegment, ChoiceIndicator, StatusSwap, ContentSwap, MapCardReveal, useReducedMotion, useAppForeground } from './Motion';
import { Compass, BarChart3, HandCoins, FileText, Users, Package, TrendingUp, Home as HomeIcon, BriefcaseBusiness, Map as MapIcon, MessageCircle, UserRound, RotateCw, MapPin, Power, Crosshair, Zap, CalendarDays, Inbox, ShieldCheck, ChevronRight, ChevronDown, Camera, Pencil, Route, ArrowLeft, ArrowUp, ArrowRight, Clock3, Send, Search, X, Wrench, Hammer, PlugZap, Flame, Navigation2, SlidersHorizontal, List as ListIcon, Heart, Star, CalendarClock, CheckCircle2, Check, Plus, ClipboardList, CircleHelp, Bell, LockKeyhole, Radar, Sparkles, Bot, FolderLock, Repeat, Globe, ClipboardCheck, Megaphone, Bookmark, Layers, Maximize2, Minimize2, Phone } from 'lucide-react-native';
import { supabase } from './lib/supabase';
import { SymbolView } from 'expo-symbols';
import { WebView } from 'react-native-webview';
import Svg, { Circle as SvgCircle, Path as SvgPath } from 'react-native-svg';
import * as Location from 'expo-location';
import {createForegroundLocationController} from './lib/foregroundLocation.mjs';
import * as ImagePicker from 'expo-image-picker';
import {decodeChatPhotoBase64,detectChatPhotoMime} from './lib/chatPhoto';
import {
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  Easing,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

type TradeCategory =
  | 'Plumber'
  | 'Electrician'
  | 'Builder'
  | 'Heating'
  | 'Locksmith'
  | 'Carpenter'
  | 'Roofer'
  | 'Multi-trade'
  | 'Mechanic'
  | 'Engineer'
  | 'Gas Engineer'
  | 'Handyman'
  | 'Painter & Decorator'
  | 'Plasterer'
  | 'Tiler'
  | 'Bricklayer'
  | 'Landscaper'
  | 'Groundworker'
  | 'Glazier'
  | 'Flooring Fitter'
  | 'Drainage Engineer'
  | 'HVAC Engineer'
  | 'Welder'
  | 'Joiner'
  | 'Appliance Repair'
  | 'Other';

type Trade = {
  id: string;
  name: string;
  role: TradeCategory;
  secondaryTrades?: TradeCategory[];
  secondaryRole?: string;
  distance: number;
  eta: number;
  rating: number;
  reviews: number;
  image: string;
  accent: string;
  callout: number;
  available: boolean;
  verified: boolean;
  insured: boolean;
  gasSafe?: boolean;
  response: number;
  years: number;
  phone: string;
  about: string;
  services: string[];
  mapLatitude?: number;
  mapLongitude?: number;
  nearbyNow?: boolean;
  emergencyOptIn?: boolean;
  serviceRadiusMiles?: number;
  coverageDistanceMiles?: number;
  promoted?: boolean;
};

type CustomerScreen =
  | 'home'
  | 'map'
  | 'profile'
  | 'urgent'
  | 'route'
  | 'booking'
  | 'requests'
  | 'requestDetail'
  | 'customerQuotes'
  | 'customerInvoices'
  | 'customerDocuments'
  | 'customerSupport'
  | 'customerSafety'
  | 'staffConsole'
  | 'myHome'
  | 'myGarage'
  | 'grid'
  | 'oneJob'
  | 'firstFix'
  | 'rescue'
  | 'priceLens'
  | 'cameraMeasure' | 'innovation' | `innovation-${string}`
  | 'customerReceiptReader'
  | 'customerBudget'
  | 'customerHireCheck'
  | 'customerSnags'
  | 'collective'
  | 'discover'
  | 'messages'
  | 'customerProfile'
  | 'savedTrades'
  | 'addressSettings'
  | 'assurance'
  | 'homeHealth' | 'warranties' | 'timeline' | 'quoteIntelligence';

type TradeScreen = 'tradeHome' | 'tradeJobs' | 'tradeMap' | 'tradeMessages' | 'tradeTools' | 'tradeProfile' | 'tradeInvoices' | 'tradeQuotes' | 'tradeCustomers' | 'tradeDiary' | 'tradeProfit' | 'tradeReceiptScanner' | 'tradeMaterials' | 'tradeCameraMeasure' | 'tradeInnovation' | 'tradeDocuments' | 'tradeGrid' | 'tradeCollective' | 'tradeCrew' | 'tradeCrewManager' | 'tradeBusinessSuite' | 'tradeRoutes' | 'tradeHours' | 'tradeTrust' | 'tradeSupport' | 'tradeSafety' | 'tradeStaff' | 'tradePro' | 'tradeAssurance' | 'tradePulse' | 'tradeNext';
type Mode = 'customer' | 'tradesperson' | 'crew';
type TradeJobsEntry = { view: 'offers' | 'active' | 'history'; filter: 'all' | 'urgent' | 'flexible'; detailKey?:string; notificationJobId?:string; agendaDay?:string };

// Both trade Home and Jobs use the same server-side availability rules.
// A missing/failed database result must never be interpreted as "offline".
const tradeAvailabilityActive = (row: { is_available: boolean; available_until: string | null }): boolean =>
  Boolean(row.is_available &&
    (!row.available_until || new Date(row.available_until).getTime() > Date.now()));

type RequestItem = {
  id: string;
  trade: string;
  issue: string;
  urgency: string;
  status: string;
  source?: 'urgent' | 'job' | 'demo';
  testJob?:InlineJob;
};

type DispatchStage = 'form' | 'searching' | 'matched' | 'unavailable';

const distanceMilesBetween = (
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number }
) => {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const earthRadiusMiles = 3958.8;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;

  return earthRadiusMiles * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

const estimatedDispatchEta = (distanceMiles: number) =>
  Math.max(8, Math.min(60, Math.round(7 + distanceMiles * 4)));

const dispatchStatusLabel = (status: string) => {
  if (status === 'matched') return 'Matched';
  if (status === 'en_route') return 'On the way';
  if (status === 'arrived') return 'Arrived';
  if (status === 'completed') return 'Completed';
  if (status === 'cancelled') return 'Cancelled';
  if (status === 'expired') return 'Expired';
  return 'Searching';
};

const marketJobStatusLabel = (status: string, appointment?: Parameters<typeof appointmentWindow>[0]) => {
  if (status === 'posted' || status === 'offered') return 'Waiting for tradesperson';
  if (status === 'accepted') return appointmentWindow(appointment).confirmed?'Booked':'Visit to arrange';
  if (status === 'en_route') return 'On the way';
  if (status === 'arrived') return 'Arrived';
  if (status === 'in_progress') return 'In progress';
  if (status === 'completed') return 'Completed';
  if (status === 'cancelled') return 'Cancelled';
  if (status === 'expired') return 'Expired';
  return 'Waiting for tradesperson';
};

const C = {
  navy: '#111C29',
  navy2: '#1D2B3A',
  navy3: '#2D4052',
  blue: '#375D79',
  cyan: '#D8E7F0',
  green: '#2F8A67',
  greenSoft: '#E7F2EA',
  text: '#1A1D19',
  muted: '#74786F',
  line: '#DDDACE',
  pale: '#EEF2F1',
  white: '#FFFFFF',
  gold: '#D89B32',
  orange: '#E5744C',
  red: '#C94E3E',
  canvas: '#FFFFFF',
  stone: '#E8EFED',
  clay: '#E5744C',
  lime: '#E9D9C4',
  homeInk: '#111C29',
  homeSurface: '#1D2B3A',
  homeStone: '#FFFFFF',
  homeSlate: '#DBE4EB',
};

const DISPLAY_FONT = Platform.OS === 'ios' ? 'Avenir Next' : 'sans-serif';
const ANDROID_TRADE_UI=Platform.OS==='android';

const demoTradeBase = {
  available: true,
  verified: true,
  insured: true,
  phone: '07123456789',
};

const trades: Trade[] = [
  {
    id: 'james',
    name: 'James Carter',
    role: 'Plumber',
    secondaryRole: 'Heating Engineer',
    distance: 0.4,
    eta: 7,
    rating: 4.9,
    reviews: 124,
    image: 'https://i.pravatar.cc/600?img=12',
    accent: '#0A7AFF',
    callout: 50,
    gasSafe: true,
    response: 5,
    years: 10,
    about: 'Experienced plumber covering leaks, blockages, bathrooms and general plumbing repairs.',
    services: ['Leaks & repairs', 'Bathrooms', 'Radiators', 'Installations'],
    mapLatitude: 52.6363,
    mapLongitude: -1.1332,
    ...demoTradeBase,
  },
  {
    id: 'sarah',
    name: 'Sarah Mitchell',
    role: 'Electrician',
    distance: 0.8,
    eta: 9,
    rating: 4.8,
    reviews: 96,
    image: 'https://i.pravatar.cc/600?img=47',
    accent: '#10B981',
    callout: 65,
    response: 7,
    years: 8,
    about: 'Domestic electrician for faults, sockets, lighting and urgent call-outs.',
    services: ['Fault finding', 'Sockets', 'Lighting', 'Rewires'],
    mapLatitude: 52.6418,
    mapLongitude: -1.1188,
    ...demoTradeBase,
  },
  {
    id: 'daniel',
    name: 'Daniel Brooks',
    role: 'Builder',
    distance: 1.2,
    eta: 12,
    rating: 4.7,
    reviews: 88,
    image: 'https://i.pravatar.cc/600?img=11',
    accent: '#16A085',
    callout: 60,
    response: 10,
    years: 12,
    about: 'General builder for brickwork, repairs and property maintenance.',
    services: ['Brickwork', 'Repairs', 'Extensions', 'Maintenance'],
    mapLatitude: 52.6293,
    mapLongitude: -1.1148,
    ...demoTradeBase,
  },
  {
    id: 'marcus',
    name: 'Marcus Green',
    role: 'Heating',
    distance: 1.6,
    eta: 15,
    rating: 4.9,
    reviews: 102,
    image: 'https://i.pravatar.cc/600?img=68',
    accent: '#F97316',
    callout: 70,
    gasSafe: true,
    response: 8,
    years: 14,
    about: 'Heating engineer specialising in boilers, radiators and heating faults.',
    services: ['Boilers', 'Radiators', 'Heating faults', 'Servicing'],
    mapLatitude: 52.6212,
    mapLongitude: -1.1292,
    ...demoTradeBase,
  },
  {
    id: 'liam',
    name: 'Liam Jones',
    role: 'Locksmith',
    distance: 1.8,
    eta: 14,
    rating: 4.8,
    reviews: 74,
    image: 'https://i.pravatar.cc/600?img=5',
    accent: '#7C3AED',
    callout: 55,
    response: 6,
    years: 7,
    about: 'Local locksmith for lockouts, replacements, upgrades and emergency access.',
    services: ['Lockouts', 'Lock changes', 'UPVC locks', 'Security upgrades'],
    mapLatitude: 52.6505,
    mapLongitude: -1.1284,
    ...demoTradeBase,
  },

  // City centre / West End
  { id:'alex-p', name:'Alex Morgan', role:'Plumber', distance:1.1, eta:11, rating:4.7, reviews:63, image:'https://i.pravatar.cc/600?img=13', accent:'#0A7AFF', callout:55, response:9, years:9, about:'Local plumbing repairs and maintenance.', services:['Leaks','Taps','Toilets','Pipework'], mapLatitude:52.6338, mapLongitude:-1.1458, ...demoTradeBase },
  { id:'nina-e', name:'Nina Patel', role:'Electrician', distance:1.4, eta:13, rating:4.9, reviews:118, image:'https://i.pravatar.cc/600?img=49', accent:'#10B981', callout:70, response:6, years:11, about:'Domestic electrical work and fault finding.', services:['Sockets','Lighting','Faults','Consumer units'], mapLatitude:52.6355, mapLongitude:-1.1515, ...demoTradeBase },
  { id:'owen-c', name:'Owen Clarke', role:'Carpenter', distance:1.5, eta:16, rating:4.8, reviews:55, image:'https://i.pravatar.cc/600?img=15', accent:'#8B5E3C', callout:60, response:12, years:13, about:'Carpentry, doors, fitted storage and repairs.', services:['Doors','Shelving','Joinery','Repairs'], mapLatitude:52.6302, mapLongitude:-1.1546, ...demoTradeBase },
  { id:'mia-r', name:'Mia Foster', role:'Roofer', distance:1.9, eta:19, rating:4.6, reviews:47, image:'https://i.pravatar.cc/600?img=45', accent:'#64748B', callout:80, response:14, years:8, about:'Roof repairs, leaks and gutter work.', services:['Leaks','Tiles','Gutters','Repairs'], mapLatitude:52.6427, mapLongitude:-1.1532, ...demoTradeBase },

  // Highfields / Spinney Hills
  { id:'aaron-b', name:'Aaron Singh', role:'Builder', distance:1.0, eta:10, rating:4.8, reviews:91, image:'https://i.pravatar.cc/600?img=14', accent:'#16A085', callout:65, response:8, years:15, about:'General building and property repairs.', services:['Brickwork','Repairs','Plastering','Maintenance'], mapLatitude:52.6278, mapLongitude:-1.1235, ...demoTradeBase },
  { id:'leah-p', name:'Leah Williams', role:'Plumber', distance:0.9, eta:8, rating:4.9, reviews:139, image:'https://i.pravatar.cc/600?img=44', accent:'#0A7AFF', callout:50, response:5, years:10, about:'Fast local plumbing and emergency leak repairs.', services:['Leaks','Taps','Showers','Toilets'], mapLatitude:52.6257, mapLongitude:-1.1192, ...demoTradeBase },
  { id:'sam-h', name:'Sam Roberts', role:'Heating', distance:1.3, eta:12, rating:4.7, reviews:77, image:'https://i.pravatar.cc/600?img=16', accent:'#F97316', callout:75, gasSafe:true, response:9, years:12, about:'Boiler and heating engineer.', services:['Boilers','Heating','Radiators','Servicing'], mapLatitude:52.6238, mapLongitude:-1.1152, ...demoTradeBase },
  { id:'zoe-l', name:'Zoe Evans', role:'Locksmith', distance:1.7, eta:15, rating:4.8, reviews:59, image:'https://i.pravatar.cc/600?img=48', accent:'#7C3AED', callout:60, response:7, years:6, about:'Lockouts and home security upgrades.', services:['Lockouts','Locks','UPVC','Security'], mapLatitude:52.6318, mapLongitude:-1.1116, ...demoTradeBase },

  // Belgrave / Rushey Mead
  { id:'jay-p', name:'Jay Shah', role:'Plumber', distance:2.2, eta:16, rating:4.9, reviews:143, image:'https://i.pravatar.cc/600?img=17', accent:'#0A7AFF', callout:55, response:5, years:14, about:'Plumbing and bathroom specialist.', services:['Bathrooms','Leaks','Pipework','Showers'], mapLatitude:52.6504, mapLongitude:-1.1197, ...demoTradeBase },
  { id:'amy-e', name:'Amy Collins', role:'Electrician', distance:2.4, eta:18, rating:4.7, reviews:69, image:'https://i.pravatar.cc/600?img=43', accent:'#10B981', callout:65, response:10, years:9, about:'Domestic electrician and testing.', services:['Lighting','Sockets','Testing','Faults'], mapLatitude:52.6577, mapLongitude:-1.1125, ...demoTradeBase },
  { id:'dylan-r', name:'Dylan Reed', role:'Roofer', distance:2.6, eta:21, rating:4.6, reviews:52, image:'https://i.pravatar.cc/600?img=18', accent:'#64748B', callout:85, response:15, years:11, about:'Roof repairs and guttering.', services:['Roof repairs','Tiles','Gutters','Flat roofs'], mapLatitude:52.6627, mapLongitude:-1.1264, ...demoTradeBase },
  { id:'hana-c', name:'Hana Khan', role:'Carpenter', distance:2.1, eta:17, rating:4.9, reviews:81, image:'https://i.pravatar.cc/600?img=46', accent:'#8B5E3C', callout:60, response:8, years:10, about:'Joinery and fitted furniture.', services:['Joinery','Doors','Storage','Repairs'], mapLatitude:52.6552, mapLongitude:-1.1337, ...demoTradeBase },

  // Humberstone / North Evington
  { id:'ryan-p', name:'Ryan Cooper', role:'Plumber', distance:1.3, eta:11, rating:4.8, reviews:105, image:'https://i.pravatar.cc/600?img=19', accent:'#0A7AFF', callout:55, response:7, years:11, about:'Plumbing repairs and call-outs.', services:['Leaks','Taps','Toilets','Radiators'], mapLatitude:52.6392, mapLongitude:-1.0965, ...demoTradeBase },
  { id:'ava-b', name:'Ava Turner', role:'Builder', distance:1.6, eta:15, rating:4.7, reviews:72, image:'https://i.pravatar.cc/600?img=42', accent:'#16A085', callout:70, response:12, years:9, about:'Building repairs and renovation work.', services:['Repairs','Brickwork','Renovation','Plastering'], mapLatitude:52.6336, mapLongitude:-1.1016, ...demoTradeBase },
  { id:'harry-e', name:'Harry Price', role:'Electrician', distance:1.5, eta:13, rating:4.9, reviews:112, image:'https://i.pravatar.cc/600?img=20', accent:'#10B981', callout:70, response:6, years:13, about:'Electrical faults, upgrades and installations.', services:['Faults','Sockets','Lighting','Upgrades'], mapLatitude:52.6451, mapLongitude:-1.1027, ...demoTradeBase },
  { id:'ruby-h', name:'Ruby Hall', role:'Heating', distance:1.8, eta:16, rating:4.8, reviews:83, image:'https://i.pravatar.cc/600?img=41', accent:'#F97316', callout:75, gasSafe:true, response:8, years:10, about:'Gas and heating engineer.', services:['Boilers','Gas','Heating','Servicing'], mapLatitude:52.6495, mapLongitude:-1.0944, ...demoTradeBase },

  // Evington / Crown Hills
  { id:'tom-l', name:'Tom Bennett', role:'Locksmith', distance:1.9, eta:14, rating:4.6, reviews:41, image:'https://i.pravatar.cc/600?img=21', accent:'#7C3AED', callout:55, response:9, years:5, about:'Emergency lockouts and replacement locks.', services:['Lockouts','Locks','Keys','UPVC'], mapLatitude:52.6218, mapLongitude:-1.0907, ...demoTradeBase },
  { id:'ella-c', name:'Ella Morris', role:'Carpenter', distance:2.0, eta:18, rating:4.9, reviews:88, image:'https://i.pravatar.cc/600?img=40', accent:'#8B5E3C', callout:65, response:10, years:12, about:'Carpentry, doors and custom storage.', services:['Doors','Storage','Joinery','Repairs'], mapLatitude:52.6167, mapLongitude:-1.1045, ...demoTradeBase },
  { id:'noah-b', name:'Noah Ward', role:'Builder', distance:2.2, eta:20, rating:4.8, reviews:97, image:'https://i.pravatar.cc/600?img=22', accent:'#16A085', callout:70, response:11, years:16, about:'Extensions, brickwork and general building.', services:['Extensions','Brickwork','Repairs','Renovation'], mapLatitude:52.6142, mapLongitude:-1.0961, ...demoTradeBase },
  { id:'isla-r', name:'Isla Hughes', role:'Roofer', distance:2.4, eta:22, rating:4.7, reviews:66, image:'https://i.pravatar.cc/600?img=39', accent:'#64748B', callout:85, response:14, years:8, about:'Roof repairs, gutters and emergency leaks.', services:['Leaks','Tiles','Gutters','Flat roofs'], mapLatitude:52.6104, mapLongitude:-1.1115, ...demoTradeBase },

  // Knighton / Clarendon Park
  { id:'ben-p', name:'Ben Taylor', role:'Plumber', distance:2.6, eta:18, rating:4.9, reviews:154, image:'https://i.pravatar.cc/600?img=23', accent:'#0A7AFF', callout:55, response:5, years:15, about:'Plumbing and heating repairs.', services:['Leaks','Bathrooms','Heating','Pipework'], mapLatitude:52.6089, mapLongitude:-1.1268, ...demoTradeBase },
  { id:'grace-e', name:'Grace Murphy', role:'Electrician', distance:2.8, eta:20, rating:4.8, reviews:92, image:'https://i.pravatar.cc/600?img=38', accent:'#10B981', callout:70, response:8, years:11, about:'Domestic electrical installation and repairs.', services:['Lighting','Sockets','Rewires','Testing'], mapLatitude:52.6027, mapLongitude:-1.1328, ...demoTradeBase },
  { id:'leo-c', name:'Leo Martin', role:'Carpenter', distance:2.7, eta:21, rating:4.7, reviews:61, image:'https://i.pravatar.cc/600?img=24', accent:'#8B5E3C', callout:65, response:12, years:9, about:'Joinery, doors and fitted storage.', services:['Joinery','Doors','Shelving','Storage'], mapLatitude:52.6054, mapLongitude:-1.1432, ...demoTradeBase },
  { id:'maya-b', name:'Maya Wilson', role:'Builder', distance:3.0, eta:24, rating:4.8, reviews:75, image:'https://i.pravatar.cc/600?img=37', accent:'#16A085', callout:75, response:13, years:10, about:'Property refurbishment and building work.', services:['Refurbishment','Brickwork','Repairs','Plastering'], mapLatitude:52.6124, mapLongitude:-1.1507, ...demoTradeBase },

  // Braunstone / Western Park
  { id:'adam-h', name:'Adam Lewis', role:'Heating', distance:3.2, eta:23, rating:4.7, reviews:84, image:'https://i.pravatar.cc/600?img=25', accent:'#F97316', callout:75, gasSafe:true, response:10, years:13, about:'Boilers, heating faults and servicing.', services:['Boilers','Heating','Radiators','Servicing'], mapLatitude:52.6231, mapLongitude:-1.1764, ...demoTradeBase },
  { id:'lucy-l', name:'Lucy Walker', role:'Locksmith', distance:3.3, eta:22, rating:4.9, reviews:73, image:'https://i.pravatar.cc/600?img=36', accent:'#7C3AED', callout:60, response:7, years:8, about:'Lockouts and security upgrades.', services:['Lockouts','Locks','UPVC','Security'], mapLatitude:52.6311, mapLongitude:-1.1822, ...demoTradeBase },
  { id:'ethan-r', name:'Ethan Scott', role:'Roofer', distance:3.5, eta:25, rating:4.6, reviews:54, image:'https://i.pravatar.cc/600?img=26', accent:'#64748B', callout:85, response:15, years:10, about:'Roof leaks, tiles and gutters.', services:['Roof leaks','Tiles','Gutters','Repairs'], mapLatitude:52.6414, mapLongitude:-1.1785, ...demoTradeBase },
  { id:'sophia-p', name:'Sophia King', role:'Plumber', distance:3.4, eta:24, rating:4.8, reviews:109, image:'https://i.pravatar.cc/600?img=35', accent:'#0A7AFF', callout:55, response:8, years:12, about:'Domestic plumbing and bathroom work.', services:['Bathrooms','Leaks','Taps','Showers'], mapLatitude:52.6482, mapLongitude:-1.1701, ...demoTradeBase },

  // Beaumont Leys / Abbey
  { id:'jack-b', name:'Jack Young', role:'Builder', distance:3.6, eta:26, rating:4.7, reviews:68, image:'https://i.pravatar.cc/600?img=27', accent:'#16A085', callout:70, response:13, years:14, about:'General building and exterior repairs.', services:['Brickwork','Repairs','Fencing','Maintenance'], mapLatitude:52.6672, mapLongitude:-1.1664, ...demoTradeBase },
  { id:'chloe-e', name:'Chloe Baker', role:'Electrician', distance:3.8, eta:27, rating:4.8, reviews:95, image:'https://i.pravatar.cc/600?img=34', accent:'#10B981', callout:70, response:9, years:10, about:'Electrical repairs and installations.', services:['Sockets','Lighting','Faults','Testing'], mapLatitude:52.6743, mapLongitude:-1.1514, ...demoTradeBase },
  { id:'mason-c', name:'Mason Hill', role:'Carpenter', distance:3.7, eta:28, rating:4.6, reviews:49, image:'https://i.pravatar.cc/600?img=28', accent:'#8B5E3C', callout:60, response:16, years:7, about:'Carpentry repairs and fitted furniture.', services:['Doors','Joinery','Shelving','Repairs'], mapLatitude:52.6691, mapLongitude:-1.1377, ...demoTradeBase },
  { id:'lily-h', name:'Lily Green', role:'Heating', distance:4.0, eta:29, rating:4.9, reviews:121, image:'https://i.pravatar.cc/600?img=33', accent:'#F97316', callout:80, gasSafe:true, response:8, years:15, about:'Boiler servicing and central heating.', services:['Boilers','Heating','Servicing','Radiators'], mapLatitude:52.6637, mapLongitude:-1.1439, ...demoTradeBase },

  // A few offline profiles to test the Available filter
  { id:'offline-p', name:'Chris Adams', role:'Plumber', distance:2.5, eta:25, rating:4.6, reviews:44, image:'https://i.pravatar.cc/600?img=29', accent:'#0A7AFF', callout:50, available:false, verified:true, insured:true, response:18, years:7, phone:'07123456784', about:'Local plumber.', services:['Leaks','Taps'], mapLatitude:52.6182, mapLongitude:-1.1638 },
  { id:'offline-e', name:'Emily Stone', role:'Electrician', distance:3.1, eta:30, rating:4.5, reviews:37, image:'https://i.pravatar.cc/600?img=32', accent:'#10B981', callout:65, available:false, verified:true, insured:true, response:20, years:6, phone:'07123456785', about:'Domestic electrician.', services:['Sockets','Lighting'], mapLatitude:52.6532, mapLongitude:-1.1584 },
  { id:'offline-r', name:'Luke Parker', role:'Roofer', distance:4.2, eta:34, rating:4.7, reviews:58, image:'https://i.pravatar.cc/600?img=30', accent:'#64748B', callout:85, available:false, verified:true, insured:true, response:22, years:9, phone:'07123456786', about:'Roof repairs and gutter work.', services:['Tiles','Gutters'], mapLatitude:52.6574, mapLongitude:-1.0868 },
  { id:'offline-l', name:'Freya Moore', role:'Locksmith', distance:4.4, eta:32, rating:4.8, reviews:62, image:'https://i.pravatar.cc/600?img=31', accent:'#7C3AED', callout:60, available:false, verified:true, insured:true, response:16, years:8, phone:'07123456787', about:'Locksmith and security upgrades.', services:['Locks','UPVC'], mapLatitude:52.6073, mapLongitude:-1.0859 },
];
type AppSymbol = {
  ios: string;
  android: string;
};

const categories: { icon: AppSymbol; label: TradeCategory | 'More' }[] = [
  { icon: { ios: 'wrench.and.screwdriver.fill', android: 'plumbing' }, label: 'Plumber' },
  { icon: { ios: 'bolt.fill', android: 'electrical_services' }, label: 'Electrician' },
  { icon: { ios: 'hammer.fill', android: 'construction' }, label: 'Builder' },
  { icon: { ios: 'flame.fill', android: 'local_fire_department' }, label: 'Heating' },
  { icon: { ios: 'lock.fill', android: 'lock' }, label: 'Locksmith' },
  { icon: { ios: 'wrench.adjustable.fill', android: 'carpenter' }, label: 'Carpenter' },
  { icon: { ios: 'house.fill', android: 'roofing' }, label: 'Roofer' },
  { icon: { ios: 'ellipsis', android: 'more_horiz' }, label: 'More' },
];

const customerCategoryOrder: TradeCategory[] = [
  'Plumber',
  'Electrician',
  'Builder',
  'Heating',
  'Carpenter',
  'Locksmith',
  'Roofer',
  'Multi-trade',
  'Mechanic',
  'Engineer',
  'Gas Engineer',
  'Handyman',
  'Painter & Decorator',
  'Plasterer',
  'Tiler',
  'Bricklayer',
  'Landscaper',
  'Groundworker',
  'Glazier',
  'Flooring Fitter',
  'Drainage Engineer',
  'HVAC Engineer',
  'Welder',
  'Joiner',
  'Appliance Repair',
  'Other',
];

const categoryDescriptions: Record<TradeCategory, string> = {
  Plumber: 'Leaks, taps, toilets & pipework',
  Electrician: 'Power, sockets, lighting & faults',
  Builder: 'Repairs, brickwork & renovations',
  Heating: 'Boilers, radiators & heating faults',
  Locksmith: 'Lockouts, locks & home security',
  Carpenter: 'Doors, joinery & fitted storage',
  Roofer: 'Leaks, tiles, gutters & roof repairs',
  "Multi-trade": "General repairs, maintenance & multiple trades",
  "Mechanic": "Vehicle diagnostics, maintenance & repairs",
  "Engineer": "Engineering, inspection & technical repairs",
  "Gas Engineer": "Gas appliances, boilers & gas safety",
  "Handyman": "Small repairs, assembly & maintenance",
  "Painter & Decorator": "Painting, wallpaper & decorating",
  "Plasterer": "Skimming, rendering & plaster repairs",
  "Tiler": "Wall and floor tiling",
  "Bricklayer": "Brickwork, walls & masonry",
  "Landscaper": "Gardens, patios & outdoor work",
  "Groundworker": "Foundations, excavation & drainage",
  "Glazier": "Windows, glass & glazing repairs",
  "Flooring Fitter": "Floor fitting, repairs & preparation",
  "Drainage Engineer": "Blocked drains & drainage inspection",
  "HVAC Engineer": "Ventilation, air conditioning & heating",
  "Welder": "Metalwork, fabrication & welding",
  "Joiner": "Doors, stairs & fitted woodwork",
  "Appliance Repair": "Domestic appliance fault finding & repair",
  "Other": "Other specialist trade services",
};

const serviceCatalog: Record<TradeCategory, string[]> = {
  Plumber: ['Emergency leak', 'Blocked drain', 'Toilet repair', 'Taps & pipework', 'Bathroom plumbing', 'Other plumbing job'],
  Electrician: ['Power fault', 'Sockets & switches', 'Lighting', 'Consumer unit', 'Electrical testing', 'Other electrical job'],
  Builder: ['General repair', 'Brickwork', 'Plastering', 'Renovation', 'Extension work', 'Other building job'],
  Heating: ['No heating', 'Boiler fault', 'Boiler service', 'Radiator issue', 'Central heating', 'Other heating job'],
  Locksmith: ['Locked out', 'Replace a lock', 'UPVC lock repair', 'Security upgrade', 'Key or access issue', 'Other locksmith job'],
  Carpenter: ['Door repair', 'Fitted storage', 'Shelving', 'Joinery repair', 'Furniture work', 'Other carpentry job'],
  Roofer: ['Roof leak', 'Broken tiles', 'Guttering', 'Flat roof', 'Roof inspection', 'Other roofing job'],
  "Multi-trade": ["General repairs","Property maintenance","Multiple trade job"],
  "Mechanic": ["Vehicle diagnostics","Vehicle repair","Servicing"],
  "Engineer": ["Inspection","Technical repair","Engineering work"],
  "Gas Engineer": ["Gas appliance repair","Boiler servicing","Gas safety check"],
  "Handyman": ["General repair","Furniture assembly","Maintenance"],
  "Painter & Decorator": ["Interior painting","Exterior painting","Wallpapering"],
  "Plasterer": ["Skimming","Rendering","Plaster repair"],
  "Tiler": ["Wall tiling","Floor tiling","Tile repair"],
  "Bricklayer": ["Brickwork","Wall repair","Repointing"],
  "Landscaper": ["Garden maintenance","Patio","Landscaping"],
  "Groundworker": ["Excavation","Foundations","Groundworks"],
  "Glazier": ["Window repair","Glass replacement","Glazing"],
  "Flooring Fitter": ["Floor fitting","Floor repair","Floor preparation"],
  "Drainage Engineer": ["Blocked drain","Drain inspection","Drain repair"],
  "HVAC Engineer": ["Air conditioning","Ventilation","HVAC maintenance"],
  "Welder": ["Metal fabrication","Welding repair","Metalwork"],
  "Joiner": ["Joinery","Door fitting","Fitted furniture"],
  "Appliance Repair": ["Appliance fault","Appliance repair","Maintenance"],
  "Other": ["Describe your job"],
};

function AppIcon({
  icon,
  size = 22,
  color = C.text,
}: {
  icon: AppSymbol;
  size?: number;
  color?: string;
}) {
  return (
    <SymbolView
      name={{ ios: icon.ios, android: icon.android, web: icon.android } as any}
      tintColor={color}
      size={size}
    />
  );
}

export default function App() {
  // A render crash anywhere in the customer, Crew, trader or admin flows
  // should show a recoverable screen, rather than a silent blank view.
  const [restartKey,setRestartKey]=useState(0);
  return <SafeAreaProvider initialMetrics={initialWindowMetrics}>
    <AppErrorBoundary onRestart={()=>setRestartKey(x=>x+1)}>
      <LaunchSession key={restartKey}/>
    </AppErrorBoundary>
  </SafeAreaProvider>;
}

function LaunchSession(){
  const [startup,setStartup]=useState<LaunchState>({ready:false,destination:'other'});
  return <LaunchTransition {...startup}><TradarrApp onLaunchStateChange={setStartup}/></LaunchTransition>;
}

function TradarrApp({onLaunchStateChange}:{onLaunchStateChange:(state:LaunchState)=>void}) {
  const [session, setSession] = useState<Session | null>(null);
  const signedInUserIdRef=useRef<string|null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError,setAuthError]=useState('');
  const [sessionCheckNonce,setSessionCheckNonce]=useState(0);
  const [accountType, setAccountType] = useState<'customer' | 'tradesperson' | 'crew'>('customer');
  const [onboardingOwner,setOnboardingOwner]=useState<string|null>(null);
  const [recoveringPassword, setRecoveringPassword] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');

  useEffect(() => {
    let active = true;
    let revision=0;
    let verifiedOwner:string|null=null;
    let scheduled:ReturnType<typeof setTimeout>|undefined;
    const current=(version:number)=>active&&version===revision;
    const verifyRole=async(userId:string,version:number)=>{
      const roleResult=await withRequestDeadline(
        ()=>supabase.from('profiles').select('account_type,onboarding_completed_at').eq('id',userId).maybeSingle(),
        10000,'Account verification timed out');
      if(!current(version)||signedInUserIdRef.current!==userId)return;
      const {data:sessionState,error:sessionError}=await withRequestDeadline(
        ()=>supabase.auth.getSession(),10000,'Account session verification timed out');
      if(!current(version)||signedInUserIdRef.current!==userId)return;
      if(sessionError)throw sessionError;
      if(sessionState.session?.user.id!==userId)throw new Error('Account changed. Please sign in again.');
      if(roleResult.error||!roleResult.data)
        throw new Error(roleResult.error?.message||'Your account profile could not be loaded.');
      const accountRole:Mode=roleResult.data.account_type==='crew'?'crew':
        roleResult.data.account_type==='tradesperson'?'tradesperson':'customer';
      setAccountType(accountRole);
      // Only the first verified identity sets the mode. A token refresh
      // must not reset a selected workspace or the admin gateway.
      if(verifiedOwner!==userId){
        setMode(accountRole);
        setOnboardingOwner(!roleResult.data.onboarding_completed_at?userId:null);
      }else if(roleResult.data.onboarding_completed_at){
        setOnboardingOwner(previous=>previous===userId?null:previous);
      }
      verifiedOwner=userId;
      setAuthError('');
    };

    const loadSession = async () => {
      const version=++revision;
      try{
        const {data,error}=await withRequestDeadline(
          ()=>supabase.auth.getSession(),10000,'Account session timed out');
        if(!current(version))return;
        if(error)throw error;
        const userId=data.session?.user.id??null;
        signedInUserIdRef.current=userId;
        setSession(data.session);
        if(userId)await verifyRole(userId,version);
        else if(current(version))setAuthError('');
      }catch(error:any){
        if(current(version))setAuthError(error?.message||'Could not restore your account. Check your connection.');
      }finally{
        if(current(version))setAuthLoading(false);
      }
    };

    loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      const version=++revision;
      if(scheduled!==undefined)clearTimeout(scheduled);
      if (event === 'PASSWORD_RECOVERY') setRecoveringPassword(true);
      const newUserId=nextSession?.user.id??null;
      const switchedAccount=signedInUserIdRef.current!==newUserId;
      signedInUserIdRef.current=newUserId;
      if(switchedAccount){
        verifiedOwner=null;
        setOnboardingOwner(null);
        setNativeConversationId(null);
        setNativeActivity(false);
      }
      setSession(nextSession);

      if (!newUserId) {
        verifiedOwner=null;
        if(event==='SIGNED_OUT'){setRecoveringPassword(false);setRecoveryEmail('');}
        setAuthError('');
        setAuthLoading(false);
        setMode('customer');
        setNativeConversationId(null);
        setNativeActivity(false);
        return;
      }

      if(verifiedOwner!==newUserId)setAuthLoading(true);
      // Leave the Supabase auth callback before starting another auth request.
      scheduled=setTimeout(async () => {
        try{
          if(!current(version))return;
          await verifyRole(newUserId,version);
        }catch(e:any){
          if(current(version))setAuthError(e?.message||'Unable to verify your account while offline.');
        }finally{
          if(current(version))setAuthLoading(false);
        }
      }, 0);
    });

    return () => {
      active = false;
      ++revision;
      if(scheduled!==undefined)clearTimeout(scheduled);
      subscription.unsubscribe();
    };
  }, [sessionCheckNonce]);

  // The native Expo updater already downloads at launch and applies on a
  // subsequent cold start. Never force a reload after a customer starts a form.


  const [mode, setMode] = useState<Mode>('customer');
  const [adminSandbox,setAdminSandbox]=useState<{owner:string;view:SandboxView}|null>(null);
  const adminUser=sandboxStaffClaim(session?.user)?session?.user.id:undefined;
  const inlinePreview=useInlinePreview(adminUser);
  useEffect(()=>{
    if(adminSandbox&&adminSandbox.owner!==adminUser)setAdminSandbox(null);
  },[adminSandbox,adminUser]);
  const openAdminSandbox=(view:SandboxView)=>{
    if(adminUser&&mode!=='crew')setAdminSandbox({owner:adminUser,view});
  };
  const sandboxJobs=adminUser?()=>openAdminSandbox('jobs'):undefined;
  const [customerScreen, setCustomerScreen] = useState<CustomerScreen>('home');
  const planningLeaveGuard=useRef<((leave:()=>void)=>void)|null>(null);
  const workingHoursLeaveGuard=useRef<((leave:()=>void)=>void)|null>(null);
  const oneJobLeaveGuard=useRef<((leave:()=>void)=>void)|null>(null);
  const firstFixLeaveGuard=useRef<((leave:()=>void)=>void)|null>(null);
  const customersLeaveGuard=useRef<((leave:()=>void)=>void)|null>(null);
  const diaryLeaveGuard=useRef<((leave:()=>void)=>void)|null>(null);
  const priceLensLeaveGuard=useRef<((leave:()=>void)=>void)|null>(null);
  const [homeBackScreen,setHomeBackScreen]=useState<CustomerScreen>('home');
  const [tradeScreen, setTradeScreen] = useState<TradeScreen>('tradeHome');
  const [nativeNotificationId,setNativeNotificationId]=useState<string|null>(null);
  const [nativeConversationId,setNativeConversationId]=useState<string|null>(null);
  const [nativeActivity,setNativeActivity]=useState(false);
  const [nativeJobRequest,setNativeJobRequest]=useState<{owner:string;id:string}|null>(null);
  const [nativeQuoteRecord,setNativeQuoteRecord]=useState<{owner:string;id:string}|null>(null);
  const [nativeInvoiceRecord,setNativeInvoiceRecord]=useState<{owner:string;id:string}|null>(null);
  const [nativeGridRecord,setNativeGridRecord]=useState<{owner:string;id:string}|null>(null);
  useEffect(()=>{if((mode==='customer'&&customerScreen!=='grid')||(mode==='tradesperson'&&tradeScreen!=='tradeGrid'))setNativeGridRecord(null);},[mode,customerScreen,tradeScreen]);
  useEffect(()=>{if(mode!=='customer'||customerScreen!=='customerInvoices')setNativeInvoiceRecord(null);},[mode,customerScreen]);
  const consumeNativeInbox=()=>{
    setNativeConversationId(null);
    setNativeActivity(false);
  };
  const signOutFromTradarr=async()=>{
    let cleanupFailed=false,timer:ReturnType<typeof setTimeout>|undefined;
    try{
      await Promise.race([
        unregisterPhoneBeforeSignOut(),
        new Promise<never>((_,reject)=>{
          timer=setTimeout(()=>reject(new Error('Phone deregistration timed out')),4000);
        })
      ]);
    }catch{
      cleanupFailed=true;
    }finally{
      if(timer)clearTimeout(timer);
    }
    // A routine sign-out is specific to this phone; other Trade sessions
    // (including the website) keep their own refresh tokens.
    const outcome=await supabase.auth.signOut({scope:'local'});
    if(cleanupFailed&&!outcome.error){
      Alert.alert('Phone alert reminder',
       'This phone could not confirm notification deregistration before sign-out. If alerts from the old account continue, sign back into it to disable phone alerts.');
    }
    return outcome;
  };
  const [businessFeature,setBusinessFeature]=useState<BusinessFeature>('radar');
  const [nextFeature,setNextFeature]=useState<NextFeature>('smartDay');
  const [voiceInvoiceDraft,setVoiceInvoiceDraft]=useState<VoiceDraft|null>(null);
  const [businessQuoteDraft,setBusinessQuoteDraft]=useState<QuoteDraftFromSuite|null>(null);
  const [invoicePreviewId,setInvoicePreviewId]=useState<string|null>(null);
  const [tradeCreateEntry,setTradeCreateEntry]=useState<TradeScreen|null>(null);
  const [crewEntry,setCrewEntry]=useState<'browse'|'post'|'available'>('browse');
  const [materialKitPreviewId,setMaterialKitPreviewId]=useState<string|null>(null);
  const [tradeJobLink,setTradeJobLink]=useState<{job:JobDocumentTarget;origin:TradeJobsEntry}|null>(null);
  const [tradeJobsEntry, setTradeJobsEntry] = useState<TradeJobsEntry>({ view: 'offers', filter: 'all' });
  const [jobsDiaryEntry,setJobsDiaryEntry]=useState<{day:string;appointmentStart?:string}|null>(null);
  // The tool Back action restores the user's category, search or playbook.
  // The bottom Tools tab is the explicit reset to the workspace root.
  const [tradeHub,setTradeHub]=useState<HubView>(overviewHub);
  const [innovationEntry,setInnovationEntry]=useState('');
  const accountSettingsReturn=useRef<TradeProfileReturnPage|null>(null);
  const accountSettingsEntry=useRef<TradeProfileReturnPage|null>(null);
  const profileFromHome=useRef(false);
  const [proFromTools,setProFromTools]=useState(false);
  const [hoursFromTools,setHoursFromTools]=useState(false);
  const [toolDocument,setToolDocument]=useState<NativeDocumentKind|undefined>();
  const [smartGridDraft,setSmartGridDraft]=useState<SmartGridDraft|null>(null);
  const [returnInvoiceToCustomer,setReturnInvoiceToCustomer]=useState<string|null>(null);
  const [restoreCustomerBook,setRestoreCustomerBook]=useState<string|null>(null);
  useEffect(()=>{accountSettingsReturn.current=null;accountSettingsEntry.current=null;profileFromHome.current=false;setTradeHub(overviewHub);setProFromTools(false);setHoursFromTools(false);setToolDocument(undefined);setReturnInvoiceToCustomer(null);setRestoreCustomerBook(null);setSmartGridDraft(null);},[session?.user.id,mode]);
  const navigateTrade = (screen: TradeScreen, startCreate=false, toolEntry=false) => {
    accountSettingsReturn.current=null;accountSettingsEntry.current=null;profileFromHome.current=false;
    setTradeJobLink(null);setJobsDiaryEntry(null);
    if(screen==='tradeTools')setTradeHub(overviewHub);
    if(screen==='tradePro')setProFromTools(toolEntry);
    if(screen==='tradeHours')setHoursFromTools(toolEntry);
    if(screen==='tradeDocuments')setToolDocument(undefined);
    if(screen==='tradeGrid')setSmartGridDraft(null);
    if(screen==='tradeCustomers')setRestoreCustomerBook(null);
    if(screen!=='tradeInvoices')setReturnInvoiceToCustomer(null);
    setCrewEntry(screen==='tradeCrew'&&startCreate?'post':'browse');
    const create=startCreate&&(screen==='tradeInvoices'||screen==='tradeQuotes'||screen==='tradeDiary'||screen==='tradeCollective'||screen==='tradeCrewManager');
    setTradeCreateEntry(create?screen:null);
    if(create&&screen==='tradeQuotes')setBusinessQuoteDraft(null);
    if (screen === 'tradeJobs') setTradeJobsEntry({ view: 'offers', filter: 'all' });
    if (screen === 'tradeInvoices') {setInvoicePreviewId(null);setVoiceInvoiceDraft(null);setReturnInvoiceToCustomer(null);}
    if (screen === 'tradeMaterials') setMaterialKitPreviewId(null);
    setTradeScreen(screen);
  };
  const navigateFromAccountSettings=(screen:TradeScreen,returnPage:TradeProfileReturnPage='account')=>{const home=profileFromHome.current;navigateTrade(screen);accountSettingsReturn.current=returnPage;profileFromHome.current=home;};
  const returnToTradeProfile=()=>{const fromSettings=accountSettingsReturn.current;const home=profileFromHome.current;navigateTrade('tradeProfile');accountSettingsEntry.current=fromSettings;profileFromHome.current=home;};
  const openTradeWorkPreferences=()=>{navigateTrade('tradeProfile');accountSettingsEntry.current='preferences';profileFromHome.current=true;};
  const returnToTradeTools=()=>{
    if(accountSettingsReturn.current){returnToTradeProfile();return;}
    setTradeCreateEntry(null);
    if(jobsDiaryEntry){setTradeJobsEntry({view:'active',filter:'all',agendaDay:jobsDiaryEntry.day});setJobsDiaryEntry(null);setTradeScreen('tradeJobs');return;}
    if(tradeJobLink){
      setTradeJobsEntry(tradeJobLink.origin);setTradeJobLink(null);setTradeScreen('tradeJobs');return;
    }
    setTradeScreen('tradeTools');
  };
  const openJobsDiary=(day:string,appointmentStart?:string)=>{navigateTrade('tradeDiary',!appointmentStart);setJobsDiaryEntry({day,appointmentStart});};
  const savedJobsDiary=(start:string)=>{setTradeCreateEntry(null);setJobsDiaryEntry(null);setTradeJobsEntry({view:'active',filter:'all',agendaDay:ukDayKey(start)||undefined});setTradeScreen('tradeJobs');};
  const openTradeJobTool=(tool:StageTool,job:JobDocumentTarget,origin:TradeJobsEntry)=>{
    const dest:Partial<Record<StageTool,TradeScreen>>={
      quotes:'tradeQuotes',invoice:'tradeInvoices',materials:'tradeMaterials',diary:'tradeDiary',
      rams:'tradeDocuments',handover:'tradeDocuments',
    };
    const route=dest[tool];if(!route)return;
    if(tool==='quotes')setBusinessQuoteDraft(null);
    navigateTrade(route,tool==='quotes');setTradeJobLink({job,origin});
    if(tool==='rams'||tool==='handover')setToolDocument(tool==='rams'?'risk-assessment':'completion');
  };
  const openStoredInvoice=(id:string,customerId?:string)=>{
    navigateTrade('tradeInvoices');
    setInvoicePreviewId(id);
    setReturnInvoiceToCustomer(customerId??null);
  };
  const invoiceBack=()=>{
    if(!returnInvoiceToCustomer){returnToTradeTools();return;}
    setRestoreCustomerBook(returnInvoiceToCustomer);setReturnInvoiceToCustomer(null);
    setTradeScreen('tradeCustomers');
  };
  const openTradeTool=(destination:ToolDestination)=>{
    if('route' in destination){
      if(destination.route==='tradeQuotes')setBusinessQuoteDraft(null);
      navigateTrade(destination.route,destination.create,true);
      if(destination.route==='tradeInnovation')setInnovationEntry(destination.innovationId||'');
      if(destination.route==='tradeCrew'&&destination.crewEntry)setCrewEntry(destination.crewEntry);
    }else if('document' in destination){
      navigateTrade('tradeDocuments');setToolDocument(destination.document);
    }else if('suite' in destination){
      setBusinessFeature(destination.suite);navigateTrade('tradeBusinessSuite');
    }else{
      setNextFeature(destination.next);navigateTrade('tradeNext');
    }
  };
  // Listener only in native builds. Never import the native push module in
  // Expo Go, which still supports the ordinary in-app Activity feed.
  useEffect(()=>{
    if(!isNativePushBuild())return;
    let active=true;
    let subscription:{remove:()=>void}|null=null;
    void import('expo-notifications').then(Notifications=>{
      if(!active)return;
      Notifications.setNotificationHandler({
        handleNotification:async()=>({
          shouldShowBanner:true,shouldShowList:true,
          shouldPlaySound:false,shouldSetBadge:false
        })
      });
      const received=(response:{notification:{request:{content:{data?:Record<string,unknown>}}}})=>{
        if(!active)return;
        const noticeId=notificationIdFromResponse(response.notification.request.content.data);
        if(noticeId)setNativeNotificationId(noticeId);
        Notifications.clearLastNotificationResponse();
      };
      subscription=Notifications.addNotificationResponseReceivedListener(received);
      const last=Notifications.getLastNotificationResponse();
      if(last)received(last);
    }).catch(()=>{
      // Missing native support must never prevent the main app from loading.
    });
    return()=>{active=false;subscription?.remove();};
  },[]);
  // Native push data carries only an opaque notification ID. The CURRENT JWT
  // must fetch that alert from the own-user table before navigating anywhere.
  useEffect(()=>{
    if(!nativeNotificationId||authLoading||!session?.user.id||recoveringPassword)return;
    let active=true;
    const userId=session.user.id;
    void (async()=>{
      try{
        const {data:notice,error}=await supabase.from('tradarr_notifications')
          .select('id,kind,data,read_at').eq('id',nativeNotificationId)
          .eq('recipient_id',userId).maybeSingle();
        if(!active||signedInUserIdRef.current!==userId)return;
        setNativeNotificationId(null);
        if(error||!notice)return;
        const currentMode=accountType==='crew'?'crew':mode;
        const target=resolveNotificationTarget(currentMode,notice.kind,notice.data);
        if(target.mode==='tradesperson'&&currentMode==='customer'&&accountType!=='tradesperson')return;
        if(!notice.read_at){
          void runOptionalWrite(supabase.from('tradarr_notifications').update({read_at:new Date().toISOString()})
            .eq('id',notice.id).eq('recipient_id',userId).is('read_at',null));
        }
        if(target.mode==='crew'){setMode('crew');return;}
        setNativeConversationId(target.conversationId);
        setNativeActivity(target.activity);
        const data=notice.data||{};
        const safeId=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)?v:null;
        const jobId=safeId(data.jobId)||safeId(data.requestId)||safeId(data.urgentRequestId);
        const gridId=notice.kind==='grid_update'?safeId(data.referenceId):null;setNativeGridRecord(gridId?{owner:userId,id:gridId}:null);
        const quoteId=safeId(data.quoteId);
        setNativeQuoteRecord(quoteId&&notice.kind==='quote_update'?{owner:userId,id:quoteId}:null);
        const customerInvoiceId=target.screen==='customerInvoices'?(safeId(data.invoiceId)||(notice.kind==='payment_update'?safeId(data.referenceId):null)):null;
        setNativeInvoiceRecord(customerInvoiceId?{owner:userId,id:customerInvoiceId}:null);
        if(target.mode==='tradesperson'&&['tradeInvoices','tradeQuotes'].includes(target.screen)){setTradeJobLink(null);setTradeCreateEntry(null);setBusinessQuoteDraft(null);if(target.screen==='tradeInvoices')setInvoicePreviewId(safeId(data.invoiceId)||(notice.kind==='payment_update'?safeId(data.referenceId):null));}
        if(target.mode==='customer')setCustomerJobLink(null);
        if(target.mode==='tradesperson'&&target.screen==='tradeJobs')setTradeJobsEntry({view:'offers',filter:'all',notificationJobId:jobId||undefined});
        if(target.mode==='customer'&&target.screen==='requests'&&jobId)setNativeJobRequest({owner:userId,id:jobId});
        else setNativeJobRequest(null);
        if(target.mode==='tradesperson'){
          setMode('tradesperson');
          setTradeScreen(target.screen as TradeScreen);
        }else{
          setMode('customer');
          setCustomerScreen(target.screen as CustomerScreen);
        }
      }catch{
        if(active)setNativeNotificationId(null);
      }
    })();
    return()=>{active=false;};
  },[nativeNotificationId,session?.user.id,authLoading,recoveringPassword,mode,accountType]);
  const openTradeJobs = (view: TradeJobsEntry['view'], filter: TradeJobsEntry['filter'] = 'all', detailKey?:string) => {
    setTradeJobsEntry({ view, filter, detailKey });
    setTradeScreen('tradeJobs');
  };
  // One foreground-only Nearby Now publisher for the whole tradesperson app.
  // Screen navigation must not stop live availability or create duplicate watchers.
  useEffect(() => {
    if (mode !== 'tradesperson' || !session?.user.id || authLoading || authError || recoveringPassword) return;
    const userId = session.user.id;
    const location = createForegroundLocationController<Location.LocationObject>({
      readSettings:async()=>{
        const {data,error}=await supabase.from('trade_availability')
          .select('is_available, available_until, location_mode')
          .eq('user_id',userId).maybeSingle();
        if(error)throw error;
        return data;
      },
      checkPermission:async()=> (await Location.getForegroundPermissionsAsync()).status==='granted',
      watch:callback=>Location.watchPositionAsync({
        accuracy:Location.Accuracy.Balanced,
        distanceInterval:75,
        timeInterval:30000
      },callback),
      publish:async position=>{
        const lat=position.coords.latitude;
        const lon=position.coords.longitude;
        const now=new Date().toISOString();
        await Promise.all([
          supabase.from('trade_locations').upsert({
            user_id:userId,latitude:lat,longitude:lon,
            accuracy_meters:position.coords.accuracy,updated_at:now
          }),
          supabase.from('trade_map_presence').upsert({
            user_id:userId,latitude:Number(lat.toFixed(2)),
            longitude:Number(lon.toFixed(2)),source_mode:'live',updated_at:now
          }),
        ]);
      },
    });
    // Do not assume an inactive/unknown app is in front of the user.
    const appState=AppState.addEventListener('change',state=>{
      void location.setForeground(state==='active');
    });
    void location.setForeground(AppState.currentState==='active');
    // Poll also handles elapsed availability and lost Realtime connections.
    const poll=setInterval(()=>{void location.refresh();},45 * 1000);
    const channel=supabase.channel('trade-nearby-mode-' + userId)
      .on('postgres_changes',{
        event:'*',schema:'public',table:'trade_availability',
        filter:'user_id=eq.' + userId
      },()=>{void location.refresh(true);})
      .subscribe(status=>{if(status==='SUBSCRIBED')void location.refresh(true);});
    return ()=>{
      clearInterval(poll);
      appState.remove();
      location.dispose();
      void supabase.removeChannel(channel);
    };
  },[mode,session?.user.id,authLoading,authError,recoveringPassword]);

  const [selectedTrade, setSelectedTrade] = useState<Trade>(trades[0]);
  const [profileBookingIntent,setProfileBookingIntent]=useState<{tradeId:string;service?:string;services?:string[]}|null>(null);
  const [selectedCategory, setSelectedCategory] = useState<TradeCategory | 'All'>('All');
  const [serviceIntent, setServiceIntent] = useState<{ trade: TradeCategory; service: string; timing: string } | null>(null);
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [requestsOwner,setRequestsOwner]=useState<string|null>(null);
  const [customerRequestsSyncError,setCustomerRequestsSyncError]=useState(false);
  const customerActivityRetry=useRef<null|(()=>Promise<void>)>(null);
  const [requestSelection, setRequestSelection] = useState<{owner:string;request:RequestItem} | null>(null);
  const selectedRequest=requestSelection&&requestSelection.owner===session?.user.id?requestSelection.request:null;
  const setSelectedRequest=(request:RequestItem)=>{if(session?.user.id)setRequestSelection({owner:session.user.id,request});};
  useEffect(()=>{
    if(!nativeJobRequest||nativeJobRequest.owner!==session?.user.id||requestsOwner!==session?.user.id||mode!=='customer'||customerScreen!=='requests')return;
    const row=requests.find(r=>r.id===nativeJobRequest.id);
    if(row){setRequestSelection({owner:nativeJobRequest.owner,request:row});setNativeJobRequest(null);setCustomerScreen('requestDetail');}
  },[nativeJobRequest,requests,requestsOwner,session?.user.id,mode,customerScreen]);
  const [customerJobLink,setCustomerJobLink]=useState<{route:CustomerScreen;request:RequestItem;job:JobDocumentTarget}|null>(null);
  const customerBack=()=>{setNativeQuoteRecord(null);setNativeInvoiceRecord(null);setCustomerJobLink(null);setCustomerScreen(customerJobLink?.route===customerScreen?'requestDetail':'requests');};
  const customerDocsNavigate=(screen:CustomerScreen)=>{setNativeInvoiceRecord(null);setCustomerJobLink(null);setCustomerScreen(screen);};
  const openCustomerStageTool=(tool:StageTool,request:RequestItem)=>{
    const dest:Partial<Record<StageTool,CustomerScreen>>={firstFix:'firstFix',quotes:'customerQuotes',invoice:'customerInvoices',handover:'customerSnags'};
    const route=dest[tool];if(!route||request.source==='demo')return;
    setNativeInvoiceRecord(null);
    setCustomerJobLink({route,request,job:{id:request.id,kind:request.source==='job'?'job':'urgent',title:request.issue}});
    setCustomerScreen(route);
  };
  useEffect(()=>{setTradeJobLink(null);setCustomerJobLink(null);},[session?.user.id,mode]);

  useEffect(() => {
    // A professional can still use the customer view with the same account.
    if (!session?.user.id || mode !== 'customer') return;

    let active = true;
    let sequence = 0;
    const userId = session.user.id;
    const channelStatus = (status:string) => {
      if (status==='SUBSCRIBED'&&active) void loadCustomerRequests();
    };
    let urgentChannel: any = null;
    let jobsChannel: any = null;

    const loadCustomerRequests = async () => {
      const read=++sequence;
      const current=()=>active&&read===sequence;
      try {
        const [urgentResult,jobResult] = await withRequestDeadline(()=>Promise.all([
          supabase
            .from('urgent_requests')
            .select('id, trade, issue, urgency, status, created_at')
            .eq('customer_id', userId)
            .order('created_at', { ascending: false }),
          supabase
            .from('jobs')
            .select('id, trade, issue, timing, job_mode, status, appointment_id, requested_start, requested_end, created_at')
            .eq('customer_id', userId)
            .order('created_at', { ascending: false }),
        ]),10000,'Could not refresh your jobs.');

        if (!current()) return;
        if(urgentResult.error||jobResult.error){
          // Keep the last known jobs visible if the network drops.
          setCustomerRequestsSyncError(true);
          return;
        }
        setCustomerRequestsSyncError(false);
        const urgentRows=urgentResult.data;
        const jobRows=jobResult.data;

        const merged = [
          ...(urgentRows ?? []).map(row => ({
            id: row.id,
            trade: row.trade,
            issue: row.issue,
            urgency: row.urgency,
            status: dispatchStatusLabel(row.status),
            source: 'urgent' as const,
            createdAt: row.created_at,
          })),
          ...(jobRows ?? []).map(row => ({
            id: row.id,
            trade: row.trade,
            issue: row.issue,
            urgency:
              row.job_mode === 'street_run'
                ? 'Street Run · ' + row.timing
                : row.job_mode === 'route'
                  ? 'On My Way · ' + row.timing
                  : row.timing,
            status: marketJobStatusLabel(row.status,row),
            source: 'job' as const,
            createdAt: row.created_at,
          })),
        ]
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .map(({ createdAt, ...item }) => item);

        setRequests(merged);setRequestsOwner(userId);
      } catch {
        if(current())setCustomerRequestsSyncError(true);
      }
    };
    customerActivityRetry.current=loadCustomerRequests;

    void loadCustomerRequests();
    const foreground=AppState.addEventListener('change',state=>{
      if(state==='active'&&active)void loadCustomerRequests();
    });

    urgentChannel = supabase
      .channel('customer-urgent-list-' + session.user.id)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'urgent_requests',
          filter: 'customer_id=eq.' + session.user.id,
        },
        loadCustomerRequests
      )
      .subscribe(channelStatus);

    jobsChannel = supabase
      .channel('customer-job-list-' + session.user.id)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'jobs',
          filter: 'customer_id=eq.' + session.user.id,
        },
        loadCustomerRequests
      )
      .subscribe(channelStatus);

    return () => {
      active = false;
      if(customerActivityRetry.current===loadCustomerRequests)customerActivityRetry.current=null;
      foreground.remove();
      if (urgentChannel) void supabase.removeChannel(urgentChannel);
      if (jobsChannel) void supabase.removeChannel(jobsChannel);
    };
  }, [session?.user.id, mode]);


  const openTrade = (trade: Trade) => {
    setSelectedTrade(trade);
    setProfileBookingIntent(null);
    setCustomerScreen('profile');
  };

  // Only uncover a real destination after session and role verification.
  const launchDestination=authError||recoveringPassword||Boolean(session&&onboardingOwner===session.user.id)?'other':session?'home':'auth';
  useLayoutEffect(()=>{
    onLaunchStateChange({ready:!authLoading,destination:launchDestination});
  },[authLoading,launchDestination,onLaunchStateChange]);

  if (authLoading) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' }]}>
        <TradarMark size={64}/>
        <Text style={{ color: C.white, fontSize: 19, fontWeight: '800',marginTop:12 }}>Tradar</Text>
        <ActivityIndicator color="#E1EBEA" style={{marginTop:24}}/>
      </SafeAreaView>
    );
  }

  if(authError){
    return <SafeAreaView style={[styles.safe,{backgroundColor:theme.colors.customerBackground}]}>
      <ScrollView style={{flex:1}} contentContainerStyle={{flexGrow:1,padding:24,justifyContent:'center',alignItems:'center'}}>
      <Text style={{fontSize:23,fontWeight:'900',color:theme.colors.ink,textAlign:'center'}}>
        Could not restore your account
      </Text>
      <Text style={{fontSize:13,lineHeight:20,color:theme.colors.muted,
        textAlign:'center',marginTop:12}}>
        Check your connection and try again. Your account and saved work have not been removed.
      </Text>
      <MotionPressable accessibilityRole="button" onPress={()=>{
        setAuthError('');setAuthLoading(true);setSessionCheckNonce(v=>v+1);
      }} style={{backgroundColor:theme.colors.darkTeal,borderRadius:17,
        paddingHorizontal:27,paddingVertical:14,marginTop:25}}>
        <Text style={{color:'#FFFFFF',fontWeight:'800'}}>Retry connection</Text>
      </MotionPressable>
      {session?<MotionPressable accessibilityRole="button" onPress={()=>{void signOutFromTradarr()}}
        style={{padding:15,marginTop:11}}>
        <Text style={{color:theme.colors.teal,fontWeight:'800'}}>Sign out</Text>
      </MotionPressable>:null}
      </ScrollView>
    </SafeAreaView>;
  }

  if (recoveringPassword) {
    return (
      <PasswordRecoveryScreen
        initialEmail={recoveryEmail}
        onCancel={async () => {
          // A verified recovery token signs the user in temporarily.
          // Sign out if they leave without choosing a new password.
          if (session) {
            const { error } = await signOutFromTradarr();
            if (error) return;
          }
          setRecoveringPassword(false);
          setRecoveryEmail('');
        }}
        onFinished={() => {
          setRecoveringPassword(false);
          setRecoveryEmail('');
        }}
      />
    );
  }

  if (!session) {
    return <AuthScreen initialMode="signin" onForgotPassword={value => {
      setRecoveryEmail(value);
      setRecoveringPassword(true);
    }} />;
  }

  if(onboardingOwner===session.user.id){
    const owner=session.user.id;
    const role=accountType;
    return <AccountOnboardingScreen key={owner} role={role} finish={async visitProfile=>{
      if(signedInUserIdRef.current!==owner)throw new Error('Account changed');
      const result=await withRequestDeadline(()=>supabase.from('profiles').update({onboarding_completed_at:new Date().toISOString()}).eq('id',owner).select('id').single(),10000,'Could not finish setup');
      if(result.error||!result.data||signedInUserIdRef.current!==owner)throw new Error(result.error?.message||'Account changed');
      if(visitProfile){
        if(role==='tradesperson')navigateTrade('tradeProfile');
        else if(role==='customer')setCustomerScreen('customerProfile');
      }
      setOnboardingOwner(previous=>previous===owner?null:previous);
    }}/>;
  }

  if (adminSandbox&&adminUser===adminSandbox.owner&&mode!=='crew') {
    return <SafeAreaView style={{flex:1,backgroundColor:theme.colors.customerBackground}}>
      <StatusBar barStyle="dark-content"/>
      <AdminSandboxSession key={adminSandbox.owner} userId={adminSandbox.owner}
        role={mode} view={adminSandbox.view} goBack={()=>setAdminSandbox(null)}/>
    </SafeAreaView>;
  }

  if (mode === 'crew') {
    return <SafeAreaView style={{flex:1,backgroundColor:theme.colors.customerBackground}}>
      <StatusBar barStyle="dark-content"/>
      <TradarrCrewScreen viewerRole="crew" goBack={()=>{void signOutFromTradarr()}}/>
    </SafeAreaView>;
  }

  if (mode === 'tradesperson') {
    const tradeProps = {
      screen: tradeScreen,
      navigate: navigateTrade,
      openJobs: openTradeJobs,
      jobsEntry: tradeJobsEntry,
      openJobTool:openTradeJobTool,
      openJobsDiary,
      switchToCustomer: () => {
        setMode('customer');
        setCustomerScreen('home');
      },
    };

    const destination=()=>{
    if (tradeScreen === 'tradeInvoices') return <TradeShell current="tradeInvoices" navigate={navigateTrade} swipeActions={{back:invoiceBack}} swipeEdgeOnly={false}><TradeInvoicesScreen
      jobTarget={tradeJobLink?.job} initialPreviewId={invoicePreviewId} returnFromPreview={!!returnInvoiceToCustomer} initialCreate={tradeCreateEntry==='tradeInvoices'} initialVoiceDraft={voiceInvoiceDraft} onCreateOpened={()=>{setTradeCreateEntry(null);setVoiceInvoiceDraft(null);}} goBack={invoiceBack} /></TradeShell>;
    if (tradeScreen === 'tradeQuotes') return <TradeShell current="tradeQuotes" navigate={navigateTrade} swipeActions={{back:returnToTradeTools}} swipeEdgeOnly={false}><TradeQuotesScreen
      goBack={() => {setNativeQuoteRecord(null);setBusinessQuoteDraft(null);returnToTradeTools();}}
      jobTarget={tradeJobLink?.job} initialRecordId={nativeQuoteRecord&&nativeQuoteRecord.owner===session?.user.id?nativeQuoteRecord.id:null} initialDraft={businessQuoteDraft} initialCreate={tradeCreateEntry==='tradeQuotes'} onCreateOpened={()=>setTradeCreateEntry(null)}
      onInvoiceCreated={id => { setInvoicePreviewId(id); setTradeScreen('tradeInvoices'); }}
      onMaterialsCreated={id => { setMaterialKitPreviewId(id); setTradeScreen('tradeMaterials'); }} /></TradeShell>;
    if (tradeScreen === 'tradeCustomers') return <TradeShell current="tradeCustomers" navigate={next=>{
      const leave=()=>navigateTrade(next);
      if(customersLeaveGuard.current)customersLeaveGuard.current(leave);else leave();
    }} swipeActions={{back:returnToTradeTools}} swipeEdgeOnly={false}><TradeCustomersScreen key={session.user.id}
      initialCustomerId={restoreCustomerBook} leaveGuard={customersLeaveGuard} goBack={returnToTradeTools}
      onOpenHistory={(kind,id,customerId)=>{if(kind==='invoices')openStoredInvoice(id,customerId);}}/></TradeShell>;
    if (tradeScreen === 'tradeDiary') return <TradeShell current={jobsDiaryEntry?'tradeJobs':'tradeDiary'} navigate={next=>{
      const leave=()=>navigateTrade(next);
      if(diaryLeaveGuard.current)diaryLeaveGuard.current(leave);else leave();
    }} swipeActions={{back:returnToTradeTools}} swipeEdgeOnly={false}><TradeDiaryScreen key={session.user.id} appointmentStart={jobsDiaryEntry?.appointmentStart||tradeJobLink?.job.appointmentStart} initialDay={jobsDiaryEntry?.day} onSaved={jobsDiaryEntry?savedJobsDiary:undefined} leaveGuard={diaryLeaveGuard}
      initialCreate={tradeCreateEntry==='tradeDiary'} onCreateOpened={()=>setTradeCreateEntry(null)} goBack={returnToTradeTools}/></TradeShell>;
    if (tradeScreen === 'tradeReceiptScanner') return <TradeShell current="tradeReceiptScanner" navigate={navigateTrade} hideNavigation swipeActions={{}} swipeEdgeOnly>
      <ReceiptScannerScreen key={session.user.id} userId={session.user.id} goBack={returnToTradeTools} openExpenses={()=>navigateTrade('tradeProfit')}/></TradeShell>;
    if (tradeScreen === 'tradeProfit') return <TradeShell current="tradeProfit" navigate={navigateTrade} swipeActions={{back:returnToTradeTools}} swipeEdgeOnly={false}>
      <TradeProfitScreen goBack={returnToTradeTools}/></TradeShell>;
    if (tradeScreen === 'tradeDocuments') return <TradeShell current="tradeTools" navigate={navigateTrade} swipeActions={{back:returnToTradeTools}} swipeEdgeOnly={false}><TradarrDocumentBuilderScreen role="tradesperson" key={toolDocument??'document-catalog'} initialKind={toolDocument} jobTitle={tradeJobLink?.job.title} goBack={returnToTradeTools}/></TradeShell>;
    if (tradeScreen === 'tradeInnovation') return <TradeShell current="tradeTools" navigate={navigateTrade} swipeActions={{back:returnToTradeTools}} swipeEdgeOnly><InnovationScreen userId={session.user.id} role="tradesperson" initialTool={innovationEntry} goBack={returnToTradeTools} openMap={()=>navigateTrade('tradeMap')} openMaterials={()=>navigateTrade('tradeMaterials',false,true)} openMeasure={()=>navigateTrade('tradeCameraMeasure',false,true)}/></TradeShell>;
    if (tradeScreen === 'tradeCameraMeasure') return <TradeShell current="tradeTools" navigate={navigateTrade} swipeActions={{back:returnToTradeTools}} swipeEdgeOnly><CameraMeasureScreen goBack={returnToTradeTools}/></TradeShell>;
    if (tradeScreen === 'tradeMaterials') return <TradeShell current="tradeMaterials" navigate={navigateTrade} swipeActions={{back:returnToTradeTools}} swipeEdgeOnly={false}>
      <TradeMaterialsScreen jobTitle={tradeJobLink?.job.title} initialKitId={materialKitPreviewId} goBack={returnToTradeTools}
        openMerchants={() => navigateTrade('tradeMap')}
        openProfit={() => navigateTrade('tradeProfit')}/></TradeShell>;
    if (tradeScreen === 'tradeBusinessSuite') return <TradeShell current="tradeTools" navigate={navigateTrade} swipeActions={{back:returnToTradeTools}} swipeEdgeOnly={false}>
      <TradeBusinessSuiteScreen feature={businessFeature} goBack={returnToTradeTools}
        openTool={screen => navigateTrade(screen as TradeScreen,false,true)}
        openGridDraft={draft=>{navigateTrade('tradeGrid');setSmartGridDraft(draft);}}
        openInvoicePreview={id=>openStoredInvoice(id)}
        openQuoteDraft={draft=>{setBusinessQuoteDraft(draft);navigateTrade('tradeQuotes');}} />
    </TradeShell>;
    if (tradeScreen === 'tradeCrew') return <TradeShell current="tradeCrew" navigate={navigateTrade} swipeActions={{back:returnToTradeTools}} swipeEdgeOnly={false}>
      <TradarrCrewScreen viewerRole="tradesperson" initialEntry={crewEntry} openManager={()=>navigateTrade('tradeCrewManager')} goBack={returnToTradeTools}/>
    </TradeShell>;
    if (tradeScreen === 'tradeCrewManager') return <TradeShell current="tradeCrewManager" navigate={navigateTrade} swipeActions={{back:returnToTradeTools}} swipeEdgeOnly={false}>
      <CrewManagerScreen initialCreate={tradeCreateEntry==='tradeCrewManager'} goBack={returnToTradeTools} openCrew={()=>navigateTrade('tradeCrew')} openCollective={()=>navigateTrade('tradeCollective')} openOperations={()=>{setBusinessFeature('crewOps');navigateTrade('tradeBusinessSuite')}}/>
    </TradeShell>;
    if (tradeScreen === 'tradeCollective') return <TradeShell current="tradeCollective" navigate={navigateTrade} swipeActions={{back:returnToTradeTools}} swipeEdgeOnly={false}>
      <TradeCollectiveScreen initialCreate={tradeCreateEntry==='tradeCollective'} goBack={returnToTradeTools}/>
    </TradeShell>;
    if (tradeScreen === 'tradeTrust') return <TradeShell current="tradeProfile" navigate={navigateTrade} swipeActions={{back:returnToTradeProfile}} swipeEdgeOnly={false}>
      <TradeTrustScreen goBack={returnToTradeProfile}/>
    </TradeShell>;
    if (tradeScreen === 'tradePro') {
      const back=proFromTools?returnToTradeTools:returnToTradeProfile;
      return <TradeShell current={proFromTools?'tradePro':'tradeProfile'} navigate={navigateTrade} swipeActions={{back}} swipeEdgeOnly={false}>
        <TradarrProScreen goBack={back}/>
      </TradeShell>;
    }
    if (tradeScreen === 'tradeSupport') return <TradeShell current="tradeProfile" navigate={navigateTrade} swipeActions={{back:returnToTradeProfile}} swipeEdgeOnly={false}>
      <TradarrSupportScreen role="tradesperson" goBack={returnToTradeProfile}/>
    </TradeShell>;
    if (tradeScreen === 'tradeSafety') return <TradeShell current="tradeProfile" navigate={navigateTrade} swipeActions={{back:returnToTradeProfile}} swipeEdgeOnly={false}>
      <TradarrAccountSafetyScreen role="tradesperson" goBack={returnToTradeProfile}/>
    </TradeShell>;
    if (tradeScreen === 'tradeStaff') return <TradeShell current="tradeProfile" navigate={navigateTrade} swipeActions={{back:returnToTradeProfile}} swipeEdgeOnly={false}>
      <TradarrAdminGateway goBack={returnToTradeProfile} openSandbox={sandboxJobs}
        goToCustomer={() => {setMode('customer');setCustomerScreen('home');}}
        goToTradesperson={() => {setMode('tradesperson');setTradeScreen('tradeHome');}}/>
    </TradeShell>;
    if (tradeScreen === 'tradeHours') {
      const back=hoursFromTools?returnToTradeTools:returnToTradeProfile;
      return <TradeShell current={hoursFromTools?'tradeTools':'tradeProfile'} navigate={next=>{
        const leave=()=>navigateTrade(next);
        if(workingHoursLeaveGuard.current)workingHoursLeaveGuard.current(leave);else leave();
      }} swipeActions={{back}} swipeEdgeOnly={false}>
        <TradeWorkingHoursScreen key={session.user.id} leaveGuard={workingHoursLeaveGuard} goBack={back} openAvailability={()=>navigateTrade('tradeJobs')}/>
      </TradeShell>;
    }
    if (tradeScreen === 'tradeRoutes') return <TradeShell current="tradeTools" navigate={navigateTrade} swipeActions={{back:returnToTradeTools}} swipeEdgeOnly={false}>
      <TradeRoutePlannerScreen goBack={returnToTradeTools}
        openDiary={() => navigateTrade('tradeDiary')}
        openMessages={() => navigateTrade('tradeMessages')} />
    </TradeShell>;
    if (tradeScreen === 'tradeGrid') return <TradeShell current="tradeGrid" navigate={navigateTrade} swipeActions={{back:returnToTradeTools}} swipeEdgeOnly={false}>
      <TradeGridScreen initialRequestId={nativeGridRecord?.owner===session?.user.id?nativeGridRecord?.id:null} initialDraft={smartGridDraft} onDraftOpened={()=>setSmartGridDraft(null)} goBack={returnToTradeTools}/></TradeShell>;
    if (tradeScreen === 'tradeNext') return <TradeShell current="tradeTools" navigate={navigateTrade} swipeActions={{back:returnToTradeTools}} swipeEdgeOnly={false}>
      <NextWorkflowScreen key={nextFeature} role="tradesperson" feature={nextFeature} goBack={returnToTradeTools}
        openVoiceDraft={draft=>{navigateTrade('tradeInvoices',true);setVoiceInvoiceDraft(draft);}}
        openTool={route=>{const routes:Record<string,TradeScreen>={invoices:'tradeInvoices',quotes:'tradeQuotes',customers:'tradeCustomers',bookings:'tradeDiary',jobs:'tradeJobs',materials:'tradeMaterials',routes:'tradeRoutes',suppliers:'tradeMap',profit:'tradeProfit',documents:'tradeDocuments',credentials:'tradeTrust'};if(route==='reminders'){setBusinessFeature('repeatEngine');navigateTrade('tradeBusinessSuite');}else if(routes[route])navigateTrade(routes[route]);}}/>
      </TradeShell>;
    if (tradeScreen === 'tradeTools') return <TradeShell current="tradeTools" navigate={navigateTrade}
      bottomBackgroundColor={tradeHub.section==='overview'?theme.colors.white:undefined}
      topBackgroundColor={tradeHub.section==='overview'?theme.colors.proBackground:undefined}
      onTabReselect={()=>setTradeHub(overviewHub)} swipeActions={tradeHub.section!=='overview'?{back:()=>setTradeHub(overviewHub)}:undefined}>
      <TradeToolsHub key={session.user.id} ownerId={session.user.id} view={tradeHub} onChange={setTradeHub} onOpen={openTradeTool} headerArt={<TradeToolsOrbit/>} onAutomotiveAction={action=>{if(action==='approval')navigateTrade('tradeQuotes');else if(action==='jobs')navigateTrade('tradeJobs');}}/>
    </TradeShell>;
    if (tradeScreen === 'tradeAssurance') return <TradeShell current="tradeJobs" navigate={navigateTrade} swipeActions={{back:()=>navigateTrade('tradeJobs')}} swipeEdgeOnly={false}>
      <TradarrJobAssuranceScreen role="tradesperson" onBack={()=>navigateTrade('tradeJobs')}/>
    </TradeShell>;
    if (tradeScreen === 'tradePulse') return <TradeShell current="tradeJobs" navigate={navigateTrade} swipeActions={{back:()=>navigateTrade('tradeJobs')}} swipeEdgeOnly={false}><ScrollView contentContainerStyle={styles.premiumPage}><MotionPressable style={styles.dispatchBackButton} onPress={()=>navigateTrade('tradeJobs')} accessibilityRole="button" accessibilityLabel="Back to Jobs"><ArrowLeft size={22} color={theme.colors.ink}/></MotionPressable><TradarrPulse mode="board" onProfile={()=>navigateTrade('tradeProfile')} onReviewOffer={(source,id)=>openTradeJobs('offers',source==='urgent'?'urgent':'flexible',(source==='urgent'?'urgent':'market')+':'+id)}/></ScrollView></TradeShell>;
    if (tradeScreen === 'tradeJobs') return <TradeJobsScreen {...tradeProps} inlinePreview={inlinePreview} onOpenTestChat={id=>{setNativeConversationId(id);navigateTrade('tradeMessages')}}/>;
    if (tradeScreen === 'tradeMap') return <TradeMapScreen {...tradeProps} />;
    if (tradeScreen === 'tradeMessages') return <TradeMessagesScreen {...tradeProps} inlinePreview={inlinePreview}
      initialConversationId={nativeConversationId} openActivity={nativeActivity} onNotificationOpen={setNativeNotificationId}
      onOpenLinkedJob={id=>{setTradeJobLink(null);setTradeJobsEntry({view:'offers',filter:'all',notificationJobId:id});setTradeScreen('tradeJobs');}}
      onNativeIntentConsumed={consumeNativeInbox}/>;
    if (tradeScreen === 'tradeProfile') return <TradeSettingsScreen {...tradeProps}
      initialProfilePage={accountSettingsEntry.current??'overview'} navigateFromSettings={navigateFromAccountSettings}
      preferencesBackHome={profileFromHome.current?()=>navigateTrade('tradeHome'):undefined}
      clearHomePreferenceEntry={()=>{profileFromHome.current=false;}}
      staffAccess={sandboxStaffClaim(session?.user)}
      onTradeProfileActivated={()=>setAccountType('tradesperson')}
      signOut={() => signOutFromTradarr()} />;
    return null;
    };
    return <TradeWorkspace key={session.user.id} route={tradeScreen}
      home={<TradeHomeScreen {...tradeProps} active={tradeScreen==='tradeHome'} openWorkPreferences={openTradeWorkPreferences} openActivity={()=>{setNativeActivity(true);navigateTrade('tradeMessages');}}/>}>
      {tradeScreen==='tradeHome'?null:destination()}
    </TradeWorkspace>;
  }

  if (customerScreen === 'map') {
    return (
      <MapScreen
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        openTrade={openTrade}
        navigate={setCustomerScreen}
        intent={serviceIntent}
      />
    );
  }

  if (customerScreen === 'profile') {
    return (
      <TradeProfileScreen
        trade={selectedTrade}
        back={() => setCustomerScreen('map')}
        message={async () => {
          if (!selectedTrade.id.startsWith('live-')) {
            Alert.alert(
              'Demo profile',
              'This is sample marketplace data. Create a real tradesperson account to test live conversations.'
            );
            return;
          }

          const tradespersonId = selectedTrade.id.replace('live-', '');
          const {
            data: { user },
          } = await supabase.auth.getUser();

          if (!user) return;

          const { data: customerProfile } = await supabase
            .from('profiles')
            .select('first_name, last_name')
            .eq('id', user.id)
            .single();

          const customerName =
            [customerProfile?.first_name, customerProfile?.last_name].filter(Boolean).join(' ') ||
            'Customer';

          const { error } = await supabase.from('conversations').upsert(
            {
              customer_id: user.id,
              tradesperson_id: tradespersonId,
              customer_display_name: customerName,
              tradesperson_display_name: selectedTrade.name,
              tradesperson_trade: selectedCategory!=='All'&&selectedTrade.secondaryTrades?.includes(selectedCategory)?selectedCategory:selectedTrade.role,
              tradesperson_avatar_url: selectedTrade.image,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'customer_id,tradesperson_id', ignoreDuplicates: true }
          );

          if (error) {
            Alert.alert('Could not open conversation', error.message);
            return;
          }

          setCustomerScreen('messages');
        }}
        book={(service,services) => {
          if (!selectedTrade.id.startsWith('live-')) {
            Alert.alert('Demo profile', 'This is a fictional sample profile. Bookings can only be sent to real tradespeople.');
            return;
          }
          setProfileBookingIntent({tradeId:selectedTrade.id,service,services});
          setCustomerScreen('booking');
        }}
      />
    );
  }

  if (customerScreen === 'urgent') {
    return (
      <UrgentScreen
        viewerUserId={session?.user.id||''}
        back={() => setCustomerScreen('home')}
        openTrade={openTrade}
        addRequest={request => setRequests(prev => [request, ...prev.filter(item=>item.id!==request.id)])}
        navigate={setCustomerScreen}
        initialTrade={serviceIntent?.trade || (selectedCategory === 'All' ? 'Plumber' : selectedCategory)}
        initialIssue={serviceIntent?.service}
      />
    );
  }

  if (customerScreen === 'route') {
    return (
      <RouteSaverScreen
        initialTrade={serviceIntent?.trade || (selectedCategory === 'All' ? 'Plumber' : selectedCategory)}
        initialService={serviceIntent?.service}
        back={() => setCustomerScreen('home')}
        navigate={setCustomerScreen}
        addRequest={request => setRequests(prev => [request, ...prev])}
      />
    );
  }

  if (customerScreen === 'booking') {
    return (
      <BookingScreen
        trade={profileBookingIntent?.tradeId===selectedTrade.id&&profileBookingIntent.services?{...selectedTrade,services:profileBookingIntent.services}:selectedTrade}
        initialService={profileBookingIntent?.tradeId===selectedTrade.id?(profileBookingIntent.service??(profileBookingIntent.services?profileBookingIntent.services[0]||'Other':serviceIntent?.service)):serviceIntent?.service}
        initialTiming={serviceIntent?.timing}
        back={() => setCustomerScreen('profile')}
        complete={async booking => {
          if (!selectedTrade.id.startsWith('live-')) {
            setRequests(prev => [
              {
                id: 'demo-booking-' + Date.now(),
                trade: selectedCategory!=='All'&&selectedTrade.secondaryTrades?.includes(selectedCategory)?selectedCategory:selectedTrade.role,
                issue: booking.service + ' with ' + selectedTrade.name,
                urgency: booking.date + ' · ' + booking.time,
                status: 'Booked (demo)',
              },
              ...prev,
            ]);
            setCustomerScreen('requests');
            return;
          }

          const {
            data: { user },
          } = await supabase.auth.getUser();

          if (!user) throw new Error('Please sign in again.');

          let coords:{latitude:number;longitude:number};
          let locationLabel='Approximate phone location';
          let exactLocationLabel='Phone position; confirm the actual job address';
          if(booking.jobPostcode){
            const code=booking.jobPostcode.trim().toUpperCase().replace(/\s+/g,'');
            const isFull=/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(code);
            const outcode=/^[A-Z]{1,2}\d[A-Z\d]?$/.test(code);
            if(!isFull&&!outcode)throw new Error('Enter a valid UK postcode or district.');
            const result=await lookupUkPostcode(code);
            coords={latitude:Number(result.latitude),longitude:Number(result.longitude)};
            locationLabel='Customer postcode area '+(isFull?String(result.outcode||code.slice(0,-3)).toUpperCase():code);
            exactLocationLabel='Approximate postcode area; confirm exact property address after acceptance';
          }else{
            const permission=await Location.requestForegroundPermissionsAsync();
            if(permission.status!=='granted')
              throw new Error('Enter a UK job postcode, or allow phone location access, to send the request.');
            const position=await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced});
            coords={latitude:position.coords.latitude,longitude:position.coords.longitude};
          }

          const tradespersonId = selectedTrade.id.replace('live-', '');
          const timing = 'Requested '+formatUKDateTime(booking.startsAt);
          const { data: job, error: jobError } = await supabase
            .from('jobs')
            .insert({
              customer_id: user.id,
              trade: selectedCategory!=='All'&&selectedTrade.secondaryTrades?.includes(selectedCategory)?selectedCategory:selectedTrade.role,
              issue: withBudgetRange(booking.service,booking.budget),
               standard_price:null,
              job_mode: 'normal',
              timing,
              requested_start: booking.startsAt,
              requested_end: booking.endsAt,
              latitude: Number(coords.latitude.toFixed(2)),
              longitude: Number(coords.longitude.toFixed(2)),
              location_label: locationLabel,
              search_radius_miles: Math.max(1, Math.ceil(selectedTrade.distance + 1)),
              preferred_tradesperson_id: tradespersonId,
              status: 'offered',
            })
            .select('id')
            .single();

          if (jobError || !job) throw jobError || new Error('Could not create booking request.');

          const { error: locationError } = await supabase.from('job_locations').insert({
            job_id: job.id,
            customer_id: user.id,
            latitude: coords.latitude,
            longitude: coords.longitude,
            address_label: exactLocationLabel,
          });

          if (locationError) {
            await supabase.from('jobs').update({ status: 'cancelled' }).eq('id', job.id);
            throw locationError;
          }

          const { error: offerError } = await supabase.from('job_offers').insert({
            job_id: job.id,
            tradesperson_id: tradespersonId,
            distance_miles: Number(selectedTrade.distance.toFixed(2)),
            eta_minutes: null,
            status: 'offered',
          });

          if (offerError) {
            await supabase.from('jobs').update({ status: 'cancelled' }).eq('id', job.id);
            throw offerError;
          }

          setRequests(prev => [
            {
              id: job.id,
              trade: selectedCategory!=='All'&&selectedTrade.secondaryTrades?.includes(selectedCategory)?selectedCategory:selectedTrade.role,
              issue: booking.service + ' with ' + selectedTrade.name,
              urgency: timing,
              status: 'Waiting for tradesperson',
              source: 'job',
            },
            ...prev,
          ]);

          setCustomerScreen('requests');
        }}
      />
    );
  }

  if (customerScreen === 'requestDetail' && selectedRequest) {
    return (
      <RequestDetailScreen
        key={(session?.user.id||'')+':'+selectedRequest.id}
        viewerId={session?.user.id||''}
        request={selectedRequest}
        openStageTool={tool=>openCustomerStageTool(tool,selectedRequest)}
        onOpenTestChat={id=>{setNativeConversationId(id);setCustomerScreen('messages')}}
        onOpenConversation={id=>{setNativeActivity(false);setNativeConversationId(id);setCustomerScreen('messages')}}
        navigate={customerDocsNavigate}
        openTrade={openTrade}
        startRelay={(trade, issue) => {
          setSelectedCategory(trade);
          setServiceIntent({ trade, service: issue, timing: 'Next few days' });
          setCustomerScreen('map');
        }}
      />
    );
  }

  if (customerScreen === 'assurance') return <CustomerShell current="requests" navigate={setCustomerScreen} swipeActions={{back:()=>setCustomerScreen('requests')}} swipeEdgeOnly={false}>
    <TradarrJobAssuranceScreen role="customer" onBack={()=>setCustomerScreen('requests')}/>
  </CustomerShell>;

  if (customerScreen === 'requests') {
    return (
      <RequestsScreen
        key={session?.user.id||'customer-activity'} inlinePreview={inlinePreview} requests={requestsOwner===session?.user.id?requests:[]}
        syncError={customerRequestsSyncError} loading={requestsOwner!==session?.user.id&&!customerRequestsSyncError}
        retry={()=>void customerActivityRetry.current?.()} userId={session?.user.id||''}
        navigate={screen => {if(screen==='myHome')setHomeBackScreen('requests');setCustomerScreen(screen);}}
        openRequest={request => {
          setSelectedRequest(request);
          setCustomerScreen('requestDetail');
        }}
      />
    );
  }

  if (customerScreen === 'messages') {
    return <MessagesScreen navigate={setCustomerScreen} userId={session?.user.id||''} inlinePreview={inlinePreview}
      initialConversationId={nativeConversationId} openActivity={nativeActivity} onNotificationOpen={setNativeNotificationId}
      onOpenLinkedJob={id=>{
        const row=inlineRequests(inlinePreview?.jobs||[]).find(job=>job.id===id)||
          (requestsOwner===session?.user.id?requests.find(job=>job.id===id):undefined);
        setCustomerJobLink(null);
        if(row){setNativeJobRequest(null);setSelectedRequest(row);setCustomerScreen('requestDetail');}
        else if(session?.user.id){setNativeJobRequest({owner:session.user.id,id});setCustomerScreen('requests');}
      }}
      onNativeIntentConsumed={consumeNativeInbox}/>;
  }
  if (customerScreen === 'customerQuotes') {
    const target=customerJobLink?.route==='customerQuotes'?customerJobLink.job:null;
    return <CustomerShell current="requests" navigate={customerDocsNavigate} swipeActions={{back:customerBack}} swipeEdgeOnly={false}>
      <CustomerQuotesScreen key={(session?.user.id||'')+':'+(target?.kind||'')+':'+(target?.id||'all-quotes')} jobTarget={target} initialRecordId={nativeQuoteRecord&&nativeQuoteRecord.owner===session?.user.id?nativeQuoteRecord.id:null} goBack={customerBack}
        openActivity={customerBack}/>
    </CustomerShell>;
  }
  if (customerScreen === 'customerInvoices') {
    const target=customerJobLink?.route==='customerInvoices'?customerJobLink.job:null;
    return <CustomerShell current="requests" navigate={customerDocsNavigate} swipeActions={{back:customerBack}} swipeEdgeOnly={false}>
      <CustomerInvoicesScreen key={(session?.user.id||'')+':'+(target?.kind||'')+':'+(target?.id||'all-invoices')} jobTarget={target} initialRecordId={nativeInvoiceRecord&&nativeInvoiceRecord.owner===session?.user.id?nativeInvoiceRecord.id:null} goBack={customerBack}
        openActivity={customerBack}/>
    </CustomerShell>;
  }
  if (customerScreen === 'customerSupport') {
    return <CustomerShell current="customerProfile" navigate={setCustomerScreen} swipeActions={{back:()=>setCustomerScreen('customerProfile')}} swipeEdgeOnly={false}>
      <TradarrSupportScreen role="customer" goBack={() => setCustomerScreen('customerProfile')}/>
    </CustomerShell>;
  }
  if (customerScreen === 'customerSafety') {
    return <CustomerShell current="customerProfile" navigate={setCustomerScreen} swipeActions={{back:()=>setCustomerScreen('customerProfile')}} swipeEdgeOnly={false}>
      <TradarrAccountSafetyScreen goBack={() => setCustomerScreen('customerProfile')}/>
    </CustomerShell>;
  }
  if (customerScreen === 'staffConsole') {
    return <CustomerShell current="customerProfile" navigate={setCustomerScreen} swipeActions={{back:()=>setCustomerScreen('customerProfile')}} swipeEdgeOnly={false}>
      <TradarrAdminGateway goBack={() => setCustomerScreen('customerProfile')} openSandbox={sandboxJobs}
        goToCustomer={() => {setMode('customer');setCustomerScreen('home');}}
        goToTradesperson={() => {setMode('tradesperson');setTradeScreen('tradeHome');}}/>
    </CustomerShell>;
  }
  if (customerScreen==='homeHealth'||customerScreen==='warranties'||customerScreen==='timeline'||customerScreen==='quoteIntelligence') return <CustomerShell current="discover" navigate={setCustomerScreen} swipeActions={{back:()=>setCustomerScreen('discover')}} swipeEdgeOnly={false}><NextWorkflowScreen key={customerScreen} feature={customerScreen} role="customer" goBack={()=>setCustomerScreen('discover')} openTool={route=>{if(route==='properties'){setHomeBackScreen('discover');setCustomerScreen('myHome');}else if(route==='jobs')setCustomerScreen('requests');else if(route==='proposals')setCustomerScreen('customerQuotes');}}/></CustomerShell>;
  if (customerScreen === 'customerReceiptReader') return <CustomerShell current="discover" navigate={setCustomerScreen} swipeActions={{back:()=>setCustomerScreen('discover')}} swipeEdgeOnly><ReceiptScannerScreen key={session.user.id} role="customer" userId={session.user.id} goBack={()=>setCustomerScreen('discover')} openExpenses={()=>setCustomerScreen('customerInvoices')}/></CustomerShell>;
  if (customerScreen === 'innovation'||customerScreen.startsWith('innovation-')) return <CustomerShell current="discover" navigate={setCustomerScreen} swipeActions={{back:()=>setCustomerScreen('discover')}} swipeEdgeOnly><InnovationScreen userId={session.user.id} role="customer" initialTool={customerScreen.startsWith('innovation-')?customerScreen.slice(11):''} goBack={()=>setCustomerScreen('discover')} openMap={()=>setCustomerScreen('map')} openMeasure={()=>setCustomerScreen('cameraMeasure')}/></CustomerShell>;
  if (customerScreen === 'cameraMeasure') return <CustomerShell current="discover" navigate={setCustomerScreen} swipeActions={{back:()=>setCustomerScreen('discover')}} swipeEdgeOnly><CameraMeasureScreen goBack={()=>setCustomerScreen('discover')}/></CustomerShell>;
  if (customerScreen === 'customerDocuments') return <CustomerShell current="discover" navigate={setCustomerScreen} swipeActions={{back:()=>setCustomerScreen('discover')}} swipeEdgeOnly={false}><TradarrDocumentBuilderScreen role="customer" goBack={()=>setCustomerScreen('discover')}/></CustomerShell>;
  if (customerScreen === 'myHome') {
    return <CustomerShell current={homeBackScreen} navigate={setCustomerScreen} swipeActions={{back:()=>setCustomerScreen(homeBackScreen)}} swipeEdgeOnly={false}>
      <CustomerHomePassportScreen goBack={() => setCustomerScreen(homeBackScreen)}/>
    </CustomerShell>;
  }

  if (customerScreen === 'grid') return <CustomerShell current="discover" navigate={setCustomerScreen} swipeActions={{back:()=>setCustomerScreen('discover')}} swipeEdgeOnly={false}>
    <CustomerGridScreen initialRequestId={nativeGridRecord?.owner===session?.user.id?nativeGridRecord?.id:null} goBack={() => setCustomerScreen('discover')} openMessages={() => setCustomerScreen('messages')}/></CustomerShell>;
  if (customerScreen === 'oneJob') {
    const guardedNavigate=(next:CustomerScreen)=>{
      const leave=()=>setCustomerScreen(next);
      if(oneJobLeaveGuard.current)oneJobLeaveGuard.current(leave);else leave();
    };
    return <CustomerShell current="discover" navigate={guardedNavigate} swipeActions={{back:()=>guardedNavigate('discover')}} swipeEdgeOnly={false}>
      <CustomerOneJobScreen key={session.user.id} leaveGuard={oneJobLeaveGuard} goBack={()=>setCustomerScreen('discover')} onFindTrade={(trade,task)=>{
        setSelectedCategory(trade as TradeCategory);
        setServiceIntent({trade:trade as TradeCategory,service:task,timing:'Next few days'});
        setCustomerScreen('map');
      }}/></CustomerShell>;
  }
  if (customerScreen === 'firstFix') {
    const entry=customerJobLink?.route==='firstFix'?customerJobLink.request:null;
    const guardedNavigate=(next:CustomerScreen)=>{
      const leave=()=>customerDocsNavigate(next);
      if(firstFixLeaveGuard.current)firstFixLeaveGuard.current(leave);else leave();
    };
    return <CustomerShell current="discover" navigate={guardedNavigate} swipeActions={{back:()=>guardedNavigate(entry?'requestDetail':'discover')}} swipeEdgeOnly={false}>
      <CustomerFirstFixScreen key={session.user.id+(entry?.id||'')} jobBrief={entry?{title:entry.issue,trade:entry.trade}:null} leaveGuard={firstFixLeaveGuard} goBack={()=>customerDocsNavigate(entry?'requestDetail':'discover')} onUseBrief={(trade,summary)=>{
        setSelectedCategory(trade as TradeCategory);
        setServiceIntent({trade:trade as TradeCategory,service:summary,timing:'Next few days'});
        customerDocsNavigate('map');
      }}/></CustomerShell>;
  }
  if (customerScreen === 'priceLens') {
    const guardedNavigate=(next:CustomerScreen)=>{
      const leave=()=>setCustomerScreen(next);
      if(priceLensLeaveGuard.current)priceLensLeaveGuard.current(leave);else leave();
    };
    return <CustomerShell current="discover" navigate={guardedNavigate} swipeActions={{back:()=>guardedNavigate('discover')}} swipeEdgeOnly={false}>
      <CustomerPriceLensScreen key={session.user.id} leaveGuard={priceLensLeaveGuard} goBack={()=>setCustomerScreen('discover')}
        openQuoteCentre={()=>guardedNavigate('customerQuotes')}/>
    </CustomerShell>;
  }
  if (customerScreen === 'collective') return <CustomerShell current="discover" navigate={setCustomerScreen} swipeActions={{back:()=>setCustomerScreen('discover')}} swipeEdgeOnly={false}>
    <CustomerCollectiveScreen goBack={() => setCustomerScreen('discover')}
      openMessages={() => setCustomerScreen('messages')}/>
  </CustomerShell>;
  if (customerScreen === 'rescue') return <CustomerShell current="discover" navigate={setCustomerScreen} swipeActions={{back:()=>setCustomerScreen('discover')}} swipeEdgeOnly={false}>
    <CustomerRescueScreen goBack={() => setCustomerScreen('discover')}
      onStartNew={()=>{setServiceIntent(null);setCustomerScreen('urgent');}}
      onRetry={(trade,issue,urgent)=>{
      setSelectedCategory(trade as TradeCategory);
      setServiceIntent({trade:trade as TradeCategory,service:issue,timing:urgent?'Now':'Next few days'});
      setCustomerScreen(urgent?'urgent':'map');
    }}/></CustomerShell>;
  if(customerScreen==='customerBudget'||customerScreen==='customerHireCheck'||customerScreen==='customerSnags'){
    const linked=customerJobLink?.route===customerScreen;
    const sectionBack=()=>customerDocsNavigate(linked?'requestDetail':'discover');
    return <CustomerShell current="discover" swipeActions={{back:()=>{const leave=sectionBack;if(planningLeaveGuard.current)planningLeaveGuard.current(leave);else leave();}}} navigate={next=>{
      const leave=()=>customerDocsNavigate(next);
      if(planningLeaveGuard.current)planningLeaveGuard.current(leave);else leave();
    }}>
      <CustomerPlanningScreen key={(session?.user.id||'')+customerScreen+(linked?customerJobLink?.job.id:'')} userId={session?.user.id||''} jobTarget={linked?customerJobLink?.job:null}
        mode={customerScreen==='customerBudget'?'budget':customerScreen==='customerHireCheck'?'hire':'snags'}
        leaveGuard={planningLeaveGuard} goBack={sectionBack}/>
    </CustomerShell>;
  }
  if(customerScreen==='myGarage') return <CustomerShell current="discover" navigate={setCustomerScreen} swipeActions={{back:()=>setCustomerScreen('discover')}} swipeEdgeOnly={false}><AutomotiveScreen key={session.user.id} role="customer" onBack={()=>setCustomerScreen('discover')} onAction={action=>{if(action==='mechanics'){setSelectedCategory('Mechanic');setCustomerScreen('map');}else if(action==='jobs')setCustomerScreen('requests');else if(action==='quotes')setCustomerScreen('priceLens');else if(action==='approvals')setCustomerScreen('customerQuotes');}}/></CustomerShell>;
  if (customerScreen === 'discover') {
    return <CustomerDiscoverScreen navigate={screen=>{if(screen==='myHome')setHomeBackScreen('discover');setCustomerScreen(screen);}} />;
  }
  if (customerScreen === 'customerProfile' || customerScreen === 'savedTrades' || customerScreen === 'addressSettings') {
    return (
      <CustomerProfileScreen key={customerScreen} initialPanel={customerScreen==='savedTrades'?'saved':customerScreen==='addressSettings'?'address':null}
        navigate={screen => {if(screen==='myHome')setHomeBackScreen('customerProfile');setCustomerScreen(screen);}}
        openTrade={openTrade}
        switchToTrade={() => {
          setMode('tradesperson');
          // First-time professional testers enter Profile; no fictional
          // tradesperson is published before completing real trade details.
          setTradeScreen(accountType==='tradesperson'?'tradeHome':'tradeProfile');
        }}
        signOut={() => signOutFromTradarr()}
        accountType={accountType==='crew'?'customer':accountType}
        staffAccess={sandboxStaffClaim(session?.user)}
      />
    );
  }

  return (
    <MarketplaceHomeScreen
      key={session?.user.id||'customer'} requests={requestsOwner===session?.user.id?requests:[]} syncError={customerRequestsSyncError||requestsOwner!==session?.user.id}
      onOpenRequest={request=>{setSelectedRequest(request);setCustomerScreen('requestDetail')}}
      selectedCategory={selectedCategory}
      setSelectedCategory={setSelectedCategory}
      navigate={screen => {if(screen==='myHome')setHomeBackScreen('home');setCustomerScreen(screen);}}
      onOpenRoute={() => setCustomerScreen('route')}
      onOpenActivity={()=>{setNativeActivity(true);setCustomerScreen('messages');}}
      onExploreTrade={trade=>{setServiceIntent(null);setSelectedCategory(trade||'All');setCustomerScreen('map')}}
      onStartIntent={(trade, service, timing) => {
        setSelectedCategory(trade);
        setServiceIntent({ trade, service, timing });
        setCustomerScreen(timing === 'Now' ? 'urgent' : timing === 'Flexible' ? 'route' : 'map');
      }}
    />
  );
}

const CUSTOMER_HOME_BACKGROUND='#EDF3F2';
const customerSwipeTabs:CustomerScreen[]=['home','map','discover','requests','messages','customerProfile'];
const tradeSwipeTabs:TradeScreen[]=['tradeHome','tradeJobs','tradeMap','tradeMessages','tradeTools','tradeProfile'];
function CustomerShell({
  children,
  current,
  navigate,
  swipeActions,
  swipeEdgeOnly,
  onTabReselect,
  dark = false,
  hideNavigation=false,
  surfaceColor,
}: {
  children: React.ReactNode;
  current?: CustomerScreen;
  navigate?: (screen: CustomerScreen) => void;
  dark?: boolean;
  hideNavigation?:boolean;
  surfaceColor?:string;
  swipeActions?:SwipeActions;swipeEdgeOnly?:boolean;onTabReselect?:()=>void;
}) {
  const actions=swipeActions??(current&&navigate?adjacentTabs(customerSwipeTabs,current,navigate):{});
  const backgroundColor=surfaceColor??(hideNavigation?theme.colors.white:current==='home'?CUSTOMER_HOME_BACKGROUND:theme.colors.customerBackground);
  return (
    <WorkspaceSafeArea backgroundColor={backgroundColor} topBackgroundColor={current==='messages'?theme.colors.white:backgroundColor}>
      <SwipeNavigation actions={actions} edgeOnly={swipeEdgeOnly??['home','map','customerProfile'].includes(current||'')}><ScreenReveal route={current||''} scope="customer">{children}</ScreenReveal></SwipeNavigation>
      {!hideNavigation && current && navigate ? <CustomerNav current={current} navigate={navigate} onTabReselect={onTabReselect} /> : null}
    </WorkspaceSafeArea>
  );
}

function CustomerNav({
  current,
  navigate,
  onTabReselect,
}: {
  current: CustomerScreen;
  navigate: (screen: CustomerScreen) => void;
  onTabReselect?:()=>void;
}) {
  const {compactTabs,bar,tab,expandedTab,keyboardShown}=useResponsiveTabs();
  const {width,fontScale}=usePhoneViewport();
  const labelled=width>=360&&fontScale<=1.2&&!compactTabs;
  const items = [
    { label: 'Home', Icon: HomeIcon, route: 'home' as CustomerScreen },
    { label: 'Map', Icon: MapIcon, route: 'map' as CustomerScreen },
    { label: 'Tools', Icon: Compass, route: 'discover' as CustomerScreen },
    { label: 'Activity', Icon: Clock3, route: 'requests' as CustomerScreen },
    { label: 'Inbox', Icon: MessageCircle, route: 'messages' as CustomerScreen },
    { label: 'Profile', Icon: UserRound, route: 'customerProfile' as CustomerScreen },
  ];
  if(keyboardShown)return null;
  return (
    <View style={[styles.premiumTabBar,bar]}>
      {items.map(({ label, Icon, route }) => {
        const active = current === route || (current === 'profile' && route === 'map');
        return (
          <MotionPressable key={route} onPress={() => {if(route===current&&onTabReselect)onTabReselect();else navigate(route);}} style={[styles.premiumTab,tab,active&&styles.referenceTabActive,labelled&&styles.customerLabelledTab,!labelled&&active&&!compactTabs&&styles.referenceTabExpanded,!labelled&&active&&!compactTabs&&expandedTab]}
            pressScale={0.985} disableFlash
            accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: active }}>
            <Icon size={labelled?20:22} strokeWidth={2} color={active?theme.colors.ink:'#BBCBCD'}/>
            {labelled?<Text numberOfLines={1} style={[styles.customerTabLabel,active&&styles.customerTabLabelActive]}>{label}</Text>:active&&!compactTabs?<Text numberOfLines={1} style={styles.referenceTabLabel}>{label}</Text>:null}
          </MotionPressable>
        );
      })}
    </View>
  );
}


function CustomerGarageGlyph(){
 return <Svg width={36} height={36} viewBox="0 0 44 44">
  <SvgPath d="M5 19L9 10Q10 7 14 7H30Q34 7 35 10L39 19M5 19H39Q41 19 41 23V31H35M5 19Q3 19 3 23V33H10V29H24M11 23H16M28 23H33" stroke="#08665B" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" fill="none"/>
  <SvgPath d="M40 32L36 36L32 35L24 43L20 39L28 31L27 27L31 23L32 28L36 29L40 25Z" stroke="#E0704C" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="#FFFFFF"/>
 </Svg>;
}

function CustomerDiscoverScreen({navigate}:{navigate:(screen:CustomerScreen)=>void}){
 const [category,setCategory]=useState('');
 const {width,height,fontScale}=usePhoneViewport();
 const compact=width<350||fontScale>1.2;
 // Let the five landing rows share the real space above the tab bar.
 // Intrinsic heights are retained, so small windows and large text can scroll.
 const fillLanding=!compact;
 const [viewport,setViewport]=useState(0);
 const tight=!compact&&(viewport||650)<700;
 const rootTight=(viewport||height-77)<720;
 const showArtwork=width>=350&&fontScale<=1.2;
 const features=[
  {route:'grid' as CustomerScreen,Icon:Route,title:'Grid',subtitle:'Nearby appointment gaps',detail:'Request available appointments from local tradespeople.'},
  {route:'cameraMeasure' as CustomerScreen,Icon:Camera,title:'Camera Measure',subtitle:'Measure walls, furniture and spaces',detail:'Use live camera tracking or a photo reference, then save your estimates.'},
  ...innovationApplicable('customer').map(x=>({route:('innovation-'+x.id) as CustomerScreen,Icon:Camera,title:x.title,subtitle:'Smart workspace',detail:x.summary})),
  {route:'innovation' as CustomerScreen,Icon:Camera,title:'Smart workspace',subtitle:'New tools and collaborative jobs',detail:'PartLens, RoomBuild, Trade Relay and more.'},
  {route:'oneJob' as CustomerScreen,Icon:Users,title:'OneJob',subtitle:'One project, multiple trades',detail:'Plan a kitchen, bathroom or renovation by stage.'},
  {route:'firstFix' as CustomerScreen,Icon:Camera,title:'FirstFix',subtitle:'Prepare before the visit',detail:'Create a repair brief with model details and photos.'},
  {route:'rescue' as CustomerScreen,Icon:RotateCw,title:'Rescue',subtitle:'When a booking falls through',detail:'Restart a cancelled request without retyping it.'},
  {route:'priceLens' as CustomerScreen,Icon:BarChart3,title:'Price Lens',subtitle:'Compare real quotations',detail:'Understand scope, pricing and included work.'},
  {route:'collective' as CustomerScreen,Icon:HandCoins,title:'Collective',subtitle:'Neighbourhood group offers',detail:'Join nearby households to request group prices.'},
  {route:'customerReceiptReader' as CustomerScreen,Icon:FileText,title:'Receipt & invoice reader',subtitle:'Read and keep original documents',detail:'Scan photos or PDFs, review totals and save a private original on this device.'},
  {route:'customerDocuments' as CustomerScreen,Icon:FileText,title:'Create documents',subtitle:'Job briefs and property reports',detail:'Prepare, review and export structured PDFs.'},
  {route:'myHome' as CustomerScreen,Icon:HomeIcon,title:'Home passport',subtitle:'Property and service records',detail:'Keep maintenance history organised.'},
  {route:'customerBudget' as CustomerScreen,Icon:HandCoins,title:'Budget planner',subtitle:'Plan and track costs',detail:'Add expected costs, spending and a contingency.'},
  {route:'customerHireCheck' as CustomerScreen,Icon:ShieldCheck,title:'Hire checklist',subtitle:'Know what to check',detail:'Review insurance, qualifications, scope and payment terms.'},
  {route:'customerSnags' as CustomerScreen,Icon:ClipboardCheck,title:'Snag list',subtitle:'Track outstanding work',detail:'Record issues, mark fixes and share a handover list.'},
  {route:'homeHealth' as CustomerScreen,Icon:CalendarClock,title:'Home Health',subtitle:'Maintenance dates',detail:'Upcoming maintenance and overdue service records.'},
  {route:'warranties' as CustomerScreen,Icon:ShieldCheck,title:'Digital Warranty',subtitle:'Guarantees and expiry dates',detail:'Review warranty records stored in Home Passport.'},
  {route:'timeline' as CustomerScreen,Icon:Clock3,title:'Job Timeline',subtitle:'Job progress',detail:'See current status, booked visits and shared arrival estimates.'},
  {route:'quoteIntelligence' as CustomerScreen,Icon:BarChart3,title:'Quote Intelligence',subtitle:'Compare same-job proposals',detail:'Compare scope, materials, payment terms and warranties.'}
 ];
 const groups=[
  {id:'planning',title:'Plan & price work',detail:'Camera Measure, projects, quotes and budgets',Icon:ClipboardList,ids:['cameraMeasure','innovation','innovation-part','innovation-room','innovation-fit','innovation-finish','innovation-weather','oneJob','firstFix','priceLens','customerBudget','quoteIntelligence']},
  {id:'availability',title:'Booking & opportunities',detail:'Spare slots, rescue and group work',Icon:CalendarDays,ids:['innovation-relay','innovation-live','innovation-stock','innovation-surplus','grid','rescue','collective','timeline']},
  {id:'documents',title:'Documents & home',detail:'Property records and useful documents',Icon:FileText,ids:['innovation-cover','innovation-recall','customerReceiptReader','customerDocuments','myHome','homeHealth','warranties']},
  {id:'confidence',title:'Hire & finish well',detail:'Check a trader and track unfinished work',Icon:ShieldCheck,ids:['innovation-circle','customerHireCheck','customerSnags']}
 ];
 const selected=groups.find(g=>g.id===category);
 const shortcuts=[{route:'cameraMeasure',Icon:Camera,label:'Camera Measure'},{route:'priceLens',Icon:BarChart3,label:'Compare quotes'},{route:'customerBudget',Icon:HandCoins,label:'Plan budget'},{route:'myHome',Icon:HomeIcon,label:'My home'}] as const;
 return <CustomerShell current="discover" navigate={navigate} surfaceColor={!selected?'#FFFFFF':undefined} onTabReselect={()=>setCategory('')} swipeActions={selected?{back:()=>setCategory('')}:undefined}>
 <CompactDashboardFrame key={category||'all'} backgroundColor={selected?theme.colors.customerBackground:'#FFFFFF'} onViewport={setViewport}
  contentStyle={selected?[styles.customerDiscoverPage,tight&&{paddingTop:12,paddingBottom:10}]:[styles.customerDiscoverLanding,rootTight&&{paddingTop:4,paddingBottom:12}]}>
   {selected?<><MotionPressable onPress={()=>setCategory('')} accessibilityRole="button" accessibilityLabel="Back to tool categories"
      style={{flexDirection:'row',alignItems:'center',gap:8,minHeight:44,marginBottom:8}}>
     <ArrowLeft size={18} color={theme.colors.teal}/><Text style={{color:theme.colors.teal,fontSize:13,fontWeight:'800'}}>All categories</Text>
    </MotionPressable>
    <View style={{flexDirection:'row',alignItems:'center',gap:7,marginBottom:13}}>
     <View style={{flex:1,minWidth:0}}>
      <Text style={styles.customerDiscoverEyebrow}>YOUR CUSTOMER TOOLKIT</Text>
      <Text style={styles.customerDiscoverHeading}>{selected.title}</Text>
      <Text style={styles.customerDiscoverIntro}>{selected.detail}</Text>
     </View><GuideButton role="customer" topic="tools"/>
    </View></>:null}
   {!selected?<FadeSlideIn style={fillLanding&&styles.customerDiscoverFill}>
    <View style={styles.customerDiscoverHelp}><GuideButton role="customer" topic="tools"/></View>
    <View style={[styles.customerDiscoverLandingHero,rootTight&&{paddingBottom:12,paddingTop:0,minHeight:86}]}>
     <View style={styles.customerDiscoverHeroCopy}>
      <Text accessibilityRole="header" style={[styles.customerDiscoverLandingTitle,rootTight&&{fontSize:29}]}>Discover</Text>
      <Text style={styles.customerDiscoverLandingSubtitle}>Plan, book and look after your home.</Text>
     </View>
     {showArtwork?<CustomerDiscoverArtwork width={Math.min(152,Math.round(width*.39))}/>:null}
    </View>
    <View style={[styles.customerDiscoverShortcuts,rootTight&&{paddingBottom:12},compact&&{flexWrap:'wrap'}]}>
     {shortcuts.map(({route,Icon,label},index)=><MotionPressable key={route} onPress={()=>navigate(route)}
      accessibilityRole="button" accessibilityLabel={label} pressScale={.97}
      style={[styles.customerDiscoverShortcut,compact&&{flexBasis:'48%',flexGrow:1},(compact?index%2===1:index>0)&&styles.tradeToolsShortcutDivider]}>
      <View style={[styles.customerDiscoverShortcutIcon,rootTight&&{width:40,height:40}]}><Icon size={23} color="#08665B" strokeWidth={1.8}/></View>
      <Text style={styles.customerDiscoverShortcutText}>{label}</Text>
     </MotionPressable>)}
    </View>
    <View style={[styles.customerDiscoverIndex,rootTight&&{paddingVertical:10}]}>
     <Text accessibilityRole="header" style={styles.customerDiscoverIndexTitle}>All tools</Text>
     <Text style={styles.customerDiscoverIndexMeta}>{features.length+17} tools · {groups.length+1} categories</Text>
    </View>
    <View style={fillLanding&&styles.customerDiscoverFill}>
     {groups.map(group=><MotionPressable key={group.id} onPress={()=>setCategory(group.id)}
      accessibilityRole="button" accessibilityLabel={'Open '+group.title+', '+group.ids.length+' tools'}
      style={[styles.customerDiscoverCategoryRow,rootTight&&styles.customerDiscoverCategoryRowTight,fillLanding&&styles.customerDiscoverFill]} pressScale={.99}>
      <View style={styles.customerDiscoverCategoryGlyph}><group.Icon size={31} color="#08665B" strokeWidth={1.8}/></View>
      <View style={styles.customerDiscoverCategoryCopy}>
       <Text style={styles.customerDiscoverCategoryTitle}>{group.title}</Text>
       <Text style={styles.customerDiscoverCategoryDetail}>{group.detail}</Text>
      </View>
      <Text style={styles.customerDiscoverCategoryCount}>{group.ids.length} tools</Text>
      <ChevronRight size={18} strokeWidth={2} color="#08665B"/>
     </MotionPressable>)}
     <MotionPressable onPress={()=>navigate('myGarage')} accessibilityRole="button" accessibilityLabel="Open My Garage, 17 tools"
      style={[styles.customerDiscoverCategoryRow,rootTight&&styles.customerDiscoverCategoryRowTight,fillLanding&&styles.customerDiscoverFill,{borderBottomWidth:0}]} pressScale={.99}>
      <View style={styles.customerDiscoverCategoryGlyph}><CustomerGarageGlyph/></View>
      <View style={styles.customerDiscoverCategoryCopy}>
       <Text style={styles.customerDiscoverCategoryTitle}>My Garage</Text>
       <Text style={styles.customerDiscoverCategoryDetail}>Vehicle calculators, maintenance and repairs</Text>
      </View>
      <Text style={styles.customerDiscoverCategoryCount}>17 tools</Text><ChevronRight size={18} strokeWidth={2} color="#08665B"/>
     </MotionPressable>
    </View>
   </FadeSlideIn>:<FadeSlideIn><View style={styles.tradeToolsUnifiedList}>
    {features.filter(feature=>selected.ids.includes(feature.route)).map(({route,Icon,title,subtitle,detail})=>
     <MotionPressable key={route} onPress={()=>navigate(route)}
       style={[styles.customerDiscoverToolRow,tight&&{minHeight:62,paddingVertical:9}]} accessibilityRole="button" accessibilityLabel={title+': '+subtitle}>
      <View style={styles.tradeToolsRowIcon}><Icon size={22} color={theme.colors.teal}/></View>
      <View style={{flex:1,minWidth:0}}><Text style={styles.tradeToolsRowTitle}>{title}</Text><Text style={styles.tradeToolsRowDesc}>{detail}</Text></View>
      <ChevronRight size={19} color={theme.colors.teal}/>
     </MotionPressable>)}
   </View></FadeSlideIn>}
 </CompactDashboardFrame>
 </CustomerShell>;
}

function MarketplaceHomeScreen({
  requests,syncError,onOpenRequest,onExploreTrade,
  selectedCategory,
  setSelectedCategory,
  navigate,
  onStartIntent,
  onOpenRoute,
  onOpenActivity,
}: {
  requests:RequestItem[];syncError:boolean;onOpenRequest:(request:RequestItem)=>void;
  onExploreTrade:(trade?:TradeCategory)=>void;
  selectedCategory: TradeCategory | 'All';
  setSelectedCategory: (category: TradeCategory | 'All') => void;
  navigate: (screen: CustomerScreen) => void;
  onStartIntent: (trade: TradeCategory, service: string, timing: string) => void;
  onOpenRoute: () => void;
  onOpenActivity: () => void;
}) {
  const {width,height,fontScale}=usePhoneViewport();
  const scrollWholeFlow=height<530||width<340||fontScale>1.5;
  const FlowContents=scrollWholeFlow?ScrollView:View;
  const FlowOptions=scrollWholeFlow?View:ScrollView;
  const flowOptionProps=scrollWholeFlow?{}:{style:styles.marketFlowList,showsVerticalScrollIndicator:false};
  const [customerViewport,setCustomerViewport]=useState(0);
  const homeLayout=customerHomeLayout({width,height,fontScale},customerViewport);
  const {compact,tight:tightHome,mapHeight:baseMapHeight}=homeLayout;
  // If real text/font metrics still exceed the estimate, trim only the
  // decorative illustration. Reset the correction when the device area changes.
  const fitKey=width+':'+height+':'+fontScale+':'+customerViewport;
  const [mapFit,setMapFit]=useState<{key:string;height:number}|null>(null);
  const heroMapHeight=mapFit?.key===fitKey?Math.min(baseMapHeight,mapFit.height):baseMapHeight;
  const fitMeasuredContent=(contentHeight:number)=>{
    if(!tightHome||customerViewport<=0)return;
    const nextHeight=fitCustomerHomeMap(heroMapHeight,customerViewport,contentHeight);
    if(nextHeight<heroMapHeight)setMapFit(previous=>previous?.key===fitKey&&previous.height<=nextHeight?previous:{key:fitKey,height:nextHeight});
  };
  const [savedCount,setSavedCount]=useState<number|null>(null);
  const [unreadCount,setUnreadCount]=useState<number|null>(null);
  const [firstName, setFirstName] = useState('');
  const [address, setAddress] = useState('');
  const [requestTab,setRequestTab]=useState<'active'|'recent'|null>(null);
  const [flowOpen, setFlowOpen] = useState(false);
  const [flowStep, setFlowStep] = useState<1 | 2 | 3>(1);
  const [flowDirection,setFlowDirection]=useState<1|-1>(1);
  const [flowTrade, setFlowTrade] = useState<TradeCategory | null>(null);
  const [flowService, setFlowService] = useState('');
  const [flowTiming, setFlowTiming] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !active) return;
      const [profile,saved,unread]=await Promise.all([
        supabase.from('profiles').select('first_name, default_address').eq('id',user.id).single(),
        supabase.from('saved_tradespeople').select('tradesperson_id',{count:'exact',head:true}).eq('customer_id',user.id),
        supabase.rpc('tradarr_unread_conversation_counts')
      ]);
      if(!active)return;
      if(profile.data){setFirstName(profile.data.first_name||'');setAddress(profile.data.default_address||'');}
      if(!saved.error)setSavedCount(saved.count??0);
      if(!unread.error&&Array.isArray(unread.data))setUnreadCount(unread.data.reduce((sum:number,row:{unread_count?:number|string})=>sum+(Number(row.unread_count)||0),0));
    };
    void load();
    const foreground=AppState.addEventListener('change',state=>{if(state==='active')void load()});
    return () => { active = false; foreground.remove(); };
  }, []);

  const beginFlow = (trade?: TradeCategory, urgent = false) => {
    setFlowDirection(1);
    setFlowTrade(trade || null);
    setFlowService('');
    setFlowTiming(urgent ? 'Now' : '');
    setFlowStep(trade ? 2 : 1);
    setFlowOpen(true);
  };

  const chooseTrade = (trade: TradeCategory) => {
    setFlowDirection(1);
    setFlowTrade(trade);
    setFlowService('');
    setFlowStep(2);
  };

  const chooseService = (service: string) => {
    setFlowDirection(1);
    setFlowService(service);
    setFlowStep(3);
  };

  const finishFlow = () => {
    if (!flowTrade || !flowService || !flowTiming) return;
    setSelectedCategory(flowTrade);
    setFlowOpen(false);
    onStartIntent(flowTrade, flowService, flowTiming);
  };

  const activeRequests=requests.filter(item=>!['Completed','Cancelled','Expired','Paid / aftercare'].includes(item.status));
  const visibleTab=requestTab??(activeRequests.length?'active':'recent');
  const currentRequest=(visibleTab==='active'?activeRequests:requests)[0];
  const RequestIcon=currentRequest&&/electric/i.test(currentRequest.trade)?PlugZap:currentRequest&&/build|carpent/i.test(currentRequest.trade)?Hammer:Wrench;
  const hour=new Date().getHours();
  const greeting=hour<12?'Good morning':hour<17?'Good afternoon':'Good evening';
  const shortcuts=[
    {label:'Saved trades',Icon:Bookmark,tint:theme.colors.tealTint,color:theme.colors.teal,detail:savedCount===null?'':savedCount+' saved',action:()=>navigate('savedTrades'),count:0},
    {label:'Messages',Icon:MessageCircle,tint:theme.colors.tealTint,color:theme.colors.teal,detail:'',action:()=>navigate('messages'),count:unreadCount??0},
    {label:'Activity',Icon:Clock3,tint:theme.colors.tealTint,color:theme.colors.teal,detail:'',action:()=>navigate('requests'),count:0},
    {label:'Tools',Icon:BriefcaseBusiness,tint:theme.colors.tealTint,color:theme.colors.teal,detail:'',action:()=>navigate('discover'),count:0},
  ];
  return (
    <CustomerShell current="home" navigate={navigate} onTabReselect={()=>{setFlowOpen(false);setFlowStep(1);setRequestTab(null)}}>
      <CompactDashboardFrame backgroundColor={CUSTOMER_HOME_BACKGROUND} onViewport={setCustomerViewport} onContentHeight={fitMeasuredContent} contentStyle={[styles.mapHomeContent,tightHome&&styles.mapHomeTight]}>
        <View style={[styles.mapHomeHeader,tightHome&&styles.mapHomeHeaderTight]}>
          <MotionPressable style={styles.mapHomeAvatar} onPress={()=>navigate('customerProfile')} accessibilityRole="button" accessibilityLabel="Open account">
            <Text style={styles.mapHomeAvatarText}>{(firstName||'T').charAt(0).toUpperCase()}</Text>
          </MotionPressable>
          <View style={{flex:1,minWidth:0}}>
            <Text style={styles.mapHomeSubtitle}>{greeting}</Text>
            <Text style={styles.mapHomeGreeting} numberOfLines={compact?2:1} adjustsFontSizeToFit={!compact&&fontScale<=1.1} minimumFontScale={.8}>{firstName||'Welcome to Tradar'}</Text>
          </View>
          <GuideButton role="customer" topic="home"/>
          <MotionPressable style={styles.mapHomeBell} onPress={onOpenActivity} accessibilityRole="button" accessibilityLabel="Open notifications"><Bell size={23} strokeWidth={1.9} color={theme.colors.darkTeal}/></MotionPressable>
        </View>
        <MotionPressable style={styles.mapHomeAddress} onPress={()=>navigate('addressSettings')} accessibilityRole="button" accessibilityLabel="Choose or update your address">
          <MapPin color={theme.colors.ink} size={21} strokeWidth={2}/>
          <Text style={styles.mapHomeAddressText} numberOfLines={2}>{address||'Choose your address'}</Text>
          <ChevronRight size={19} color={theme.colors.ink}/>
        </MotionPressable>
        <CustomerHomeMapHero onPost={()=>beginFlow()} onExplore={value=>onExploreTrade(value as TradeCategory|undefined)} trades={customerCategoryOrder} compact={compact} mapHeight={heroMapHeight} tight={tightHome}/>
        <View style={[styles.mapHomePanel,tightHome&&styles.mapHomePanelTight]}>
          <View style={styles.mapHomePanelHeader}>
            <Text style={styles.mapHomeSection}>Your requests</Text>
            <MotionPressable style={styles.mapHomeViewAll} onPress={()=>navigate('requests')} accessibilityRole="button" accessibilityLabel="View all requests"><Text style={styles.mapHomeViewAllText}>View all</Text><ArrowRight size={17} color={theme.colors.teal}/></MotionPressable>
          </View>
          <View style={styles.mapHomeTabs}>
            {(['active','recent'] as const).map(tab=><MotionPressable key={tab} style={[styles.mapHomeTab,visibleTab===tab&&styles.mapHomeTabActive]} onPress={()=>setRequestTab(tab)} accessibilityRole="tab" accessibilityState={{selected:visibleTab===tab}} accessibilityLabel={tab==='active'?'Active requests':'Recent requests'}><Text style={[styles.mapHomeTabText,visibleTab===tab&&styles.mapHomeTabTextActive]}>{tab==='active'?'Active':'Recent'}</Text></MotionPressable>)}
          </View>
          <MotionPressable style={[styles.mapHomeRecent,tightHome&&styles.mapHomeRecentTight]} onPress={()=>currentRequest?onOpenRequest(currentRequest):navigate('requests')} accessibilityRole="button" accessibilityLabel={currentRequest?'Open '+currentRequest.issue:'View your requests'}>
            <View style={[styles.mapHomeGlyph,tightHome&&styles.mapHomeGlyphTight]}><RequestIcon size={24} color={theme.colors.teal}/></View>
            <View style={{flex:1,minWidth:0}}>
              <Text style={styles.mapHomeRecentTitle} numberOfLines={2}>{currentRequest?homeRequestTitle(homeRequestDetail(currentRequest.issue)):syncError?'Requests unavailable':visibleTab==='active'?'No active requests':'No requests yet'}</Text>
              <Text style={styles.mapHomeRecentSub} numberOfLines={2}>{currentRequest?currentRequest.trade+' · '+(syncError?'Last saved activity':currentRequest.status):syncError?'Open Activity to refresh your requests.':visibleTab==='active'?'Your ongoing jobs will appear here.':'Your posted jobs will appear here.'}</Text>
            </View><ChevronRight size={21} color={theme.colors.ink}/>
          </MotionPressable>
          <View style={[styles.mapHomeBottomActions,tightHome&&styles.mapHomeBottomActionsTight]}>
            <View style={[styles.mapHomeActionStrip,compact&&{flexDirection:'column'}]}>
              <MotionPressable style={styles.mapHomeAction} onPress={()=>beginFlow(undefined,true)} accessibilityRole="button" accessibilityLabel="Urgent callout"><Zap size={24} color={theme.colors.coralDark}/><Text style={styles.mapHomeActionText}>Urgent callout</Text></MotionPressable>
              <View style={compact?styles.mapHomeActionDividerHorizontal:styles.mapHomeActionDivider}/>
              <MotionPressable style={styles.mapHomeAction} onPress={onOpenRoute} accessibilityRole="button" accessibilityLabel="Book a visit"><CalendarDays size={24} color={theme.colors.teal}/><Text style={styles.mapHomeActionText}>Book a visit</Text></MotionPressable>
            </View>
            <View style={[styles.mapHomeShortcutRow,compact&&{flexWrap:'wrap'}]}>
              {shortcuts.map(({label,Icon,action,tint,color,count,detail})=><MotionPressable key={label} style={[styles.mapHomeShortcut,tightHome&&styles.mapHomeShortcutTight,compact&&{flexBasis:'45%',flexGrow:1}]} onPress={action} accessibilityRole="button" accessibilityLabel={label+(detail?', '+detail:'')+(count?', '+count+' unread':'')}>
                <View style={[styles.mapHomeShortcutGlyph,tightHome&&styles.mapHomeShortcutGlyphTight,{backgroundColor:tint}]}><Icon size={22} color={color}/>{count>0?<View style={styles.mapHomeCount}><Text style={styles.mapHomeCountText}>{count>99?'99+':count}</Text></View>:null}</View>
                <Text style={styles.mapHomeShortcutTitle}>{label}</Text>
              </MotionPressable>)}
            </View>
          </View>
        </View>
      </CompactDashboardFrame>

      <Modal visible={flowOpen} transparent animationType="slide" onRequestClose={() => setFlowOpen(false)}>
        <ModalSafeArea style={styles.marketFlowRoot}>
          <Pressable style={styles.marketFlowBackdrop} onPress={() => setFlowOpen(false)} />
          <View style={styles.marketFlowSheet}>
            <FlowContents {...(scrollWholeFlow?{style:{flexGrow:0},keyboardShouldPersistTaps:'handled' as const}:{})}>
            <View style={styles.marketFlowHandle} />
            <View style={styles.marketFlowHeader}>
              <View style={{flex:1,minWidth:0}}>
                <Text style={styles.marketFlowStep}>STEP {flowStep} OF 3</Text>
                <Text style={styles.marketFlowTitle}>
                  {flowStep === 1 ? 'Choose a trade' : flowStep === 2 ? 'What needs doing?' : 'When do you need them?'}
                </Text>
              </View>
              <MotionPressable style={styles.marketFlowClose} onPress={() => setFlowOpen(false)}>
                <AppIcon icon={{ ios: 'xmark', android: 'close' }} size={17} color={C.text} />
              </MotionPressable>
            </View>

            <View style={styles.marketFlowProgress}>
              {[1, 2, 3].map(step => (
                <FlowProgressSegment key={step} active={step <= flowStep}/>
              ))}
            </View>

            <FlowStep key={flowStep} direction={flowDirection} style={{minHeight:0,flexShrink:1}}>
            {flowStep === 1 ? (
              <FlowOptions {...flowOptionProps}>
                {customerCategoryOrder.map(category => {
                  const meta = categories.find(item => item.label === category);
                  return (
                    <MotionPressable key={category} style={styles.marketFlowRow} onPress={() => chooseTrade(category)}>
                      <View style={styles.marketFlowRowIcon}>
                        {meta ? <AppIcon icon={meta.icon} size={19} color={C.blue} /> : null}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.marketFlowRowTitle}>{category}</Text>
                        <Text style={styles.marketFlowRowSub}>{categoryDescriptions[category]}</Text>
                      </View>
                      <AppIcon icon={{ ios: 'chevron.right', android: 'chevron_right' }} size={16} color="#969C95" />
                    </MotionPressable>
                  );
                })}
              </FlowOptions>
            ) : null}

            {flowStep === 2 && flowTrade ? (
              <FlowOptions {...flowOptionProps}>
                <MotionPressable style={styles.marketFlowBackLink} onPress={() => {
                  setFlowDirection(-1);setFlowStep(1);
                }}>
                  <AppIcon icon={{ ios: 'chevron.left', android: 'chevron_left' }} size={15} color={C.blue} />
                  <Text style={styles.marketFlowBackText}>{flowTrade}</Text>
                </MotionPressable>
                {serviceCatalog[flowTrade].map(service => (
                  <MotionPressable key={service} style={styles.marketFlowServiceRow} onPress={() => chooseService(service)}>
                    <Text style={styles.marketFlowServiceText}>{service}</Text>
                    <AppIcon icon={{ ios: 'chevron.right', android: 'chevron_right' }} size={16} color="#969C95" />
                  </MotionPressable>
                ))}
              </FlowOptions>
            ) : null}

            {flowStep === 3 ? (
              <FlowOptions {...flowOptionProps}>
                <MotionPressable style={styles.marketFlowBackLink} onPress={() => {
                  setFlowDirection(-1);setFlowStep(2);
                }}>
                  <AppIcon icon={{ ios: 'chevron.left', android: 'chevron_left' }} size={15} color={C.blue} />
                  <Text style={styles.marketFlowBackText}>{flowService}</Text>
                </MotionPressable>
                {[
                  ['Now', 'Find someone available for an urgent job'],
                  ['Today', 'Show tradespeople who can fit you in today'],
                  ['Next few days', 'Compare nearby pros and arrange a time'],
                  ['Flexible', 'Let nearby pros fit your job around work already in the area'],
                ].map(([timing, copy]) => (
                  <MotionPressable
                    key={timing}
                    style={[styles.marketTimingRow, flowTiming === timing && styles.marketTimingRowActive]}
                    onPress={() => setFlowTiming(timing)}
                  >
                    <View style={[styles.marketRadio, flowTiming === timing && styles.marketRadioActive]}>
                      <ChoiceIndicator active={flowTiming === timing} color={C.blue}/>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.marketTimingTitle}>{timing}</Text>
                      <Text style={styles.marketTimingSub}>{copy}</Text>
                    </View>
                    {timing === 'Now' ? <View style={styles.marketUrgentMini}><Text style={styles.marketUrgentMiniText}>FAST</Text></View> : null}
                  </MotionPressable>
                ))}
                <MotionPressable
                  style={[styles.marketContinue, !flowTiming && styles.marketContinueDisabled]}
                  onPress={finishFlow}
                  disabled={!flowTiming}
                >
                  <Text style={styles.marketContinueText}>{flowTiming === 'Now' ? 'Find available tradespeople' : flowTiming === 'Flexible' ? 'Post a flexible job request' : 'Show matching tradespeople'}</Text>
                  <AppIcon icon={{ ios: 'arrow.right', android: 'arrow_forward' }} size={17} color={C.white} />
                </MotionPressable>
              </FlowOptions>
            ) : null}
            </FlowStep>
            </FlowContents>
          </View>
        </ModalSafeArea>
      </Modal>
    </CustomerShell>
  );
}


function RouteSaverScreen({
  initialTrade,
  initialService,
  back,
  navigate,
  addRequest,
}: {
  initialTrade: TradeCategory;
  initialService?: string | null;
  back: () => void;
  navigate: (screen: CustomerScreen) => void;
  addRequest: (request: RequestItem) => void;
}) {
  const [trade, setTrade] = useState<TradeCategory>(initialTrade);
  const [service, setService] = useState(initialService || serviceCatalog[initialTrade][0]);
  const [budget,setBudget]=useState('');
  const [deadline, setDeadline] = useState<'Today' | '48 hours' | 'This week'>('48 hours');
  const [streetRun, setStreetRun] = useState(false);
  const [nearbyFallback,setNearbyFallback]=useState(true);
  const [reserving, setReserving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [areaPostcode, setAreaPostcode] = useState('');
  const [previewPlans, setPreviewPlans] = useState<RouteCandidate[]|null>(null);
  const [previewError,setPreviewError]=useState('');
  const previewVersion=useRef(0);
  const reserveLock=useRef(false);
  useEffect(()=>{previewVersion.current++;setPreviewPlans(null);setPreviewError('');setChecking(false);},[trade,deadline,streetRun,areaPostcode]);

  useEffect(() => {
    if (!serviceCatalog[trade].includes(service)) {
      setService(serviceCatalog[trade][0]);
    }
  }, [trade]);

  const deadlineISO=()=>{
    if(deadline==='Today'){
      return ukSlotToISO(nextUKDays(1)[0],'23:59')||new Date(Date.now()+86400000).toISOString();
    }
    return new Date(Date.now()+(deadline==='48 hours'?48:168)*3600000).toISOString();
  };

  const getJobPoint=async()=>{
    // One validator for all UK job postcodes. Do not pre-validate with a second regex.
    const code=areaPostcode.trim();
    if(code){
      const found=await lookupUkPostcode(code);
      return {latitude:Number(found.latitude),longitude:Number(found.longitude),source:'postcode' as const};
    }
    const permission=await Location.requestForegroundPermissionsAsync();
    if(permission.status!=='granted')
      throw new Error('Enter a job-area postcode, or allow location access, to find relevant journeys.');
    const p=await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced});
    return {latitude:p.coords.latitude,longitude:p.coords.longitude,source:'phone' as const};
  };

  const findPlans=async(point:{latitude:number;longitude:number})=>{
    const mode=streetRun&&deadline!=='Today'?'street_run':'on_my_way';
    const {data,error}=await supabase.from('trade_route_plans')
      .select('id,tradesperson_id,trade,mode,start_latitude,start_longitude,end_latitude,end_longitude,starts_at,ends_at,max_deviation_miles,status,max_extra_visits')
      .eq('mode',mode).eq('trade',trade).eq('status','open')
      .gte('starts_at',new Date().toISOString()).lte('starts_at',deadlineISO())
      .order('starts_at',{ascending:true}).limit(200);
    if(error)throw error;
    const ranked=rankPublishedRoutes((data||[]) as PublishedRoute[],
      point,trade,mode,deadlineISO());
    // One offer per professional; choose the closest eligible published journey.
    const seen=new Set<string>();
    return ranked.filter(p=>{
      if(seen.has(p.plan.tradesperson_id))return false;
      seen.add(p.plan.tradesperson_id);return true;
    }).slice(0,8);
  };

  const preview=async()=>{
    if(checking||reserveLock.current)return;
    const version=++previewVersion.current;
    setChecking(true);setPreviewError('');setPreviewPlans(null);
    try{
      const point=await getJobPoint();
      const plans=await findPlans(point);
      if(version===previewVersion.current)setPreviewPlans(plans);
    }catch(error:any){if(version===previewVersion.current)setPreviewError(error?.message||'Try again.');}
    finally{if(version===previewVersion.current)setChecking(false)}
  };

  const reserve=async()=>{
    if(reserveLock.current||!service.trim())return;
    reserveLock.current=true;
    previewVersion.current++;setChecking(false);setPreviewError('');
    setReserving(true);
    try{
      const {data:{user}}=await supabase.auth.getUser();
      if(!user)throw new Error('Please sign in again.');
      const point=await getJobPoint();
      const mode=streetRun&&deadline!=='Today'?'street_run':'route';
      const timing='Flexible request · '+deadline;
      const {data,error}=await supabase.rpc('tradarr_post_flexible_job_priced',{
        p_budget:null,p_trade:trade,p_issue:withBudgetRange(service,budget),p_mode:mode==='street_run'?'street_run':'on_my_way',
        p_deadline:deadlineISO(),p_latitude:point.latitude,p_longitude:point.longitude,p_area_source:point.source
      });
      if(error||!data?.id)throw error||new Error('Could not create request.');
      const job={id:data.id};
      let matchCount=Number(data.candidate_count)||0;
      let sentNearby=false;
      if(!matchCount&&nearbyFallback){
        const fallback=await supabase.rpc('tradarr_send_nearby_flexible',{p_job:job.id});
        if(!fallback.error){matchCount=Number(fallback.data?.candidate_count)||0;sentNearby=fallback.data?.mode==='normal'&&matchCount>0;}
      }
      addRequest({
        id:job.id,trade,issue:service,
        urgency:sentNearby?'Flexible':(mode==='street_run'?'Street Run':'On My Way')+' · '+timing,
        status:matchCount?(sentNearby?'Sent to nearby tradespeople':'Sent to published journeys'):'Posted · awaiting a match',
        source:'job'
      });
      Alert.alert('Flexible request posted',
        sentNearby?'Sent to '+matchCount+' eligible nearby tradespeople. They can now review your budget, if provided, and send a quote.':matchCount
          ? 'Found '+matchCount+' relevant published journey'+(matchCount===1?'':'s')+
            '. Professionals must still accept, agree a time and confirm pricing. Route fit uses approximate geography.'
          : 'No eligible published journeys yet. Open this request in Activity to send it to nearby tradespeople instead, or wait for a matching journey. No visit, price or saving is confirmed.');
      navigate('requests');
    }catch(error:any){
      Alert.alert('Could not post flexible job',error?.message||'Please try again.');
    }finally{reserveLock.current=false;setReserving(false);}
  };

  return (
    <CustomerShell current="home" navigate={navigate}>
      <ScrollView style={styles.routeScreen} contentContainerStyle={styles.routeScreenContent} showsVerticalScrollIndicator={false}>
        <View style={styles.routeHeader}>
          <MotionPressable style={styles.routeBack} onPress={back}>
            <AppIcon icon={{ ios: 'chevron.left', android: 'chevron_left' }} size={18} color={C.text} />
          </MotionPressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.routeEyebrow}>TRADAR ROUTES</Text>
            <Text style={styles.routeTitle}>On My Way</Text>
          </View>
          <View style={styles.routeSavePill}><Text style={styles.routeSavePillText}>FLEXIBLE</Text></View>
        </View>

        <View style={styles.routeExplainCard}>
          <View style={styles.routeExplainIcon}>
            <AppIcon icon={{ ios: 'arrow.triangle.branch', android: 'alt_route' }} size={24} color={C.orange} />
          </View>
          <Text style={styles.routeExplainTitle}>Find a route that fits your plans.</Text>
          <Text style={styles.routeExplainText}>
            Tell us what you need and when you're available. Tradar checks published journeys anchored to real diary appointments. A tradesperson reviews any potential match and confirms timing and pricing directly.
          </Text>
          <View style={styles.routeExplainSteps}>
            <Text style={styles.routeExplainStep}>1  Pick the job</Text>
            <Text style={styles.routeExplainStep}>2  Pick a deadline</Text>
            <Text style={styles.routeExplainStep}>3  Get a professional's acceptance</Text>
          </View>
        </View>

        <Text style={styles.routeSectionLabel}>WHAT NEEDS DOING</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.routeTradeRow}>
          {customerCategoryOrder.map(item => (
            <MotionPressable
              key={item}
              style={[styles.routeTradeChip, trade === item && styles.routeTradeChipActive]}
              onPress={() => setTrade(item)}
            >
              <Text style={[styles.routeTradeChipText, trade === item && styles.routeTradeChipTextActive]}>{item}</Text>
            </MotionPressable>
          ))}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.routeServiceRow}>
          {serviceCatalog[trade].map(item => (
            <MotionPressable
              key={item}
              style={[styles.routeServiceChip, service === item && styles.routeServiceChipActive]}
              onPress={() => setService(item)}
            >
              <Text style={[styles.routeServiceChipText, service === item && styles.routeServiceChipTextActive]}>{item}</Text>
            </MotionPressable>
          ))}
        </ScrollView>

        <CustomerBudgetChoices value={budget} onChange={setBudget} description={service}/>
        <Text style={styles.routeSectionLabel}>HOW FLEXIBLE ARE YOU?</Text>
        <View style={styles.routeDeadlineRow}>
          {(['Today', '48 hours', 'This week'] as const).map(item => (
            <MotionPressable
              key={item}
              style={[styles.routeDeadline, deadline === item && styles.routeDeadlineActive]}
              onPress={() => setDeadline(item)}
            >
              <Text style={[styles.routeDeadlineText, deadline === item && styles.routeDeadlineTextActive]}>{item}</Text>
            </MotionPressable>
          ))}
        </View>

        {deadline !== 'Today' ? (
          <MotionPressable
            style={[styles.streetRunCard, streetRun && styles.streetRunCardActive]}
            onPress={() => setStreetRun(value => !value)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: streetRun }}
          >
            <View style={styles.streetRunIcon}>
              <AppIcon icon={{ ios: 'house.and.flag.fill', android: 'location_city' }} size={20} color={streetRun ? C.navy : C.orange} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.streetRunEyebrow}>STREET RUN · OPTIONAL</Text>
              <Text style={styles.streetRunTitle}>Open to a grouped visit?</Text>
              <Text style={styles.streetRunText}>Allow a tradesperson to combine your visit with nearby work if a genuine opportunity comes up. No discount or road detour is guaranteed.</Text>
            </View>
            <View style={[styles.streetRunCheck, streetRun && styles.streetRunCheckActive]}>
              {streetRun ? <AppIcon icon={{ ios: 'checkmark', android: 'check' }} size={14} color={C.navy} /> : null}
            </View>
          </MotionPressable>
        ) : null}

        <MotionPressable accessibilityRole="checkbox" accessibilityState={{checked:nearbyFallback}} onPress={()=>setNearbyFallback(v=>!v)} style={[styles.streetRunCard,nearbyFallback&&styles.streetRunCardActive]}><View style={{flex:1}}><Text style={styles.streetRunTitle}>Send to nearby trades if no journey matches</Text><Text style={styles.streetRunText}>Recommended for normal flexible work. If no suitable journey exists, contact eligible nearby professionals instead. No route discount is promised.</Text></View><View style={[styles.streetRunCheck,nearbyFallback&&styles.streetRunCheckActive]}>{nearbyFallback?<Check size={16} color={theme.colors.teal}/>:null}</View></MotionPressable>
        <View style={{borderRadius:18,backgroundColor:'#FFFFFF',padding:15,marginBottom:13,gap:9}}>
          <Text style={{fontWeight:'900',fontSize:14,color:theme.colors.ink}}>Where is your job?</Text>
          <Text style={{fontSize:12,color:theme.colors.muted,lineHeight:18}}>
            Use a UK postcode or district, or leave blank to share your phone's location on request.
            No exact address is shown to professionals before acceptance.
          </Text>
          <TextInput value={areaPostcode} onChangeText={v=>{previewVersion.current++;setAreaPostcode(v);setPreviewPlans(null);setPreviewError('')}} editable={!reserving}
            placeholder="Job area postcode, e.g. LE4" autoCapitalize="characters"
            autoCorrect={false} placeholderTextColor="#89989A"
            style={{borderWidth:1,borderColor:'#E2E8E4',borderRadius:12,minHeight:46,
              paddingHorizontal:12,color:theme.colors.ink,fontSize:14}}/>
          <MotionPressable disabled={checking||reserving} onPress={()=>{void preview()}}
            style={{backgroundColor:theme.colors.tealTint,borderRadius:12,minHeight:46,
              alignItems:'center',justifyContent:'center'}}>
            {checking?<ActivityIndicator color={theme.colors.teal}/>:
             <Text style={{fontSize:13,color:theme.colors.teal,fontWeight:'900'}}>Check published journeys</Text>}
          </MotionPressable>
          {previewError?<View accessibilityRole="alert" style={{backgroundColor:'#FFF1E8',borderRadius:10,padding:10,gap:4}}><Text style={{fontSize:12,fontWeight:'800',color:'#944A36'}}>{previewError}</Text><Text style={{fontSize:11,color:theme.colors.muted}}>Journey checking is optional. You can post without checking journeys, provided the job location is valid.</Text></View>:null}
          {previewPlans ? <View style={{gap:5}}>
            <Text style={{fontSize:13,fontWeight:'900',color:theme.colors.ink}}>
              {previewPlans.length?previewPlans.length+' potential matching journey'+(previewPlans.length===1?'':'s')
                :'No eligible journey currently published'}
            </Text>
            <Text style={{fontSize:11,color:theme.colors.muted,lineHeight:18}}>
              {previewPlans.length
                ? 'These are approximate geographic matches, not actual road-based detours or confirmed slots.'
                : 'You can still post interest. New matching published journeys can generate offers.'}
            </Text>
            {previewPlans.slice(0,3).map(p=><Text key={p.plan.id} style={{fontSize:11,color:theme.colors.teal}}>
              · {formatUKDateTime(p.plan.starts_at)} · {p.why}
            </Text>)}
          </View> : null}
        </View>

        <View style={styles.routeNoMatch}>
          <Text style={styles.routeNoMatchTitle}>Request a flexible appointment</Text>
          <Text style={styles.routeNoMatchText}>
            You can post even if no journeys are available. Matching uses published diary appointments; a professional must still accept and confirm the visit and price.
          </Text>
          <Text style={[styles.routeNoMatchText, { marginTop: 8 }]}>
            {trade} · {service} · {deadline}
          </Text>
        </View>

        <MotionPressable
          style={[styles.routeReserveButton, reserving && { opacity: 0.6 }]}
          onPress={reserve}
          disabled={reserving}
          accessibilityRole="button"
        >
          {reserving ? <ActivityIndicator color={C.navy} /> : (
            <>
              <Text style={styles.routeReserveText}>Post flexible request</Text>
              <ArrowRight size={18} color="#FFFFFF" strokeWidth={2} />
            </>
          )}
        </MotionPressable>

        <Text style={styles.routeFootnote}>Submitting a request does not confirm a booking, price or discount. Discuss details with the tradesperson before accepting work.</Text>
      </ScrollView>
    </CustomerShell>
  );
}

function HomeScreen({
  selectedCategory,
  setSelectedCategory,
  openTrade,
  navigate,
}: {
  selectedCategory: TradeCategory | 'All';
  setSelectedCategory: (category: TradeCategory | 'All') => void;
  openTrade: (trade: Trade) => void;
  navigate: (screen: CustomerScreen) => void;
}) {
  const visible = selectedCategory === 'All' ? trades : trades.filter(t => t.role === selectedCategory || t.secondaryTrades?.includes(selectedCategory));
  const nearby = visible.slice(0, 4);

  return (
    <CustomerShell current="home" navigate={navigate}>
      <ScrollView
        style={styles.v2HomeScreen}
        contentContainerStyle={styles.v2HomeContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.v2TopBar}>
          <View style={styles.v2BrandLockup}>
            <TradarMark size={44}/>
            <View>
              <Text style={styles.v2Brand}>Tradar</Text>
              <Text style={styles.v2BrandSub}>Local trades, made simple</Text>
            </View>
          </View>

          <MotionPressable style={styles.v2LocationPill} onPress={() => navigate('map')}>
            <AppIcon icon={{ ios: 'location.fill', android: 'location_on' }} size={14} color={C.blue} />
            <Text style={styles.v2LocationText}>Near you</Text>
          </MotionPressable>
        </View>

        <View style={styles.v2HeroCard}>
          <View style={styles.v2HeroTopRow}>
            <View style={styles.v2Eyebrow}>
              <View style={styles.v2EyebrowDot} />
              <Text style={styles.v2EyebrowText}>FIND LOCAL TRADES</Text>
            </View>
            <View style={styles.v2HeroMiniMark}>
              <View style={styles.v2HeroMiniLine} />
              <View style={[styles.v2HeroMiniLine, { width: 17 }]} />
              <View style={[styles.v2HeroMiniLine, { width: 10 }]} />
            </View>
          </View>

          <Text style={styles.v2HeroTitle}>Get the job done</Text>
          <Text style={[styles.v2HeroTitle, { marginTop: 0 }]}>without the runaround.</Text>
          <Text style={styles.v2HeroBody}>
            Find trusted tradespeople nearby, compare who is available and get help when you actually need it.
          </Text>

          <MotionPressable style={styles.v2Search} onPress={() => navigate('map')}>
            <View style={styles.v2SearchIcon}>
              <AppIcon icon={{ ios: 'magnifyingglass', android: 'search' }} size={19} color={C.navy2} />
            </View>
            <Text style={styles.v2SearchText}>What do you need doing?</Text>
            <View style={styles.v2SearchGo}>
              <AppIcon icon={{ ios: 'arrow.up.right', android: 'north_east' }} size={17} color={C.navy} />
            </View>
          </MotionPressable>

          <View style={styles.v2TrustRow}>
            <View style={styles.v2TrustItem}>
              <Text style={styles.v2TrustValue}>Local</Text>
              <Text style={styles.v2TrustLabel}>browse local trades</Text>
            </View>
            <View style={styles.v2TrustDivider} />
            <View style={styles.v2TrustItem}>
              <Text style={styles.v2TrustValue}>Live</Text>
              <Text style={styles.v2TrustLabel}>availability & location</Text>
            </View>
          </View>
        </View>

        <View style={styles.v2SectionHead}>
          <View>
            <Text style={styles.v2SectionEyebrow}>START HERE</Text>
            <Text style={styles.v2SectionTitle}>What do you need?</Text>
          </View>
          <MotionPressable onPress={() => navigate('map')}>
            <Text style={styles.v2SectionLink}>See all</Text>
          </MotionPressable>
        </View>

        <View style={styles.v2CategoryGrid}>
          {categories.map(item => {
            const active = selectedCategory === item.label;
            return (
              <MotionPressable
                key={item.label}
                style={[styles.v2CategoryTile, active && styles.v2CategoryTileActive]}
                onPress={() => {
                  if (item.label === 'More') {
                    setSelectedCategory('All');
                    navigate('map');
                    return;
                  }
                  setSelectedCategory(active ? 'All' : item.label);
                }}
              >
                <View style={[styles.v2CategoryIcon, active && styles.v2CategoryIconActive]}>
                  <AppIcon icon={item.icon} size={21} color={active ? C.navy : C.blue} />
                </View>
                <Text style={styles.v2CategoryLabel}>{item.label}</Text>
              </MotionPressable>
            );
          })}
        </View>

        <MotionPressable style={styles.v2UrgentCard} onPress={() => navigate('urgent')}>
          <View style={styles.v2UrgentLeft}>
            <View style={styles.v2UrgentTag}>
              <View style={styles.v2UrgentTagDot} />
              <Text style={styles.v2UrgentTagText}>URGENT DISPATCH</Text>
            </View>
            <Text style={styles.v2UrgentTitle}>Need someone today?</Text>
            <Text style={styles.v2UrgentBody}>
              Send the job to nearby available tradespeople and match with the first suitable pro.
            </Text>
          </View>
          <View style={styles.v2UrgentAction}>
            <AppIcon icon={{ ios: 'bolt.fill', android: 'bolt' }} size={22} color={C.navy} />
          </View>
        </MotionPressable>

        <View style={styles.v2SectionHead}>
          <View>
            <Text style={styles.v2SectionEyebrow}>AVAILABLE NOW</Text>
            <Text style={styles.v2SectionTitle}>Nearby professionals</Text>
          </View>
          <MotionPressable onPress={() => navigate('map')}>
            <Text style={styles.v2SectionLink}>Map</Text>
          </MotionPressable>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.v2NearbyRow}>
          {nearby.map(trade => (
            <MotionPressable key={trade.id} style={styles.v2NearbyCard} onPress={() => openTrade(trade)}>
              <View style={styles.v2NearbyImageWrap}>
                <Image source={{ uri: trade.image }} style={styles.v2NearbyImage} />
                <View style={styles.v2OnlineDot} />
              </View>
              <Text style={styles.v2NearbyName} numberOfLines={1}>{trade.name}</Text>
              <Text style={styles.v2NearbyRole}>{trade.role}</Text>
              <View style={styles.v2NearbyMetaRow}>
                <Text style={styles.v2NearbyRating}>★ {trade.rating}</Text>
                <Text style={styles.v2NearbyDotText}>•</Text>
                <Text style={styles.v2NearbyDistance}>{trade.distance} mi</Text>
              </View>
              <View style={styles.v2NearbyFooter}>
                <Text style={styles.v2NearbyEta}>~{trade.eta} min</Text>
                <View style={styles.v2NearbyArrow}>
                  <AppIcon icon={{ ios: 'arrow.right', android: 'arrow_forward' }} size={15} color={C.navy} />
                </View>
              </View>
            </MotionPressable>
          ))}
        </ScrollView>

        <MotionPressable style={styles.v2MapCallout} onPress={() => navigate('map')}>
          <View style={styles.v2MapGlyph}>
            <AppIcon icon={{ ios: 'map.fill', android: 'map' }} size={21} color={C.blue} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.v2MapCalloutTitle}>Explore your area</Text>
            <Text style={styles.v2MapCalloutSub}>See available tradespeople grouped neatly on the live map.</Text>
          </View>
          <AppIcon icon={{ ios: 'chevron.right', android: 'chevron_right' }} size={18} color={C.muted} />
        </MotionPressable>
      </ScrollView>
    </CustomerShell>
  );
}

let marketplaceChannelNonce = 0;
// The directory and its canvas share a single permission-checked location request.
// Prefer a recent OS fix; never persist customer coordinates in app storage.
let exploreLocationRequest:Promise<Location.LocationObject|null>|null=null;
function getExploreLocation():Promise<Location.LocationObject|null>{
  if(exploreLocationRequest)return exploreLocationRequest;
  exploreLocationRequest=(async()=>{
    const permission=await Location.getForegroundPermissionsAsync();
    if(permission.status!=='granted')return null;
    const recent=await Location.getLastKnownPositionAsync({maxAge:120000,requiredAccuracy:500}).catch(()=>null);
    if(recent)return recent;
    let timeout:ReturnType<typeof setTimeout>|undefined;
    try{return await Promise.race([Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced}),new Promise<null>(resolve=>{timeout=setTimeout(()=>resolve(null),5000);})]);}
    catch{return null;}finally{if(timeout)clearTimeout(timeout);}
  })().catch(()=>null).finally(()=>{exploreLocationRequest=null;});
  return exploreLocationRequest;
}

function CustomerMapViewMenu({open,close,layer,list,changeLayer,changeList}:{
 open:boolean;close:()=>void;layer:'trades'|'merchants'|'saved';list:boolean;changeLayer:(layer:'trades'|'merchants'|'saved')=>void;changeList:(list:boolean)=>void;
}){
 const options=[{id:'trades' as const,label:'Local trades',Icon:Wrench},{id:'merchants' as const,label:'Merchants',Icon:Package},{id:'saved' as const,label:'Saved merchants',Icon:Bookmark}];
 return <Modal visible={open} transparent animationType="fade" presentationStyle="overFullScreen" onRequestClose={close}>
  <SafeAreaView edges={['top','bottom']} style={{flex:1,backgroundColor:'#10272C22'}}>
   <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel="Close map options"/>
   <View accessibilityViewIsModal style={{alignSelf:'flex-end',marginTop:54,marginRight:12,maxWidth:'92%',width:290,borderRadius:22,padding:14,backgroundColor:'#fff',borderWidth:1,borderColor:'#DFE8E5',shadowColor:'#10272C',shadowOpacity:.16,shadowRadius:18,shadowOffset:{width:0,height:8},elevation:10}}>
    <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingBottom:9}}><Text style={{fontSize:17,fontWeight:'700',color:theme.colors.ink}}>Explore</Text><Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close map options" style={{width:30,height:30,alignItems:'center',justifyContent:'center'}}><X size={19} color={theme.colors.ink}/></Pressable></View>
    {options.map(({id,label,Icon})=><MotionPressable key={id} onPress={()=>changeLayer(id)} accessibilityRole="radio" accessibilityState={{checked:layer===id}} style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:47,borderRadius:13,paddingHorizontal:10,marginBottom:4,backgroundColor:layer===id?'#E5F1ED':'#fff'}}><Icon size={20} color={theme.colors.teal}/><Text style={{fontSize:15,fontWeight:layer===id?'700':'500',color:theme.colors.ink,flex:1}}>{label}</Text>{layer===id?<Check size={18} color={theme.colors.teal}/>:null}</MotionPressable>)}
    <View style={{height:1,backgroundColor:'#E1E8E5',marginVertical:8}}/>
    <View style={{flexDirection:'row',backgroundColor:'#F0F4F2',borderRadius:13,padding:4,gap:4}}>{([{value:false,label:'Map',Icon:MapIcon},{value:true,label:'List',Icon:ListIcon}]).map(({value,label,Icon})=><MotionPressable key={label} onPress={()=>changeList(value)} accessibilityRole="radio" accessibilityState={{checked:list===value}} style={{flex:1,minHeight:39,borderRadius:10,backgroundColor:list===value?theme.colors.darkTeal:'transparent',flexDirection:'row',gap:6,alignItems:'center',justifyContent:'center'}}><Icon size={17} color={list===value?'#fff':theme.colors.teal}/><Text style={{fontSize:14,fontWeight:'600',color:list===value?'#fff':theme.colors.ink}}>{label}</Text></MotionPressable>)}</View>
   </View>
  </SafeAreaView>
 </Modal>;
}

function MapScreen({
  selectedCategory,
  setSelectedCategory,
  openTrade,
  navigate,
  intent,
}: {
  selectedCategory: TradeCategory | 'All';
  setSelectedCategory: (category: TradeCategory | 'All') => void;
  openTrade: (trade: Trade) => void;
  navigate: (screen: CustomerScreen) => void;
  intent?: { trade: TradeCategory; service: string; timing: string } | null;
}) {
  const glass=useCustomerMapGlass();
  const {width:mapWidth,fontScale:mapFontScale}=usePhoneViewport();
  const stackMapControls=mapWidth<350||mapFontScale>1.3;
  const [listMode, setListMode] = useState(false);
  const [mapLayer,setMapLayer]=useState<'trades'|'merchants'|'saved'>('trades');
  const [viewMenu,setViewMenu]=useState(false);
  const [mapFocused,setMapFocused]=useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [maxDistance, setMaxDistance] = useState(50);
  const [minRating, setMinRating] = useState(0);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [insuredOnly, setInsuredOnly] = useState(false);
  const [minReviews, setMinReviews] = useState(0);
  const [nearbyNowOnly, setNearbyNowOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'nearest' | 'rating' | 'reviews'>('nearest');
  const [showAreaSearch, setShowAreaSearch] = useState(false);
  const [marketMode, setMarketMode] = useState<'all' | 'available' | 'emergency'>('all');
  const [selectedMapTrade, setSelectedMapTrade] = useState<Trade | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [liveTrades, setLiveTrades] = useState<Trade[]>([]);
  const [marketLoading, setMarketLoading] = useState(true);
  const [marketIsLive, setMarketIsLive] = useState(false);
  const [showDemoProfiles, setShowDemoProfiles] = useState(__DEV__);
  const [marketError, setMarketError] = useState(false);
  const [reloadMarketplace, setReloadMarketplace] = useState(0);
  const [distanceOrigin, setDistanceOrigin] = useState('Leicester centre');
  const [searchAreaText, setSearchAreaText] = useState('');
  const [manualArea, setManualArea] = useState<{latitude:number;longitude:number;label:string}|null>(null);
  const [findingArea, setFindingArea] = useState(false);
  const [locationRefreshNonce, setLocationRefreshNonce] = useState(0);
  const useCurrentLocation = async () => {
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert('Location not enabled','You can still search for local tradespeople using a postcode.');
        return;
      }
      setManualArea(null);
      setSearchAreaText('');
      setAreaSearchError('');
      setSelectedMapTrade(null);
      setLocationRefreshNonce(v=>v+1);
      setReloadMarketplace(v=>v+1);
    } catch {
      Alert.alert('Location unavailable','Search by postcode instead, or try again later.');
    }
  };
  const [areaSearchError, setAreaSearchError] = useState('');

  const findPostcode = async () => {
    if (findingArea) return;
    const code = searchAreaText.trim().toUpperCase().replace(/\s+/g,'');
    const fullPostcode = /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(code);
    const outwardCode = /^[A-Z]{1,2}\d[A-Z\d]?$/.test(code);
    if (!fullPostcode && !outwardCode) {
      setAreaSearchError('Enter a UK postcode or district, for example LE1 or LE1 7RH.');
      return;
    }
    setFindingArea(true);
    setAreaSearchError('');
    try {
      const result = await lookupUkPostcode(code);
      const label = fullPostcode
        ? String(result.outcode || code.slice(0,-3)).toUpperCase()
        : code;
      setManualArea({latitude:result.latitude,longitude:result.longitude,label});
      recordPulseSearch(selectedCategory,result.latitude,result.longitude);
      setSelectedMapTrade(null);
    } catch (error:any) {
      setAreaSearchError(error?.message || 'Could not search this area. Check your connection.');
    } finally {
      setFindingArea(false);
    }
  };

  // TEMPORARY TESTING MODE: show existing sample tradespeople by default.
  // Banner labels them as fictional; users can switch back to real profiles.
  // Reset showDemoProfiles to false when the demo should be removed.
  const marketplaceTrades = showDemoProfiles ? trades : liveTrades;

  const filtered = useMemo(()=>marketplaceTrades.filter(trade => {
    const query = searchQuery.trim().toLowerCase();
    if (query && !trade.name.toLowerCase().includes(query) && !trade.role.toLowerCase().includes(query) && !trade.secondaryTrades?.some(item=>item.toLowerCase().includes(query))) return false;
    if (selectedCategory !== 'All' && trade.role !== selectedCategory && !trade.secondaryTrades?.includes(selectedCategory)) return false;
    if ((trade.coverageDistanceMiles ?? trade.distance) > maxDistance) return false;
    if (trade.rating < minRating) return false;
    if (verifiedOnly && !trade.verified) return false;
    if (insuredOnly && !trade.insured) return false;
    if (trade.reviews < minReviews) return false;
    if (nearbyNowOnly && !trade.nearbyNow) return false;
    if (marketMode !== 'all' && !trade.available) return false;
    if (marketMode === 'emergency' && !showDemoProfiles && !trade.emergencyOptIn) return false;
    return true;
  }).sort((a,b) => {
    if (sortBy === 'rating') return b.rating-a.rating || b.reviews-a.reviews ||
      (a.coverageDistanceMiles ?? a.distance)-(b.coverageDistanceMiles ?? b.distance);
    if (sortBy === 'reviews') return b.reviews-a.reviews || b.rating-a.rating ||
      (a.coverageDistanceMiles ?? a.distance)-(b.coverageDistanceMiles ?? b.distance);
    if (marketMode !== 'all') return Number(Boolean(b.nearbyNow))-Number(Boolean(a.nearbyNow)) ||
      (a.coverageDistanceMiles ?? a.distance)-(b.coverageDistanceMiles ?? b.distance);
    return (a.coverageDistanceMiles ?? a.distance)-(b.coverageDistanceMiles ?? b.distance);
  }),[marketplaceTrades,searchQuery,selectedCategory,maxDistance,minRating,verifiedOnly,insuredOnly,minReviews,nearbyNowOnly,marketMode,showDemoProfiles,sortBy]);

  useEffect(() => {
    let active = true;
    const channels: any[] = [];
    let running=false,dirty=false;
    let refreshDebounce:ReturnType<typeof setTimeout>|undefined;
    let requestController:AbortController|null=null;
    let referenceCache:{latitude:number;longitude:number;at:number}|null=null;

    const loadMarketplace = async () => {
      let reference = manualArea
        ? {latitude:manualArea.latitude,longitude:manualArea.longitude}
        : {latitude:52.6369,longitude:-1.1398};
      if (active) setDistanceOrigin(manualArea ? manualArea.label : 'Leicester centre');

      try {
        if(!manualArea){
          const permission=await Location.getForegroundPermissionsAsync();
          if(permission.status==='granted'){
            if(!referenceCache||Date.now()-referenceCache.at>60000){
              const position=await getExploreLocation();
              referenceCache=position?{latitude:position.coords.latitude,longitude:position.coords.longitude,at:Date.now()}:null;
            }
            if(referenceCache){reference={latitude:referenceCache.latitude,longitude:referenceCache.longitude};if(active)setDistanceOrigin('your current location');}
          }else referenceCache=null;
        }
      } catch {
        // Fall back to Leicester centre for distance ordering.
      }

      // A failed network call must not be mistaken for zero local tradespeople.
      // Give the user a retry action instead of a permanent loading indicator.
      if(!active)return;
      let timeout: ReturnType<typeof setTimeout> | undefined;
      const controller=new AbortController();requestController=controller;
      let profiles: any[] | null = null;
      let availability: any[] | null = null;
      let presence: any[] | null = null;
      try {
        // Query one bounded, RLS-enforced server-side read model rather than
        // downloading every UK trader and relying on Supabase's 1,000-row cap.
        const {data: results, error: lookupError} = await Promise.race([
          supabase.rpc('tradarr_public_marketplace_search',{
            p_lat: reference.latitude, p_lon: reference.longitude, p_limit: 350,
          }).abortSignal(controller.signal),
          new Promise<never>((_, reject) => {
            timeout = setTimeout(() => {controller.abort();reject(new Error('Marketplace search timed out.'));}, 15000);
          }),
        ]);
        if (lookupError) throw lookupError;
        const marketplaceRows = (results || []) as Array<{
          profile: Record<string, any>;
          availability: Record<string, any>;
          presence: Record<string, any> | null;
        }>;
        profiles = marketplaceRows.map(row => row.profile);
        availability = marketplaceRows.map(row => row.availability);
        presence = marketplaceRows.filter(row => row.presence).map(row => row.presence);
      } catch {
        if (active) {
          setMarketError(true);
          setMarketLoading(false);
          setLiveTrades([]);
          setMarketIsLive(false);
        }
        return;
      } finally {
        if (timeout) clearTimeout(timeout);
        if(requestController===controller)requestController=null;
      }

      if (!active) return;
      setMarketError(false);

      if (!profiles?.length) {
        setLiveTrades([]);
        setMarketIsLive(false);
        setMarketLoading(false);
        return;
      }

      const availabilityMap = new Map((availability ?? []).map(row => [row.user_id, row]));
      const presenceMap = new Map((presence ?? []).map(row => [row.user_id, row]));
      const now = Date.now();

      const realTrades = profiles
        .map(profile => {
          const role = profile.primary_trade as TradeCategory;
          const spot = presenceMap.get(profile.user_id);
          const status = availabilityMap.get(profile.user_id);
          if (!customerCategoryOrder.includes(role) || !status) return null;

          // A work area is permanent; Nearby Now expires rather than turning into
          // an inaccurate old "live" pin. Both map locations are approximate.
          const areaLat = Number(status.work_area_latitude);
          const areaLng = Number(status.work_area_longitude);
          const hasArea = status.work_area_latitude != null && status.work_area_longitude != null &&
            Number.isFinite(areaLat) && Math.abs(areaLat) <= 90 &&
            Number.isFinite(areaLng) && Math.abs(areaLng) <= 180;
          const untilOk = !status.available_until ||
            new Date(status.available_until).getTime() > now;
          const isAvailable = Boolean(status.is_available && untilOk);
          const freshLive = Boolean(
            isAvailable && status.location_mode === 'live' &&
            spot?.source_mode === 'live' && spot?.updated_at &&
            now - new Date(spot.updated_at).getTime() >= 0 &&
            now - new Date(spot.updated_at).getTime() <= 10 * 60 * 1000
          );
          const liveLat = freshLive ? Number(spot.latitude) : NaN;
          const liveLng = freshLive ? Number(spot.longitude) : NaN;
          const nearbyNow = freshLive && Number.isFinite(liveLat) &&
            Number.isFinite(liveLng) && Math.abs(liveLat) <= 90 && Math.abs(liveLng) <= 180;
          const fallbackArea = !hasArea && spot?.source_mode === 'work_area'
            ? {latitude:Number(spot.latitude),longitude:Number(spot.longitude)} : null;
          const workCentre = hasArea ? {latitude:areaLat, longitude:areaLng} : fallbackArea;
          if (!workCentre || !Number.isFinite(workCentre.latitude) ||
              !Number.isFinite(workCentre.longitude)) return null;
          const serviceRadius = Math.min(50,Math.max(1,Number(status.service_radius_miles) || 20));
          const areaDistance = distanceMilesBetween(reference,workCentre);
          if (areaDistance > serviceRadius + .6) return null;

          const mapPoint = nearbyNow
            ? {latitude:liveLat,longitude:liveLng} : workCentre;
          const distance = distanceMilesBetween(reference,mapPoint);
          const item: Trade = {
            id: 'live-' + profile.user_id,
            name: profile.display_name || 'Local tradesperson',
            role,
            secondaryTrades: Array.isArray(profile.secondary_trades) ? profile.secondary_trades.filter((value: TradeCategory) => customerCategoryOrder.includes(value)) : [],
            distance: Number(distance.toFixed(1)),
            eta: estimatedDispatchEta(distance),
            rating: Number(profile.rating) || 0,
            reviews: Number(profile.review_count) || 0,
            image: profile.avatar_url || '',
            accent: C.green,
            callout: 0,
            available: isAvailable,
            verified: Boolean(profile.is_verified),
            insured: Boolean(profile.is_insured),
            response: estimatedDispatchEta(distance),
            years: 0,
            phone: profile.public_phone || '',
            about: profile.bio || 'Local trade professional on Tradar.',
            services: role==='Multi-trade'&&Array.isArray(profile.secondary_trades)&&profile.secondary_trades.length?profile.secondary_trades:serviceCatalog[role].slice(0, 5),
            mapLatitude: mapPoint.latitude,
            mapLongitude: mapPoint.longitude,
            nearbyNow,
            emergencyOptIn: Boolean(status.emergency_opt_in),
            serviceRadiusMiles: serviceRadius,
            coverageDistanceMiles: Number(areaDistance.toFixed(1)),
            promoted: profile.promoted === true,
          };

          return item;
        })
        .filter(Boolean)
        .sort((a, b) => (a as Trade).distance - (b as Trade).distance) as Trade[];

      setLiveTrades(realTrades);
      setMarketIsLive(realTrades.length > 0);
      setMarketLoading(false);
    };

    // Coalesce bursts of presence/availability updates into one request and
    // at most one trailing refresh. Avoid stale responses and GPS work per event.
    const scheduleRefresh=()=>{
      if(!active)return;dirty=true;
      if(running||refreshDebounce||AppState.currentState!=='active')return;
      refreshDebounce=setTimeout(()=>{refreshDebounce=undefined;void runRefresh();},350);
    };
    const runRefresh=async()=>{
      if(!active||running||AppState.currentState==='background')return;
      running=true;dirty=false;
      try{await loadMarketplace();}finally{running=false;if(active&&dirty)scheduleRefresh();}
    };
    // Register new callbacks before subscribing. A distinct channel for each
    // effect run avoids trying to mutate an already subscribed Realtime channel
    // when focus area changes or Fast Refresh remounts this screen.
    const channelRun = ++marketplaceChannelNonce;
    for (const table of ['tradesperson_profiles', 'trade_availability', 'trade_map_presence'] as const) {
      const channel = supabase.channel('marketplace-' + table + '-' + channelRun)
        .on('postgres_changes', {event:'*',schema:'public',table}, () => {
          if (active) scheduleRefresh();
        });
      channels.push(channel);
      channel.subscribe();
    }

    void runRefresh();
    const refreshTimer = setInterval(scheduleRefresh,60*1000);
    const foreground=AppState.addEventListener('change',state=>{if(state==='active'){referenceCache=null;scheduleRefresh();}});
    return () => {
      active = false;
      requestController?.abort();
      foreground.remove();
      if(refreshDebounce)clearTimeout(refreshDebounce);
      clearInterval(refreshTimer);
      channels.forEach(channel => { void supabase.removeChannel(channel).catch(() => {}); });
    };
    // Expiring a live pin must not depend on a database change event.
    // Refresh frequently enough to replace it with the saved work-area pin.
  }, [reloadMarketplace,manualArea?.latitude,manualArea?.longitude]);

  // Paid placement is separate from organic proximity/rating ordering.
  // Only two relevant, actually nearby, verified boosts can occupy this section.
  // Demo listings are never sponsored and boosted entries are not duplicated.
  const {featured:featuredNearby,organic:organicNearby} =
    splitPromotedNearby(filtered,showDemoProfiles,2);

  const activeFilterCount =
    (maxDistance !== 50 ? 1 : 0) +
    (minRating > 0 ? 1 : 0) +
    (marketMode !== 'all' ? 1 : 0) +
    Number(verifiedOnly) + Number(insuredOnly) +
    Number(minReviews > 0) + Number(nearbyNowOnly) +
    Number(sortBy !== 'nearest');

  useEffect(() => {
    if (selectedMapTrade && !filtered.some(trade => trade.id === selectedMapTrade.id)) {
      setSelectedMapTrade(null);
    }
  }, [selectedCategory, maxDistance, minRating, marketMode, verifiedOnly,
    insuredOnly, minReviews, nearbyNowOnly, sortBy, showDemoProfiles, liveTrades, searchQuery]);

  const clearFilters = () => {
    setMaxDistance(50);
    setMinRating(0);
    setMarketMode('all');
    setVerifiedOnly(false);
    setInsuredOnly(false);
    setMinReviews(0);
    setNearbyNowOnly(false);
    setSortBy('nearest');
    setSelectedCategory('All');
    setSearchQuery('');
    setSelectedMapTrade(null);
  };

  const resetMap=()=>{setMapLayer('trades');setViewMenu(false);setSelectedMapTrade(null);setListMode(false);setShowFilters(false);setShowAreaSearch(false);setMapFocused(false);};
  const viewOptions=<CustomerMapViewMenu open={viewMenu} close={()=>setViewMenu(false)} layer={mapLayer} list={listMode}
    changeLayer={layer=>{setMapLayer(layer);setSelectedMapTrade(null);setShowFilters(false);setShowAreaSearch(false);setMapFocused(false);if(layer==='saved')setListMode(true);setViewMenu(false);}}
    changeList={value=>{setListMode(value);setSelectedMapTrade(null);setMapFocused(false);setViewMenu(false);}}/>;
  if(mapLayer!=='trades')return <CustomerShell current="map" navigate={navigate} onTabReselect={resetMap} surfaceColor="#fff">
    <View style={{flex:1,minHeight:0,backgroundColor:'#fff'}}>
      <TradeSuppliersMap customer savedOnly={mapLayer==='saved'} listOnly={listMode} initialArea={manualArea} onSearchAreaChange={setManualArea} onOpenViewMenu={()=>setViewMenu(true)}/>
      {viewOptions}
    </View>
  </CustomerShell>;
  return (
    <CustomerShell current="map" navigate={navigate} onTabReselect={resetMap}>
      {viewOptions}
      <View style={[styles.mapTop,styles.customerMapTopReference,mapFocused&&{display:'none'}]}>
        <View style={styles.mapSearchRow}>
          <GuideButton role="customer" topic="map"/>
          <View style={styles.mapSearch}>
            <Search size={20} strokeWidth={2} color={theme.colors.muted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              style={styles.mapSearchInput}
              placeholder="Search trade or name"
              placeholderTextColor={theme.colors.muted}
              accessibilityLabel="Search trade or name"
              autoCorrect={false}
              returnKeyType="search"
            />
            {searchQuery ? (
              <MotionPressable accessibilityRole="button" accessibilityLabel="Clear trade search" onPress={() => setSearchQuery('')} style={{minHeight:44,minWidth:32,justifyContent:'center',alignItems:'center'}} hitSlop={6}>
                <X size={18} color={theme.colors.muted} />
              </MotionPressable>
            ) : null}
          </View>

          <MotionPressable
            style={[styles.mapControlButton, showFilters && styles.mapControlButtonActive]}
            onPress={() => setShowFilters(true)}
            accessibilityRole="button" accessibilityLabel="Filter nearby tradespeople"
          >
            <SlidersHorizontal size={21} strokeWidth={2} color={showFilters ? '#FFFFFF' : theme.colors.ink} />
            {activeFilterCount > 0 ? (
              <View style={styles.filterBadge}>
                <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
              </View>
            ) : null}
          </MotionPressable>

          <MotionPressable
            style={styles.mapControlButton}
            accessibilityRole="button" accessibilityLabel="Map and list options" accessibilityState={{expanded:viewMenu}}
            onPress={() => setViewMenu(true)}
          >
            {listMode ? <MapIcon size={21} strokeWidth={2} color={theme.colors.ink} /> : <ListIcon size={21} strokeWidth={2} color={theme.colors.ink} />}
          </MotionPressable>
        </View>

        <View style={[styles.customerMapTradeChips,stackMapControls&&{flexWrap:'wrap'}]}>
          {(['All','Plumber','Electrician'] as const).map(trade=><MotionPressable key={trade}
            style={[styles.customerMapTradeChip,stackMapControls&&{flexBasis:'46%'},selectedCategory===trade&&styles.chipActive]}
            onPress={()=>{setSelectedCategory(trade);if(trade!=='All'&&manualArea)recordPulseSearch(trade,manualArea.latitude,manualArea.longitude)}}
            accessibilityRole="button" accessibilityState={{selected:selectedCategory===trade}}>
            <Text numberOfLines={1} style={[styles.customerMapChipLabel,selectedCategory===trade&&{color:'#fff'}]}>{trade==='All'?'All trades':trade}</Text>
          </MotionPressable>)}
          <MotionPressable style={[styles.customerMapTradeChip,styles.customerMapOtherTrade,stackMapControls&&{flexBasis:'46%'},!['All','Plumber','Electrician'].includes(selectedCategory)&&styles.chipActive]}
            onPress={()=>setShowFilters(true)} accessibilityRole="button" accessibilityLabel="Choose from all trades">
            <Text numberOfLines={1} style={[styles.customerMapChipLabel,!['All','Plumber','Electrician'].includes(selectedCategory)&&{color:'#fff'}]}>{['All','Plumber','Electrician'].includes(selectedCategory)?'More':selectedCategory}</Text>
            <ChevronDown size={13} color={!['All','Plumber','Electrician'].includes(selectedCategory)?'#fff':theme.colors.ink}/>
          </MotionPressable>
        </View>
        <View style={[styles.mapCompactControls,stackMapControls&&{flexWrap:'wrap'}]}>
          <MotionPressable onPress={() => setShowAreaSearch(v=>!v)}
            accessibilityRole="button" accessibilityLabel="Search by postcode or change location"
            style={[styles.mapCompactAction,showAreaSearch&&styles.mapCompactActionSelected]}>
            <MapPin size={14} color={theme.colors.teal}/>
            <Text style={styles.mapCompactActionText} numberOfLines={1}>
              {manualArea ? manualArea.label : 'Search area'}
            </Text>
            <ChevronRight size={13} color={theme.colors.muted}/>
          </MotionPressable>
          {showDemoProfiles ? (
            <MotionPressable onPress={()=>{setShowDemoProfiles(false);setSelectedMapTrade(null);}}
              accessibilityRole="button" accessibilityLabel="Switch from fictional demo profiles to real profiles"
              style={styles.mapCompactStatus}>
              <Text style={styles.mapCompactStatusText} numberOfLines={1}>DEMO · {trades.length} fictional</Text>
              <Text style={styles.mapCompactLink}>Real</Text>
            </MotionPressable>
          ) : marketLoading ? (
            <View style={styles.mapCompactStatus}>
              <ActivityIndicator size="small" color={theme.colors.teal}/>
              <Text style={styles.mapCompactStatusText}>Loading real profiles</Text>
            </View>
          ) : marketError ? (
            <MotionPressable onPress={()=>{setMarketLoading(true);setReloadMarketplace(v=>v+1);}}
              accessibilityRole="button" accessibilityLabel="Retry loading real tradespeople"
              style={styles.mapCompactStatus}>
              <Text style={styles.mapCompactStatusText}>Could not load</Text>
              <Text style={styles.mapCompactLink}>Retry</Text>
            </MotionPressable>
          ) : (
            <View style={styles.mapCompactStatus}>
              <View style={{width:8,height:8,borderRadius:4,backgroundColor:theme.colors.teal}}/>
              <Text style={styles.mapCompactStatusText} numberOfLines={1}>{filtered.length+' found'}</Text>
              {__DEV__?<MotionPressable onPress={()=>{setShowDemoProfiles(true);setSelectedMapTrade(null);}} accessibilityLabel="Show fictional demo profiles"><Text style={styles.mapCompactLink}>Demo</Text></MotionPressable>:null}
            </View>
          )}
        </View>
        {showAreaSearch ? (
          <View style={styles.mapAreaSearchPanel}>
            <View style={{flexDirection:'row',alignItems:'center',gap:7}}>
              <View style={styles.mapAreaSearchInputWrap}>
                <MapPin size={16} color={theme.colors.teal}/>
                <TextInput value={searchAreaText}
                  onChangeText={v=>{setSearchAreaText(v);setAreaSearchError('');}}
                  placeholder="Enter UK postcode · e.g. LE1 7RH"
                  placeholderTextColor="#8B9596"
                  style={{flex:1,minHeight:39,fontSize:13,color:theme.colors.ink}}
                  autoCapitalize="characters" autoCorrect={false}
                  returnKeyType="search" onSubmitEditing={findPostcode}/>
              </View>
              <MotionPressable onPress={findPostcode} disabled={findingArea}
                accessibilityRole="button" accessibilityLabel="Search postcode"
                style={styles.mapAreaSearchSubmit}>
                {findingArea?<ActivityIndicator size="small" color="#FFFFFF"/>:
                  <Text style={{fontSize:12,color:'#FFFFFF',fontWeight:'800'}}>Find</Text>}
              </MotionPressable>
            </View>
            <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8}}>
              <Text style={{fontSize:11,color:theme.colors.muted,flex:1}} numberOfLines={1}>
                {manualArea?'Searching around '+manualArea.label:'Search any UK postcode or district'}
              </Text>
              <MotionPressable onPress={useCurrentLocation} accessibilityRole="button"
                accessibilityLabel="Use phone location">
                <Text style={{fontSize:11,fontWeight:'800',color:theme.colors.teal}}>Use phone location</Text>
              </MotionPressable>
            </View>
            {areaSearchError?<Text style={{fontSize:12,color:theme.colors.coralDark}}>{areaSearchError}</Text>:null}
          </View>
        ) : null}
        {intent ? (
          <View style={styles.mapIntentCard}>
            <View style={styles.mapIntentIcon}>
              <AppIcon icon={{ ios: 'sparkles', android: 'auto_awesome' }} size={16} color={C.orange} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.mapIntentLabel}>MATCHING FOR</Text>
              <Text style={styles.mapIntentText} numberOfLines={1}>{intent.service}</Text>
            </View>
            <View style={styles.mapIntentTiming}>
              <Text style={styles.mapIntentTimingText}>{intent.timing}</Text>
            </View>
          </View>
        ) : null}
      </View>

      {listMode ? (
        <ScrollView style={styles.directoryList} contentContainerStyle={{ paddingBottom: 100 }}>
          <View style={styles.directoryHeaderRow}>
            <Text style={styles.directoryTitle}>Nearby tradespeople</Text>
            <Text style={styles.directoryCount}>{filtered.length} found</Text>
          </View>
          {featuredNearby.length ? (
            <View style={{paddingTop:4,paddingBottom:10,gap:6}}>
              <Text style={{fontSize:12,fontWeight:'900',color:theme.colors.teal,marginHorizontal:16}}>
                Promoted nearby · paid placement
              </Text>
              <Text style={{fontSize:10,lineHeight:16,color:theme.colors.muted,marginHorizontal:16}}>
                Sponsored visibility does not indicate a higher rating, verification or recommendation.
              </Text>
              {featuredNearby.map(trade=><DirectoryRow key={trade.id}
                trade={trade} onPress={()=>openTrade(trade)}/>)}
            </View>
          ):null}
          {filtered.length ? (
            organicNearby.map(trade => <DirectoryRow key={trade.id} trade={trade} onPress={() => openTrade(trade)} />)
          ) : (
            <View style={styles.noResults}>
              <Text style={styles.noResultsTitle}>{marketIsLive || showDemoProfiles ? 'No tradespeople match those filters' : 'No real tradespeople found yet'}</Text>
              <Text style={styles.noResultsSub}>{marketIsLive || showDemoProfiles ? 'Try expanding your distance or changing the filters.' : 'Try a wider search area or change your filters.'}</Text>
            </View>
          )}
        </ScrollView>
      ) : (
        <View style={styles.customerMapReferenceFrame}>
          <MapMock trades={filtered} onTrade={setSelectedMapTrade}
            focusArea={manualArea} locationRefreshNonce={locationRefreshNonce} />
          <MotionPressable accessibilityRole="button" accessibilityLabel={mapFocused?'Restore map filters':'Expand map'} style={[styles.mapReferenceLocationButton,{top:16,bottom:undefined,width:44,height:44},glass&&styles.customerMapGlass]} onPress={()=>{setMapFocused(v=>!v);setShowAreaSearch(false)}}>{mapFocused?<Minimize2 size={20} color={theme.colors.ink}/>:<Maximize2 size={20} color={theme.colors.ink}/>}</MotionPressable>
          {!showDemoProfiles ? (
            <View pointerEvents="none" style={[styles.customerMapLegend,glass&&styles.customerMapGlass]}>
              <View style={{flexDirection:'row',alignItems:'center',gap:7}}>
                <View style={{width:9,height:9,borderRadius:5,backgroundColor:'#12B981'}}/>
                <Text style={{fontSize:CV.type.caption,fontWeight:'600',color:theme.colors.ink}}>Nearby now</Text>
              </View>
              <View style={{flexDirection:'row',alignItems:'center',gap:7}}>
                <View style={{width:9,height:9,borderRadius:5,backgroundColor:'#6B9E9A'}}/>
                <Text style={{fontSize:CV.type.caption,fontWeight:'600',color:theme.colors.ink}}>Work area / accepting</Text>
              </View>
              {filtered.some(t=>t.promoted) ?
                <Text style={{fontSize:9,fontWeight:'800',color:theme.colors.coralDark}}>
                  Ad · Promoted pin is paid placement
                </Text>:null}
              <Text style={{fontSize:9,color:theme.colors.muted}}>Pins show approximate areas</Text>
            </View>
          ) : null}


          {selectedMapTrade ? (
            <MapCardReveal key={selectedMapTrade.id} style={[styles.mapPreviewCard,glass&&styles.customerMapGlass,stackMapControls&&{padding:12}]}>
              <View style={styles.customerMapSheetIndicator} pointerEvents="none" accessibilityElementsHidden/>
              <MotionPressable style={styles.mapPreviewClose} onPress={() => setSelectedMapTrade(null)} accessibilityRole="button" accessibilityLabel="Close tradesperson preview">
                <AppIcon icon={{ ios: 'xmark', android: 'close' }} size={14} color={C.muted} />
              </MotionPressable>

              <View style={styles.mapPreviewTop}>
                {selectedMapTrade.image ? (
                  <Image source={{ uri: selectedMapTrade.image }} style={styles.mapPreviewImage} />
                ) : (
                  <View style={[styles.mapPreviewImage, { backgroundColor: '#DCE7ED', alignItems: 'center', justifyContent: 'center' }]}>
                    <Text style={{ color: '#315F7D', fontWeight: '900', fontSize: 23 }}>{selectedMapTrade.name.charAt(0)}</Text>
                  </View>
                )}
                <View style={styles.mapPreviewMain}>
                  <View style={styles.mapPreviewNameRow}>
                    <Text accessibilityRole="header" style={styles.mapPreviewName}>{selectedMapTrade.name}</Text>
                    {selectedMapTrade.verified ? (
                      <AppIcon icon={{ ios: 'checkmark.seal.fill', android: 'verified' }} size={16} color={C.blue} />
                    ) : null}
                  </View>
                  <Text style={styles.mapPreviewRole}>{selectedMapTrade.role}{selectedMapTrade.secondaryTrades?.length?' · '+selectedMapTrade.secondaryTrades.join(', '):''}</Text>
                  {selectedMapTrade.promoted ?
                    <Text style={{fontSize:10,fontWeight:'900',color:theme.colors.coralDark}}>
                      Promoted · paid placement
                    </Text>:null}
                  <View style={styles.customerMapPreviewMetaRow}>{selectedMapTrade.reviews>0?<Star size={14} color={theme.colors.teal}/>:null}<Text style={styles.mapPreviewMeta}>
                    {selectedMapTrade.reviews > 0 ? selectedMapTrade.rating.toFixed(1) + ' · ' : ''}
                    {selectedMapTrade.id.startsWith('live-')
                      ? (selectedMapTrade.nearbyNow
                          ? 'Nearby now · approx. ' + selectedMapTrade.distance + ' mi'
                          : 'Works in your area' +
                            (selectedMapTrade.serviceRadiusMiles ? ' · '+selectedMapTrade.serviceRadiusMiles+' mi coverage' : ''))
                      : selectedMapTrade.distance + ' mi away'}
                    {!selectedMapTrade.id.startsWith('live-') ? ' · DEMO' : ''}
                  </Text></View>
                </View>
              </View>

              <View style={[styles.mapPreviewInfoRow,stackMapControls&&{flexDirection:'column',alignItems:'flex-start'}]}>
                <View style={styles.mapPreviewAvailable}>
                  <View
                    style={[
                      styles.mapPreviewDot,
                      !selectedMapTrade.available && { backgroundColor: '#9AA6B2' },
                    ]}
                  />
                  <Text
                    style={[
                      styles.mapPreviewAvailableText,
                      !selectedMapTrade.available && { color: C.muted },
                    ]}
                  >
                    {selectedMapTrade.available ? 'Accepting jobs now' : 'Check future availability'}
                  </Text>
                </View>
                <Text style={styles.mapPreviewPrice}>
                  {selectedMapTrade.callout > 0 ? 'From £' + selectedMapTrade.callout + ' call-out' : 'Ask for price'}
                </Text>
              </View>

              <View style={[styles.mapPreviewActions,stackMapControls&&{flexWrap:'wrap'}]}>
                <MotionPressable
                  style={styles.mapPreviewSecondary}
                  accessibilityRole="button" accessibilityLabel="Call tradesperson"
                  onPress={() => {
                    if (!selectedMapTrade.id.startsWith('live-')) {
                      Alert.alert('Sample profile', 'This is not a real business and cannot be contacted.');
                    } else if (selectedMapTrade.phone) {
                      Linking.openURL('tel:' + selectedMapTrade.phone);
                    } else {
                      Alert.alert('No public number', 'This tradesperson has not listed a public number.');
                    }
                  }}
                >
                  <Phone size={18} color={theme.colors.teal} />
                  <Text style={styles.mapPreviewSecondaryText}>Call</Text>
                </MotionPressable>
                <MotionPressable style={styles.mapPreviewPrimary} accessibilityRole="button" accessibilityLabel="View tradesperson profile" onPress={() => openTrade(selectedMapTrade)}>
                  <Text style={styles.mapPreviewPrimaryText}>View profile</Text>
                  <ArrowRight size={18} color={C.white} />
                </MotionPressable>
              </View>
            </MapCardReveal>
          ) : !marketLoading && !marketError && filtered.length === 0 ? (
            <View style={styles.customerExploreEmpty}>
              <View style={styles.customerExploreEmptyHeading}>
                <View style={styles.customerExploreEmptyIcon}><MapPin size={23} color={theme.colors.coralDark} strokeWidth={2} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.customerExploreEmptyTitle}>{showDemoProfiles ? 'No matching demo pros' : 'No pros near you yet'}</Text>
                  <Text style={styles.customerExploreEmptyText}>{showDemoProfiles ? 'Try changing your trade or filters.' : 'No real profiles match your current location and filters.'}</Text>
                </View>
              </View>
              {!showDemoProfiles&&__DEV__ ? (
                <MotionPressable style={styles.customerExploreDemoButton} onPress={() => { setShowDemoProfiles(true); setSelectedMapTrade(null); }}
                  accessibilityRole="button" accessibilityLabel="Preview fictional tradespeople on the map">
                  <Text style={styles.customerExploreDemoText}>Preview demo</Text>
                </MotionPressable>
              ) : <MotionPressable style={styles.customerExploreDemoButton} onPress={clearFilters} accessibilityRole="button"><Text style={styles.customerExploreDemoText}>Clear filters</Text></MotionPressable>}
              {!showDemoProfiles&&__DEV__ ? <Text style={styles.customerExploreDemoNote}>Demo profiles are examples, not real businesses.</Text> : null}
            </View>
          ) : null}
        </View>
      )}

      <Modal
        visible={showFilters}
        transparent
        animationType="slide"
        onRequestClose={() => setShowFilters(false)}
      >
        <ModalSafeArea style={styles.filterModalRoot}>
          <Pressable style={styles.filterModalBackdrop} onPress={() => setShowFilters(false)} />
          <View style={styles.filterSheet}>
            <View style={styles.filterSheetHandle} />
            <View style={styles.filterPanelHeader}>
              <View style={{flex:1,minWidth:0}}>
                <Text style={styles.filterPanelTitle}>Filter tradespeople</Text>
                <Text style={styles.filterPanelSub}>Only show people who fit what you need.</Text>
              </View>
              <MotionPressable onPress={clearFilters}>
                <Text style={styles.clearFiltersText}>Reset</Text>
              </MotionPressable>
            </View>

            <ScrollView style={styles.filterSheetScroll} contentContainerStyle={styles.filterSheetScrollContent}
              showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
              <Text style={styles.filterSectionLabel}>Trade</Text>
              <View style={styles.filterOptionRow}>
                {(['All' as const,...customerCategoryOrder])
                  .map(item=><MotionPressable key={item}
                    accessibilityRole="button" accessibilityState={{selected:selectedCategory===item}}
                    style={[styles.filterOption,selectedCategory===item&&styles.filterOptionActive]}
                    onPress={()=>setSelectedCategory(item)}>
                    <Text style={[styles.filterOptionText,selectedCategory===item&&styles.filterOptionTextActive]}>
                      {item==='All'?'All trades':item}
                    </Text>
                  </MotionPressable>)}
              </View>

              <Text style={styles.filterSectionLabel}>Availability</Text>
              <View style={styles.filterOptionRow}>
                {([
                  ['all','All'],['available','Available now'],['emergency','Emergency']
                ] as const).map(([value,label])=>(
                  <MotionPressable key={value}
                    accessibilityRole="button" accessibilityState={{selected:marketMode===value}}
                    style={[styles.filterOption,marketMode===value&&styles.filterOptionActive]}
                    onPress={()=>setMarketMode(value)}>
                    <Text style={[styles.filterOptionText,marketMode===value&&styles.filterOptionTextActive]}>{label}</Text>
                  </MotionPressable>
                ))}
              </View>
              <Text style={styles.filterSectionLabel}>Map location</Text>
              <View style={styles.filterOptionRow}>
                <MotionPressable accessibilityRole="button"
                  accessibilityState={{selected:!nearbyNowOnly}}
                  style={[styles.filterOption,!nearbyNowOnly&&styles.filterOptionActive]}
                  onPress={()=>setNearbyNowOnly(false)}>
                  <Text style={[styles.filterOptionText,!nearbyNowOnly&&styles.filterOptionTextActive]}>All service areas</Text>
                </MotionPressable>
                <MotionPressable accessibilityRole="button"
                  accessibilityState={{selected:nearbyNowOnly}}
                  style={[styles.filterOption,nearbyNowOnly&&styles.filterOptionActive]}
                  onPress={()=>{setNearbyNowOnly(true);setShowDemoProfiles(false);}}>
                  <Text style={[styles.filterOptionText,nearbyNowOnly&&styles.filterOptionTextActive]}>Nearby now · live only</Text>
                </MotionPressable>
              </View>
              <Text style={styles.filterHelp}>Nearby now shows only real professionals sharing a recent approximate live position.</Text>

              <Text style={styles.filterSectionLabel}>Maximum distance</Text>
              <View style={styles.filterOptionRow}>
                {[2,5,10,20,50].map(distance=>(
                  <MotionPressable key={distance} accessibilityRole="button"
                    accessibilityState={{selected:maxDistance===distance}}
                    style={[styles.filterOption,maxDistance===distance&&styles.filterOptionActive]}
                    onPress={()=>setMaxDistance(distance)}>
                    <Text style={[styles.filterOptionText,maxDistance===distance&&styles.filterOptionTextActive]}>
                      {distance} mi
                    </Text>
                  </MotionPressable>
                ))}
              </View>

              <Text style={styles.filterSectionLabel}>Minimum rating</Text>
              <View style={styles.filterOptionRow}>
                {[{label:'Any',value:0},{label:'3.5+',value:3.5},{label:'4.0+',value:4},
                  {label:'4.5+',value:4.5},{label:'4.8+',value:4.8}].map(item=>(
                  <MotionPressable key={item.label} accessibilityRole="button"
                    accessibilityState={{selected:minRating===item.value}}
                    style={[styles.filterOption,minRating===item.value&&styles.filterOptionActive]}
                    onPress={()=>setMinRating(item.value)}>
                    <Text style={[styles.filterOptionText,minRating===item.value&&styles.filterOptionTextActive]}>
                      {item.label}
                    </Text>
                  </MotionPressable>
                ))}
              </View>

              <Text style={styles.filterSectionLabel}>Reviews</Text>
              <View style={styles.filterOptionRow}>
                {[0,1,5,10,25].map(count=>(
                  <MotionPressable key={count} accessibilityRole="button"
                    accessibilityState={{selected:minReviews===count}}
                    style={[styles.filterOption,minReviews===count&&styles.filterOptionActive]}
                    onPress={()=>setMinReviews(count)}>
                    <Text style={[styles.filterOptionText,minReviews===count&&styles.filterOptionTextActive]}>
                      {count===0?'Any':count+'+'}
                    </Text>
                  </MotionPressable>
                ))}
              </View>

              <Text style={styles.filterSectionLabel}>Credentials</Text>
              <View style={styles.filterOptionRow}>
                <MotionPressable accessibilityRole="button"
                  accessibilityState={{selected:verifiedOnly}}
                  style={[styles.filterOption,verifiedOnly&&styles.filterOptionActive]}
                  onPress={()=>setVerifiedOnly(v=>!v)}>
                  <Text style={[styles.filterOptionText,verifiedOnly&&styles.filterOptionTextActive]}>
                    {verifiedOnly?'✓ ':''}Verified profiles
                  </Text>
                </MotionPressable>
                <MotionPressable accessibilityRole="button"
                  accessibilityState={{selected:insuredOnly}}
                  style={[styles.filterOption,insuredOnly&&styles.filterOptionActive]}
                  onPress={()=>setInsuredOnly(v=>!v)}>
                  <Text style={[styles.filterOptionText,insuredOnly&&styles.filterOptionTextActive]}>
                    {insuredOnly?'✓ ':''}Insured
                  </Text>
                </MotionPressable>
              </View>
              <Text style={styles.filterHelp}>Credentials reflect profile information. Check documents and coverage before hiring.</Text>

              <Text style={styles.filterSectionLabel}>Sort results</Text>
              <View style={styles.filterOptionRow}>
                {([{key:'nearest',label:'Nearest'},{key:'rating',label:'Highest rated'},
                  {key:'reviews',label:'Most reviewed'}] as const).map(item=>(
                  <MotionPressable key={item.key} accessibilityRole="button"
                    accessibilityState={{selected:sortBy===item.key}}
                    style={[styles.filterOption,sortBy===item.key&&styles.filterOptionActive]}
                    onPress={()=>setSortBy(item.key)}>
                    <Text style={[styles.filterOptionText,sortBy===item.key&&styles.filterOptionTextActive]}>
                      {item.label}
                    </Text>
                  </MotionPressable>
                ))}
              </View>
              {showDemoProfiles?<Text style={styles.filterHelp}>Demo listings are fictional. Choose Real on the map to filter real tradespeople.</Text>:null}
            </ScrollView>
            <MotionPressable style={styles.filterApplyButton} onPress={() => setShowFilters(false)}>
              <Text style={styles.filterApplyText}>Show {filtered.length} tradespeople</Text>
            </MotionPressable>
          </View>
        </ModalSafeArea>
      </Modal>
    </CustomerShell>
  );
}

function MapMock({
  trades: mapTrades,
  onTrade,
  compact = false,
  focusArea = null,
  locationRefreshNonce = 0,
}: {
  trades: Trade[];
  onTrade: (trade: Trade) => void;
  compact?: boolean;
  focusArea?: {latitude:number;longitude:number;label:string}|null;
  locationRefreshNonce?:number;
}) {
  const reducedMotion=useReducedMotion();
  const fallback = {
    latitude: 52.6369,
    longitude: -1.1398,
  };

  const [centre, setCentre] = useState(fallback);
  const [locationStatus, setLocationStatus] = useState<'loading' | 'ready' | 'denied'>('loading');
  const [recenterNonce, setRecenterNonce] = useState(0);

  useEffect(() => {
    let mounted = true;

    const loadLocation = async () => {
      if (focusArea) {
        setCentre({latitude:focusArea.latitude,longitude:focusArea.longitude});
        setLocationStatus('denied'); // The searched postcode is not the customer's GPS.
        return;
      }
      try {
        const position=await getExploreLocation();
        if(!mounted)return;
        if(!position){setCentre(fallback);setLocationStatus('denied');return;}
        setCentre({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setLocationStatus('ready');
      } catch {
        // Preserve a valid recent location instead of replacing it with Leicester centre.
        if(mounted){
          const previous=await Location.getLastKnownPositionAsync({
            maxAge:120000,requiredAccuracy:200
          }).catch(()=>null);
          if(previous){
            setCentre({latitude:previous.coords.latitude,longitude:previous.coords.longitude});
            setLocationStatus('ready');
          }else{
            setCentre(fallback);
            setLocationStatus('denied');
          }
        }
      }
    };

    loadLocation();

    return () => {
      mounted = false;
    };
  }, [focusArea?.latitude,focusArea?.longitude,locationRefreshNonce]);

  const offsets = [
    { lat: 0.006, lng: -0.004 },
    { lat: -0.004, lng: -0.006 },
    { lat: 0.003, lng: 0.007 },
    { lat: -0.007, lng: 0.004 },
    { lat: 0.008, lng: 0.005 },
  ];

  const markers = useMemo(()=>mapTrades.map((trade, index) => {
    const offset = offsets[index % offsets.length] ?? { lat: 0, lng: 0 };
    return {
      id: trade.id,
      name: trade.name,
      role: trade.secondaryTrades?.length ? trade.role+' · '+trade.secondaryTrades.join(', ') : trade.role,
      distance: trade.distance,
      image: trade.image,
      accent: trade.accent,
      available: trade.available,
      nearbyNow: Boolean(trade.nearbyNow),
      demo: !trade.id.startsWith('live-'),
      promoted: Boolean(trade.promoted && trade.id.startsWith('live-')),
      lat: trade.mapLatitude ?? centre.latitude + offset.lat + Math.floor(index / offsets.length) * 0.0014,
      lng: trade.mapLongitude ?? centre.longitude + offset.lng - Math.floor(index / offsets.length) * 0.0011,
    };
  }),[mapTrades,centre.latitude,centre.longitude]);

  const escapedMarkers = useMemo(()=>JSON.stringify(markers).replace(/</g, '\\u003c'),[markers]);
  const userPosition = JSON.stringify({
    lat: centre.latitude,
    lng: centre.longitude,
    visible: locationStatus === 'ready',
  });

  const html = useMemo(() => `
<!doctype html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@5/dist/maplibre-gl.css" />
<style>
  html, body, #map { margin:0; padding:0; width:100%; height:100%; background:#FFFFFF; }
  body { overflow:hidden; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; }
  .leaflet-control-attribution {
    font-size:6px !important;
    opacity:.42;
    background:rgba(255,255,255,.62) !important;
  }
  .maplibregl-canvas {
    filter:saturate(.78) sepia(.11) contrast(.98) brightness(1.03);
  }
  .leaflet-marker-pane { z-index: 650 !important; }
  .leaflet-marker-pane .trade-cluster { z-index: 655 !important; }
  .leaflet-tooltip-pane { z-index: 660 !important; }
  .leaflet-popup-pane { z-index: 670 !important; }
  .leaflet-control-zoom {
    border:none !important;
    box-shadow:0 6px 20px rgba(7,27,49,.14) !important;
  }
  .leaflet-control-zoom a {
    width:36px !important;
    height:36px !important;
    line-height:36px !important;
    border:none !important;
    color:#0B2A49 !important;
  }
  .trade-pin {
    position:relative;
    display:flex;
    flex-direction:column;
    align-items:center;
    justify-content:flex-start;
    width:64px;
    height:68px;
    text-align:center;
    transform:translateZ(0);
  }
  .trade-avatar-wrap {
    position:relative;
    width:46px;
    height:46px;
    box-sizing:border-box;
    flex-shrink:0;
    border-radius:50%;
    border:3px solid #FFFFFF;
    background:#E8F0EF;
    display:flex;
    align-items:center;
    justify-content:center;
    box-shadow:0 5px 14px rgba(13,40,42,.20),0 1px 3px rgba(13,40,42,.09);
  }
  .trade-avatar {
    display:flex;
    align-items:center;
    justify-content:center;
    width:100%;
    height:100%;
    border-radius:50%;
    box-sizing:border-box;
    overflow:hidden;
  }
  .trade-avatar-fallback {
    background:#E8F0EF;
    font-size:14px;
    line-height:1;
    font-weight:850;
    letter-spacing:-.4px;
    text-transform:uppercase;
  }
  .trade-avatar-photo {
    position:absolute;
    inset:3px;
    width:calc(100% - 6px);
    height:calc(100% - 6px);
    object-fit:cover;
    background:#E8F0EF;
  }
  .trade-avatar-photo[hidden] { display:none; }
  .trade-online {
    position:absolute;
    right:-2px;
    bottom:-1px;
    width:13px;
    height:13px;
    border-radius:50%;
    background:#12B981;
    border:2.5px solid #FFFFFF;
    box-sizing:border-box;
    box-shadow:0 1px 4px rgba(0,0,0,.18);
    z-index:2;
  }
  .trade-offline {
    position:absolute;
    right:-2px;
    bottom:-1px;
    width:13px;
    height:13px;
    border-radius:50%;
    background:#94A3AD;
    border:2.5px solid #FFFFFF;
    box-sizing:border-box;
    z-index:2;
  }
  .trade-label {
    display:none;
    position:absolute;
    top:49px;
    left:50%;
    transform:translateX(-50%);
    padding:4px 8px;
    border-radius:10px;
    background:rgba(255,255,255,.98);
    border:1px solid rgba(19,49,49,.07);
    color:#173135;
    font-size:10px;
    line-height:12px;
    font-weight:800;
    max-width:145px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
    box-shadow:0 2px 8px rgba(7,27,49,.13);
  }
  .trade-name-host{background:transparent;border:0}
  .trade-map-name{box-sizing:border-box;display:flex;align-items:center;justify-content:center;text-align:center;padding:3px 7px;border:1px solid #cddbd6;border-radius:8px;background:#fffffff5;color:#17383b;box-shadow:0 2px 7px #10272c24;font:700 11px/14px sans-serif;overflow:hidden;overflow-wrap:anywhere;cursor:pointer}
  .trade-map-name.picked{background:#123c3b;color:white;border-color:white}
  .trade-map-name span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:100%}
  .trade-cluster {
    background:transparent !important;
    border:none !important;
  }
  .cluster-bubble {
    min-width:60px;
    height:42px;
    padding:0 10px;
    border-radius:21px;
    display:flex;
    align-items:center;
    justify-content:center;
    gap:4px;
    background:rgba(255,253,248,.98);
    color:#123C3B;
    border:2px solid #277B73;
    box-shadow:0 5px 15px rgba(7,27,49,.18);
    transform:translateZ(0);
    box-sizing:border-box;
  }
  .cluster-count {
    font-size:15px;
    line-height:16px;
    font-weight:900;
  }
  .cluster-label {
    font-size:9px;
    line-height:10px;
    font-weight:800;
    color:#50716B;
    text-transform:lowercase;
    white-space:nowrap;
  }
  .cluster-bubble.large {
    min-width:64px;height:46px;border-radius:23px;
    border-width:2.5px;border-color:#D8F0E7;
    background:#1C5754;color:#FFFFFF;
    box-shadow:0 5px 16px rgba(18,63,59,.21);
  }
  .cluster-bubble.large .cluster-label{color:#D3EDE4;}
  .dot {
    position:relative; width:16px; height:16px; border-radius:50%; background:#257F77;
    border:3px solid white; box-shadow:0 2px 8px rgba(37,127,119,.28);
  }
  @keyframes customerSonar {
    0% { transform:scale(.7); opacity:.85 }
    100% { transform:scale(4.5); opacity:0 }
  }
  @keyframes tradeMarkerIn {
    0% { opacity:0; transform:translateY(12px) scale(.86) }
    72% { opacity:1; transform:translateY(-1px) scale(1.018) }
    100% { opacity:1; transform:translateY(0) scale(1) }
  }
  @keyframes activeTradeRing {
    0%,100% { box-shadow:0 5px 14px rgba(13,40,42,.20),0 0 0 0 rgba(18,185,129,.23) }
    55% { box-shadow:0 5px 14px rgba(13,40,42,.20),0 0 0 6px rgba(18,185,129,0) }
  }
  .dot:before,.dot:after {
    content:"";position:absolute;inset:-3px;border:2px solid #257F77;
    border-radius:50%;animation:customerSonar 2.6s ease-out infinite;pointer-events:none;
  }
  .dot:after { animation-delay:1.3s }
  .trade-pin, .cluster-bubble {
    animation:tradeMarkerIn .33s cubic-bezier(.2,.76,.3,1) both
  }
  body.dense-map .trade-pin,body.dense-map .cluster-bubble {animation:none!important}
  body.dense-map .trade-pin.is-available.is-nearby .trade-avatar-wrap{
    animation:none!important
  }
  .trade-pin { animation-delay:var(--entrance-delay,0ms) }
  .trade-pin.is-available.is-nearby .trade-avatar-wrap {
    border-color:#CFF9E7;
    animation:activeTradeRing 2.5s ease-in-out infinite
  }
  .trade-pin.is-area .trade-avatar-wrap { border-color:#FFFFFF; }
  .trade-pin.is-area .trade-online { background:#6B9E9A; }
  .trade-pin.is-nearby .trade-online { background:#12B981; }
  .trade-pin.is-nearby .trade-label { border:1px solid #B7E8D2; }
  .trade-pin.is-area .trade-label { border:1px solid #DAE6E3; }
  .trade-pin:active .trade-avatar-wrap,.cluster-bubble:active { transform:scale(.95) }
  .trade-pin.is-picked .trade-avatar-wrap{
    animation:none;z-index:1;
    box-shadow:0 0 0 3px #E7A67D77,0 8px 22px #162D4A38;
    transform:scale(1.065);
    transition:transform .25s cubic-bezier(.2,.8,.25,1),box-shadow .25s ease
  }
  @keyframes tradeFocusHalo{
    0%{transform:scale(.72);opacity:.88}
    100%{transform:scale(1.52);opacity:0}
  }
  .trade-pin.is-picked .trade-avatar-wrap:after{
    content:"";position:absolute;inset:-5px;border:2px solid #E0704C;
    border-radius:50%;pointer-events:none;
    animation:tradeFocusHalo .72s cubic-bezier(.15,.75,.28,1) both
  }
  .trade-pin.is-picked .trade-label{display:none;background:#123C3B;color:#FFFFFF;border:1px solid #D1F1E8}
  .trade-ad-tag{position:absolute;top:-10px;right:-11px;font-size:8px;font-weight:900;
    padding:2px 5px;border-radius:7px;background:#F9E5D5;color:#86401E;
    border:1.5px solid #FFFFFF;letter-spacing:.15px;box-shadow:0 2px 5px rgba(12,39,45,.13)}
  .trade-pin.is-promoted .trade-avatar-wrap{box-shadow:0 0 0 2px #E7A67D,0 5px 14px rgba(13,40,42,.17)}
  .trade-pin.is-promoted.is-picked .trade-avatar-wrap{box-shadow:0 0 0 4px #E7A67D,0 7px 20px #162D4A44}
  #map-scan{position:absolute;inset:0;z-index:400;pointer-events:none;opacity:0;
    background:linear-gradient(105deg,transparent 30%,rgba(255,255,255,.04) 43%,rgba(45,166,149,.18) 50%,rgba(255,255,255,.06) 57%,transparent 73%);transform:translateX(-100%)}
  @keyframes mapScan{0%{transform:translateX(-100%);opacity:0}20%{opacity:1}80%{opacity:.8}100%{transform:translateX(110%);opacity:0}}
  #map-scan.play{animation:mapScan .78s cubic-bezier(.1,.72,.25,1) both}
  .trade-avatar-wrap,.cluster-bubble {
    transition:transform .19s cubic-bezier(.2,.8,.25,1)
  }
  @media(prefers-reduced-motion:reduce) {
    .dot:before,.dot:after,.trade-pin,.cluster-bubble,.trade-pin.is-available .trade-avatar-wrap,
    .trade-pin.is-picked .trade-avatar-wrap:after,#map-scan { animation:none!important }
    .trade-avatar-wrap,.cluster-bubble{transition:none!important}
  }
  html.tradarr-reduced-motion .dot:before,html.tradarr-reduced-motion .dot:after,
  html.tradarr-reduced-motion .trade-pin.is-picked .trade-avatar-wrap:after,
  html.tradarr-reduced-motion :is(.trade-pin,.cluster-bubble,.trade-pin.is-available .trade-avatar-wrap,#map-scan){animation:none!important}
  html.tradarr-reduced-motion :is(.trade-avatar-wrap,.cluster-bubble){transition:none!important}
</style>
</head>
<body>
<div id="map"></div><div id="map-scan" aria-hidden="true"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="https://unpkg.com/maplibre-gl@5/dist/maplibre-gl.js"></script>
<script src="https://unpkg.com/@maplibre/maplibre-gl-leaflet/leaflet-maplibre-gl.js"></script>
<script>
  const centre = ${JSON.stringify([centre.latitude, centre.longitude])};
  let markers = ${escapedMarkers};
  let user = ${userPosition};
  let selectedMarkerId = '';
  let activeFocus = null;
  const map = L.map('map', {
    zoomControl: false,
    attributionControl: true,
    zoomSnap: 0.25,
    zoomDelta: 0.5,
    preferCanvas: true
  }).setView(centre, ${compact ? 13.1 : mapTrades.length > 20 ? 12.65 : 13.75});
  ${MAP_MOTION_BRIDGE}
  const mapMotion=createTradarrMapMotion(map,${reducedMotion});

  L.maplibreGL({
    style: 'https://tiles.openfreemap.org/styles/positron'
  }).addTo(map);

  map.attributionControl.setPrefix('');
  map.attributionControl.addAttribution('OpenFreeMap © OpenMapTiles · Data from OpenStreetMap');

  let userCircle=null,userMarker=null;
  function updateUserLocation(next){
    user=next||{visible:false};
    if(userCircle){map.removeLayer(userCircle);userCircle=null;}
    if(userMarker){map.removeLayer(userMarker);userMarker=null;}
    if(user.visible){
      userCircle=L.circle([user.lat,user.lng],{
        radius:180,color:'#83BFFF',weight:1,opacity:.34,
        fillColor:'#78B8FF',fillOpacity:.13,interactive:false
      }).addTo(map);
      const userIcon=L.divIcon({className:'',html:'<div class="dot"></div>',
        iconSize:[34,34],iconAnchor:[17,17]});
      userMarker=L.marker([user.lat,user.lng],{icon:userIcon,interactive:false}).addTo(map);
    }
  }
  updateUserLocation(user);

  const tradeLayer=L.layerGroup().addTo(map);
  const labelLayer=L.layerGroup().addTo(map);
  ${MAP_LABEL_LAYOUT_SOURCE}
  const activeLayers=new Map();
  let renderFrame=null;

  const cellSizeForZoom = (zoom, count) => {
    if (zoom <= 10.75) return 170;
    if (zoom <= 11.75) return 145;
    if (zoom <= 12.75) return 118;
    if (zoom <= 13.75) return 92;
    if (zoom <= 14.5) return 68;
    if (zoom < 15.75) return 40;
    if (zoom < 16.75) return 24;
    // Avoid mounting hundreds of image-backed DOM pins at once in dense areas.
    return count > 160 ? 20 : 0;
  };

  const visibleMarkers = () => {
    const padded = map.getBounds().pad(0.18);
    return markers.filter((marker) => padded.contains([marker.lat, marker.lng]));
  };

  const clusterMarkers = (items, zoom) => {
    const cellSize = cellSizeForZoom(zoom,items.length);
    if (!cellSize) {
      return items.map((marker) => ({
        members: [marker],
        lat: marker.lat,
        lng: marker.lng,
      }));
    }
    const buckets = new Map();

    items.forEach((marker) => {
      const point = map.project([marker.lat, marker.lng],zoom);
      const key = marker.id===selectedMarkerId
        ? 'selected:' + marker.id
        : Math.floor(point.x / cellSize) + ':' + Math.floor(point.y / cellSize);

      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(marker);
    });

    return Array.from(buckets.values()).map((members) => {
      const lat = members.reduce((sum, marker) => sum + marker.lat, 0) / members.length;
      const lng = members.reduce((sum, marker) => sum + marker.lng, 0) / members.length;
      return { members, lat, lng };
    });
  };

  const escapeMarkerText = value => String(value || '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));

  const addTradeMarker = (marker) => {
    // Demo images are illustrative only; the demo banner always identifies fictional profiles.
    // Keep a centred monogram behind the image so a failed photo never leaves a broken icon.
    const isSafePhoto = typeof marker.image === 'string' && marker.image.indexOf('https://') === 0 &&
      marker.image.indexOf('"') === -1 && marker.image.indexOf('<') === -1 && marker.image.indexOf('>') === -1;
    const safeAccent = /^#[0-9a-fA-F]{6}$/.test(marker.accent || '') ? marker.accent : '#20655E';
    const initials = String(marker.name || marker.role || '?').trim().split(' ')
      .filter(Boolean).slice(0,2).map(part => part.charAt(0)).join('').toUpperCase();
    const avatar = '<span class="trade-avatar trade-avatar-fallback" style="color:' + safeAccent + '">' +
      escapeMarkerText(initials || '?') + '</span>' +
      (isSafePhoto ? '<img class="trade-avatar trade-avatar-photo" loading="lazy" decoding="async" src="' +
        escapeMarkerText(marker.image) + '" onerror="this.hidden=true" alt="" />' : '');
    const icon = L.divIcon({
      className: '',
      html: '<div class="trade-pin' + (marker.available ? ' is-available' : '') +
        (marker.nearbyNow ? ' is-nearby' : ' is-area') +
        (marker.promoted&&!marker.demo?' is-promoted':'') +
        (selectedMarkerId===marker.id?' is-picked':'') + '" data-id="' + escapeMarkerText(marker.id) +
        '"><div class="trade-avatar-wrap">' + avatar + '<span class="' +
        (marker.available ? 'trade-online' : 'trade-offline') +
        '"></span>'+(marker.promoted&&!marker.demo?'<span class="trade-ad-tag">Ad</span>':'')+
        '</div><div class="trade-label">' +
        escapeMarkerText(marker.name || marker.role) +
        '</div></div>',
      iconSize: [64,68],
      // Pin anchors to the actual avatar centre, not the centre of the role label.
      iconAnchor: [32,23]
    });

    const leaf=L.marker([marker.lat,marker.lng],{
      icon,riseOnHover:true,keyboard:false,autoPanOnFocus:false,
    }).on('click',()=>{
      selectedMarkerId=marker.id;
      document.querySelectorAll('.trade-pin').forEach(function(node){
        node.classList.toggle('is-picked',node.getAttribute('data-id')===selectedMarkerId);
      });
      // Pan the chosen profile ABOVE the bottom card, not behind it.
      // Never fit all UK markers in the viewport when one profile is tapped.
      const focusZoom=Math.max(15.4,map.getZoom());
      const canvas=map.getSize();
      const px=map.project([marker.lat,marker.lng],focusZoom);
      const safeY=Math.max(92,Math.min(158,canvas.y*.34));
      const camera=map.unproject(
        L.point(px.x,px.y+(canvas.y/2-safeY)),focusZoom);
      map.stop();
      mapMotion.move(camera,focusZoom,{
        duration:.68,
        easeLinearity:.23
      });
      window.ReactNativeWebView.postMessage(JSON.stringify({type:'trade',id:marker.id}));
    }).addTo(tradeLayer);
    return leaf;
  };

  const addClusterMarker = (group) => {
    const count = group.members.length;
    const large = count >= 10 ? ' large' : '';
    const width = count >= 10 ? 76 : 68;

    const icon = L.divIcon({
      className: 'trade-cluster',
      html: '<div class="cluster-bubble' + large + '"><span class="cluster-count">' + count + '</span><span class="cluster-label">nearby</span></div>',
      iconSize: [width,46],
      iconAnchor: [width / 2,23]
    });

    const leaf=L.marker([group.lat,group.lng],{
      icon,keyboard:false,riseOnHover:true,autoPanOnFocus:false,
    }).on('click',()=>{
        if (group.members.length <= 1) {
          const only = group.members[0];
          if (only) {
            mapMotion.move([only.lat, only.lng], Math.min(15, map.getZoom() + 2), {
              duration: 0.58
            });
          }
          return;
        }

        const bounds = L.latLngBounds(group.members.map((marker) => [marker.lat, marker.lng]));
        const nextZoom = Math.min(17, Math.max(map.getZoom() + 1.5, map.getBoundsZoom(bounds, false, [70,70])));

        mapMotion.move([group.lat, group.lng], nextZoom, {
          duration: 0.62
        });
      }).addTo(tradeLayer);
    return leaf;
  };

  const renderTrades = () => {
    const desired=new Set();
    const zoom = map.getZoom();
    labelLayer.clearLayers();
    const nameCandidates=[],obstacles=[],namePins=new Map();

    const visible = visibleMarkers();
    const groups = clusterMarkers(visible, zoom);
    document.body.classList.toggle('dense-map',groups.length>65);

    groups.forEach((group) => {
      const showIndividual=group.members.length===1;
      const key=showIndividual
        ? 't:'+group.members[0].id+':'+Number(group.members[0].lat).toFixed(4)+
          ':'+Number(group.members[0].lng).toFixed(4)+':'+Boolean(group.members[0].available)+
          ':'+Boolean(group.members[0].promoted)
        : 'c:'+group.members.map(m=>m.id).sort().join('|');
      desired.add(key);
      if(!activeLayers.has(key)){
        const layer=showIndividual?addTradeMarker(group.members[0]):addClusterMarker(group);
        activeLayers.set(key,layer);
      }
      const p=map.latLngToContainerPoint([group.lat,group.lng]);
      const r=showIndividual?25:38;
      obstacles.push({x:p.x-r,y:p.y-25,w:r*2,h:50});
      if(showIndividual){const item=group.members[0];namePins.set(item.id,activeLayers.get(key));nameCandidates.push({id:item.id,name:item.name,x:p.x,y:p.y,radius:r,selected:item.id===selectedMarkerId});}
    });
    activeLayers.forEach((layer,key)=>{
      if(!desired.has(key)){tradeLayer.removeLayer(layer);activeLayers.delete(key);}
    });
    const size=map.getSize();
    if(user.visible){const p=map.latLngToContainerPoint([user.lat,user.lng]);obstacles.push({x:p.x-20,y:p.y-20,w:40,h:40});}
    obstacles.push({x:0,y:0,w:Math.min(190,size.x*.55),h:106},{x:size.x-62,y:0,w:62,h:58},{x:size.x-65,y:size.y-74,w:65,h:74});
    layoutMapLabels(nameCandidates,obstacles,size.x,size.y,{limit:30}).forEach(label=>{
      const pin=namePins.get(label.id);if(!pin)return;
      const el=document.createElement('div');el.className='trade-map-name'+(label.selected?' picked':'');el.style.width=label.w+'px';el.style.height=label.h+'px';const copy=document.createElement('span');copy.textContent=label.name;el.append(copy);
      L.marker(pin.getLatLng(),{icon:L.divIcon({className:'trade-name-host',html:el,iconSize:[label.w,label.h],iconAnchor:[label.anchorX,label.anchorY]}),title:label.name,keyboard:false,zIndexOffset:label.selected?1000:100}).on('click',()=>pin.fire('click')).addTo(labelLayer);
    });
  };

  const scheduleTradeRender = () => {
    if (renderFrame !== null) cancelAnimationFrame(renderFrame);
    renderFrame = requestAnimationFrame(() => {
      renderFrame = null;
      renderTrades();
    });
  };

  const playScan=()=>{
    const scan=document.getElementById('map-scan');
    if(!scan||mapMotion.isReduced())return;
    scan.classList.remove('play');void scan.offsetWidth;scan.classList.add('play');
  };
  window.tradarrSetMarkers=function(next){
    markers=Array.isArray(next)?next:[];scheduleTradeRender();playScan();
  };
  window.tradarrSetUser=function(next){
    const wasVisible=Boolean(user.visible);
    const prev=user.visible?[user.lat,user.lng]:null;
    updateUserLocation(next);
    if(next&&next.visible&&(!wasVisible||(prev&&map.distance(prev,[next.lat,next.lng])>3200))){
      mapMotion.move([next.lat,next.lng],Math.max(13.8,map.getZoom()),{duration:.72,easeLinearity:.23});
    }
    scheduleTradeRender();
  };
  window.tradarrSetFocus=function(next){
    activeFocus=Array.isArray(next)&&next.length===2?next:null;
    const target=activeFocus || (user.visible?[user.lat,user.lng]:centre);
    mapMotion.move(target,Math.max(13.8,map.getZoom()),{
      duration:.65,easeLinearity:.23
    });
  };
  window.tradarrRecenter=function(){
    const target=activeFocus || (user.visible?[user.lat,user.lng]:null);
    if(target)mapMotion.move(target,Math.max(14.4,map.getZoom()),{duration:.66,easeLinearity:.23});
  };
  map.on('zoomend moveend resize', scheduleTradeRender);
  // Keep the initial camera on the user's selected SEARCH AREA. Fitting every
  // trader across the country would unexpectedly zoom out to a random overview.
  // Only the viewport's nearby profiles are drawn, with clustering on zoom.

  map.whenReady(function(){
    scheduleTradeRender();
    if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify({type:'map_ready'}));
  });
</script>
</body>
</html>`, []);

  // The WebView stays mounted when filters, profiles and coordinates change.
  // Push small JSON updates instead of reloading the entire MapLibre canvas.
  const mapRef=useRef<any>(null);
  const sourceRef=useRef<{html:string}>({html});
  const [mapReady,setMapReady]=useState(false);
  useEffect(()=>{
    if(mapReady)mapRef.current?.injectJavaScript(updateMapMotionScript(reducedMotion));
  },[mapReady,reducedMotion]);
  useEffect(()=>{
    if(!mapReady)return;
    mapRef.current?.injectJavaScript('window.tradarrSetMarkers&&window.tradarrSetMarkers('+escapedMarkers+');true;');
  },[mapReady,escapedMarkers]);
  useEffect(()=>{
    if(!mapReady)return;
    mapRef.current?.injectJavaScript('window.tradarrSetUser&&window.tradarrSetUser('+userPosition+');true;');
  },[mapReady,userPosition]);
  useEffect(()=>{
    if(!mapReady)return;
    const location=focusArea ? [focusArea.latitude,focusArea.longitude] : null;
    mapRef.current?.injectJavaScript('window.tradarrSetFocus&&window.tradarrSetFocus('+JSON.stringify(location)+');true;');
  },[mapReady,focusArea?.latitude,focusArea?.longitude]);
  useEffect(()=>{
    if(!mapReady||recenterNonce===0)return;
    mapRef.current?.injectJavaScript('window.tradarrRecenter&&window.tradarrRecenter();true;');
  },[mapReady,recenterNonce]);

  return (
    <View style={[styles.mapMock, compact && styles.mapMockCompact]}>
      <WebView
        ref={mapRef}
        style={styles.mapCanvas}
        originWhitelist={['*']}
        source={sourceRef.current}
        javaScriptEnabled
        domStorageEnabled
        onLoadStart={()=>setMapReady(false)}
        onMessage={event => {
          try {
            const message = JSON.parse(event.nativeEvent.data);
            if (message.type === 'map_ready') { setMapReady(true); return; }
            if (message.type === 'trade') {
              const trade = mapTrades.find(item => item.id === message.id);
              if (trade) onTrade(trade);
            }
          } catch {
            // Ignore invalid map messages.
          }
        }}
      />

      <MotionPressable
        style={styles.mapReferenceLocationButton}
        onPress={() => setRecenterNonce(value => value + 1)}
        accessibilityLabel={focusArea ? 'Recenter map on searched postcode' : 'Recenter map on my location'}
      >
        <AppIcon icon={{ ios: 'location.fill', android: 'my_location' }} size={20} color={C.navy2} />
      </MotionPressable>
    </View>
  );
}

function TradeProfileScreen({
  trade,
  back,
  message,
  book,
}: {
  trade: Trade;
  back: () => void;
  message: () => void;
  book: (service?:string,services?:string[]) => void;
}) {
  const [saved, setSaved] = useState(false);
  const [savingFavourite, setSavingFavourite] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportDetails, setReportDetails] = useState('');
  const [sendingReport, setSendingReport] = useState(false);
  const sendProfileReport = async () => {
    if (sendingReport || !trade.id.startsWith('live-')) return;
    const detail = reportDetails.trim();
    if (detail.length < 12) {
      Alert.alert('Add more detail','Please explain what you noticed so our team can review it.');
      return;
    }
    setSendingReport(true);
    try {
      const {data:{user}} = await supabase.auth.getUser();
      if (!user) throw new Error('Sign in to report a profile.');
      const {error} = await supabase.from('tradarr_safety_reports').insert({
        reporter_id:user.id,
        target_type:'trader',
        target_ref:trade.id.slice(5),
        category:'misconduct',
        details:detail,
      });
      if (error) throw error;
      setReportDetails('');
      setReportOpen(false);
      Alert.alert('Report recorded','The report was saved for review. This queue is not monitored continuously. For immediate danger call emergency services.');
    } catch (error:any) {
      Alert.alert('Could not submit report',error?.message || 'Please try again.');
    } finally {
      setSendingReport(false);
    }
  };
  const isLiveProfile = trade.id.startsWith('live-');
  const storefront=useTradeStorefront(isLiveProfile?trade.id.slice(5):null);
  const storefrontIdentity={name:trade.name,role:trade.role,image:trade.image,about:trade.about==='Local trade professional on Tradar.'?'':trade.about,area:!isLiveProfile?'Example profile · demo':trade.nearbyNow&&trade.distance>=0?'Nearby now · approximate '+trade.distance.toFixed(1)+' mi':trade.coverageDistanceMiles!=null?'Covers your search area':'Public work area'};
  useEffect(()=>{recordPulseProfile(trade.id,trade.role)},[trade.id,trade.role]);

  useEffect(() => {
    if (!isLiveProfile) {
      setSaved(false);
      return;
    }
    let active = true;
    const checkSaved = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data, error } = await supabase.from('saved_tradespeople')
        .select('tradesperson_id')
        .eq('customer_id', user.id)
        .eq('tradesperson_id', trade.id.slice(5))
        .maybeSingle();
      if (active && !error) setSaved(Boolean(data));
    };
    checkSaved();
    return () => { active = false; };
  }, [trade.id]);

  const toggleFavourite = async () => {
    if (!isLiveProfile) {
      Alert.alert('Sample profile', 'Only real registered tradespeople can be saved.');
      return;
    }
    if (savingFavourite) return;
    setSavingFavourite(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Sign in to save a tradesperson.');
      const tradeId = trade.id.slice(5);
      const { error } = saved
        ? await supabase.from('saved_tradespeople')
          .delete()
          .eq('customer_id', user.id)
          .eq('tradesperson_id', tradeId)
        : await supabase.from('saved_tradespeople')
          .insert({ customer_id: user.id, tradesperson_id: tradeId });
      if (error) throw error;
      setSaved(!saved);
    } catch (error: any) {
      Alert.alert('Could not update saved tradespeople', error?.message || 'Please try again.');
    } finally {
      setSavingFavourite(false);
    }
  };

  const isDemo = !isLiveProfile;
  const shareProfile = () => Share.share({
    message: isDemo
      ? trade.name + ' — example tradesperson profile in Tradar demo.'
      : trade.name + ' — ' + trade.role + ' on Tradar.',
  });

  return (
    <CustomerShell>
      <View style={styles.customerPublicToolbar}>
        <MotionPressable style={styles.customerPublicToolbarButton} onPress={back} accessibilityRole="button" accessibilityLabel="Back to Explore"><ArrowLeft size={22} color={theme.colors.ink}/></MotionPressable>
        <Text style={{flex:1,minWidth:0,fontSize:16,fontWeight:'600',color:theme.colors.ink,textAlign:'center'}}>Business profile</Text>
        <MotionPressable style={styles.customerPublicToolbarButton} accessibilityRole="button" accessibilityLabel="Share this tradesperson" onPress={shareProfile}><ArrowUp size={21} color={theme.colors.ink}/></MotionPressable>
        <MotionPressable style={styles.customerPublicToolbarButton} accessibilityRole="button" accessibilityLabel={saved?'Remove from saved tradespeople':'Save this tradesperson'} disabled={savingFavourite} onPress={toggleFavourite}><Heart size={21} color={saved?theme.colors.coralDark:theme.colors.ink} fill={saved?theme.colors.coralDark:'none'}/></MotionPressable>
      </View>
      <ScrollView style={styles.customerPublicProfile} contentContainerStyle={{ paddingHorizontal:16,paddingTop:8,paddingBottom:24 }} showsVerticalScrollIndicator={false}>
        <StorefrontHero identity={storefrontIdentity} storefront={storefront?.value??null} owner={isLiveProfile?trade.id.slice(5):''}
          badges={<>
            {isLiveProfile&&trade.promoted?<View style={{alignSelf:'flex-start',backgroundColor:'#FFE9D9',padding:8,borderRadius:12}}><Text style={{fontSize:12,fontWeight:'600',color:'#86401E'}}>Promoted · paid placement</Text><Text style={{fontSize:11,color:'#86401E'}}>Advertising is not an endorsement or verification.</Text></View>:null}
            {(trade.verified||trade.insured||trade.gasSafe)?<View style={styles.customerPublicBadges}>
              {trade.verified?<View style={styles.customerPublicBadge}><ShieldCheck size={15} color={theme.colors.teal}/><Text style={styles.customerPublicBadgeText}>Profile verified</Text></View>:null}
              {trade.insured?<View style={styles.customerPublicBadge}><ShieldCheck size={15} color={theme.colors.teal}/><Text style={styles.customerPublicBadgeText}>Insurance checked</Text></View>:null}
              {trade.gasSafe?<View style={styles.customerPublicBadge}><ShieldCheck size={15} color={theme.colors.teal}/><Text style={styles.customerPublicBadgeText}>Gas Safe</Text></View>:null}
            </View>:null}
          </>}/>
        <View style={styles.customerPublicStats}>
          {trade.reviews > 0 ? (
            <View style={styles.customerPublicStat}>
              <View style={{flexDirection:'row',alignItems:'center',gap:4}}><Star size={18} color={theme.colors.teal}/><Text style={styles.customerPublicStatNumber}>{trade.rating.toFixed(1)}</Text></View>
              <Text style={styles.customerPublicStatLabel}>{trade.reviews} reviews</Text>
            </View>
          ) : (
            <View style={styles.customerPublicStat}>
              <Text style={styles.customerPublicStatNumber}>New</Text>
              <Text style={styles.customerPublicStatLabel}>No reviews yet</Text>
            </View>
          )}
          <View style={styles.customerPublicStatSeparator} />
          <View style={styles.customerPublicStat}>
            <Text style={styles.customerPublicStatNumber}>{trade.available ? 'Online' : 'Offline'}</Text>
            <Text style={styles.customerPublicStatLabel}>Availability</Text>
          </View>
          {!isLiveProfile && trade.response > 0 ? (
            <>
              <View style={styles.customerPublicStatSeparator} />
              <View style={styles.customerPublicStat}>
                <Text style={styles.customerPublicStatNumber}>~{trade.response}m</Text>
                <Text style={styles.customerPublicStatLabel}>Demo response</Text>
              </View>
            </>
          ) : null}
        </View>

        <View style={[styles.customerPublicAvailability, !trade.available && { backgroundColor: '#E9ECE9' }]}>
          <View style={[styles.customerPublicAvailabilityDot,{backgroundColor:trade.available?theme.colors.success:'#879594'}]} />
          <View style={{ flex: 1 }}>
            <Text style={styles.customerPublicAvailabilityTitle}>{trade.available ? 'Available now' : 'Not currently available'}</Text>
            <Text style={styles.customerPublicAvailabilityText}>Message to discuss your job and arrange a time.</Text>
          </View>
        </View>

        <StorefrontSections identity={storefrontIdentity} storefront={storefront?.value??null} owner={isLiveProfile?trade.id.slice(5):''} suggestions={trade.services} onRequestService={isLiveProfile?service=>book(service,storefront?.value?.services.map(s=>s.name)):undefined}/>
        {(trade.verified || trade.insured || trade.gasSafe) ? (
          <>
            <Text style={styles.customerPublicSectionTitle}>Profile information</Text>
            <View style={styles.customerPublicInformationCard}>
              {trade.verified ? <View style={styles.customerPublicInformationRow}><ShieldCheck size={21} color={theme.colors.teal} /><Text style={styles.customerPublicInformationText}>Identity or business evidence reviewed by Tradar</Text><CheckCircle2 size={20} color={theme.colors.success} /></View> : null}
              {trade.insured ? <View style={styles.customerPublicInformationRow}><ShieldCheck size={21} color={theme.colors.teal} /><Text style={styles.customerPublicInformationText}>Insurance evidence reviewed · valid at last status update</Text><CheckCircle2 size={20} color={theme.colors.success} /></View> : null}
              {trade.gasSafe ? <View style={styles.customerPublicInformationRow}><ShieldCheck size={21} color={theme.colors.teal} /><Text style={styles.customerPublicInformationText}>Gas Safe listed</Text><CheckCircle2 size={20} color={theme.colors.success} /></View> : null}
            </View>
            {!isLiveProfile ? <Text style={styles.customerPublicNote}>Demo credentials are examples only.</Text> : null}
          </>
        ) : null}

        <Text style={styles.customerPublicSectionTitle}>Reviews</Text>
        <View style={styles.customerPublicReviewsCard}>
          {trade.reviews > 0 ? (
            <>
              <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Star size={24} color={theme.colors.teal}/><Text style={styles.customerPublicReviewScore}>{trade.rating.toFixed(1)} / 5</Text></View>
              <Text style={styles.customerPublicAbout}>{trade.reviews} {isLiveProfile ? 'reported' : 'demo'} reviews. Individual review details are not available here yet.</Text>
            </>
          ) : (
            <Text style={styles.customerPublicAbout}>No reviews yet. Reviews appear after completed jobs.</Text>
          )}
        </View>

        {trade.distance >= 0 ? (
          <>
            <Text style={styles.customerPublicSectionTitle}>Service area</Text>
            <View style={styles.customerPublicAreaCard}>
              <MapPin size={24} color={theme.colors.teal} strokeWidth={2} />
              <View style={{ flex: 1 }}>
                <Text style={styles.customerPublicAreaTitle}>{
                  isLiveProfile
                    ? (trade.nearbyNow ? 'Nearby now · approximate location' : trade.coverageDistanceMiles!=null?'Work area · covers your search location':'Public work area')
                    : 'Demo location · about '+trade.distance.toFixed(1)+' mi'
                }</Text>
                <Text style={styles.customerPublicAreaSub}>{
                  isLiveProfile
                    ? trade.serviceRadiusMiles? 'Service radius: '+trade.serviceRadiusMiles+' miles · no exact location shown' : 'Approximate service area · no exact location shown'
                    : 'Fictional example; not a real tradesperson'
                }</Text>
              </View>
            </View>
          </>
        ) : null}
        {isLiveProfile ? (
          <View style={{marginTop:24,padding:16,borderRadius:16,
            backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#E5E7E3',gap:9}}>
            <MotionPressable onPress={() => setReportOpen(current=>!current)}
              accessibilityRole="button" accessibilityLabel="Report an issue with this tradesperson">
              <Text style={{fontSize:13,fontWeight:'800',color:theme.colors.coralDark}}>
                {reportOpen ? 'Close report' : 'Report an issue with this profile'}
              </Text>
            </MotionPressable>
            {reportOpen ? (
              <>
                <Text style={{fontSize:12,color:theme.colors.muted,lineHeight:18}}>
                  Tell us about misleading information or unsafe behaviour. This is a manual review queue, not an emergency service.
                </Text>
                <TextInput multiline value={reportDetails} onChangeText={setReportDetails}
                  maxLength={1200} placeholder="Describe what happened…"
                  placeholderTextColor="#8D9AA1"
                  style={{borderWidth:1,borderColor:'#DEE6E3',borderRadius:12,
                    paddingHorizontal:13,paddingVertical:12,minHeight:90,
                    backgroundColor:'#FAFBF8',fontSize:13,color:theme.colors.ink,textAlignVertical:'top'}}/>
                <MotionPressable onPress={sendProfileReport} disabled={sendingReport}
                  accessibilityRole="button" accessibilityLabel="Submit tradesperson profile report"
                  style={{minHeight:43,borderRadius:12,backgroundColor:theme.colors.darkTeal,
                    justifyContent:'center',alignItems:'center'}}>
                  <Text style={{color:'#FFFFFF',fontWeight:'800',fontSize:13}}>
                    {sendingReport ? 'Submitting…' : 'Submit report'}
                  </Text>
                </MotionPressable>
              </>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.customerPublicActionBar}>
        <MotionPressable style={styles.customerPublicMessageButton} onPress={message} accessibilityRole="button">
          <MessageCircle size={18} color={theme.colors.ink} strokeWidth={2} />
          <Text style={styles.customerPublicMessageText}>Message</Text>
        </MotionPressable>
        <MotionPressable style={styles.customerPublicQuoteButton} onPress={()=>book(undefined,storefront?.value?.services.map(s=>s.name))} accessibilityRole="button">
          <ClipboardList size={18} color="#FFFFFF" strokeWidth={2} />
          <Text style={styles.customerPublicQuoteText}>Request a quote</Text>
        </MotionPressable>
      </View>
    </CustomerShell>
  );
}

function UrgentScreen({
  back,
  viewerUserId,
  openTrade,
  addRequest,
  navigate,
  initialTrade,
  initialIssue,
}: {
  back: () => void;
  viewerUserId:string;
  openTrade: (trade: Trade) => void;
  addRequest: (request: RequestItem) => void;
  navigate: (screen: CustomerScreen) => void;
  initialTrade?: TradeCategory;
  initialIssue?: string;
}) {
  const [trade, setTrade] = useState<TradeCategory>(initialTrade || 'Plumber');
  const [issue, setIssue] = useState(initialIssue || '');
  const [urgency, setUrgency] = useState('ASAP');
  const [jobLocation, setJobLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [stage, setStage] = useState<DispatchStage>('form');
  const [requestId, setRequestId] = useState<string | null>(null);
  const [candidateCount, setCandidateCount] = useState(0);
  const [searchNote, setSearchNote] = useState('');
  const [matchedTrade, setMatchedTrade] = useState<Trade | null>(null);
  const [matchedTradeUserId, setMatchedTradeUserId] = useState<string | null>(null);
  const [matchStatus, setMatchStatus] = useState('searching');
  const [demoMode, setDemoMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [cancelling,setCancelling]=useState(false);
  const [offerDistance,setOfferDistance]=useState<number|null>(null);
  const [trackingPoint,setTrackingPoint]=useState<FreshUrgentLocation|null>(null);
  const urgentWrite=useRef(createSingleFlight());
  const activeRequest=useRef<string|null>(null);
  const alive=useRef(false);
  const activeMatch=useRef<string|null>(null);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;activeRequest.current=null;};},[]);
  const clearRequest=useCallback(()=>{
    activeRequest.current=null;activeMatch.current=null;
    setRequestId(null);setMatchedTrade(null);setMatchedTradeUserId(null);
    setTrackingPoint(null);setOfferDistance(null);setDemoMode(false);setStage('form');
  },[]);


  const resolveCurrentLocation = async () => {
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert(
          'Location permission needed',
          'Instant matching needs your job location so Tradar can contact nearby available tradespeople.'
        );
        return null;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const next = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };

      setJobLocation(next);
      return next;
    } catch {
      Alert.alert('Location unavailable', 'We could not get your location. Try again.');
      return null;
    } finally {
      setLocating(false);
    }
  };

  useEffect(()=>{
    if(!requestId)return;
    let active=true;
    let profileLoad:{userId:string;promise:Promise<void>}|null=null;
    const observations=createUrgentObservation(requestId);
    const reads=createLatestRequest();
    type StatusRow={id:string;status:string;updated_at:string;accepted_tradesperson_id:string|null;estimated_arrival_minutes:number|null};
    const isOpen=()=>active&&activeRequest.current===requestId;
    let latestTrader:string|null=null,latestEta:number|null=null;
    const observe=(row:StatusRow|null)=>{
      if(!isOpen()||!row||!observations.accept(row))return;
      latestTrader=row.accepted_tradesperson_id;latestEta=row.estimated_arrival_minutes;
      setMatchStatus(row.status);
      if(row.status==='cancelled'||row.status==='expired'){
        clearRequest();return;
      }
      const trader=row.accepted_tradesperson_id;
      if(!trader||!['matched','en_route','arrived','completed'].includes(row.status)){
        setSearchNote('Request sent to available nearby professionals.');return;
      }
      if(activeMatch.current===trader){
        const eta=row.estimated_arrival_minutes;
        if(typeof eta==='number'&&Number.isFinite(eta)&&eta>0)
          setMatchedTrade(previous=>previous?{...previous,eta,response:eta}:previous);
        setStage('matched');return;
      }
      setSearchNote('A tradesperson has accepted. Loading their details…');
      // The same trader can be reported by both subscription and polling. Share
      // one lookup and apply it only while the same request/assignment is current.
      if(profileLoad?.userId===trader)return;
      const promise=(async()=>{
        const [{data:profile,error:profileError},{data:offers}]=await Promise.all([
          supabase.from('tradesperson_profiles')
           .select('user_id,display_name,primary_trade,avatar_url,public_phone,is_verified,is_insured,rating,review_count,bio')
           .eq('user_id',trader).maybeSingle(),
          supabase.from('urgent_request_offers').select('distance_miles,eta_minutes')
           .eq('request_id',requestId).eq('tradesperson_id',trader).limit(1),
        ]);
        if(!isOpen()||latestTrader!==trader)return;
        if(profileError||!profile)throw profileError||new Error('Trade profile unavailable');
        const entry=offers?.[0];
        const miles=entry?.distance_miles==null?null:Number(entry.distance_miles);
        const distance=miles!==null&&Number.isFinite(miles)&&miles>=0?miles:null;
        const rawEta=latestEta??entry?.eta_minutes;
        const eta=typeof rawEta==='number'&&Number.isFinite(rawEta)&&rawEta>0?rawEta:0;
        activeMatch.current=trader;
        setMatchedTradeUserId(trader);setOfferDistance(distance);
        setMatchedTrade({
          id:'live-'+trader,name:profile.display_name||'Local tradesperson',
          role:(profile.primary_trade||trade) as TradeCategory,
          distance:distance??0,eta,rating:Number(profile.rating)||0,reviews:Number(profile.review_count)||0,
          image:profile.avatar_url||'',accent:C.blue,callout:0,available:true,
          verified:Boolean(profile.is_verified),insured:Boolean(profile.is_insured),response:eta,years:0,
          phone:profile.public_phone||'',about:profile.bio||'Available nearby for urgent work.',services:['Urgent call-out']
        });
        setDemoMode(false);setStage('matched');
      })().catch(()=>{
        if(isOpen()&&latestTrader===trader)setSearchNote('A tradesperson accepted. Checking their details again shortly.');
      }).finally(()=>{if(profileLoad?.promise===promise)profileLoad=null;});
      profileLoad={userId:trader,promise};
    };
    const reconcile=async()=>{
      if(!isOpen()||AppState.currentState!=='active')return;
      const current=reads.start();
      try{
        const {data,error}=await supabase.from('urgent_requests')
          .select('id,status,updated_at,accepted_tradesperson_id,estimated_arrival_minutes')
          .eq('id',requestId).eq('customer_id',viewerUserId).maybeSingle();
        if(!isOpen()||!current())return;
        if(error||!data)throw error||new Error('Request status unavailable');
        observe(data as StatusRow);
      }catch{
        if(isOpen()&&current())setSearchNote('Could not check the latest status. Reconnecting without sending a new request.');
      }
    };
    const channel=supabase.channel('urgent-request-'+requestId)
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'urgent_requests',filter:'id=eq.'+requestId},payload=>{
        reads.invalidate();observe(payload.new as StatusRow);
      })
      .subscribe(status=>{if(status==='SUBSCRIBED')void reconcile();});
    void reconcile();
    const retry=setInterval(()=>{void reconcile();},15000);
    const foreground=AppState.addEventListener('change',state=>{if(state==='active')void reconcile();});
    return ()=>{
      active=false;observations.dispose();reads.invalidate();clearInterval(retry);foreground.remove();
      void supabase.removeChannel(channel);
    };
  },[requestId,viewerUserId,clearRequest,trade]);

  const trackingAllowed=urgentStatusCanTrack(matchStatus);
  useEffect(()=>{
    setTrackingPoint(null);
    if(!requestId||!matchedTradeUserId||demoMode||stage!=='matched'||!trackingAllowed)return;
    let active=true;
    const reads=createLatestRequest();
    let expiry:ReturnType<typeof setTimeout>|undefined,lastUpdated=-Infinity;
    const isOpen=()=>active&&activeRequest.current===requestId&&activeMatch.current===matchedTradeUserId;
    const clearPoint=()=>{
      if(expiry)clearTimeout(expiry);
      setTrackingPoint(null);
    };
    const apply=(row:Parameters<typeof freshUrgentLocation>[0])=>{
      if(!isOpen()||AppState.currentState!=='active')return;
      if(row?.user_id===matchedTradeUserId&&row.updated_at&&Date.parse(row.updated_at)<lastUpdated)return;
      const point=freshUrgentLocation(row,matchedTradeUserId);
      if(!point){clearPoint();return;}
      lastUpdated=point.updatedAt;setTrackingPoint(point);
      if(expiry)clearTimeout(expiry);
      expiry=setTimeout(()=>{if(isOpen())setTrackingPoint(null);},
        Math.max(0,point.updatedAt+urgentLiveMaxAge-Date.now()));
    };
    const refresh=async()=>{
      if(!isOpen()||AppState.currentState!=='active')return;
      const current=reads.start();
      try{
        const {data,error}=await supabase.from('trade_locations')
          .select('user_id,latitude,longitude,updated_at').eq('user_id',matchedTradeUserId).maybeSingle();
        if(isOpen()&&current())apply(error?null:data);
      }catch{if(isOpen()&&current())clearPoint();}
    };
    const channel=supabase.channel('urgent-live-location-'+requestId)
      .on('postgres_changes',{event:'*',schema:'public',table:'trade_locations',filter:'user_id=eq.'+matchedTradeUserId},payload=>{
        if(payload.eventType==='INSERT'||payload.eventType==='UPDATE'){reads.invalidate();apply(payload.new);}
      }).subscribe(status=>{if(status==='SUBSCRIBED')void refresh();});
    const foreground=AppState.addEventListener('change',state=>{
      if(state==='active')void refresh();else if(isOpen()){reads.invalidate();clearPoint();}
    });
    const poll=setInterval(()=>{void refresh();},30000);
    void refresh();
    return ()=>{active=false;reads.invalidate();if(expiry)clearTimeout(expiry);clearInterval(poll);
      foreground.remove();void supabase.removeChannel(channel);};
  },[requestId,matchedTradeUserId,demoMode,stage,trackingAllowed]);

  const find = async () => {
    if(urgentWrite.current.busy()||!viewerUserId)return;
    if(issue.trim().length<3){Alert.alert('Tell us what happened','Add a short description before searching.');return;}
    const release=urgentWrite.current.start();
    if(!release)return;
    setSubmitting(true);
    try{
      const coords=jobLocation ?? await resolveCurrentLocation();
      if(!coords||!alive.current)return;
      const searchRadius=urgency==='ASAP'?10:urgency==='Today'?15:20;
      const {data,error}=await supabase.rpc('tradarr_dispatch_urgent_priced',{
        p_budget:null,p_trade:trade,p_issue:issue.trim(),p_urgency:urgency,p_latitude:coords.latitude,p_longitude:coords.longitude,p_radius:searchRadius
      });
      if(error)throw error;
      if(!alive.current)return;
      const result=data as {id:string|null;candidate_count:number}|null;
      if(!result||typeof result.candidate_count!=='number')throw new Error('Could not confirm the dispatch result.');
      setMatchedTrade(null);setMatchedTradeUserId(null);setDemoMode(false);
      setCandidateCount(result?.candidate_count||0);
      if(!result?.id){setSearchNote('No available '+trade.toLowerCase()+'s found nearby at the moment.');setStage('unavailable');return;}
      activeRequest.current=result.id;
      setRequestId(result.id);setMatchStatus('searching');setStage('searching');
      setSearchNote('Request sent to available nearby professionals.');
      addRequest({id:result.id,trade,issue:issue.trim(),urgency,status:'Searching',source:'urgent'});
    }catch(error:any){
      if(alive.current){setStage('form');Alert.alert('Could not start the search',error?.message||'Check your connection and try again.');}
    }finally{release();if(alive.current)setSubmitting(false);}
  };

  const cancelSearch = async()=>{
    const id=activeRequest.current;
    if(!id||!viewerUserId)return;
    const release=urgentWrite.current.start();
    if(!release)return;
    setCancelling(true);
    try{
      await confirmedWrite<{id:string;status:string}>({
        write:()=>supabase.from('urgent_requests').update({status:'cancelled',updated_at:new Date().toISOString()})
          .eq('id',id).eq('customer_id',viewerUserId).in('status',['searching','matched','en_route'])
          .select('id,status').maybeSingle(),
        verify:()=>supabase.from('urgent_requests').select('id,status').eq('id',id)
          .eq('customer_id',viewerUserId).maybeSingle(),
        matches:row=>Boolean(row&&row.id===id&&row.status==='cancelled'),
      });
      if(alive.current&&activeRequest.current===id)clearRequest();
    }catch{
      if(alive.current&&activeRequest.current===id)
        Alert.alert('Could not confirm cancellation','Check your connection and the latest request status before trying again.');
    }finally{release();if(alive.current)setCancelling(false);}
  };

  const messageMatchedTrade = async () => {
    if (!matchedTradeUserId) {
      Alert.alert(
        'Demo preview',
        'This is a fake tradesperson used to test the instant-match experience. Real matches will open a live chat here.'
      );
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    const { data: existing } = await supabase
      .from('conversations')
      .select('id')
      .eq('customer_id', user.id)
      .eq('tradesperson_id', matchedTradeUserId)
      .limit(1);

    if (!existing?.length) {
      const { error } = await supabase.from('conversations').insert({
        customer_id: user.id,
        tradesperson_id: matchedTradeUserId,
      });

      if (error) {
        Alert.alert('Could not open chat', error.message);
        return;
      }
    }

    navigate('messages');
  };

  if (stage === 'searching') {
    return (
      <CustomerShell>
        <View style={styles.dispatchSearchingPage}>
          <View style={styles.dispatchTopBar}>
            <MotionPressable style={styles.dispatchBackButton} onPress={cancelSearch} disabled={cancelling}>
              <AppIcon icon={{ ios: 'chevron.left', android: 'arrow_back' }} size={21} color={C.navy2} />
            </MotionPressable>
            <Text style={styles.dispatchTopTitle}>Finding someone now</Text>
            <View style={{ width: 42 }} />
          </View>

          <View style={styles.dispatchRadar}>
            <View style={styles.dispatchRadarRingLarge} />
            <View style={styles.dispatchRadarRingMedium} />
            <View style={styles.dispatchRadarRingSmall} />
            <View style={styles.dispatchRadarCentre}>
              <AppIcon icon={{ ios: 'bolt.fill', android: 'bolt' }} size={30} color={C.white} />
            </View>
          </View>

          <ActivityIndicator size="large" color={C.blue} />
          <Text style={styles.dispatchSearchingTitle}>
            Searching nearby {trade.toLowerCase()}s
          </Text>
          <Text style={styles.dispatchSearchingSub}>
            {candidateCount
              ? 'Contacting ' + Math.min(candidateCount, 8) + ' available professional' + (candidateCount === 1 ? '' : 's') + ' near your job.'
              : 'Checking who is available near your job.'}
          </Text>

          <View style={styles.dispatchSearchInfoCard}>
            <View style={styles.dispatchInfoRow}>
              <AppIcon icon={{ ios: 'location.fill', android: 'location_on' }} size={18} color={C.blue} />
              <View style={{ flex: 1 }}>
                <Text style={styles.dispatchInfoTitle}>Job location confirmed</Text>
                <Text style={styles.dispatchInfoSub}>Your exact job location is only shared with the assigned tradesperson after acceptance.</Text>
              </View>
            </View>
            <View style={styles.dispatchDivider} />
            <View style={styles.dispatchInfoRow}>
              <AppIcon icon={{ ios: 'clock.fill', android: 'schedule' }} size={18} color={C.green} />
              <View style={{ flex: 1 }}>
                <Text style={styles.dispatchInfoTitle}>Looking for the quickest response</Text>
                <Text style={styles.dispatchInfoSub}>{searchNote || 'Nearest available professionals are contacted first.'}</Text>
              </View>
            </View>
          </View>

          <MotionPressable style={styles.dispatchCancelButton} onPress={cancelSearch} disabled={cancelling}>
            <Text style={styles.dispatchCancelText}>{cancelling?'Cancelling…':'Cancel request'}</Text>
          </MotionPressable>
        </View>
      </CustomerShell>
    );
  }

  if (stage === 'unavailable') {
    return (
      <CustomerShell>
        <ScrollView contentContainerStyle={styles.dispatchMatchedPage} showsVerticalScrollIndicator={false}>
          <View style={styles.dispatchTopBar}>
            <MotionPressable style={styles.dispatchBackButton} onPress={back}>
              <AppIcon icon={{ ios: 'chevron.left', android: 'arrow_back' }} size={21} color={C.navy2} />
            </MotionPressable>
            <Text style={styles.dispatchTopTitle}>Availability check</Text>
            <View style={{ width: 42 }} />
          </View>
          <View style={styles.routeNoMatch}>
            <Text style={styles.routeNoMatchTitle}>Nobody available nearby just now</Text>
            <Text style={styles.routeNoMatchText}>
              We couldn't find an online {trade.toLowerCase()} within the search radius. No request has been sent and no booking has been made.
            </Text>
          </View>
          <MotionPressable style={styles.findButton} onPress={() => setStage('form')}>
            <Text style={styles.findButtonText}>Try the search again</Text>
          </MotionPressable>
          <MotionPressable style={styles.dispatchCancelOutline} onPress={() => navigate('route')}>
            <Text style={styles.dispatchCancelOutlineText}>Post a flexible request instead</Text>
          </MotionPressable>
          <MotionPressable style={styles.dispatchCancelOutline} onPress={() => navigate('map')}>
            <Text style={styles.dispatchCancelOutlineText}>Browse tradespeople</Text>
          </MotionPressable>
        </ScrollView>
      </CustomerShell>
    );
  }

  if (stage === 'matched' && matchedTrade) {
    const currentLocation=urgentStatusCanTrack(matchStatus)&&trackingPoint&&
      Date.now()-trackingPoint.updatedAt<urgentLiveMaxAge?trackingPoint:null;
    const currentMileage=currentLocation&&jobLocation?distanceMilesBetween(jobLocation,currentLocation):null;
    const distance=currentMileage??offerDistance;
    const trackedTrade=currentLocation?{...matchedTrade,mapLatitude:currentLocation.latitude,mapLongitude:currentLocation.longitude,
      distance:currentMileage??matchedTrade.distance}:null;
    const progress = ['matched', 'en_route', 'arrived', 'completed'];
    const progressIndex = Math.max(0, progress.indexOf(matchStatus));

    return (
      <CustomerShell>
        <ScrollView contentContainerStyle={styles.dispatchMatchedPage} showsVerticalScrollIndicator={false}>
          <View style={styles.dispatchTopBar}>
            <MotionPressable style={styles.dispatchBackButton} onPress={back}>
              <AppIcon icon={{ ios: 'chevron.left', android: 'arrow_back' }} size={21} color={C.navy2} />
            </MotionPressable>
            <Text style={styles.dispatchTopTitle}>Your urgent request</Text>
            <View style={{ width: 42 }} />
          </View>

          <View style={styles.dispatchSuccessIcon}>
            <AppIcon icon={{ ios: 'checkmark', android: 'check' }} size={28} color={C.white} />
          </View>
          <Text style={styles.dispatchMatchedTitle}>
            {matchStatus === 'completed' ? 'Job completed' : matchStatus === 'arrived' ? 'Your tradesperson has arrived' : matchStatus === 'en_route' ? 'Your tradesperson is on the way' : 'Someone can help'}
          </Text>
          <Text style={styles.dispatchMatchedSub}>
            {demoMode
              ? 'Demo match using one of the Leicester test profiles.'
              : 'Your request has been accepted. You can track the job status here.'}
          </Text>

          <View style={styles.dispatchProgress}>
            {progress.map((item, index) => (
              <View key={item} style={styles.dispatchProgressItem}>
                <View style={[styles.dispatchProgressDot, index <= progressIndex && styles.dispatchProgressDotActive]}>
                  {index < progressIndex ? (
                    <AppIcon icon={{ ios: 'checkmark', android: 'check' }} size={11} color={C.white} />
                  ) : null}
                </View>
                <Text style={[styles.dispatchProgressText, index <= progressIndex && styles.dispatchProgressTextActive]}>
                  {dispatchStatusLabel(item)}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.dispatchTrackingMapWrap}>
            <View style={styles.dispatchTrackingLabelRow}>
              <View style={styles.dispatchTrackingDot} />
              <Text style={styles.dispatchTrackingLabel}>
                {demoMode?'Demo position':trackedTrade?'Live tradesperson location':'Live location unavailable'}
              </Text>
            </View>
            {trackedTrade?<MapMock trades={[trackedTrade]} onTrade={()=>openTrade(matchedTrade)}
              focusArea={jobLocation?{...jobLocation,label:'Job area'}:null} compact />:
              <Text style={[styles.dispatchInfoSub,{paddingHorizontal:14,paddingBottom:14}]}>
                Tradar only shows a location the tradesperson is currently sharing for this visit.
              </Text>}
          </View>

          <View style={styles.dispatchMatchCard}>
            <View style={styles.dispatchMatchTop}>
              <Image source={{ uri: matchedTrade.image }} style={styles.dispatchAvatar} />
              <View style={{ flex: 1 }}>
                <View style={styles.dispatchNameRow}>
                  <Text style={styles.dispatchName}>{matchedTrade.name}</Text>
                  {matchedTrade.verified ? (
                    <AppIcon icon={{ ios: 'checkmark.seal.fill', android: 'verified' }} size={18} color={C.blue} />
                  ) : null}
                </View>
                <Text style={styles.dispatchRole}>{matchedTrade.role}</Text>
                <Text style={styles.dispatchRating}>
                  ⭐ {matchedTrade.rating || 'New'} {matchedTrade.reviews ? '(' + matchedTrade.reviews + ')' : ''}
                </Text>
              </View>
              <View style={styles.dispatchEtaBox}>
                <Text style={styles.dispatchEtaNumber}>{matchedTrade.eta>0?'~'+matchedTrade.eta:'–'}</Text>
                <Text style={styles.dispatchEtaLabel}>{matchedTrade.eta>0?'min estimate':'ETA pending'}</Text>
              </View>
            </View>

            <View style={styles.dispatchTrustRow}>
              {matchedTrade.verified ? <Badge text="Verified" blue /> : null}
              {matchedTrade.insured ? <Badge text="Insured" green /> : null}
              {distance!==null?<Badge text={distance.toFixed(1)+(currentMileage!==null?' mi straight-line':' mi at dispatch')} />:null}
            </View>

            <Text style={styles.dispatchAgreementNote}>{matchedTrade.callout>0?'Call-out fee: £'+matchedTrade.callout+' (confirm inclusions). ':'Call-out fee / hourly rate: not published. Ask for it before work starts. '}Agree the final price and scope before work starts.</Text>

            <View style={styles.dispatchActionRow}>
              <MotionPressable
                style={styles.dispatchSecondaryAction}
                onPress={() => {
                  if (demoMode) {
                    Alert.alert('Demo preview', 'Calling is disabled for fake test profiles.');
                    return;
                  }
                  if (matchedTrade.phone) Linking.openURL('tel:' + matchedTrade.phone);
                }}
              >
                <AppIcon icon={{ ios: 'phone.fill', android: 'call' }} size={18} color={C.navy2} />
                <Text style={styles.dispatchSecondaryText}>Call</Text>
              </MotionPressable>
              <MotionPressable style={styles.dispatchSecondaryAction} onPress={messageMatchedTrade}>
                <AppIcon icon={{ ios: 'message.fill', android: 'chat_bubble' }} size={18} color={C.navy2} />
                <Text style={styles.dispatchSecondaryText}>Message</Text>
              </MotionPressable>
              <MotionPressable style={styles.dispatchPrimaryAction} onPress={() => openTrade(matchedTrade)}>
                <Text style={styles.dispatchPrimaryText}>View profile</Text>
              </MotionPressable>
            </View>
          </View>

          <View style={styles.dispatchJobSummary}>
            <Text style={styles.dispatchSummaryTitle}>Job details</Text>
            <Text style={styles.dispatchSummaryTrade}>{trade} · {urgency}</Text>
            <Text style={styles.dispatchSummaryIssue}>{issue}</Text>
          </View>

          {['matched','en_route'].includes(matchStatus) ? (
            <MotionPressable style={styles.dispatchCancelOutline} onPress={cancelSearch} disabled={cancelling}>
              <Text style={styles.dispatchCancelOutlineText}>Cancel request</Text>
            </MotionPressable>
          ) : (
            <MotionPressable style={styles.findButton} onPress={back}>
              <Text style={styles.findButtonText}>Back to Tradar</Text>
            </MotionPressable>
          )}
        </ScrollView>
      </CustomerShell>
    );
  }

  return (
    <CustomerShell>
      <ScrollView contentContainerStyle={{ paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
        <View style={styles.urgentHeader}>
          <MotionPressable onPress={back} disabled={submitting}><Text style={styles.urgentBack}>‹</Text></MotionPressable>
          <View style={styles.greenBoltCircle}>
            <AppIcon icon={{ ios: 'bolt.fill', android: 'bolt' }} size={25} color={C.white} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.urgentScreenTitle}>Need someone now?</Text>
            <Text style={styles.urgentScreenSub}>
              Send one urgent request to nearby available tradespeople. The first suitable professional to accept gets the job.
            </Text>
          </View>
        </View>

        <View style={styles.dispatchPromiseCard}>
          <View style={styles.dispatchPromiseIcon}>
            <AppIcon icon={{ ios: 'location.fill', android: 'location_on' }} size={18} color={C.blue} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.dispatchPromiseTitle}>Instant local dispatch</Text>
            <Text style={styles.dispatchPromiseText}>Nearest available professionals are contacted first. You stay in control and can cancel while searching.</Text>
          </View>
        </View>

        <View style={styles.formCard}>
          <FormStep number="1" title="What trade do you need?">
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {customerCategoryOrder.map(item => (
                <Chip key={item} label={item} active={trade === item} onPress={() => setTrade(item)} />
              ))}
            </ScrollView>
          </FormStep>

          <FormStep number="2" title="What's the issue?">
            <TextInput
              value={issue}
              onChangeText={setIssue}
              style={styles.issueInput}
              placeholder="Tell the tradesperson what happened"
              multiline
            />
          </FormStep>

          <View style={{padding:12,borderRadius:12,backgroundColor:'#FFF4EE',gap:4}}><Text style={{fontWeight:'800',color:theme.colors.ink}}>Urgent call-out pricing</Text><Text style={{fontSize:12,color:theme.colors.muted,lineHeight:17}}>No customer budget is required. Ask the tradesperson to confirm their call-out fee or hourly rate, any extra charges and what is included before work starts.</Text></View>
          <FormStep number="3" title="When do you need help?">
            <View style={styles.urgencyRow}>
              {[
                ['ASAP', 'Closest available now', 'bolt.fill', 'bolt'],
                ['Today', 'Same day', 'clock.fill', 'schedule'],
                ['This week', 'Flexible', 'calendar', 'calendar_today'],
              ].map(([name, sub, ios, android]) => (
                <MotionPressable
                  key={name}
                  style={[styles.urgencyCard, urgency === name && styles.urgencyCardActive]}
                  onPress={() => setUrgency(name)}
                >
                  <AppIcon icon={{ ios, android }} size={19} color={urgency === name ? '#087A4E' : C.navy2} />
                  <Text style={[styles.urgencyName, urgency === name && { color: '#087A4E' }]}>{name}</Text>
                  <Text style={styles.urgencySub}>{sub}</Text>
                </MotionPressable>
              ))}
            </View>
          </FormStep>

          <FormStep number="4" title="Confirm the job location">
            <MotionPressable style={styles.locationField} onPress={resolveCurrentLocation} disabled={locating}>
              <AppIcon icon={{ ios: 'location.fill', android: 'my_location' }} size={18} color={jobLocation ? C.green : C.blue} />
              <View style={{ flex: 1 }}>
                <Text style={styles.locationFieldText}>
                  {locating ? 'Finding your location…' : jobLocation ? 'Current location confirmed' : 'Use my current location'}
                </Text>
                <Text style={styles.locationPrivacyText}>
                  Your exact job location is shared with the assigned tradesperson after acceptance.
                </Text>
              </View>
              <Text style={{ color: jobLocation ? C.green : C.muted }}>{jobLocation ? '✓' : '›'}</Text>
            </MotionPressable>
          </FormStep>

          <View style={styles.dispatchEstimate}>
            <Text style={styles.dispatchEstimateNote}>You'll agree the price and scope directly with a real tradesperson before work begins. No call-out price is guaranteed.</Text>
          </View>

          <MotionPressable
            style={[styles.findButton, submitting && { opacity: 0.65 }]}
            onPress={find}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color={C.white} />
            ) : (
              <Text style={styles.findButtonText}>Find someone now →</Text>
            )}
          </MotionPressable>
        </View>
      </ScrollView>
    </CustomerShell>
  );
}

function BookingScreen({
  trade,back,complete,initialService,initialTiming,
}:{
  trade:Trade;
  back:()=>void;
  complete:(booking:{service:string;date:string;time:string;startsAt:string;endsAt:string;jobPostcode:string;budget:string})=>Promise<void>|void;
  initialService?:string|null;
  initialTiming?:string|null;
}){
 const days=nextUKDays(14);
 const [service,setService]=useState(initialService||trade.services[0]||'Other');
 const [date,setDate]=useState(days[initialTiming==='Today'?0:1]||days[0]);
 const [time,setTime]=useState(initialTiming==='Flexible'?'13:00':'10:00');
 const [duration,setDuration]=useState(90);
 const [submitting,setSubmitting]=useState(false);
 const [jobPostcode,setJobPostcode]=useState('');
 const [bookingBudget,setBookingBudget]=useState('');
 const [advertised,setAdvertised]=useState<{
  day:string;duration:number;loading:boolean;configured:boolean;times:string[];error:string;
 }>({day:'',duration:0,loading:true,configured:false,times:[],error:''});
 const proId=trade.id.startsWith('live-')?trade.id.slice(5):null;

 useEffect(()=>{
  if(!proId){
   setAdvertised({day:date,duration,loading:false,configured:false,times:[],error:''});
   return;
  }
  let active=true;
  setAdvertised(old=>({...old,day:date,duration,loading:true,error:''}));
  const load=async()=>{
   const {data,error}=await supabase.rpc('tradarr_suggest_booking_slots',{
    p_trade_id:proId,p_day:date,p_duration_minutes:duration
   });
   if(!active)return;
   if(error){
    setAdvertised({day:date,duration,loading:false,configured:false,times:[],
      error:'Could not check advertised availability. You can still request a preferred time.'});
    return;
   }
   const rows=(data||[]) as {configured:boolean;starts_at:string|null;ends_at:string|null}[];
   const configured=rows.some(row=>row.configured);
   const free=[...new Set(rows.filter(row=>row.starts_at)
     .map(row=>new Date(row.starts_at!).toLocaleTimeString('en-GB',{
       timeZone:'Europe/London',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
     })))].sort();
   setAdvertised({day:date,duration,loading:false,configured,times:free,error:''});
   if(configured&&free.length)setTime(current=>free.includes(current)?current:free[0]);
  };
  void load();
  return()=>{active=false};
 },[proId,date,duration]);
 const chosenStart=ukSlotToISO(date,time);
 const chosenEnd=chosenStart?advanceISOByMinutes(chosenStart,duration):null;
 const slotReady=advertised.day===date&&advertised.duration===duration&&!advertised.loading;
 const valid=Boolean(chosenStart&&chosenEnd&&Date.parse(chosenStart)>Date.now()+30*60000
  &&slotReady&&(!advertised.configured||advertised.times.includes(time)));

 const submitBooking=async()=>{
  if(!valid||!chosenStart||!chosenEnd){
   Alert.alert('Select a future appointment','Choose a UK date and time at least 30 minutes from now.');return;
  }
  if(!service.trim()){Alert.alert('Choose a service');return;}
  const normalized=jobPostcode.trim().toUpperCase().replace(/\s+/g,'');
  if(normalized && !/^[A-Z]{1,2}\d[A-Z\d]?(?:\d[A-Z]{2})?$/.test(normalized)){
   Alert.alert('Check your job postcode','Enter a valid UK postcode or outward district such as LE1 or LE1 7RH.');return;
  }
  setSubmitting(true);
  try{
   await complete({service,date,time,startsAt:chosenStart,endsAt:chosenEnd,jobPostcode:normalized,budget:bookingBudget});
  }catch(error:any){
   Alert.alert('Could not send booking request',error?.message||'Please try again.');
  }finally{setSubmitting(false);}
 };
 return <CustomerShell>
  <ScrollView contentContainerStyle={styles.plainPage} keyboardShouldPersistTaps="handled">
   <HeaderBack title="Request an appointment" back={back}/>
   <View style={{backgroundColor:"white",padding:14,borderRadius:16}}><CustomerBudgetChoices value={bookingBudget} onChange={setBookingBudget} description={service}/></View>
   <View style={styles.bookTradeRow}>
    {trade.image?<Image source={{uri:trade.image}} style={styles.bookAvatar}/>:
     <View style={[styles.bookAvatar,{alignItems:'center',justifyContent:'center',backgroundColor:'#E5EEEC'}]}>
      <Text style={{fontWeight:'900',fontSize:20,color:theme.colors.teal}}>{trade.name.charAt(0)}</Text></View>}
    <View style={{flex:1}}>
     <Text style={styles.bookTradeName}>{trade.name}</Text>
     <Text style={styles.muted}>{trade.role} · {trade.id.startsWith('live-')?'Works in your area':'Example profile'}</Text>
    </View>
   </View>
   <Text style={styles.contentHeading}>What needs doing?</Text>
   {Array.from(new Set([...(initialService?[initialService]:[]),...trade.services,'Other'])).map(item=>(
    <MotionPressable key={item} style={[styles.radioRow,service===item&&styles.radioRowActive]}
      onPress={()=>setService(item)}>
     <View style={[styles.radio,service===item&&styles.radioActive]}>{service===item?<View style={styles.radioDot}/>:null}</View>
     <Text style={styles.radioText}>{item}</Text>
    </MotionPressable>
   ))}
   <Text style={styles.contentHeading}>Where is the work?</Text>
   <View style={{backgroundColor:'#FFFFFF',borderRadius:14,padding:13,borderWidth:1,
      borderColor:theme.colors.line,marginBottom:14,gap:6}}>
     <Text style={{fontSize:12,color:theme.colors.muted,lineHeight:19}}>
       Enter a UK postcode or postcode district to request a visit without GPS access.
       Leave blank to use your phone location when you send the request.
     </Text>
     <TextInput value={jobPostcode} onChangeText={setJobPostcode}
       placeholder="Job postcode · e.g. LE1 7RH" autoCapitalize="characters"
       autoCorrect={false} placeholderTextColor="#889593"
       accessibilityLabel="Job postcode"
       style={{backgroundColor:'#F5F8F6',borderRadius:12,minHeight:48,paddingHorizontal:13,
         color:theme.colors.ink,fontWeight:'700',fontSize:14}}/>
     <Text style={{fontSize:11,color:theme.colors.muted,lineHeight:16}}>
       This identifies the approximate job area. Confirm the full property address privately with the tradesperson after acceptance.
     </Text>
   </View>
   <Text style={styles.contentHeading}>Your preferred appointment day</Text>
   <ScrollView horizontal showsHorizontalScrollIndicator={false}
     contentContainerStyle={{flexDirection:'row',gap:8,paddingBottom:10,marginBottom:10}}>
    {days.map(d=><MotionPressable key={d} onPress={()=>setDate(d)}
      accessibilityRole="button" accessibilityLabel={'Select '+d}
      style={{paddingVertical:11,paddingHorizontal:12,borderRadius:13,
       backgroundColor:date===d?theme.colors.darkTeal:'#FFFFFF',
       borderWidth:1,borderColor:date===d?theme.colors.darkTeal:theme.colors.line}}>
      <Text style={{color:date===d?'#FFFFFF':theme.colors.ink,fontWeight:'800',fontSize:12}}>
       {new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})}
      </Text>
    </MotionPressable>)}
   </ScrollView>
   <Text style={styles.contentHeading}>{advertised.configured?'Suggested free start times · UK':'Preferred start time · UK'}</Text>
   {advertised.loading&&proId?<ActivityIndicator style={{marginVertical:14}} color={theme.colors.teal}/>:null}
   {advertised.error?<Text style={{fontSize:12,color:theme.colors.coralDark,lineHeight:19,marginBottom:10}}>{advertised.error}</Text>:null}
   {slotReady&&advertised.configured&&!advertised.times.length?<View style={{padding:14,backgroundColor:'#F7F0EC',borderRadius:14,marginBottom:13}}>
     <Text style={{fontWeight:'800',fontSize:12,color:theme.colors.ink}}>No advertised free slots for this day</Text>
     <Text style={{fontSize:12,color:theme.colors.muted,lineHeight:19,marginTop:4}}>Try another date or choose a shorter estimated duration.</Text>
   </View>:null}
   {slotReady&&!advertised.configured&&proId?<Text style={{fontSize:12,color:theme.colors.muted,lineHeight:18,marginBottom:10}}>
     This tradesperson has not published hours for this day. You can request a preferred time for them to review.
   </Text>:null}
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:7,marginBottom:14}}>
    {(advertised.configured?advertised.times:APPOINTMENT_TIMES).map(t=>
      <MotionPressable key={t} onPress={()=>setTime(t)}
      style={{borderRadius:13,minWidth:68,minHeight:42,alignItems:'center',justifyContent:'center',
       backgroundColor:time===t?theme.colors.darkTeal:'#FFFFFF',
       borderWidth:1,borderColor:time===t?theme.colors.darkTeal:theme.colors.line}}>
      <Text style={{fontSize:12,fontWeight:'800',color:time===t?'#FFFFFF':theme.colors.ink}}>{t}</Text>
    </MotionPressable>)}
   </View>
   <Text style={styles.contentHeading}>Estimated time needed</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:7,marginBottom:15}}>
    {APPOINTMENT_LENGTHS.map(d=><MotionPressable key={d} onPress={()=>setDuration(d)}
      style={{borderRadius:12,minHeight:43,paddingHorizontal:13,alignItems:'center',justifyContent:'center',
       backgroundColor:duration===d?theme.colors.darkTeal:'#FFFFFF',
       borderWidth:1,borderColor:duration===d?theme.colors.darkTeal:theme.colors.line}}>
      <Text style={{fontWeight:'800',fontSize:12,color:duration===d?'#FFFFFF':theme.colors.ink}}>{d} min</Text>
    </MotionPressable>)}
   </View>
   <View style={{borderRadius:17,padding:15,backgroundColor:theme.colors.tealTint,gap:6}}>
    <Text style={{fontSize:14,fontWeight:'800',color:theme.colors.teal}}>
     {chosenStart&&chosenEnd?formatUKDateTime(chosenStart)+' · '+duration+' minutes':'Choose a valid date and time'}
    </Text>
    <Text style={{color:theme.colors.muted,fontSize:12,lineHeight:19}}>
      {advertised.configured
        ? 'This time currently appears free in the tradesperson’s published schedule. It is only a request until they accept, and availability can change.'
        : 'This is your preferred time, not a confirmed free slot or booking.'}
      {' '}Tradar prevents overlapping confirmed appointments. Price and scope of work must be agreed separately.
    </Text>
   </View>
   <MotionPressable onPress={submitBooking} disabled={submitting||!valid}
    style={[styles.largeBlueButton,(submitting||!valid)&&{opacity:.5}]}>
    {submitting?<ActivityIndicator color="#FFFFFF"/>:
      <Text style={styles.largeBlueText}>Request this appointment</Text>}
   </MotionPressable>
  </ScrollView>
 </CustomerShell>;
}

function RequestsScreen({
  requests,
  syncError,
  loading,
  retry,
  userId,
  navigate,
  openRequest,
  inlinePreview,
}: {
  requests: RequestItem[];
  inlinePreview?:InlinePreview;
  syncError:boolean;
  loading:boolean;
  retry:()=>void;
  userId:string;
  navigate: (screen: CustomerScreen) => void;
  openRequest: (request: RequestItem) => void;
}) {
  const {width,fontScale}=useWindowDimensions();
  const stackActions=width<350||fontScale>1.2;
  const pendingQuotes=usePendingJobQuotes(userId,'customer');
  const combined=[...inlineRequests(inlinePreview?.jobs||[]).map(item=>({...item,quoteCount:0})),
    ...requests.map(item=>({...item,quoteCount:item.source==='urgent'||item.source==='job'?pendingQuotes.get(item.source+':'+item.id)||0:0}))];
  const [view, setView] = useState<'active' | 'past'>('active');
  const pastStatuses = ['Completed', 'Cancelled', 'Expired','Paid / aftercare'];
  const active = combined.filter(item => !pastStatuses.includes(item.status));
  const past = combined.filter(item => pastStatuses.includes(item.status));
  const [activityQuery,setActivityQuery]=useState('');
  const [activityFilter,setActivityFilter]=useState('all');
  const [reverseActivity,setReverseActivity]=useState(false);
  const [expandedActivity,setExpandedActivity]=useState(false);
  const searched=(view==='active'?active:past).filter(item=>!activityQuery.trim()||[item.issue,item.trade,item.urgency,item.status,item.testJob?.area,jobQuoteCopy(item.quoteCount,'customer')].join(' ').toLowerCase().includes(activityQuery.trim().toLowerCase()));
  const decisions=searched.filter(item=>activityStage(item.testJob?.stage||item.status,item.quoteCount).decision);
  const matching=searched.filter(item=>activityMatches(activityFilter,item.testJob?.stage||item.status,item.urgency,item.quoteCount));
  const shown=reverseActivity?[...matching].reverse():matching;
  const displayed=expandedActivity?shown:shown.slice(0,8);
  const activityFilters=[{id:'all',label:'All',count:searched.length},{id:'decision',label:'Needs decision',count:decisions.length},{id:'urgent',label:'Urgent',count:searched.filter(i=>activityMatches('urgent',i.status,i.urgency)).length},{id:'waiting',label:'Waiting',count:searched.filter(i=>activityStage(i.testJob?.stage||i.status,i.quoteCount).waiting).length}];
  const switchActivity=(next:'active'|'past')=>{setView(next);setActivityFilter('all');setExpandedActivity(false);setActivityQuery('');};
  const countsKnown=!!inlinePreview?.enabled||!(loading||syncError);


  return (
    <CustomerShell current="requests" navigate={navigate} onTabReselect={()=>switchActivity('active')}>
      <ScrollView style={styles.customerActivityScreen} contentContainerStyle={[styles.customerActivityContent,{paddingTop:8,paddingHorizontal:16}]} showsVerticalScrollIndicator={false}>
        <View style={{flexDirection:'row',alignItems:'center',gap:10,marginBottom:8}}>
          <View style={{flex:1}}><Text style={styles.premiumEyebrow}>Your home projects</Text><Text style={styles.customerActivityTitle}>Activity</Text></View>
          <GuideButton role="customer" topic="jobs"/>
          <MotionPressable onPress={()=>navigate('home')} style={styles.customerActivityNew} accessibilityLabel="Post a new job"><Plus size={18} color={theme.colors.white}/><Text style={{color:theme.colors.white,fontSize:14,fontWeight:'600'}}>New job</Text></MotionPressable>
        </View>
        {inlinePreview?<MotionPressable onPress={inlinePreview.toggle} style={{alignSelf:'flex-start',paddingHorizontal:11,paddingVertical:7,marginBottom:10,borderRadius:20,borderWidth:1,borderStyle:'dashed',borderColor:'#A9C1B8'}}><Text style={{color:theme.colors.teal,fontSize:11,fontWeight:'800'}}>TEST DATA {inlinePreview.enabled?'ON · tap to hide':'OFF · tap to show'}</Text></MotionPressable>:null}
        <View style={{backgroundColor:'#102A30',borderRadius:23,padding:16,gap:12,marginBottom:2,overflow:'hidden'}}>
          <View pointerEvents="none" style={{position:'absolute',right:-28,top:-49,width:150,height:150,borderRadius:75,borderWidth:1,borderColor:'#FFFFFF12'}}/><View pointerEvents="none" style={{position:'absolute',right:-9,top:-31,width:100,height:100,borderRadius:50,borderWidth:1,borderColor:'#FFFFFF15'}}/>
          <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
          <View style={styles.premiumJobMetric}><View style={{flex:1,minWidth:0}}><Text style={styles.premiumJobMetricNumber}>{!inlinePreview?.enabled&&(loading||syncError)?'–':active.length}</Text><Text style={styles.premiumJobMetricLabel}>Open requests</Text></View></View>
          <View style={styles.premiumJobDivider}/>
          <View style={styles.premiumJobMetric}><View style={{flex:1,minWidth:0}}><Text style={styles.premiumJobMetricNumber}>{!inlinePreview?.enabled&&(loading||syncError)?'–':past.length}</Text><Text style={styles.premiumJobMetricLabel}>Past requests</Text></View></View>
          </View>
          {countsKnown&&active.length+past.length>0?<View style={{flexDirection:'row',gap:4,height:5}}>{active.length>0?<View style={{flex:active.length,backgroundColor:'#E37150',borderRadius:4}}/>:null}{past.length>0?<View style={{flex:past.length,backgroundColor:'#58767B',borderRadius:4}}/>:null}</View>:null}
        </View>
        <MotionPressable style={{flexDirection:'row',alignItems:'center',gap:12,
          backgroundColor:'#EAF4ED',borderWidth:1,borderColor:'#B8DAC8',borderRadius:16,
          paddingHorizontal:12,paddingVertical:10,marginTop:10,marginBottom:6}}
          onPress={()=>navigate('assurance')} accessibilityRole="button" accessibilityLabel="Open ScopeGuard and FinishProof">
          <View style={{backgroundColor:'white',width:37,height:37,borderRadius:12,alignItems:'center',justifyContent:'center'}}><ShieldCheck size={21} color={theme.colors.teal}/></View>
          <View style={{flex:1,gap:4}}><Text style={{color:theme.colors.teal,fontWeight:'900',fontSize:14}}>ScopeGuard & FinishProof</Text>
            <Text style={{fontSize:11,color:theme.colors.muted,lineHeight:17}}>Review extras, finished-work records and aftercare</Text></View>
          <ChevronRight size={18} color={theme.colors.teal}/>
        </MotionPressable>
        {syncError?<View style={{padding:12,borderRadius:14,backgroundColor:'#FFF1DE',marginBottom:12}}>
          <Text style={{fontSize:12,fontWeight:'800',color:'#705124'}}>Connection unavailable</Text>
          <Text style={{fontSize:11,color:'#705124',lineHeight:17,marginTop:3}}>
            {requests.length?'Showing your last loaded requests.':'Could not load your job requests.'}
          </Text>
          <MotionPressable onPress={retry} accessibilityRole="button" style={{minHeight:44,justifyContent:'center'}}>
            <Text style={{fontSize:12,fontWeight:'800',color:'#705124'}}>Retry loading requests</Text>
          </MotionPressable>
        </View>:null}
        <View style={[styles.customerActivityQuickRow,stackActions&&{flexDirection:'column'}]}>
          {([{route:'customerQuotes',Icon:FileText,title:'Quotes'},{route:'customerInvoices',Icon:ClipboardList,title:'Invoices'},{route:'myHome',Icon:HomeIcon,title:'My home'}] as const).map(({route,Icon,title})=><MotionPressable key={route}
            style={[styles.customerAccountQuickItem,{minHeight:43,padding:6,borderRadius:23,flexDirection:'row',gap:5},stackActions&&{flexDirection:'row',justifyContent:'flex-start'}]} onPress={()=>navigate(route)} accessibilityLabel={'Open '+title}>
            <Icon size={17} color={theme.colors.teal}/><Text style={styles.tradeToolsShortcutLabel}>{title}</Text></MotionPressable>)}
        </View>
        <View style={[styles.customerActivitySegment,{minHeight:46,marginBottom:10,padding:4}]}>
          <MotionPressable onPress={() => switchActivity('active')} style={[styles.customerActivityTab, view === 'active' && styles.customerActivityTabActive]}
            accessibilityRole="tab" accessibilityLabel="Active requests" accessibilityState={{ selected: view === 'active' }}>
            <Text style={[styles.customerActivityTabText, view === 'active' && styles.customerActivityTabTextActive]}>Active{active.length ? ' · ' + active.length : ''}</Text>
          </MotionPressable>
          <MotionPressable onPress={() => switchActivity('past')} style={[styles.customerActivityTab, view === 'past' && styles.customerActivityTabActive]}
            accessibilityRole="tab" accessibilityLabel="Past requests" accessibilityState={{ selected: view === 'past' }}>
            <Text style={[styles.customerActivityTabText, view === 'past' && styles.customerActivityTabTextActive]}>Past{past.length ? ' · ' + past.length : ''}</Text>
          </MotionPressable>
        </View>

        <View style={{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:'white',borderRadius:16,borderWidth:1,borderColor:CV.colors.border,paddingHorizontal:12,minHeight:48,marginBottom:8}}>
          <Search size={18} color={theme.colors.muted}/><TextInput accessibilityLabel="Search your job requests" placeholder="Search your requests" placeholderTextColor={theme.colors.muted} value={activityQuery} onChangeText={text=>{setActivityQuery(text);setExpandedActivity(false)}} style={{flex:1,minWidth:0,fontSize:CV.type.body,color:theme.colors.ink,paddingVertical:8}}/>{activityQuery?<MotionPressable accessibilityRole="button" accessibilityLabel="Clear project search" onPress={()=>{setActivityQuery('');setExpandedActivity(false)}}><X size={18} color={theme.colors.teal}/></MotionPressable>:null}
          <MotionPressable accessibilityRole="button" accessibilityLabel={reverseActivity?'Restore default order':'Reverse request order'} onPress={()=>{setReverseActivity(x=>!x);setExpandedActivity(false)}} style={{padding:7}}><SlidersHorizontal size={19} color={theme.colors.teal}/></MotionPressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0,marginBottom:14}} contentContainerStyle={{gap:7,paddingRight:4}}>{activityFilters.map(filter=><MotionPressable key={filter.id} accessibilityRole="button" accessibilityState={{selected:activityFilter===filter.id}} accessibilityLabel={filter.label+' '+filter.count} onPress={()=>{setActivityFilter(filter.id);setExpandedActivity(false)}} style={{flexDirection:'row',alignItems:'center',gap:5,borderRadius:20,paddingHorizontal:11,paddingVertical:9,backgroundColor:activityFilter===filter.id?'#102A30':'#FFFFFF',borderWidth:1,borderColor:activityFilter===filter.id?'#102A30':'#E2E5DF'}}>{filter.id!=='all'?<View style={{width:6,height:6,borderRadius:3,backgroundColor:filter.id==='waiting'?'#809695':'#D46B48'}}/>:null}<Text style={{fontSize:CV.type.caption,fontWeight:'600',color:activityFilter===filter.id?'#FFFFFF':'#102A30'}}>{filter.label} · {filter.count}</Text></MotionPressable>)}</ScrollView>
        {view==='active'&&activityFilter==='all'&&decisions.length>0?<View style={{marginBottom:18,gap:9}}><View style={{flexDirection:'row',alignItems:'center',gap:7}}><Text style={{fontSize:18,fontWeight:'900',color:theme.colors.ink}}>Needs your decision</Text><View style={{backgroundColor:'#D86442',borderRadius:12,paddingHorizontal:7,paddingVertical:3}}><Text style={{fontSize:11,fontWeight:'800',color:'white'}}>{decisions.length}</Text></View></View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:9,paddingRight:10}} keyboardShouldPersistTaps="handled">{decisions.map(item=><CustomerDecisionCard key={item.id} item={item} width={Math.max(210,Math.min(width-64,320))} onOpen={()=>openRequest(item)}/>)}</ScrollView></View>:null}
        <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:10,gap:7}}><Text style={{fontSize:17,fontWeight:'900',color:theme.colors.ink}}>{view==='past'?'Past requests':activityFilter==='all'?'All active':activityFilters.find(i=>i.id===activityFilter)?.label}</Text><MotionPressable accessibilityRole="button" accessibilityLabel="Change request order" onPress={()=>{setReverseActivity(x=>!x);setExpandedActivity(false)}}><Text style={{color:theme.colors.muted,fontSize:11,fontWeight:'700'}}>{reverseActivity?'Reverse order':'Default order'} ›</Text></MotionPressable></View>
        {loading && !inlinePreview?.jobs.length ? (
          <View style={styles.customerActivityEmptyCard}>
            <ActivityIndicator color={theme.colors.teal} />
            <Text style={styles.customerActivityEmptyBody}>Loading your requests…</Text>
          </View>
        ) : shown.length ? (
          <>
            <View>{displayed.map(item=><CustomerActivityTile key={item.id} item={item} onOpen={()=>openRequest(item)}/>)}</View>
            {shown.length>8?<MotionPressable accessibilityRole="button" accessibilityLabel={expandedActivity?'Show fewer requests':'Show all '+shown.length+' requests'} onPress={()=>setExpandedActivity(x=>!x)} style={{alignSelf:'center',paddingHorizontal:17,paddingVertical:12,borderRadius:22,borderWidth:1,borderColor:'#DBDFD8',marginTop:5}}><Text style={{fontSize:12,fontWeight:'800',color:theme.colors.ink}}>{expandedActivity?'Show fewer requests':'Show all '+shown.length+' requests'} {expandedActivity?'⌃':'⌄'}</Text></MotionPressable>:null}
            {view === 'active' ? (
              <MotionPressable style={styles.customerActivityPostButton} onPress={() => navigate('home')} accessibilityRole="button" accessibilityLabel="Post another job">
                <Plus size={19} color="#FFFFFF" strokeWidth={2.3} />
                <Text style={styles.customerActivityPostText}>Post a job</Text>
              </MotionPressable>
            ) : null}
          </>
        ) : (activityQuery.trim()||activityFilter!=='all') ? (
          <View style={styles.customerActivityEmptyCard}><Search size={26} color={theme.colors.teal}/><Text style={styles.customerActivityEmptyTitle}>No matching projects</Text><Text style={styles.customerActivityEmptyBody}>Try another job title, trade or status.</Text></View>
        ) : syncError ? (
          <View style={styles.customerActivityEmptyCard}><Text style={styles.customerActivityEmptyTitle}>Could not confirm requests</Text><Text style={styles.customerActivityEmptyBody}>Reconnect to see your latest booking status.</Text><MotionPressable style={styles.customerActivityPostButton} onPress={retry} accessibilityLabel="Retry latest job status"><Text style={styles.customerActivityPostText}>Retry</Text></MotionPressable></View>
        ) : (
          <>
            <View style={styles.customerActivityEmptyCard}>
              <TradeToolsOrbit customer/>
              <Text style={styles.customerActivityEmptyTitle}>{view === 'active' ? 'No requests yet' : 'No past jobs yet'}</Text>
              <Text style={styles.customerActivityEmptyBody}>{view === 'active'
                ? 'Post a job and nearby pros can respond. Compare your options and choose who suits you.'
                : 'Completed and cancelled requests will appear here.'}</Text>
              {view === 'active' ? (
                <MotionPressable style={styles.customerActivityPostButton} onPress={() => navigate('home')} accessibilityRole="button" accessibilityLabel="Post a job">
                  <Plus size={20} color="#FFFFFF" strokeWidth={2.4} />
                  <Text style={styles.customerActivityPostText}>Post a job</Text>
                </MotionPressable>
              ) : null}
            </View>
            {view === 'active' ? (
              <>
                <Text style={[styles.customerSectionTitle, { marginTop: 26, marginBottom: 11 }]}>What you'll see here</Text>
                {([
                  { Icon: Zap, label: 'Responses from pros', copy: 'See when a professional responds to your job' },
                  { Icon: CalendarDays, label: 'Your bookings', copy: 'Keep track of appointments and updates' },
                  { Icon: CheckCircle2, label: 'Finished jobs', copy: 'Leave feedback when the work is complete' },
                ]).map(({ Icon, label, copy }) => (
                  <View key={label} style={styles.customerActivityExplainRow}>
                    <View style={styles.customerActivityExplainIcon}><Icon size={21} color={theme.colors.teal} strokeWidth={2} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.customerActivityExplainTitle}>{label}</Text>
                      <Text style={styles.customerActivityExplainSub}>{copy}</Text>
                    </View>
                  </View>
                ))}
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </CustomerShell>
  );
}

function RequestDetailScreen({
  viewerId,
  request,
  openStageTool,onOpenTestChat,onOpenConversation,
  navigate,
  openTrade,
  startRelay,
}: {
  viewerId: string;
  request: RequestItem;
  openStageTool:(tool:StageTool)=>void;
  onOpenTestChat?:(id:string)=>void;
  onOpenConversation:(id:string)=>void;
  navigate: (screen: CustomerScreen) => void;
  openTrade: (trade: Trade) => void;
  startRelay: (trade: TradeCategory, issue: string) => void;
}) {
  const testJob=request.testJob;
  const isMarketJob = request.source === 'job'||!!testJob&&testJob.mode!=='urgent';
  const isRoute = isMarketJob && /On My Way|Street Run/i.test(request.urgency);
  const isDemo = request.source === 'demo' || request.id.startsWith('demo-') || /^\d+$/.test(request.id);
  const [loading, setLoading] = useState(!isDemo&&!testJob);
  const [syncError,setSyncError]=useState<'offline'|'unavailable'|null>(null);
  const detailReads=useRef(0);
  const isMounted=useRef(false);
  const confirmedPeer=useRef<string|null>(null);
  const chatFlight=useRef(createSingleFlight());
  const [openingChat,setOpeningChat]=useState(false);
  const [liveStatus, setLiveStatus] = useState(request.status);
  const [details, setDetails] = useState<any>(testJob?{status:inlineStatus(testJob.stage),trade:testJob.trade,issue:request.issue,timing:request.urgency,job_mode:testJob.mode==='route'||testJob.mode==='street_run'?testJob.mode:'normal',estimated_arrival_minutes:18,created_at:new Date().toISOString()}:null);
  const [matchedTrade, setMatchedTrade] = useState<Trade | null>(() => {
    if (testJob || !isDemo || isRoute) return null;
    return (
      trades
        .filter(item => item.role === request.trade && item.available)
        .sort((a, b) => a.eta - b.eta)[0] || null
    );
  });
  const [customerTestTool,setCustomerTestTool]=useState<StageTool|null>(null);
  const [detailTab,setDetailTab]=useState<CustomerDetailTab>('overview');
  useEffect(()=>setDetailTab('overview'),[request.id]);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [nearbySending,setNearbySending]=useState(false);
  const nearbyFlight=useRef(false);


  const buildMatchedTrade = async (row: any, current:()=>boolean) => {
    if (!row?.accepted_tradesperson_id) {
      setMatchedTrade(null);
      return;
    }

    const userId = row.accepted_tradesperson_id;
    const [{ data: profile }, { data: offerRows }] = await withRequestDeadline(()=>Promise.all([
      supabase
        .from('tradesperson_profiles')
        .select(
          'user_id, display_name, primary_trade, avatar_url, public_phone, is_verified, is_insured, rating, review_count, bio'
        )
        .eq('user_id', userId)
        .single(),
      supabase
        .from(isMarketJob ? 'job_offers' : 'urgent_request_offers')
        .select('distance_miles, eta_minutes')
        .eq(isMarketJob ? 'job_id' : 'request_id', request.id)
        .eq('tradesperson_id', userId)
        .limit(1),
    ]),8500,'The tradesperson profile did not respond.');

    if (!current() || !profile || profile.user_id!==userId) return;

    const offer = offerRows?.[0];

    setMatchedTrade({
      id: 'live-' + userId,
      name: profile.display_name || 'Local tradesperson',
      role: (profile.primary_trade || request.trade) as TradeCategory,
      distance: Number(offer?.distance_miles) || 0,
      eta: 0,
      rating: Number(profile.rating) || 0,
      reviews: Number(profile.review_count) || 0,
      image: profile.avatar_url || '',
      accent: C.blue,
      callout: 0,
      available: true,
      verified: Boolean(profile.is_verified),
      insured: Boolean(profile.is_insured),
      response: 0,
      years: 0,
      phone: profile.public_phone || '',
      about: profile.bio || 'Available for your request.',
      services: [isMarketJob ? 'Booked work' : 'Urgent call-out'],
      mapLatitude: undefined,
      mapLongitude: undefined,
    });
  };

  const loadRequest = async () => {
    if (!isMounted.current||isDemo||testJob||!viewerId) return;
    const attempt=++detailReads.current;
    const current=()=>isMounted.current&&detailReads.current===attempt;
    try {
      const query=isMarketJob?supabase.from('jobs')
        .select('id, customer_id, trade, issue, timing, job_mode, status, accepted_tradesperson_id, requested_start, requested_end, appointment_id, estimated_arrival_minutes, eta_updated_at, flexible_deadline, standard_price, created_at, updated_at')
        :supabase.from('urgent_requests')
        .select('id, customer_id, trade, issue, urgency, status, accepted_tradesperson_id, estimated_arrival_minutes, standard_price, created_at, updated_at');
      const {data,error,status}=await withRequestDeadline(()=>query.eq('id',request.id).eq('customer_id',viewerId).maybeSingle(),
        10000,'The job service did not respond.');
      if(!current())return;
      if(error&&status!==401&&status!==403)throw error;
      if(error||!data||data.id!==request.id||data.customer_id!==viewerId){
        confirmedPeer.current=null;setDetails(null);setMatchedTrade(null);setSyncError('unavailable');return;
      }
      confirmedPeer.current=data.accepted_tradesperson_id||null;
      setDetails(data);setSyncError(null);
      setLiveStatus(isMarketJob?marketJobStatusLabel(data.status,data):dispatchStatusLabel(data.status));
      // Keep a confirmed match only while it still belongs to this job snapshot.
      setMatchedTrade(old=>old?.id==='live-'+data.accepted_tradesperson_id?old:null);
      void buildMatchedTrade(data,current).catch(()=>{});
      if(data.status==='completed'){
        void withRequestDeadline(()=>supabase
          .from(isMarketJob?'market_job_reviews':'job_reviews').select('rating, comment')
          .eq(isMarketJob?'job_id':'request_id',request.id).eq('customer_id',viewerId).limit(1),
        8500,'The review service did not respond.').then(({data:reviewRows})=>{
          if(!current())return;
          const existing=reviewRows?.[0];
          if(existing){setReviewRating(Number(existing.rating)||0);setReviewComment(existing.comment||'');setReviewSubmitted(true);}
        }).catch(()=>{});
      }
    }catch{
      if(current())setSyncError('offline');
    }finally{
      if(current())setLoading(false);
    }
  };
  const refreshDetail=useRef(loadRequest);refreshDetail.current=loadRequest;
  useEffect(() => {
    isMounted.current=true;
    if(isDemo||testJob||!viewerId)return()=>{isMounted.current=false;};
    let mounted=true;
    let timer:ReturnType<typeof setTimeout>|undefined;
    const invalidate=()=>{
      if(!mounted||timer)return;
      // Realtime is an invalidation hint, not a source of rendered job records.
      detailReads.current++;
      timer=setTimeout(()=>{timer=undefined;void refreshDetail.current();},220);
    };
    const channel=supabase.channel('request-detail-'+viewerId+'-'+request.id)
      .on('postgres_changes',{
        event:'UPDATE',schema:'public',table:isMarketJob?'jobs':'urgent_requests',filter:'id=eq.'+request.id
      },invalidate)
      .subscribe(state=>{if(state==='SUBSCRIBED')invalidate();});
    const foreground=AppState.addEventListener('change',state=>{if(state==='active')invalidate();});
    void refreshDetail.current();
    return()=>{
      mounted=false;isMounted.current=false;detailReads.current++;
      if(timer)clearTimeout(timer);
      foreground.remove();void supabase.removeChannel(channel);
    };
  },[request.id,viewerId,isMarketJob,isDemo,!!testJob]);

  const cancelRequest = async () => {
    if (isDemo) {
      setLiveStatus('Cancelled');
      return;
    }

    const { error } = await supabase
      .from(isMarketJob ? 'jobs' : 'urgent_requests')
      .update({ status: 'cancelled', updated_at: new Date().toISOString() })
      .eq('id', request.id);

    if (error) {
      Alert.alert('Could not cancel request', error.message);
      return;
    }

    if(!isMounted.current)return;
    detailReads.current++;
    void refreshDetail.current();
  };

  const messageTrade = async () => {
    const peer=confirmedPeer.current;
    if(isDemo||testJob||!viewerId||!peer||matchedTrade?.id!=='live-'+peer)return;
    const release=chatFlight.current.start();
    if(!release)return;
    const current=()=>isMounted.current&&confirmedPeer.current===peer;
    const pair=(row:any)=>row?.id&&row.customer_id===viewerId&&row.tradesperson_id===peer?String(row.id):null;
    const lookup=async()=>{
      const result=await withRequestDeadline(()=>supabase.from('conversations').select('id,customer_id,tradesperson_id')
       .eq('customer_id',viewerId).eq('tradesperson_id',peer).order('updated_at',{ascending:false}).limit(1).maybeSingle(),
       8000,'Inbox did not respond.');
      if(result.error||result.data&&!pair(result.data))throw new Error('Conversation lookup could not be confirmed.');
      return pair(result.data);
    };
    setOpeningChat(true);
    try{
      const session=await withRequestDeadline(()=>supabase.auth.getUser(),8000,'Could not verify this account.');
      if(!current())return;
      if(session.error||session.data?.user?.id!==viewerId)throw new Error('Account changed.');
      let id=await lookup();
      if(!current())return;
      if(!id){
        try{
          const saved=await withRequestDeadline(()=>supabase.from('conversations')
           .insert({customer_id:viewerId,tradesperson_id:peer}).select('id,customer_id,tradesperson_id').maybeSingle(),
           8000,'Conversation creation was not confirmed.');
          if(!saved.error)id=pair(saved.data);
        }catch{ /* A parallel create or a lost acknowledgement may already have saved the thread. */ }
        if(!id&&current())id=await lookup();
      }
      if(current()){
        if(!id)throw new Error('Conversation was not found.');
        onOpenConversation(id);
      }
    }catch{
      if(current())Alert.alert('Could not open chat','Check your connection and try again from the job.');
    }finally{release();if(isMounted.current)setOpeningChat(false);}
  };

  const submitReview = async () => {
    if (isDemo || !details?.accepted_tradesperson_id || reviewSubmitted || details.status!=='completed') return;

    if (!reviewRating) {
      Alert.alert('Choose a rating', 'Tap a star before submitting your review.');
      return;
    }

    setReviewBusy(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setReviewBusy(false);
      return;
    }

    const reviewPayload = {
      [isMarketJob ? 'job_id' : 'request_id']: request.id,
      customer_id: user.id,
      tradesperson_id: details.accepted_tradesperson_id,
      rating: reviewRating,
      comment: reviewComment.trim() || null,
    };
    const { error } = await supabase.from(isMarketJob ? 'market_job_reviews' : 'job_reviews')
      .insert(reviewPayload);

    if (error) {
      setReviewBusy(false);
      if(error.code==='23505'){
        setReviewSubmitted(true);
        Alert.alert('Already reviewed','This completed job has already received a review.');
      }else Alert.alert('Could not submit review', error.message);
      return;
    }

    const { data: ratingRow } = await supabase
      .from('tradesperson_profiles')
      .select('rating, review_count')
      .eq('user_id', details.accepted_tradesperson_id)
      .single();

    if (ratingRow) {
      setMatchedTrade(previous =>
        previous
          ? {
              ...previous,
              rating: Number(ratingRow.rating) || reviewRating,
              reviews: Number(ratingRow.review_count) || 1,
            }
          : previous
      );
    }

    setReviewSubmitted(true);
    setReviewBusy(false);
  };

  const sendNearby=async()=>{
    if(nearbyFlight.current)return;
    nearbyFlight.current=true;setNearbySending(true);
    try{
      const {data,error}=await supabase.rpc('tradarr_send_nearby_flexible',{p_job:request.id});
      if(error||!data?.id)throw error||new Error('Could not send request.');
      const count=Number(data.candidate_count)||0;
      await loadRequest();
      Alert.alert(count?'Request sent':'No nearby matches yet',count?'Sent to '+count+' nearby tradesperson'+(count===1?'':'s')+'. They can now review your request. Timing and pricing must still be agreed.':'Your original journey request remains open. You can try again or wait for a matching journey.');
    }catch(e:any){Alert.alert('Could not send request',e?.message||'Please try again.');}
    finally{nearbyFlight.current=false;if(isMounted.current)setNearbySending(false);}
  };
  const bookingWindow=appointmentWindow(details||{});
  const displayIssue = details?.issue || request.issue;
  const displayUrgency = (isMarketJob ? details?.timing : details?.urgency) || request.urgency;
  const rawStatus = liveStatus==='Cancelled'?'cancelled':details?.status || (isDemo ? 'matched' : isMarketJob ? 'posted' : 'searching');
  const stage=testJob?testJob.stage as import('./lib/jobStageTools').JobStage:liveStage(rawStatus);
  const canCancel = !testJob&&(isMarketJob
    ? ['posted', 'offered'].includes(rawStatus)
    : !['completed', 'cancelled', 'expired'].includes(rawStatus));
  return (
    <CustomerShell current="requests" navigate={navigate}>
      <ScrollView contentContainerStyle={[styles.requestDetailPage, styles.customerRequestDetailLayout,{paddingHorizontal:14,paddingTop:5}]} showsVerticalScrollIndicator={false}>
        <View style={styles.requestDetailHeader}>
          <MotionPressable style={styles.dispatchBackButton} onPress={() => navigate('requests')} accessibilityRole="button" accessibilityLabel="Back to Activity">
            <ArrowLeft size={22} color={theme.colors.ink} strokeWidth={2} />
          </MotionPressable>
          <View style={{flex:1,marginLeft:10}}><Text style={{fontSize:10,fontWeight:'800',color:theme.colors.muted,letterSpacing:1}}>ACTIVITY / REQUEST</Text><Text style={{fontSize:20,fontWeight:'900',color:theme.colors.ink}}>Job details</Text></View>
          <GuideButton role="customer" topic="job"/>
        </View>

        {syncError ? (
          <View style={[styles.requestDetailLoading,{padding:14,gap:9}]}>
            <Text accessibilityRole="alert" style={styles.requestDetailSectionTitle}>{syncError==='unavailable'?'Request unavailable':details?'Showing last loaded details':'Could not load your request'}</Text>
            <Text style={styles.messagesMuted}>{syncError==='unavailable'?'This request is no longer available to this account.':'Check your connection for the latest job status.'}</Text>
            <MotionPressable accessibilityRole="button" onPress={()=>void loadRequest()} style={[styles.requestDetailCancel,{padding:12,minHeight:48}]}>
              <Text style={styles.requestDetailCancelText}>Retry request</Text>
            </MotionPressable>
          </View>
        ) : null}
        {loading ? (
          <View style={styles.requestDetailLoading}>
            <ActivityIndicator color={C.blue} size="large" />
            <Text style={styles.messagesMuted}>Loading your request…</Text>
          </View>
        ) : isDemo||testJob||details ? (
          <>
            {isMarketJob&&details&&(budgetRangeFromIssue(details.issue)||details.standard_price!=null)&&<View style={{padding:14,borderRadius:16,backgroundColor:'#E7F2EC',gap:5}}><Text style={{color:theme.colors.teal,fontWeight:'800'}}>Customer budget · not agreed</Text><Text style={{color:theme.colors.ink,fontSize:16,fontWeight:'900'}}>{customerBudgetLabel(budgetRangeFromIssue(details.issue),details.standard_price)}</Text></View>}
            {!isDemo&&!testJob&&details&&<JobPriceProposals key={request.id} jobId={request.id} source={isMarketJob?'job':'urgent'} budget={isMarketJob?details.standard_price:null} budgetRange={isMarketJob?budgetRangeFromIssue(details.issue):null} canRespond/>}
            <CustomerRequestOverview viewerId={viewerId} id={request.id} title={displayIssue} trade={details?.trade||request.trade} timing={displayUrgency} status={liveStatus} rawStatus={rawStatus} details={details} test={testJob} demo={isDemo} market={isMarketJob}
              onTool={tool=>testJob?setCustomerTestTool(tool):openStageTool(tool)}
              onChat={testJob?()=>onOpenTestChat?.(testJob.id):matchedTrade&&!isDemo?()=>void messageTrade():undefined} chatBusy={openingChat} onAssurance={()=>navigate('assurance')} tab={detailTab} onTab={setDetailTab}/>
            {!isDemo&&!testJob&&!syncError&&isMarketJob&&details?.status==='posted'&&['route','street_run'].includes(details.job_mode)&&!details.accepted_tradesperson_id&&Date.parse(details.flexible_deadline)>Date.now()&&<View style={{backgroundColor:'#FFF4EE',borderRadius:19,padding:14,gap:9,borderWidth:1,borderColor:'#EECFC0'}}>
              <Text style={{fontSize:16,fontWeight:'900',color:theme.colors.ink}}>Want to reach more tradespeople?</Text>
              <Text style={{fontSize:13,lineHeight:19,color:theme.colors.muted}}>No journey invitation yet. Send this as a normal flexible request to nearby tradespeople instead. Journey discounts are not included; you can agree a price and visit directly.</Text>
              <MotionPressable accessibilityRole="button" disabled={nearbySending} onPress={()=>Alert.alert('Send to nearby tradespeople?','Your request will become a standard flexible job if a match is found, without a route-saving guarantee.',[{text:'Keep journey request',style:'cancel'},{text:'Send request',onPress:()=>void sendNearby()}])} style={{minHeight:44,borderRadius:22,backgroundColor:theme.colors.darkTeal,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8,paddingHorizontal:10}}>{nearbySending?<ActivityIndicator color="white"/>:<><Text style={{color:'white',fontSize:13,fontWeight:'800'}}>Send to nearby tradespeople</Text><ArrowRight size={17} color="white"/></>}</MotionPressable>
            </View>}
            {detailTab==='visit'?<>
            {isMarketJob&&details&&((bookingWindow.confirmed&&!['cancelled','completed','expired'].includes(rawStatus))||
              (!bookingWindow.confirmed&&details.accepted_tradesperson_id&&['accepted','en_route'].includes(rawStatus))) ? (
              <BookingReschedulePanel viewerId={viewerId} jobId={request.id}
                currentStart={bookingWindow.confirmed?bookingWindow.requested:null}
                currentEnd={bookingWindow.confirmed?bookingWindow.end:null}
                onUpdated={()=>{void loadRequest()}} />
            ) : null}
            {!isDemo&&isMarketJob&&details?.job_mode==='normal'&&['Flexible','Scheduled'].includes(details?.timing)&&['posted','offered'].includes(rawStatus)&&<CustomerOpportunity jobId={request.id} onChanged={()=>void loadRequest()}/>}
            {testJob&&details&&stage&&<JobStageActions role="customer" stage={stage} demo actions={Object.fromEntries(stageActions('customer',stage).filter(action=>['appointment','route','scope'].includes(action.key)).map(action=>[action.key,()=>setCustomerTestTool(action.key)]))}/>}
            </>:null}
            {detailTab==='overview'&&testJob&&details&&stage&&<JobStageActions role="customer" stage={stage} demo actions={Object.fromEntries(stageActions('customer',stage).filter(action=>['request','offers'].includes(action.key)).map(action=>[action.key,()=>setCustomerTestTool(action.key)]))}/>}
            {detailTab==='visit'?<>
                        {isDemo && !isRoute && !testJob ? (
              <View style={styles.requestDemoNotice}>
                <AppIcon icon={{ ios: 'flask.fill', android: 'science' }} size={17} color={C.blue} />
                <Text style={styles.requestDemoNoticeText}>
                  This is a demo request because there were no real available tradesperson accounts when you sent it.
                </Text>
              </View>
            ) : null}

            {matchedTrade ? (
              <>
                <Text style={styles.requestDetailSectionTitle}>
                  {liveStatus === 'Completed' ? 'Tradesperson' : 'Matched tradesperson'}
                </Text>

                <View style={styles.requestDetailTradeCard}>
                  {matchedTrade.image ? <Image source={{ uri: matchedTrade.image }} style={styles.requestDetailAvatar} /> :
                    <View style={[styles.requestDetailAvatar, { backgroundColor: theme.colors.tealTint, justifyContent: 'center', alignItems: 'center' }]}>
                      <Text style={{ color: theme.colors.teal, fontSize: 18, fontWeight: '800' }}>{matchedTrade.name.charAt(0).toUpperCase()}</Text>
                    </View>}
                  <View style={{ flex: 1 }}>
                    <View style={styles.dispatchNameRow}>
                      <Text style={styles.requestDetailName}>{matchedTrade.name}</Text>
                      {matchedTrade.verified ? (
                        <AppIcon icon={{ ios: 'checkmark.seal.fill', android: 'verified' }} size={17} color={C.blue} />
                      ) : null}
                    </View>
                    <Text style={styles.requestDetailRole}>{matchedTrade.role}</Text>
                    <Text style={styles.requestDetailMeta}>
                      {matchedTrade.reviews > 0 ? '★ ' + matchedTrade.rating.toFixed(1) + ' · ' : ''}
                      {matchedTrade.distance > 0 ? matchedTrade.distance.toFixed(1) + ' mi · ' : ''}
                      {matchedTrade.eta > 0 ? '~' + matchedTrade.eta + ' min estimated arrival' : 'Timing not confirmed'}
                    </Text>
                  </View>
                </View>

                <View style={styles.requestDetailActions}>
                  <MotionPressable
                    style={styles.requestDetailSecondary}
                    onPress={() => {
                      if (isDemo) {
                        Alert.alert('Demo request', 'Calling is disabled for fake test profiles.');
                        return;
                      }
                      if (matchedTrade.phone) Linking.openURL('tel:' + matchedTrade.phone);
                    }}
                  >
                    <AppIcon icon={{ ios: 'phone.fill', android: 'call' }} size={18} color={C.navy2} />
                    <Text style={styles.requestDetailSecondaryText}>Call</Text>
                  </MotionPressable>

                  <MotionPressable style={styles.requestDetailSecondary} onPress={messageTrade} accessibilityRole="button" disabled={openingChat} accessibilityState={{disabled:openingChat,busy:openingChat}}>
                    <AppIcon icon={{ ios: 'message.fill', android: 'chat_bubble' }} size={18} color={C.navy2} />
                    <Text style={styles.requestDetailSecondaryText}>{openingChat?'Opening chat…':'Message'}</Text>
                  </MotionPressable>

                  <MotionPressable style={styles.requestDetailPrimary} onPress={() => openTrade(matchedTrade)}>
                    <Text style={styles.requestDetailPrimaryText}>Profile</Text>
                  </MotionPressable>
                </View>
              </>
            ) : testJob ? null : (
              <View style={styles.requestDetailSearchingCard}>
                <UserRound size={22} color={theme.colors.teal}/>
                <View style={{ flex: 1 }}>
                  <Text style={styles.requestDetailSearchingTitle}>
                    {liveStatus === 'Cancelled'
                      ? 'Request cancelled'
                      : isMarketJob
                        ? isRoute ? 'Flexible job awaiting a match' : 'Booking awaiting response'
                        : 'Still searching'}
                  </Text>
                  <Text style={styles.requestDetailSearchingText}>
                    {liveStatus === 'Cancelled'
                      ? 'This request is no longer being sent to tradespeople.'
                      : isMarketJob
                        ? isRoute
                          ? 'Real nearby tradespeople have been offered this flexible job. Once one accepts, their profile and status will appear here.'
                          : 'Your selected tradesperson has been sent this booking request.'
                        : 'Tradar is waiting for one of the nearby available tradespeople to accept.'}
                  </Text>
                </View>
              </View>
            )}

            </>:null}
            {detailTab==='more'?<>
            {testJob&&details&&stage&&<JobStageActions role="customer" stage={stage} demo actions={Object.fromEntries(stageActions('customer',stage).filter(action=>action.key==='review').map(action=>[action.key,()=>setCustomerTestTool(action.key)]))}/>}
            {liveStatus === 'Completed' && !isDemo && matchedTrade ? (
              <View style={styles.reviewCard}>
                <View style={styles.reviewHeaderRow}>
                  <View style={styles.reviewIcon}>
                    <AppIcon icon={{ ios: 'star.fill', android: 'star' }} size={19} color={C.gold} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.reviewEyebrow}>JOB COMPLETE</Text>
                    <Text style={styles.reviewTitle}>
                      {reviewSubmitted ? 'Thanks for your review' : 'How did it go?'}
                    </Text>
                  </View>
                </View>

                {reviewSubmitted ? (
                  <View style={styles.reviewSubmittedRow}>
                    <Text style={styles.reviewSubmittedStars}>{'★'.repeat(reviewRating)}</Text>
                    <Text style={styles.reviewSubmittedText}>Your rating is now part of this tradesperson's live profile.</Text>
                  </View>
                ) : (
                  <>
                    <Text style={styles.reviewText}>Rate {matchedTrade.name}. Reviews require a completed genuine Tradar job, and each job can only be reviewed once.</Text>
                    <View style={styles.reviewStars}>
                      {[1, 2, 3, 4, 5].map(value => (
                        <MotionPressable
                          key={value}
                          style={styles.reviewStarButton}
                          onPress={() => setReviewRating(value)}
                        >
                          <Text style={[styles.reviewStar, value <= reviewRating && styles.reviewStarActive]}>★</Text>
                        </MotionPressable>
                      ))}
                    </View>
                    <TextInput
                      value={reviewComment}
                      onChangeText={setReviewComment}
                      style={styles.reviewInput}
                      placeholder="Anything useful for future customers? (optional)"
                      placeholderTextColor="#8E918A"
                      multiline
                      maxLength={500}
                    />
                    <MotionPressable
                      style={[styles.reviewSubmit, (!reviewRating || reviewBusy) && { opacity: 0.45 }]}
                      onPress={submitReview}
                      disabled={!reviewRating || reviewBusy}
                    >
                      {reviewBusy ? <ActivityIndicator color={C.navy} /> : <Text style={styles.reviewSubmitText}>Submit review</Text>}
                    </MotionPressable>
                  </>
                )}
              </View>
            ) : null}

            {liveStatus === 'Completed' ? (
              <View style={styles.relayCard}>
                <View style={styles.relayHeader}>
                  <View style={styles.relayIcon}>
                    <AppIcon icon={{ ios: 'arrow.triangle.branch', android: 'alt_route' }} size={19} color={C.orange} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.relayEyebrow}>TRADAR RELAY</Text>
                    <Text style={styles.relayTitle}>Does the problem need another trade?</Text>
                  </View>
                </View>
                <Text style={styles.relayText}>
                  Pass the job context on instead of starting again. Your issue and previous trade stay attached to the next step.
                </Text>
                <View style={styles.relayOptions}>
                  {(
                    request.trade === 'Plumber'
                      ? (['Builder', 'Electrician', 'Carpenter'] as TradeCategory[])
                      : request.trade === 'Heating'
                        ? (['Electrician', 'Plumber', 'Builder'] as TradeCategory[])
                        : (['Plumber', 'Electrician', 'Builder'] as TradeCategory[])
                  ).map(nextTrade => (
                    <MotionPressable
                      key={nextTrade}
                      style={styles.relayOption}
                      onPress={() => testJob?Alert.alert('Test job','No real follow-on request will be created.'):startRelay(nextTrade, 'Follow-on work after ' + request.trade + ': ' + request.issue)}
                    >
                      <Text style={styles.relayOptionText}>{nextTrade}</Text>
                      <AppIcon icon={{ ios: 'arrow.right', android: 'arrow_forward' }} size={13} color={C.orange} />
                    </MotionPressable>
                  ))}
                </View>
              </View>
            ) : null}

            {canCancel && liveStatus !== 'Cancelled' ? (
              <MotionPressable style={styles.requestDetailCancel} onPress={()=>Alert.alert('Cancel this request?','This will close your request.',['cancelled','expired'].includes(rawStatus)?[{text:'OK'}]:[{text:'Keep request',style:'cancel'},{text:'Cancel request',style:'destructive',onPress:()=>void cancelRequest()}])}>
                <Text style={styles.requestDetailCancelText}>Cancel request</Text>
              </MotionPressable>
            ) : null}
            </>:null}
          </>
        ) : null}
      </ScrollView>
      <Modal visible={!!customerTestTool&&!!testJob} animationType="slide" presentationStyle="fullScreen" onRequestClose={()=>setCustomerTestTool(null)}><ModalSafeArea style={{flex:1}}>{testJob&&customerTestTool?<TestJobToolPanel key={customerTestTool} job={testJob} tool={customerTestTool} role="customer" onClose={()=>setCustomerTestTool(null)}/>:null}</ModalSafeArea></Modal>
    </CustomerShell>
  );
}

function MessagesScreen({navigate,userId,initialConversationId,openActivity,onNativeIntentConsumed,onOpenSandbox,inlinePreview,onNotificationOpen,onOpenLinkedJob}:{
 inlinePreview?:InlinePreview;
 navigate:(screen:CustomerScreen)=>void;userId:string;
 initialConversationId?:string|null;openActivity?:boolean;
 onNativeIntentConsumed?:()=>void;onOpenSandbox?:()=>void;onNotificationOpen?:(id:string)=>void;onOpenLinkedJob?:(id:string)=>void;
}){
 const [resetRequest,setResetRequest]=useState(0);
 const [threadOpen,setThreadOpen]=useState(false);
 return <CustomerShell current="messages" navigate={navigate} hideNavigation={threadOpen} swipeActions={threadOpen?{}:undefined} onTabReselect={()=>setResetRequest(n=>n+1)}>
   <TradarrInboxScreen role="customer" onThreadChange={setThreadOpen} resetRequest={resetRequest} onOpenSandbox={onOpenSandbox} inlinePreview={inlinePreview} onOpenLinkedJob={onOpenLinkedJob}
    initialConversationId={initialConversationId}
    openActivity={openActivity}
    onNativeIntentConsumed={onNativeIntentConsumed}
    onOpenOther={notice=>{
      if(notice.title!=='Open job'&&onNotificationOpen){onNotificationOpen(notice.id);return;}
      const target=resolveNotificationTarget('customer',notice.kind,notice.data);
      if(!target.activity)navigate(target.screen as CustomerScreen);
    }}/>
 </CustomerShell>;
}

function CustomerProfileScreen({
  initialPanel=null,
  navigate,
  openTrade,
  switchToTrade,
  signOut,
  accountType,
  staffAccess,
}: {
  navigate: (screen: CustomerScreen) => void;
  openTrade: (trade: Trade) => void;
  switchToTrade: () => void;
  signOut: () => void;
  accountType: 'customer' | 'tradesperson';
  staffAccess:boolean;
  initialPanel?:'saved'|'address'|null;
}) {
  const [profile, setProfile] = useState(customerProfileValues);
  const [draft, setDraft] = useState(customerProfileValues);
  const [editMode, setEditMode] = useState<CustomerProfileEditor | 'saved' | 'help' | null>(initialPanel);
  const [saving, setSaving] = useState(false);
  const profileOwner = useRef<string | null>(null);
  const profileReadInFlight = useRef(false);
  const profileSaveInFlight = useRef(false);
  const [profileLoaded,setProfileLoaded]=useState(false);
  const [profileLoadError,setProfileLoadError]=useState(false);
  const [accountEmail, setAccountEmail] = useState('');
  const [savedTrades, setSavedTrades] = useState<Trade[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [savedError, setSavedError] = useState('');
  const [supportCategory, setSupportCategory] = useState<'account' | 'booking' | 'safety' | 'technical' | 'other'>('technical');
  const [supportSubject, setSupportSubject] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [sendingSupport, setSendingSupport] = useState(false);

  const submitSupport = async () => {
    if (sendingSupport) return;
    const subject = supportSubject.trim();
    const message = supportMessage.trim();
    if (subject.length < 4 || message.length < 10) {
      Alert.alert('More detail needed', 'Add a short subject and at least 10 characters about the problem.');
      return;
    }
    setSendingSupport(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Please sign in again.');
      const { error } = await supabase.from('support_requests').insert({
        submitted_by: user.id,
        category: supportCategory,
        subject,
        message,
      });
      if (error) throw error;
      setSupportSubject('');
      setSupportMessage('');
      setEditMode(null);
      Alert.alert('Support request recorded', 'Your request has been saved. This early-access support queue is not monitored continuously, so do not use it for emergencies.');
    } catch (error: any) {
      Alert.alert('Could not send request', error?.message || 'Please try again.');
    } finally {
      setSendingSupport(false);
    }
  };

  const loadSavedTrades = async () => {
    setLoadingSaved(true);
    setSavedError('');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Sign in to view saved tradespeople.');
      const { data: saves, error: savesError } = await supabase
        .from('saved_tradespeople')
        .select('tradesperson_id')
        .eq('customer_id', user.id)
        .order('created_at', { ascending: false });
      if (savesError) throw savesError;
      const ids = (saves || []).map(row => row.tradesperson_id as string);
      if (!ids.length) {
        setSavedTrades([]);
        return;
      }
      const [{ data: profiles, error: profilesError }, { data: availability }] = await Promise.all([
        supabase.from('tradesperson_profiles')
          .select('user_id, display_name, primary_trade, avatar_url, rating, review_count, is_verified, is_insured, public_phone, bio')
          .in('user_id', ids),
        supabase.from('trade_availability')
          .select('user_id, is_available, available_until')
          .in('user_id', ids),
      ]);
      if (profilesError) throw profilesError;
      const profileById = new Map((profiles || []).map(profile => [profile.user_id, profile]));
      const availableById = new Map((availability || []).map(item => [item.user_id, item]));
      const items: Trade[] = ids.flatMap(id => {
        const prof = profileById.get(id);
        if (!prof || !customerCategoryOrder.includes(prof.primary_trade as TradeCategory)) return [];
        const role = prof.primary_trade as TradeCategory;
        const availability = availableById.get(id);
        const active = Boolean(availability?.is_available &&
          (!availability.available_until || new Date(availability.available_until).getTime() > Date.now()));
        return [{
          id: 'live-' + id,
          name: prof.display_name || 'Local tradesperson',
          role,
          distance: -1,
          eta: 0,
          rating: Number(prof.rating) || 0,
          reviews: Number(prof.review_count) || 0,
          image: prof.avatar_url || '',
          accent: C.orange,
          callout: 0,
          available: active,
          verified: Boolean(prof.is_verified),
          insured: Boolean(prof.is_insured),
          response: 0,
          years: 0,
          phone: prof.public_phone || '',
          about: prof.bio || 'Tradar tradesperson profile.',
          services: serviceCatalog[role].slice(0, 5),
        }];
      });
      setSavedTrades(items);
    } catch (error: any) {
      setSavedError(error?.message || 'Could not load saved tradespeople.');
    } finally {
      setLoadingSaved(false);
    }
  };

  const showSavedTrades = () => {
    setEditMode('saved');
    loadSavedTrades();
  };

  const removeSavedTrade = async (tradeId: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from('saved_tradespeople').delete()
      .eq('customer_id', user.id)
      .eq('tradesperson_id', tradeId.replace('live-', ''));
    if (error) {
      Alert.alert('Could not remove', error.message);
      return;
    }
    setSavedTrades(current => current.filter(item => item.id !== tradeId));
  };

  const openProfileEditor = (editor: CustomerProfileEditor) => {
    if (profileSaveInFlight.current) return;
    setDraft(profile);
    setEditMode(editor);
  };

  const closeProfileEditor = () => {
    if (!profileSaveInFlight.current && !sendingSupport) setEditMode(null);
  };

  const loadProfile = async () => {
    if (profileReadInFlight.current || profileSaveInFlight.current) return;
    profileReadInFlight.current = true;
    try {
      const {data:{user},error:authError} = await supabase.auth.getUser();
      if (authError || !user) throw new Error('Sign in to load account details.');
      const {data,error} = await supabase.from('profiles').select(CUSTOMER_PROFILE_FIELDS).eq('id',user.id).single();
      if (error || data?.id !== user.id) throw new Error('Could not load account details.');
      const values = customerProfileValues(data);
      profileOwner.current = user.id;
      setAccountEmail(user.email || '');
      setProfile(values);
      setDraft(values);
      setProfileLoaded(true);
      setProfileLoadError(false);
    } catch {
      profileOwner.current = null;
      setProfileLoaded(false);
      setProfileLoadError(true);
    } finally {
      profileReadInFlight.current = false;
    }
  };

  useEffect(() => {
    void loadProfile();
    if(initialPanel==='saved')void loadSavedTrades();
  }, []);

  const saveProfile = async () => {
    if (profileSaveInFlight.current || profileReadInFlight.current) return;
    if (editMode !== 'details' && editMode !== 'address' && editMode !== 'notifications') return;
    const owner = profileOwner.current;
    if (!profileLoaded || !owner) {
      Alert.alert('Account details not loaded','Wait for your account details to load, or reopen your account and try again.');
      return;
    }
    const changes = customerProfileChanges(editMode,profile,draft);
    if (!Object.keys(changes).length) {
      setEditMode(null);
      return;
    }
    profileSaveInFlight.current = true;
    setSaving(true);
    try {
      const {data:{user},error:authError} = await supabase.auth.getUser();
      if (authError || user?.id !== owner) {
        Alert.alert('Sign in again','No changes were saved to your account.');
        return;
      }
      const {data,error} = await supabase.from('profiles')
        .update({...changes,updated_at:new Date().toISOString()})
        .eq('id',owner).select(CUSTOMER_PROFILE_FIELDS).single();
      if(error&&/TRADARR_PHONE_IN_USE/.test(error.message||''))throw new Error('TRADARR_PHONE_IN_USE');
      if (error || data?.id !== owner) throw new Error('Save not confirmed.');
      setProfile(customerProfileValues(data));
      setEditMode(null);
    } catch (error) {
      if(error instanceof Error&&error.message==='TRADARR_PHONE_IN_USE')Alert.alert('Number already in use','Use a different number or sign in to your existing account.');
      else Alert.alert('Could not confirm the save','Your edits are still here. Try saving again.');
    } finally {
      profileSaveInFlight.current = false;
      setSaving(false);
    }
  };

  const saveDisabled = saving || sendingSupport || (!profileLoaded && editMode !== 'saved' && editMode !== 'help');
  const fullName = [profile.first_name, profile.last_name].filter(Boolean).join(' ') || 'Your account';
  const initial = (profile.first_name || profile.last_name || 'T').charAt(0).toUpperCase();

  return (
    <CustomerShell current="customerProfile" navigate={navigate} onTabReselect={closeProfileEditor}>
      <ScrollView style={styles.customerAccountScreen} contentContainerStyle={styles.customerAccountContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.premiumEyebrow}>Your personal space</Text>
        <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}><Text style={styles.customerAccountTitle}>Account</Text><GuideButton role="customer" topic="all"/></View>
        <View style={styles.customerAccountHero}>
          <View style={styles.customerAccountAvatar}><Text style={styles.customerAccountInitial}>{initial}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.customerAccountName}>{fullName}</Text>
            <Text style={styles.customerAccountMeta}>{accountType === 'tradesperson' ? 'Tradesperson & customer' : 'Customer account'}</Text>
          </View>
          <MotionPressable style={styles.customerAccountHeroEdit} onPress={() => openProfileEditor('details')}
            accessibilityRole="button" accessibilityLabel="Edit personal details">
            <Pencil size={19} strokeWidth={2} color="#FFFFFF" />
          </MotionPressable>
        </View>

        {profileLoadError?<MotionPressable style={styles.customerAccountProSwitch} onPress={loadProfile} accessibilityLabel="Retry loading account"><RotateCw size={20} color={theme.colors.teal}/><Text style={{flex:1,color:theme.colors.ink}}>Could not load account details. Tap to retry.</Text></MotionPressable>:null}
        {(accountType === 'tradesperson'||staffAccess) ? (
          <MotionPressable style={styles.customerAccountProSwitch} onPress={switchToTrade}
            accessibilityRole="button" accessibilityLabel="Switch to tradesperson view">
            <BriefcaseBusiness size={21} strokeWidth={2} color={theme.colors.teal} />
            <View style={{ flex: 1 }}>
              <Text style={styles.customerAccountRowText}>
                {accountType==='tradesperson'?'Open tradesperson view':'Test tradesperson view'}
              </Text>
              <Text style={styles.customerAccountRowDetail}>
                {accountType==='tradesperson'?'Manage jobs and availability':'Complete your business profile to activate trade features'}
              </Text>
            </View>
            <ChevronRight size={20} color={theme.colors.teal} />
          </MotionPressable>
        ) : null}
        <View style={styles.customerAccountQuickRow}>
          {([{title:'My home',Icon:HomeIcon,onPress:()=>navigate('myHome')},{title:'Saved pros',Icon:Heart,onPress:showSavedTrades},{title:'Invoices',Icon:FileText,onPress:()=>navigate('customerInvoices')}] as const).map(({title,Icon,onPress})=><MotionPressable key={title} style={styles.customerAccountQuickItem} onPress={onPress} accessibilityLabel={title}>
           <View style={styles.tradeToolsShortcutGlyph}><Icon size={21} color={theme.colors.teal}/></View><Text style={styles.tradeToolsShortcutLabel}>{title}</Text></MotionPressable>)}
        </View>
        <Text style={styles.customerAccountSectionLabel}>Personal details</Text>
        <View style={styles.customerAccountGroup}>
          <MotionPressable style={styles.customerAccountRow} onPress={() => openProfileEditor('details')}
            accessibilityRole="button" accessibilityLabel="Edit personal details">
            <View style={styles.customerAccountRowIcon}><UserRound size={20} strokeWidth={2} color={theme.colors.teal} /></View>
            <View style={{flex:1,minWidth:0}}><Text style={styles.customerAccountRowText}>Personal details</Text><Text style={styles.customerAccountRowDetail}>{profileLoaded&&profile.first_name&&profile.last_name&&profile.phone?'Name and contact details saved':'Manage name and contact details'}</Text></View>
            <ChevronRight size={20} color={theme.colors.muted} strokeWidth={2} />
          </MotionPressable>
          <MotionPressable style={styles.customerAccountRow} onPress={() => openProfileEditor('address')}
            accessibilityRole="button" accessibilityLabel="Edit your saved address">
            <View style={styles.customerAccountRowIcon}><MapPin size={20} strokeWidth={2} color={theme.colors.teal} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.customerAccountRowText}>Saved address</Text>
              {profile.default_address ? <Text numberOfLines={1} style={styles.customerAccountRowDetail}>{profile.default_address}</Text> : null}
            </View>
            <ChevronRight size={20} color={theme.colors.muted} strokeWidth={2} />
          </MotionPressable>
        </View>
        <Text style={styles.customerAccountSectionLabel}>Your activity</Text>
        <View style={styles.customerAccountGroup}>
          <MotionPressable style={styles.customerAccountRow} onPress={() => navigate('myHome')}
            accessibilityRole="button" accessibilityLabel="Open My Home records">
            <View style={styles.customerAccountRowIcon}><HomeIcon size={20} strokeWidth={2} color={theme.colors.teal}/></View>
            <View style={{flex:1,minWidth:0}}><Text style={styles.customerAccountRowText}>My Home & maintenance</Text></View>
            <ChevronRight size={20} color={theme.colors.muted}/>
          </MotionPressable>
          <MotionPressable style={styles.customerAccountRow} onPress={() => navigate('customerQuotes')}
            accessibilityRole="button" accessibilityLabel="Open Quote Centre">
            <View style={styles.customerAccountRowIcon}><FileText size={20} strokeWidth={2} color={theme.colors.teal}/></View>
            <View style={{flex:1,minWidth:0}}><Text style={styles.customerAccountRowText}>Quotes & approvals</Text></View>
            <ChevronRight size={20} color={theme.colors.muted}/>
          </MotionPressable>
          <MotionPressable style={styles.customerAccountRow} onPress={showSavedTrades}
            accessibilityRole="button" accessibilityLabel="View saved tradespeople">
            <View style={styles.customerAccountRowIcon}><Heart size={20} strokeWidth={2} color={theme.colors.teal} /></View>
            <View style={{flex:1,minWidth:0}}><Text style={styles.customerAccountRowText}>Saved tradespeople</Text></View>
            <ChevronRight size={20} color={theme.colors.muted} strokeWidth={2} />
          </MotionPressable>
        </View>

        <Text style={styles.customerAccountSectionLabel}>Settings & privacy</Text>
        <View style={styles.customerAccountGroup}>
          <MotionPressable style={styles.customerAccountRow} onPress={() => openProfileEditor('notifications')}
            accessibilityRole="button" accessibilityLabel="Manage notifications">
            <View style={styles.customerAccountRowIcon}><Bell size={20} strokeWidth={2} color={theme.colors.teal} /></View>
            <View style={{flex:1,minWidth:0}}><Text style={styles.customerAccountRowText}>Notifications</Text></View>
            <Text style={styles.customerAccountRowStatus}>{profile.notifications_enabled ? 'On' : 'Off'}</Text>
            <ChevronRight size={20} color={theme.colors.muted} strokeWidth={2} />
          </MotionPressable>
          <MotionPressable style={styles.customerAccountRow} onPress={() => navigate('customerSafety')}
            accessibilityRole="button" accessibilityLabel="Privacy and security information">
            <View style={styles.customerAccountRowIcon}><LockKeyhole size={20} strokeWidth={2} color={theme.colors.teal} /></View>
            <View style={{flex:1,minWidth:0}}><Text style={styles.customerAccountRowText}>Privacy & security</Text></View>
            <ChevronRight size={20} color={theme.colors.muted} strokeWidth={2} />
          </MotionPressable>
          <MotionPressable style={styles.customerAccountRow} onPress={() => navigate('customerSupport')}
            accessibilityRole="button" accessibilityLabel="Open support cases and help">
            <View style={styles.customerAccountRowIcon}><CircleHelp size={20} strokeWidth={2} color={theme.colors.teal} /></View>
            <View style={{flex:1,minWidth:0}}><Text style={styles.customerAccountRowText}>Help, reports & support cases</Text></View>
            <ChevronRight size={20} color={theme.colors.muted} strokeWidth={2} />
          </MotionPressable>
          {staffAccess?<MotionPressable style={styles.customerAccountRow}
            onPress={() => navigate('staffConsole')} accessibilityRole="button"
            accessibilityLabel="Open staff moderation console">
            <View style={styles.customerAccountRowIcon}><ShieldCheck size={20} color={theme.colors.teal}/></View>
            <View style={{flex:1,minWidth:0}}><Text style={styles.customerAccountRowText}>Admin Gateway · Secure access</Text></View>
            <ChevronRight size={20} color={theme.colors.muted}/>
          </MotionPressable>:null}
        </View>

        <Text style={styles.customerAccountSectionLabel}>Account actions</Text>
        <MotionPressable style={styles.customerAccountSignout} onPress={signOut} accessibilityRole="button" accessibilityLabel="Log out">
          <Text style={styles.customerAccountSignoutText}>Log out</Text>
        </MotionPressable>
      </ScrollView>

      <Modal visible={editMode !== null} animationType="slide" transparent={false}
        onRequestClose={closeProfileEditor}>
        <ModalSafeArea style={styles.customerAccountEditorSafe}>
          <StatusBar barStyle="dark-content" />
          <View style={styles.customerAccountEditorHeader}>
            <MotionPressable style={styles.customerAccountEditorBack} onPress={closeProfileEditor} disabled={saving || sendingSupport}
              accessibilityRole="button" accessibilityLabel="Back to account">
              <ArrowLeft size={22} color={theme.colors.ink} strokeWidth={2} />
            </MotionPressable>
            <Text style={styles.customerAccountEditorTopTitle}>{editMode==='details'?'Personal details':editMode==='address'?'Saved address':editMode==='notifications'?'Notifications':editMode==='help'?'Contact support':'Saved tradespeople'}</Text>
            <View style={{ width: 44 }} />
          </View>
          <PhoneKeyboardFrame>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.customerAccountEditorContent}
            keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

            {!profileLoaded && (editMode === 'details' || editMode === 'address' || editMode === 'notifications') ? (
              profileLoadError ? (
                <MotionPressable onPress={loadProfile} accessibilityRole="button" style={styles.customerAccountProSwitch}>
                  <RotateCw size={20} color={theme.colors.teal} />
                  <Text style={styles.customerAccountRowText}>Could not load account details. Tap to retry.</Text>
                </MotionPressable>
              ) : <Text accessibilityLiveRegion="polite" style={styles.profileModalHint}>Loading account details…</Text>
            ) : null}
            {editMode === 'details' ? (
              <View style={styles.customerAccountEditorCard}>
                <View style={styles.customerAccountEditorAvatar}>
                  <View style={styles.customerAccountEditorAvatarCircle}>
                    <Text style={styles.customerAccountEditorAvatarInitial}>{initial}</Text>
                  </View>
                  <Text style={styles.customerAccountEditorAvatarCaption}>Your account details</Text>
                </View>
                <Text style={styles.profileFieldLabel}>First name</Text>
                <TextInput
                  style={[styles.profileField,styles.customerAccountEditorInput]}
                  value={draft.first_name}
                  editable={profileLoaded && !saving}
                  onChangeText={value => setDraft(current => ({ ...current, first_name: value }))}
                  autoCapitalize="words"
                />
                <Text style={styles.profileFieldLabel}>Last name</Text>
                <TextInput
                  style={[styles.profileField,styles.customerAccountEditorInput]}
                  value={draft.last_name}
                  editable={profileLoaded && !saving}
                  onChangeText={value => setDraft(current => ({ ...current, last_name: value }))}
                  autoCapitalize="words"
                />
                <Text style={styles.profileFieldLabel}>Email</Text>
                <View style={[styles.profileField, styles.customerAccountEditorReadOnly]}>
                  <Text style={styles.customerAccountEditorEmail} numberOfLines={1}>{accountEmail || 'Email unavailable'}</Text>
                </View>
                <Text style={styles.customerAccountEditorNote}>Email changes are managed through your sign-in account.</Text>
                <Text style={styles.profileFieldLabel}>Mobile number</Text>
                <TextInput
                  style={[styles.profileField,styles.customerAccountEditorInput]}
                  value={draft.phone}
                  editable={profileLoaded && !saving}
                  onChangeText={value => setDraft(current => ({ ...current, phone: value.replace(/\D/g, '').slice(0, 11) }))}
                  keyboardType="phone-pad"
                />
              </View>
            ) : null}

            {editMode === 'address' ? (
              <View style={styles.customerAccountEditorCard}>
                <Text style={styles.profileModalHint}>Used to pre-fill job requests. You can change it for each job.</Text>
                <TextInput
                  style={[styles.profileField, styles.profileAddressField,styles.customerAccountEditorInput]}
                  value={draft.default_address}
                  editable={profileLoaded && !saving}
                  onChangeText={value => setDraft(current => ({ ...current, default_address: value }))}
                  placeholder="House number, street, town, postcode"
                  placeholderTextColor="#98A4B2"
                  multiline
                />
              </View>
            ) : null}

            {editMode === 'notifications' ? (
              <View style={styles.customerAccountEditorCard}>
                <Text style={styles.customerAccountEditorSection}>Messages & bookings</Text>
                <View style={styles.customerAccountEditorNotifyCard}>
                  <View style={styles.customerAccountEditorNotifyIcon}><Bell color={theme.colors.teal} size={20} strokeWidth={2} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.settingsLabel}>Tradar notifications</Text>
                    <Text style={styles.settingsSubText}>Messages, booking updates and job responses</Text>
                  </View>
                  <Switch
                    value={draft.notifications_enabled}
                    disabled={!profileLoaded || saving}
                    onValueChange={value => setDraft(current => ({ ...current, notifications_enabled: value }))}
                    trackColor={{ false: '#D6D2C7', true: theme.colors.success }}
                    thumbColor="#FFFFFF"
                  />
                </View>
                <Text style={styles.customerAccountEditorNote}>This controls remote alerts, not your in-app Activity history. Mobile push notifications require a compatible native build and notification permission.</Text>
              </View>
            ) : null}

            {editMode === 'help' ? (
              <View style={styles.customerAccountEditorCard}>
                <Text style={styles.profileModalHint}>Tell us what's happened. Requests are saved to our early-access support queue.</Text>
                <Text style={styles.profileFieldLabel}>What is this about?</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 4, marginBottom: 12 }}>
                  {(['account', 'booking', 'technical', 'safety', 'other'] as const).map(category => (
                    <MotionPressable
                      key={category}
                      onPress={() => setSupportCategory(category)}
                      accessibilityRole="button"
                      style={{ borderRadius: 10, paddingVertical: 9, paddingHorizontal: 12, backgroundColor: supportCategory === category ? '#DCE7ED' : '#F2EEE7' }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '900', color: supportCategory === category ? '#315D76' : '#607386' }}>
                        {category.charAt(0).toUpperCase() + category.slice(1)}
                      </Text>
                    </MotionPressable>
                  ))}
                </View>
                <Text style={styles.profileFieldLabel}>Subject</Text>
                <TextInput
                  value={supportSubject}
                  onChangeText={setSupportSubject}
                  style={[styles.profileField,styles.customerAccountEditorInput]}
                  maxLength={140}
                  placeholder="Briefly describe the issue"
                  placeholderTextColor="#97A3AF"
                />
                <Text style={styles.profileFieldLabel}>Details</Text>
                <TextInput
                  value={supportMessage}
                  onChangeText={setSupportMessage}
                  multiline
                  maxLength={4000}
                  style={[styles.profileField, { minHeight: 112, height: 112, textAlignVertical: 'top', paddingTop: 12 }]}
                  placeholder="What happened and what were you trying to do?"
                  placeholderTextColor="#97A3AF"
                />
                <Text style={[styles.profileModalHint, { marginTop: 10 }]}>
                  This inbox is not monitored continuously. For emergencies, contact the appropriate emergency service directly.
                </Text>
              </View>
            ) : null}

            {editMode === 'saved' ? (
              <>
                <Text style={styles.profileModalTitle}>Saved tradespeople</Text>
                <Text style={styles.profileModalHint}>Only real Tradar professionals can be saved.</Text>
                {loadingSaved ? <ActivityIndicator color={C.orange} style={{ marginVertical: 22 }} /> : null}
                {savedError ? <Text style={[styles.profileModalHint, { color: '#A44D3E' }]}>{savedError}</Text> : null}
                {!loadingSaved && !savedError && !savedTrades.length ? (
                  <Text style={[styles.profileModalHint, { marginVertical: 18 }]}>No saved professionals yet. Open a real tradesperson's profile and tap the heart to save them here.</Text>
                ) : null}
                <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
                  {savedTrades.map(item => (
                    <View key={item.id} style={styles.savedTradeRow}>
                      <View style={styles.savedTradeInitial}>
                        <Text style={styles.savedTradeInitialText}>{item.name.charAt(0).toUpperCase()}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.savedTradeName} numberOfLines={1}>{item.name}</Text>
                        <Text style={styles.savedTradeRole}>{item.role}</Text>
                      </View>
                      <MotionPressable
                        style={styles.savedTradeAction}
                        accessibilityRole="button"
                        accessibilityLabel={'View ' + item.name}
                        onPress={() => { setEditMode(null); openTrade(item); }}
                      >
                        <Text style={styles.savedTradeActionText}>View</Text>
                      </MotionPressable>
                      <MotionPressable
                        onPress={() => removeSavedTrade(item.id)}
                        accessibilityRole="button"
                        accessibilityLabel={'Remove ' + item.name + ' from saved tradespeople'}
                        style={{ padding: 9, marginLeft: 5 }}
                      >
                        <AppIcon icon={{ ios: 'xmark', android: 'close' }} size={14} color={C.muted} />
                      </MotionPressable>
                    </View>
                  ))}
                </ScrollView>
              </>
            ) : null}

          </ScrollView>
          <View style={styles.customerAccountEditorFooter}>
            <MotionPressable
              style={[styles.customerAccountEditorSave, saveDisabled && { opacity: 0.5 }]}
              onPress={editMode === 'saved' ? () => setEditMode(null) : editMode === 'help' ? submitSupport : saveProfile}
              disabled={saveDisabled}
              accessibilityRole="button" accessibilityLabel={editMode === 'saved' ? 'Done' : editMode === 'help' ? 'Send support request' : 'Save changes'}>
              <Text style={styles.customerAccountEditorSaveText}>
                {editMode === 'saved' ? 'Done' : editMode === 'help' ? (sendingSupport ? 'Sending…' : 'Send request') : saving ? 'Saving…' : 'Save changes'}
              </Text>
            </MotionPressable>
          </View>
          </PhoneKeyboardFrame>
        </ModalSafeArea>
      </Modal>
    </CustomerShell>
  );
}

// One bounded warm screen per signed-in trader. Keeping the Home map mounted
// avoids rebuilding its WebView, loading the same tiles and re-fetching all
// the profile data merely because another tab was visited. Inactive Home
// never receives touches, accessibility focus, or its own status bar.
const TradeRouteContext=React.createContext<{route:TradeScreen;active:boolean}|null>(null);
function TradeWorkspace({route,home,children}:React.PropsWithChildren<{route:TradeScreen;home:React.ReactNode}>){
  const homeActive=route==='tradeHome';
  const visited=useRef(homeActive);
  useLayoutEffect(()=>{if(homeActive)visited.current=true;},[homeActive]);
  return <View style={{flex:1,minHeight:0,minWidth:0}}>
    {(homeActive||visited.current)&&<TradeRouteContext.Provider value={{route:'tradeHome',active:homeActive}}>
      <View style={[StyleSheet.absoluteFill,!homeActive&&{opacity:0}]}
        pointerEvents={homeActive?'auto':'none'} accessibilityElementsHidden={!homeActive}
        importantForAccessibility={homeActive?'auto':'no-hide-descendants'}>
        {home}
      </View>
    </TradeRouteContext.Provider>}
    {!homeActive&&<TradeRouteContext.Provider value={{route,active:true}}>
      <View style={{flex:1,minHeight:0,minWidth:0}}>{children}</View>
    </TradeRouteContext.Provider>}
  </View>;
}

function TradeShell({
  children,
  current,
  navigate,
  swipeActions,
  swipeEdgeOnly,
  onTabReselect,
  hideNavigation=false,
  topBackgroundColor,
  bottomBackgroundColor,
  androidHeader=false,
}: {
  children: React.ReactNode;
  hideNavigation?:boolean;
  topBackgroundColor?:string;
  bottomBackgroundColor?:string;
  androidHeader?:boolean;
  current: TradeScreen;
  navigate: (screen: TradeScreen) => void;
  swipeActions?:SwipeActions;swipeEdgeOnly?:boolean;onTabReselect?:()=>void;
}) {
  const workspace=React.useContext(TradeRouteContext);
  const activePage=workspace?.active??true;
  const transitionRoute=workspace?.route??current;
  const actions=activePage?(swipeActions??adjacentTabs(tradeSwipeTabs,current,navigate)):{};
  const {bar,tab,keyboardShown,androidLabelled,androidBar,androidTab,tradeLabelled}=useResponsiveTabs();
  const labelled=androidLabelled||tradeLabelled;
  const items = [
    { label: 'Home', Icon: HomeIcon, route: 'tradeHome' as TradeScreen },
    { label: 'Jobs', Icon: BriefcaseBusiness, route: 'tradeJobs' as TradeScreen },
    { label: 'Map', Icon: MapIcon, route: 'tradeMap' as TradeScreen },
    { label: 'Inbox', Icon: MessageCircle, route: 'tradeMessages' as TradeScreen },
    { label: 'Tools', Icon: ClipboardList, route: 'tradeTools' as TradeScreen },
    { label: 'Profile', Icon: UserRound, route: 'tradeProfile' as TradeScreen },
  ];
  const backgroundColor=bottomBackgroundColor??(hideNavigation||current==='tradeHome'?theme.colors.white:theme.colors.proBackground);
  const darkAndroidHeader=ANDROID_TRADE_UI&&androidHeader&&!hideNavigation;
  const headerBackground=darkAndroidHeader?theme.colors.darkTeal:topBackgroundColor??(current==='tradeMap'||current==='tradeMessages'?theme.colors.white:backgroundColor);
  return (
    <WorkspaceSafeArea backgroundColor={backgroundColor} topBackgroundColor={headerBackground} barStyle={darkAndroidHeader?'light-content':'dark-content'} manageStatusBar={activePage}>
      <SwipeNavigation actions={actions} edgeOnly={swipeEdgeOnly??['tradeHome','tradeMap','tradeProfile'].includes(current)}><ScreenReveal route={transitionRoute} scope="trade" active={activePage}>{children}</ScreenReveal></SwipeNavigation>
      {!keyboardShown&&!hideNavigation?<View style={[styles.premiumTabBar,bar,androidLabelled&&androidBar]}>
        {items.map(({ label, Icon, route }) => {
          const active = current === route || (route === 'tradeTools' && ['tradeInvoices','tradeQuotes','tradeCustomers','tradeDiary','tradeProfit','tradeMaterials','tradeGrid','tradeCollective','tradeCrew','tradeCrewManager','tradeBusinessSuite','tradeNext','tradePro'].includes(current));
          return (
            <Pressable
              key={route}
              onPress={() => {if(route===current&&onTabReselect)onTabReselect();else navigate(route);}}
              style={({pressed})=>[styles.premiumTab,tab,active&&styles.referenceTabActive,labelled&&styles.tradeLabelledTab,androidLabelled&&androidTab,pressed&&{opacity:.84}]}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: active }}
            >
              <Icon size={androidLabelled?20:22} strokeWidth={2} color={active?theme.colors.ink:'#BBCBCD'}/>
              {androidLabelled?<Text numberOfLines={1} style={[styles.androidTradeTabLabel,active&&styles.androidTradeTabLabelActive]}>{label}</Text>:tradeLabelled?<Text numberOfLines={1} style={[styles.tradeTabLabel,active&&styles.tradeTabLabelActive]}>{label}</Text>:null}
            </Pressable>
          );
        })}
      </View>:null}
    </WorkspaceSafeArea>
  );
}

/** Decorative native motion: a business workflow, not a looping video or GIF. */
function TradeToolsOrbit({customer=false}:{customer?:boolean}={}){
 const phase=useRef(new Animated.Value(0)).current;
 const reduced=useReducedMotion();
 const foreground=useAppForeground();
 useEffect(()=>{
  phase.setValue(0);
  if(reduced||!foreground)return;
  const animation=Animated.loop(Animated.timing(phase,{toValue:1,duration:7200,
   easing:Easing.linear,useNativeDriver:true,isInteraction:false}));
  animation.start();
  return()=>animation.stop();
 },[phase,reduced,foreground]);
 const points=Array.from({length:33},(_,i)=>i/32);
 const orbit=(offset:number,axis:'x'|'y')=>phase.interpolate({
  inputRange:points,outputRange:points.map(t=>{
   const angle=(t+offset)*Math.PI*2;
   const x=54*Math.cos(angle),y=32*Math.sin(angle);
   const tilt=-.31;
   return axis==='x'?x*Math.cos(tilt)-y*Math.sin(tilt):x*Math.sin(tilt)+y*Math.cos(tilt);
  })
 });
 const float=phase.interpolate({inputRange:[0,.25,.5,.75,1],outputRange:[0,-3,0,3,0]});
 const satelliteMotion=(offset:number)=>phase.interpolate({inputRange:points,
  outputRange:points.map(t=>1+.055*Math.cos((t+offset)*Math.PI*2))});
 return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
  pointerEvents="none" style={styles.tradeToolsOrbit}>
  <View style={styles.tradeToolsOrbitHalo}/>
  <View style={styles.tradeToolsOrbitRing}/>
  <Animated.View style={[styles.tradeToolsOrbitSatellite,{left:8,top:12,transform:[{scale:satelliteMotion(0)}]}]}><CalendarDays size={17} strokeWidth={1.8} color={theme.colors.teal}/></Animated.View>
  <Animated.View style={[styles.tradeToolsOrbitSatellite,{right:3,top:3,transform:[{scale:satelliteMotion(0.25)}]}]}><FileText size={17} strokeWidth={1.8} color={theme.colors.teal}/></Animated.View>
  <Animated.View style={[styles.tradeToolsOrbitSatellite,{left:1,bottom:7,transform:[{scale:satelliteMotion(0.75)}]}]}><Package size={17} strokeWidth={1.8} color={theme.colors.teal}/></Animated.View>
  <Animated.View style={[styles.tradeToolsOrbitSatellite,{right:8,bottom:0,transform:[{scale:satelliteMotion(0.5)}]}]}><Users size={17} strokeWidth={1.8} color={theme.colors.teal}/></Animated.View>
  <Animated.View style={[styles.tradeToolsOrbitCore,{transform:[{translateY:float},{rotate:'-8deg'}]}]}>
   {customer?<HomeIcon size={32} color={theme.colors.white} strokeWidth={1.8}/>:<Wrench size={32} color={theme.colors.white} strokeWidth={1.8}/>}
  </Animated.View>
  {[0,.5].map((offset,index)=><Animated.View key={offset} style={[
   styles.tradeToolsOrbitDot,index===1&&{backgroundColor:theme.colors.coral,width:5,height:5},
   {transform:[{translateX:orbit(offset,'x')},{translateY:orbit(offset,'y')}]}
  ]}/>)}
 </View>;
}

function CompactDashboardFrame({children,contentStyle,onViewport,onContentHeight,backgroundColor=theme.colors.proBackground}:{children:React.ReactNode;contentStyle:any;onViewport?:(height:number)=>void;onContentHeight?:(height:number)=>void;backgroundColor?:string}){
 const [viewport,setViewport]=useState(0),[content,setContent]=useState(0);
 const device=usePhoneViewport();
 const overflow=overflowCanScroll(viewport,content,device.pixelRatio,device.compact||device.short||device.fontScale>1.2);
 return <ScrollView style={{flex:1,minHeight:0,backgroundColor}}
  contentContainerStyle={contentStyle} scrollEnabled={overflow} bounces={false}
  keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
  showsVerticalScrollIndicator={overflow} onLayout={e=>{const h=e.nativeEvent.layout.height;setViewport(h);onViewport?.(h)}}
  onContentSizeChange={(_,h)=>{setContent(h);onContentHeight?.(h)}}>{children}</ScrollView>;
}

/** UI-only radar; artwork does not represent detected jobs or live locations. */
function HomeQuietRadar(){
 const phase=useRef(new Animated.Value(0)).current;
 const reduced=useReducedMotion(),foreground=useAppForeground();
 useEffect(()=>{
  phase.setValue(0);
  if(reduced||!foreground)return;
  const sweep=Animated.loop(Animated.timing(phase,{toValue:1,duration:4800,easing:Easing.linear,useNativeDriver:true,isInteraction:false}));
  sweep.start();return()=>sweep.stop();
 },[phase,reduced,foreground]);
 const rotate=phase.interpolate({inputRange:[0,1],outputRange:['0deg','360deg']});
 return <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{width:132,height:132,borderRadius:66,backgroundColor:'#F0F4F2',overflow:'hidden',alignItems:'center',justifyContent:'center'}}>
  <View style={StyleSheet.absoluteFill}><Svg width="100%" height="100%" viewBox="0 0 132 132"><SvgCircle cx="66" cy="66" r="52" stroke="#D3DFDA" strokeWidth="1.4" strokeDasharray="3 6" fill="none"/><SvgCircle cx="66" cy="66" r="35" stroke="#D3DFDA" strokeWidth="1.4" strokeDasharray="3 6" fill="none"/><SvgCircle cx="40" cy="34" r="2.7" fill="#CADBD5"/><SvgCircle cx="99" cy="41" r="3.4" fill="#CADBD5"/><SvgCircle cx="33" cy="91" r="3" fill="#CADBD5"/></Svg></View>
  <Animated.View style={[StyleSheet.absoluteFill,{transform:[{rotate}]}]}><Svg width="100%" height="100%" viewBox="0 0 132 132">{[0,1,2,3,4,5,6,7,8,9,10,11].map(i=>{const p=(degrees:number)=>{const angle=degrees*Math.PI/180;return (66+66*Math.sin(angle))+' '+(66-66*Math.cos(angle))};return <SvgPath key={i} d={'M66 66 L'+p(i*5)+' A66 66 0 0 1 '+p((i+1)*5)+' Z'} fill="#E45E3B" opacity={.29*(1-i/12)}/>})}</Svg></Animated.View>
  <View style={{width:42,height:42,borderRadius:21,backgroundColor:'#10272C',alignItems:'center',justifyContent:'center',elevation:3,shadowColor:'#10272C',shadowOpacity:.25,shadowRadius:8,shadowOffset:{width:0,height:3}}}><MapPin size={23} strokeWidth={2.2} color="white"/></View>
 </View>
}

function TradeHomeScreen({
  navigate,
  active=true,
  switchToCustomer,
  openJobs,
  openActivity,
  openWorkPreferences,
}: {
  screen: TradeScreen;
  active?:boolean;
  navigate: (screen: TradeScreen) => void;
  switchToCustomer: () => void;
  openJobs: (view: TradeJobsEntry['view'], filter?: TradeJobsEntry['filter'], detailKey?:string) => void;
  openActivity:()=>void;
  openWorkPreferences:()=>void;
}) {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [availableUntil,setAvailableUntil]=useState<string|null>(null);
  const [availabilityReadFailed,setAvailabilityReadFailed]=useState(false);
  const homeAvailabilityRequest=useRef(0);
  const homeAvailabilityWrite=useRef(false);
  const homeAvailabilityMounted=useRef(false);
  const [duration, setDuration] = useState('2 hours');
  const [radius, setRadius] = useState(10);
  const [firstName, setFirstName] = useState('there');
  const [savingAvailability, setSavingAvailability] = useState(false);
  const [showWorkSettings, setShowWorkSettings] = useState(false);
  const [showQuietRadius,setShowQuietRadius]=useState(false);
  const [showPlanning, setShowPlanning] = useState(false);
  const [showHomeMore,setShowHomeMore]=useState(false);
  const [showHomeOffers,setShowHomeOffers]=useState(false);
  const [showHomePulse,setShowHomePulse]=useState(false);
  const {width:homeWidth,height:homeSafeHeight,fontScale:homeFontScale}=usePhoneViewport();
  const [homeViewport,setHomeViewport]=useState(0);
  const [homeHeaderHeight,setHomeHeaderHeight]=useState(0);
  const [homeRequestsLayout,setHomeRequestsLayout]=useState<{key:string;height:number}>({key:'',height:0});
  const [showHomeExtras,setShowHomeExtras]=useState(false);
  const shortHome=homeViewport>0&&homeViewport<630;
  const [homeMapMode,setHomeMapMode]=useState<'jobs'|'merchants'>('jobs');
  const [homeMapCentreRequest,setHomeMapCentreRequest]=useState(0);
  const [homeMapDeviceArea,setHomeMapDeviceArea]=useState<{latitude:number;longitude:number}|null>(null);
  const [homeMapLocating,setHomeMapLocating]=useState(false);
  const stackHomeChoices=homeWidth<345||homeFontScale>1.25;
  const [offersRefreshKey, setOffersRefreshKey] = useState(0);
  const [activeJobCount, setActiveJobCount] = useState<number | null>(null);
  const [locationMode, setLocationMode] = useState<'work_area' | 'live'>('work_area');
  const [profileCompletion, setProfileCompletion] = useState<number|null>(null);
  const [profileTrade, setProfileTrade] = useState('Trade professional');
  const [profileSecondaryTrades,setProfileSecondaryTrades]=useState<string[]>([]);
  const [profileName, setProfileName] = useState('');
  const [profileAvatar, setProfileAvatar] = useState<string | null>(null);
  const [previewArea, setPreviewArea] = useState<{
    latitude: number;
    longitude: number;
    label: string;
  } | null>(null);
  const [radarBusy, setRadarBusy] = useState<string | null>(null);
  type HomeOffer={offerId:string;requestId:string;source:'urgent'|'market';trade:string;issue:string;urgency:string;jobMode?:string;distance:number;eta:number;offeredAt:string;requestCreatedAt?:string|null;price?:number|null;locationLabel?:string|null;mapArea:ReturnType<typeof coarseJobArea>};
  const [allHomeOffers,setIncomingOffers]=useState<HomeOffer[]>([]);
  const [hiddenHomeOfferIds,setHiddenHomeOfferIds]=useState<string[]>([]);
  const [lastHiddenHomeOfferId,setLastHiddenHomeOfferId]=useState<string|null>(null);
  const hideHomeOffer=(id:string)=>{
    setHiddenHomeOfferIds(ids=>ids.includes(id)?ids:[...ids,id]);setLastHiddenHomeOfferId(id);
  };
  const undoHideHomeOffer=()=>{
    if(!lastHiddenHomeOfferId)return;
    setHiddenHomeOfferIds(ids=>ids.filter(id=>id!==lastHiddenHomeOfferId));
    setLastHiddenHomeOfferId(null);setHomeOfferIndex(0);
  };
  const [homeRequestFilter,setHomeRequestFilter]=useState<'all'|'urgent'|'flexible'|'route'|'street_run'>('all');
  const homeFocused=useRef(active);
  homeFocused.current=active;
  const [homeClock,setHomeClock]=useState(Date.now);
  useEffect(()=>{if(!active)return;setHomeClock(Date.now());const timer=setInterval(()=>setHomeClock(Date.now()),1000);return()=>clearInterval(timer)},[active]);
  // Native Modals aren't descendants of the hidden View. Close them when the
  // route changes (including notification deep links).
  useLayoutEffect(()=>{if(!active){setShowHomeOffers(false);setShowHomeExtras(false);setShowHomeMore(false);setShowHomePulse(false);setShowPlanning(false);setShowWorkSettings(false);}},[active]);
  const homeMatch=(o:HomeOffer)=>jobMatch(o,profileTrade,profileSecondaryTrades,radius);
  const currentHomeOffers=allHomeOffers.filter(o=>o.source!=='urgent'||urgentRemaining(o.requestCreatedAt,homeClock)!==0);
  const availableHomeOffers=currentHomeOffers.filter(o=>!hiddenHomeOfferIds.includes(o.offerId)).sort((a,b)=>Number(b.source==='urgent')-Number(a.source==='urgent')||(homeMatch(b)??-1)-(homeMatch(a)??-1));
  const homeRequestKind=(o:HomeOffer)=>o.source==='urgent'?'urgent':o.jobMode==='route'?'route':o.jobMode==='street_run'?'street_run':'flexible';
  const homeOffers=availableHomeOffers.filter(o=>homeRequestFilter==='all'||homeRequestKind(o)===homeRequestFilter);
  // Only participant-scoped, coarse request areas are mapped; never private job_locations.
  const homeMapJobs=availableHomeOffers.flatMap(o=>o.mapArea?[{id:o.offerId,lat:o.mapArea.lat,lng:o.mapArea.lng,title:homeRequestTitle(postedBrief(o.issue).title||o.issue),urgent:o.source==='urgent',subtitle:[Number.isFinite(o.distance)?o.distance.toFixed(1)+' mi':null,homeRequestKind(o)==='urgent'?'Urgent':homeRequestKind(o)==='route'?'On my way':homeRequestKind(o)==='street_run'?'Street run':'Flexible'].filter(Boolean).join(' · ')}]:[]);
  const [homeOffersError,setHomeOffersError]=useState(false);
  const [homeOffersLoading,setHomeOffersLoading]=useState(true);
  const emptyHomeRadar=availableHomeOffers.length===0&&!homeOffersLoading&&!homeOffersError;
  const quietDistrict=previewArea?.label?.toUpperCase().match(/\b[A-Z]{1,2}\d[A-Z\d]?\b/)?.[0];
  const homeOnline=available===true&&availableUntil&&Date.parse(availableUntil)<=homeClock?false:available;
  const incomingOffers=currentHomeOffers.filter(offer=>offer.source==='urgent');
  const [homeOfferIndex,setHomeOfferIndex]=useState(0);
  const swipeStart=useRef<{x:number;y:number}|null>(null);
  const offerIndex=Math.min(homeOfferIndex,Math.max(0,homeOffers.length-1));
  const newestOffer=homeOffers[offerIndex];
  const urgentHomeCount=availableHomeOffers.filter(o=>o.source==='urgent').length;
  const urgentHomeOffer=newestOffer?.source==='urgent';
  const homeScore=newestOffer?homeMatch(newestOffer):null;
  const homeRemaining=newestOffer&&urgentHomeOffer?urgentRemaining(newestOffer.requestCreatedAt,homeClock):null;
  // The job card, its budget, and its actions have priority over the map.
  // Invalidate the previous measurement when the shown offer or layout changes.
  const firstFoldInputs={width:homeWidth,height:homeSafeHeight,fontScale:homeFontScale,viewport:homeViewport,android:ANDROID_TRADE_UI};
  const firstFoldCompact=tradeHomeFirstFold(firstFoldInputs).compact;
  const requestLayoutKey=[homeWidth,homeFontScale,firstFoldCompact,newestOffer?.offerId||'none',emptyHomeRadar,homeOffersLoading,homeOffersError,Boolean(lastHiddenHomeOfferId),showQuietRadius,urgentHomeOffer].join(':');
  const estimatedRequests=Math.ceil((newestOffer?(firstFoldCompact?302:326)+(urgentHomeOffer?24:0)+(lastHiddenHomeOfferId?44:0)+(ANDROID_TRADE_UI&&(!firstFoldCompact||homeWidth<360)?35:0)+(homeOffersLoading||homeOffersError?20:0)+(homeWidth<330?90:0):emptyHomeRadar?400:160)*Math.max(1,homeFontScale));
  const firstFold=tradeHomeFirstFold({...firstFoldInputs,headerHeight:homeHeaderHeight,requestHeight:homeRequestsLayout.key===requestLayoutKey?homeRequestsLayout.height:0,requestEstimate:estimatedRequests});
  const homeMapHeight=firstFold.mapHeight;
  const seenUrgentOffers=useRef(new Set<string>());
  useEffect(()=>{
    const urgentIds=availableHomeOffers.filter(o=>o.source==='urgent').map(o=>o.offerId);
    if((homeRequestFilter==='all'||homeRequestFilter==='urgent')&&urgentIds.some(id=>!seenUrgentOffers.current.has(id)))setHomeOfferIndex(0);
    seenUrgentOffers.current=new Set(urgentIds);
  },[allHomeOffers,hiddenHomeOfferIds]);

  const offerSlide=useRef(new Animated.Value(0)).current;
  const reduceOfferMotion=useReducedMotion();
  const offerDirection=useRef(1);
  const lastOfferId=useRef<string|undefined>(undefined);
  useLayoutEffect(()=>{if(!active){offerSlide.stopAnimation();offerSlide.setValue(0);swipeStart.current=null;}},[active,offerSlide]);
  const moveHomeOffer=(next:number)=>{
    const target=Math.max(0,Math.min(homeOffers.length-1,next));
    if(target===offerIndex){Animated.timing(offerSlide,{toValue:0,duration:160,useNativeDriver:true}).start();return;}
    offerDirection.current=target>offerIndex?1:-1;
    setHomeOfferIndex(target);
  };
  useEffect(()=>{
    const nextId=newestOffer?.offerId;
    if(lastOfferId.current===nextId)return;
    const hadOffer=!!lastOfferId.current;
    lastOfferId.current=nextId;
    offerSlide.stopAnimation();
    if(!hadOffer||!nextId||reduceOfferMotion){offerSlide.setValue(0);return;}
    offerSlide.setValue(offerDirection.current*250);
    Animated.timing(offerSlide,{toValue:0,duration:320,easing:Easing.out(Easing.cubic),useNativeDriver:true}).start();
    return ()=>offerSlide.stopAnimation();
  },[newestOffer?.offerId,reduceOfferMotion,offerSlide]);
  const locateHomeMap=async()=>{
    if(homeMapLocating)return;
    setHomeMapLocating(true);
    try{
      const permission=await Location.requestForegroundPermissionsAsync();
      if(permission.status!=='granted')throw new Error('Permission denied');
      const position=await withRequestDeadline(()=>Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced}),8000,'Location unavailable');
      if(!homeFocused.current)return;
      // Local display only. Do not update availability or publish GPS.
      setHomeMapDeviceArea({latitude:position.coords.latitude,longitude:position.coords.longitude});
      setHomeMapCentreRequest(v=>v+1);
    }catch{if(homeFocused.current){setHomeMapDeviceArea(null);setHomeMapCentreRequest(v=>v+1);Alert.alert('Location unavailable','The map has been centred on your saved work area. You can still explore nearby requests.');}}
    finally{setHomeMapLocating(false);}
  };
  const reviewIncoming=(offer:HomeOffer)=>{if(offer.source==='urgent'&&urgentRemaining(offer.requestCreatedAt)===0){Alert.alert('Call-out expired','The one-hour response window has ended.');return;}setShowHomeOffers(false);openJobs('offers',offer.source==='urgent'?'urgent':'flexible',offer.source+':'+offer.offerId);};

  useEffect(() => {
    if(!active)return;
    let mounted = true;

    const load = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user || !mounted) return;

      const [{ data: person }, { data: availability }, { data: tradeProfile }, { data: mapPresence }, { data: workingHours }] = await Promise.all([
        supabase.from('profiles').select('first_name').eq('id', user.id).single(),
        supabase
          .from('trade_availability')
          .select('location_mode, work_area_latitude, work_area_longitude, work_area_label')
          .eq('user_id', user.id)
          .single(),
        supabase
          .from('tradesperson_profiles')
          .select('display_name, primary_trade, secondary_trades, avatar_url, bio, public_phone')
          .eq('user_id', user.id)
          .single(),
        supabase.from('trade_map_presence')
          .select('latitude, longitude, source_mode, updated_at')
          .eq('user_id', user.id)
          .maybeSingle(),
        supabase.from('trade_working_hours').select('weekday,enabled')
          .eq('tradesperson_id',user.id),
      ]);

      if (!mounted) return;

      if (person?.first_name) setFirstName(person.first_name);
      if (availability) {
        setLocationMode(availability.location_mode === 'live' ? 'live' : 'work_area');

        const validCoordinates = (latitude: unknown, longitude: unknown) =>
          typeof latitude === 'number' && Number.isFinite(latitude) && Math.abs(latitude) <= 90
          && typeof longitude === 'number' && Number.isFinite(longitude) && Math.abs(longitude) <= 180;
        const hasSavedArea = validCoordinates(availability.work_area_latitude, availability.work_area_longitude);
        const presenceAge=Date.now()-Date.parse(mapPresence?.updated_at||'');
        const recentPresence = mapPresence?.source_mode==='live'
          && validCoordinates(mapPresence.latitude,mapPresence.longitude)
          && Number.isFinite(presenceAge) && presenceAge>=0 && presenceAge<10*60*1000;

        if (availability.location_mode === 'live' && recentPresence && mapPresence) {
          setPreviewArea({
            latitude: mapPresence.latitude,
            longitude: mapPresence.longitude,
            label: 'Approximate current area',
          });
        } else if (hasSavedArea) {
          setPreviewArea({
            latitude: availability.work_area_latitude,
            longitude: availability.work_area_longitude,
            label: availability.work_area_label || 'Your saved work area',
          });
        } else {
          setPreviewArea(null);
        }
      }

      if (tradeProfile) {
        setProfileName(tradeProfile.display_name || person?.first_name || 'Your business');
        setProfileTrade(tradeProfile.primary_trade || 'Trade professional');
        setProfileSecondaryTrades(previous=>{const next=tradeProfile.secondary_trades||[];return previous.length===next.length&&previous.every((item,index)=>item===next[index])?previous:next;});
        setProfileAvatar(tradeProfile.avatar_url || null);
        // Profile completion covers the editable public profile only.
        // ID and insurance are not part of the setup checklist.
        const checks = [
          Boolean(tradeProfile.display_name),
          Boolean(tradeProfile.primary_trade),
          Boolean(tradeProfile.avatar_url),
          Boolean(tradeProfile.bio?.trim()),
          Boolean(availability?.work_area_latitude != null && availability?.work_area_longitude != null),
          Boolean(workingHours?.some(entry=>entry.enabled)),
        ];
        setProfileCompletion(Math.round((checks.filter(Boolean).length / checks.length) * 100));
      }
    };

    load();
    return () => {
      mounted = false;
    };
  }, [active]);

  // Match Jobs: do not show offline for a failed check or accept a stale
  // read over a later write. Realtime keeps the Home toggle current across devices.
  const refreshHomeAvailability=useCallback(async(knownUserId?:string)=>{
    if(!homeAvailabilityMounted.current||homeAvailabilityWrite.current)return;
    const request=++homeAvailabilityRequest.current;
    const current=()=>homeAvailabilityMounted.current&&request===homeAvailabilityRequest.current;
    try{
      let userId=knownUserId;
      if(!userId){
        const {data:{user},error}=await supabase.auth.getUser();
        if(error||!user)throw new Error('Session unavailable');
        userId=user.id;
      }
      const {data,error}=await supabase.from('trade_availability')
        .select('is_available,available_until,radius_miles').eq('user_id',userId).maybeSingle();
      if(error)throw error;
      if(current()){
        // This is a confirmed absence, not an error; Home can create the row
        // for an eligible trader when they explicitly choose to go online.
        setAvailable(data?tradeAvailabilityActive(data):false);
        setAvailableUntil(data?.available_until||null);
        setRadius(Number(data?.radius_miles)||10);
        setAvailabilityReadFailed(false);
      }
    }catch{
      if(current()){
        setAvailable(null);
        setAvailabilityReadFailed(true);
      }
    }
  },[]);
  useEffect(()=>{
    homeAvailabilityMounted.current=true;
    let active=true;
    let channel:ReturnType<typeof supabase.channel>|null=null;
    let userId:string|undefined;
    const start=async()=>{
      const {data:{user}}=await supabase.auth.getUser();
      if(!active)return;
      userId=user?.id;
      if(!userId){void refreshHomeAvailability();return;}
      channel=supabase.channel('trade-home-availability-'+userId)
        .on('postgres_changes',{event:'*',schema:'public',table:'trade_availability',filter:'user_id=eq.'+userId},
          ()=>{void refreshHomeAvailability(userId);})
        .subscribe(status=>{if(status==='SUBSCRIBED')void refreshHomeAvailability(userId);});
      void refreshHomeAvailability(userId);
    };
    void start().catch(()=>{if(active)void refreshHomeAvailability();});
    const foreground=AppState.addEventListener('change',state=>{
      if(state==='active'&&homeFocused.current)void refreshHomeAvailability(userId);
    });
    const interval=setInterval(()=>{
      if(AppState.currentState==='active'&&homeFocused.current)void refreshHomeAvailability(userId);
    },30000);
    return ()=>{
      active=false;
      homeAvailabilityMounted.current=false;
      homeAvailabilityRequest.current+=1;
      foreground.remove();clearInterval(interval);
      if(channel)void supabase.removeChannel(channel);
    };
  },[refreshHomeAvailability]);
  const homeAvailabilityWasFocused=useRef(active);
  useEffect(()=>{
    if(active&&!homeAvailabilityWasFocused.current)void refreshHomeAvailability();
    homeAvailabilityWasFocused.current=active;
  },[active,refreshHomeAvailability]);

  // Pending invitations from BOTH job systems. Realtime invalidates the
  // authoritative participant-scoped reads; foreground polling closes missed events.
  useEffect(()=>{
    if(!active)return;
    setHomeOffersLoading(true);
    let mounted=true,revision=0;
    let userId:string|undefined;
    let channel:ReturnType<typeof supabase.channel>|null=null;
    let timer:ReturnType<typeof setTimeout>|null=null;
    let loading=false,dirty=false;
    const loadIncoming=async()=>{
      if(!mounted)return;
      if(loading){dirty=true;return;}
      loading=true;const seq=++revision;
      try{
        if(!userId){const {data:{user},error}=await supabase.auth.getUser();if(error||!user)throw error||new Error('Session unavailable');userId=user.id;}
        if(!mounted)return;
        const [urgent,market]=await Promise.all([
          supabase.from('urgent_request_offers').select('id,request_id,distance_miles,eta_minutes,offered_at').eq('tradesperson_id',userId).eq('status','offered').order('offered_at',{ascending:false}).limit(100),
          supabase.from('job_offers').select('id,job_id,distance_miles,eta_minutes,offered_at').eq('tradesperson_id',userId).eq('status','offered').order('offered_at',{ascending:false}).limit(100)
        ]);
        if(urgent.error||market.error)throw urgent.error||market.error;
        const u=urgent.data||[],m=market.data||[];
        const [urgentJobs,marketJobs]=await Promise.all([
          u.length?readJobIdPages(u.map(v=>v.request_id),ids=>supabase.from('urgent_requests').select('id,customer_id,trade,issue,urgency,status,accepted_tradesperson_id,standard_price,created_at,latitude,longitude').in('id',ids)):Promise.resolve({data:[],error:null}),
          m.length?readJobIdPages(m.map(v=>v.job_id),ids=>supabase.from('jobs').select('id,customer_id,trade,issue,job_mode,timing,status,accepted_tradesperson_id,flexible_deadline,standard_price,location_label,latitude,longitude').in('id',ids)):Promise.resolve({data:[],error:null})
        ]);
        if(urgentJobs.error||marketJobs.error)throw urgentJobs.error||marketJobs.error;
        const um=new Map((urgentJobs.data||[]).map(v=>[v.id,v]));
        const mm=new Map((marketJobs.data||[]).map(v=>[v.id,v]));
        const result:HomeOffer[]=[];
        for(const o of u){const j=um.get(o.request_id);if(j&&j.customer_id!==userId&&!j.accepted_tradesperson_id&&j.status==='searching')result.push({offerId:o.id,requestId:j.id,source:'urgent',mapArea:coarseJobArea(j.latitude,j.longitude),requestCreatedAt:j.created_at,trade:j.trade,issue:j.issue,urgency:j.urgency,distance:knownJobEstimate(o.distance_miles),eta:knownJobEstimate(o.eta_minutes),offeredAt:o.offered_at,price:j.standard_price==null?null:Number(j.standard_price)});}
        for(const o of m){const j=mm.get(o.job_id);if(j&&j.customer_id!==userId&&!j.accepted_tradesperson_id&&['posted','offered'].includes(j.status)&&(!j.flexible_deadline||Date.parse(j.flexible_deadline)>Date.now()))result.push({offerId:o.id,requestId:j.id,source:'market',mapArea:coarseJobArea(j.latitude,j.longitude),locationLabel:j.location_label,trade:j.trade,issue:j.issue,jobMode:j.job_mode||'normal',urgency:j.job_mode==='route'?'On My Way':j.job_mode==='street_run'?'Street Run':j.timing||'Flexible request',distance:knownJobEstimate(o.distance_miles),eta:knownJobEstimate(o.eta_minutes),offeredAt:o.offered_at,price:j.standard_price==null?null:Number(j.standard_price)});}
        result.sort((a,b)=>Number(b.source==='urgent')-Number(a.source==='urgent')||Date.parse(b.offeredAt)-Date.parse(a.offeredAt));
        if(mounted&&seq===revision){setIncomingOffers(result);setHomeOffersError(false);}
      }catch{if(mounted&&seq===revision)setHomeOffersError(true);}
      finally{loading=false;if(mounted){setHomeOffersLoading(false);if(dirty){dirty=false;void loadIncoming();}}}
    };
    const invalidate=()=>{if(!mounted||AppState.currentState!=='active'||timer!==null)return;timer=setTimeout(()=>{timer=null;void loadIncoming();},180);};
    const start=async()=>{
      const {data:{user},error}=await supabase.auth.getUser();
      if(!mounted)return;
      if(error||!user){setHomeOffersError(true);setHomeOffersLoading(false);return;}
      userId=user.id;
      try{
        const filter='tradesperson_id=eq.'+userId;
        channel=supabase.channel('trade-home-all-offers-'+userId)
          .on('postgres_changes',{event:'*',schema:'public',table:'urgent_request_offers',filter},invalidate)
          .on('postgres_changes',{event:'*',schema:'public',table:'job_offers',filter},invalidate)
          .on('postgres_changes',{event:'INSERT',schema:'public',table:'tradarr_notifications',filter:'recipient_id=eq.'+userId},invalidate)
          .subscribe(status=>{if(status==='SUBSCRIBED')invalidate();});
      }catch{if(channel){void supabase.removeChannel(channel);channel=null;}}
      void loadIncoming();
    };
    void start().catch(()=>{if(mounted){setHomeOffersError(true);setHomeOffersLoading(false);}});
    const foreground=AppState.addEventListener('change',state=>{if(state==='active')void loadIncoming();});
    const poll=setInterval(()=>{if(AppState.currentState==='active')void loadIncoming();},15000);
    return()=>{mounted=false;revision++;foreground.remove();clearInterval(poll);if(timer!==null)clearTimeout(timer);if(channel)void supabase.removeChannel(channel);};
  },[active,offersRefreshKey]);

  useEffect(() => {
    if(!active)return;
    let mounted = true;
    const loadActive = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!mounted || !user) return;
        const [standard, urgent] = await Promise.all([
          supabase.from('jobs').select('id,status').eq('accepted_tradesperson_id', user.id),
          supabase.from('urgent_requests').select('id,status').eq('accepted_tradesperson_id', user.id),
        ]);
        if (standard.error || urgent.error) {
          if (mounted) setActiveJobCount(null);
          return;
        }
        const open = new Set(['accepted', 'en_route', 'arrived', 'in_progress', 'active']);
        const total = [...(standard.data || []), ...(urgent.data || [])]
          .filter(job => open.has(String(job.status))).length;
        if (mounted) setActiveJobCount(total);
      } catch {
        if (mounted) setActiveJobCount(null);
      }
    };
    loadActive();
    return () => { mounted = false; };
  }, [active,offersRefreshKey]);

  const durationToUntil = (value: string) => {
    const now = new Date();
    if (value === '1 hour') return new Date(now.getTime() + 60 * 60 * 1000).toISOString();
    if (value === '2 hours') return new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString();
    if (value === '4 hours') return new Date(now.getTime() + 4 * 60 * 60 * 1000).toISOString();

    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return end.toISOString();
  };

  const saveAvailability = async (
    fields:Partial<{
      is_available:boolean;available_until:string|null;radius_miles:number;
      location_mode:'work_area';work_area_label:string;work_area_latitude:number;work_area_longitude:number;
    }>,
    operation:{duration?:string;area?:{name:string;lat:number;lng:number}}={},
  )=>{
    if(homeAvailabilityWrite.current)return;
    // Set the guard synchronously, before the first await or React render.
    homeAvailabilityWrite.current=true;
    homeAvailabilityRequest.current+=1;
    setSavingAvailability(true);
    if(operation.area)setRadarBusy(operation.area.name);
    let userId:string|undefined;
    try{
      const {data:{user},error:authError}=await supabase.auth.getUser();
      if(authError||!user)throw new Error('Session unavailable');
      userId=user.id;
      const {data:saved,error}=await supabase.from('trade_availability')
        .upsert({user_id:userId,...fields,updated_at:new Date().toISOString()},{onConflict:'user_id'})
        .select('is_available,available_until,radius_miles').maybeSingle();
      if(error||!saved)throw error??new Error('Availability was not confirmed');
      if(!homeAvailabilityMounted.current)return;
      const confirmed=tradeAvailabilityActive(saved);
      if(fields.is_available!==undefined&&confirmed!==fields.is_available){
        throw new Error('The requested availability was not confirmed.');
      }
      setAvailable(confirmed);
      setAvailableUntil(saved.available_until||null);
      setRadius(Number(saved.radius_miles)||10);
      setAvailabilityReadFailed(false);
      if(operation.duration)setDuration(operation.duration);
      if(operation.area){
        const area=operation.area;
        setLocationMode('work_area');
        setPreviewArea({latitude:area.lat,longitude:area.lng,label:area.name});
        if(homeFocused.current)Alert.alert('Work area updated','Your work area is now '+area.name+'.');
      }
    }catch(error){
      if(!homeAvailabilityMounted.current)return;
      // Re-read after a lost response instead of guessing whether it committed.
      setAvailable(null);
      setAvailabilityReadFailed(true);
      if(!homeFocused.current)return;
      if(error&&typeof error==='object'&&'code' in error&&error.code==='23503'){
        Alert.alert('Complete your tradesperson profile',
          'Set up and save your professional profile before receiving job offers. Your customer view will remain available.',[
            {text:'Not now',style:'cancel'},
            {text:'Open profile',onPress:()=>navigate('tradeProfile')},
          ]);
      }else{
        Alert.alert('Could not confirm work preferences',
          typeof userId==='string'?'Check your connection and try again.':'Please sign in again and try again.');
      }
    }finally{
      homeAvailabilityWrite.current=false;
      if(homeAvailabilityMounted.current){
        setSavingAvailability(false);setRadarBusy(null);
        void refreshHomeAvailability(userId);
      }
    }
  };

  const changeAvailable=(next:boolean)=>{
    if(available===null){void refreshHomeAvailability();return;}
    void saveAvailability({is_available:next,available_until:next?durationToUntil(duration):null});
  };

  const changeDuration=(value:string)=>{
    if(homeAvailabilityWrite.current||available===null)return;
    if(!available){setDuration(value);return;}
    // Amend expiry only; do not turn a potentially now-offline account back on.
    void saveAvailability({available_until:durationToUntil(value)},{duration:value});
  };

  const changeRadius=(value:number)=>{
    // Changing the radius must not toggle visibility or restart the timer.
    void saveAvailability({radius_miles:value});
  };

  // Location presets, not fabricated live demand numbers.
  const demandAreas = [
    { name: 'LE5 · Evington / Hamilton', lat: 52.637, lng: -1.075 },
    { name: 'LE2 · Oadby / Stoneygate', lat: 52.607, lng: -1.087 },
    { name: 'LE4 · Belgrave / Birstall', lat: 52.670, lng: -1.120 },
  ];

  const workDemandArea=(area:(typeof demandAreas)[number])=>{
    // Selecting a region does not opt the trader into job offers.
    void saveAvailability({
      location_mode:'work_area',work_area_label:area.name,
      work_area_latitude:area.lat,work_area_longitude:area.lng,
    },{area});
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
  const [greetingFirst, greetingSecond] = greeting.split(' ');

  return (
    <TradeShell current="tradeHome" navigate={navigate} androidHeader onTabReselect={()=>{setShowHomeMore(false);setShowHomeExtras(false);setShowHomePulse(false);setShowPlanning(false);setShowWorkSettings(false)}}>
      <CompactDashboardFrame backgroundColor={theme.colors.white} onViewport={setHomeViewport} contentStyle={[styles.premiumPage,styles.refinedHomePage,shortHome&&styles.refinedHomeShortPage,ANDROID_TRADE_UI&&styles.androidHomePage,{paddingTop:firstFold.topPadding}]}>
        <View style={{minHeight:homeViewport>0?firstFold.foldHeight:undefined,gap:firstFold.gap}}>
        <View onLayout={e=>{const height=Math.ceil(e.nativeEvent.layout.height);setHomeHeaderHeight(prev=>prev===height?prev:height)}} style={[styles.premiumTopRow,styles.refinedHomeHeader,ANDROID_TRADE_UI&&styles.androidHomeHeader,{marginBottom:0,flexShrink:0}]}>
          <MotionPressable style={[styles.premiumHeaderAvatar,styles.referenceHomeAvatar,ANDROID_TRADE_UI&&styles.androidHomeAvatar]} onPress={() => navigate('tradeProfile')}
            accessibilityRole="button" accessibilityLabel="Open your profile">
            {profileAvatar
              ? <Image source={{ uri: profileAvatar }} style={[styles.premiumHeaderAvatarImage,{width:45,height:45,borderRadius:24}]} />
              : <Text style={[styles.premiumHeaderAvatarText, { fontSize: 18, fontWeight: '600' },ANDROID_TRADE_UI&&{color:theme.colors.ink}]}>{(profileName || firstName || 'T').charAt(0).toUpperCase()}</Text>}
          </MotionPressable>
          <View style={{flex:1,minWidth:0}}>
            <Text style={[styles.referenceGreeting,ANDROID_TRADE_UI&&styles.androidHeaderSecondary]}>Good {greetingSecond.toLowerCase()}</Text>
            <Text style={[styles.referenceHomeName,ANDROID_TRADE_UI&&styles.androidHomeName]} numberOfLines={ANDROID_TRADE_UI?2:1} adjustsFontSizeToFit={!ANDROID_TRADE_UI} minimumFontScale={0.8}>{firstName}</Text>
          </View>
          {active&&<GuideButton role="tradesperson" topic="home" light={ANDROID_TRADE_UI}/>}
          <MotionPressable style={[styles.referenceHomeBell,ANDROID_TRADE_UI&&styles.androidHomeBell]} onPress={openActivity} accessibilityRole="button" accessibilityLabel="Open notifications">
            <Bell size={23} strokeWidth={1.9} color={ANDROID_TRADE_UI?theme.colors.white:theme.colors.ink}/>
          </MotionPressable>
        </View>

        <View style={[styles.referenceHomeMapCard,ANDROID_TRADE_UI&&styles.androidHomeMapCard]}>
          <View style={[styles.referenceHomeMapCanvas,{height:homeMapHeight}]}>
            <View style={styles.premiumMapPreview}>
              <WorkAreaMapPreview
                latitude={homeMapDeviceArea?.latitude ?? previewArea?.latitude ?? 52.6369}
                longitude={homeMapDeviceArea?.longitude ?? previewArea?.longitude ?? -1.1398}
                showPin={Boolean(homeMapDeviceArea||previewArea)}
                trade={profileTrade}
                secondaryTrades={profileSecondaryTrades}
                active={active}
                immediate
                homeMode={homeMapMode}
                homeJobs={homeMapJobs}
                centreRequest={homeMapCentreRequest}
                onHomeJob={id=>{const offer=availableHomeOffers.find(o=>o.offerId===id);if(offer)reviewIncoming(offer)}}
                onHomeMerchant={()=>navigate('tradeMap')}
              />
            </View>
            <View pointerEvents="none" style={[styles.referenceMapStatus,{width:homeOnline===null?132:91},ANDROID_TRADE_UI&&styles.androidHomeMapStatus]}>
              <StatusSwap value={homeOnline}>
                <LiveStatusDot active={active} online={homeOnline===true} style={{width:8,height:8}}/>
                <Text style={[styles.referenceMapStatusText,ANDROID_TRADE_UI&&{color:theme.colors.ink}]} numberOfLines={1}>{homeOnline===null?'Checking status':homeOnline?'Online':'Offline'}</Text>
              </StatusSwap>
            </View>
            <View style={styles.homeMapControls}>
              <MotionPressable style={styles.homeMapControl} onPress={locateHomeMap} disabled={homeMapLocating} accessibilityRole="button" accessibilityLabel="Find your location on the map">
                {homeMapLocating?<ActivityIndicator color={theme.colors.ink}/>:<Crosshair size={20} color={theme.colors.ink} strokeWidth={2}/>}
              </MotionPressable>
              <MotionPressable style={[styles.homeMapControl,styles.homeMapExplore]} onPress={()=>navigate('tradeMap')} accessibilityRole="button" accessibilityLabel="Explore full map">
                <Maximize2 size={16} color={theme.colors.ink}/>{!stackHomeChoices&&<Text style={styles.homeMapControlText}>Explore map</Text>}
              </MotionPressable>
            </View>
            <View style={styles.homeMapModes} accessibilityLabel="Map layers">
              {([{key:'jobs',label:'Jobs',Icon:BriefcaseBusiness},{key:'merchants',label:'Merchants',Icon:Package}] as const).map(({key,label,Icon})=><MotionPressable key={key} style={[styles.homeMapMode,homeMapMode===key&&styles.homeMapModeSelected]} accessibilityRole="button" accessibilityState={{selected:homeMapMode===key}} onPress={()=>setHomeMapMode(key)}><Icon size={15} color={homeMapMode===key?'white':theme.colors.ink}/><Text style={[styles.homeMapModeText,homeMapMode===key&&{color:'white'}]}>{label}</Text></MotionPressable>)}
            </View>
            <HomeAvailabilityButton online={homeOnline} busy={savingAvailability} failed={availabilityReadFailed} compact={homeMapHeight<230&&homeFontScale<=1.25}
              remaining={homeAvailabilityTime(availableUntil,homeClock)} area={quietDistrict||''}
              onToggle={()=>changeAvailable(homeOnline!==true)}/>
          </View>
        </View>

        <View onLayout={e=>{const height=Math.ceil(e.nativeEvent.layout.height);setHomeRequestsLayout(prev=>prev.key===requestLayoutKey&&prev.height===height?prev:{key:requestLayoutKey,height})}} style={[styles.referenceRequestSheet,ANDROID_TRADE_UI&&styles.androidRequestSheet,firstFold.compact&&styles.compactHomeRequestSheet,{flexShrink:0}]}>
          <View style={[styles.referenceRequestsHeading,ANDROID_TRADE_UI&&{flexWrap:'wrap'}]}>
            <Text accessibilityRole="header" style={styles.referenceRequestsTitle}>New requests</Text>
            {newestOffer?<View style={styles.referenceRequestsPagination}>
              <MotionPressable accessibilityRole="button" accessibilityLabel="See all job requests" onPress={()=>setShowHomeOffers(true)} style={styles.tradeSmallTarget}><Text style={styles.referenceRequestsCount}>{offerIndex+1} of {homeOffers.length}</Text></MotionPressable>
              <MotionPressable accessibilityRole="button" accessibilityLabel="Previous request" disabled={offerIndex===0} onPress={()=>moveHomeOffer(offerIndex-1)} style={[styles.referencePageArrow,ANDROID_TRADE_UI&&styles.androidPageArrow,offerIndex===0&&styles.referencePageArrowDisabled]}><ArrowLeft size={15} color={offerIndex===0?'#B7C1BF':theme.colors.ink}/></MotionPressable>
              <MotionPressable accessibilityRole="button" accessibilityLabel="Next request" disabled={offerIndex===homeOffers.length-1} onPress={()=>moveHomeOffer(offerIndex+1)} style={[styles.referencePageArrow,ANDROID_TRADE_UI&&styles.androidPageArrow,offerIndex<homeOffers.length-1&&styles.referencePageArrowNext,offerIndex===homeOffers.length-1&&styles.referencePageArrowDisabled]}><ArrowRight size={15} color={offerIndex<homeOffers.length-1?'white':'#B7C1BF'}/></MotionPressable>
            </View>:<MotionPressable accessibilityRole="button" style={styles.tradeSmallTarget} onPress={()=>emptyHomeRadar?openJobs('history','all'):setShowHomeOffers(true)}><Text style={styles.referenceRequestsCount}>{emptyHomeRadar?'Past requests ›':'See all ›'}</Text></MotionPressable>}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0}} contentContainerStyle={styles.referenceRequestFilters} accessibilityLabel="Filter incoming requests">
            {([{id:'all',label:'All'},{id:'urgent',label:'Urgent'},{id:'flexible',label:'Flexible'},{id:'route',label:'On my way'},{id:'street_run',label:'Street run'}] as const).map(item=>{
              const chosen=homeRequestFilter===item.id;
              const count=item.id==='all'?availableHomeOffers.length:availableHomeOffers.filter(o=>homeRequestKind(o)===item.id).length;
              return <MotionPressable key={item.id} accessibilityRole="button" accessibilityState={{selected:chosen}} accessibilityLabel={item.label+' requests, '+count} onPress={()=>{setHomeRequestFilter(item.id);setHomeOfferIndex(0)}} style={[styles.referenceRequestFilter,ANDROID_TRADE_UI&&{minHeight:44},chosen&&styles.referenceRequestFilterSelected]}>
                <Text style={[styles.referenceRequestFilterText,chosen&&styles.referenceRequestFilterTextSelected,item.id==='urgent'&&count>0&&{color:'#B42318'}]}>{item.label}{(item.id==='all'||item.id==='urgent')&&count>0?' · '+count:''}</Text>
              </MotionPressable>
            })}
          </ScrollView>
          {lastHiddenHomeOfferId&&<View style={styles.tradeInlineNotice} accessibilityLiveRegion="polite"><Text style={styles.tradeNoticeCopy}>Request hidden from Home</Text><MotionPressable accessibilityRole="button" onPress={undoHideHomeOffer} style={styles.tradeSmallTarget}><Text style={styles.tradeNoticeAction}>Undo</Text></MotionPressable></View>}
          {newestOffer?<View style={{overflow:'hidden'}} accessibilityLiveRegion="polite" onTouchStart={e=>{swipeStart.current={x:e.nativeEvent.pageX,y:e.nativeEvent.pageY}}} onTouchMove={e=>{const start=swipeStart.current;if(!start||reduceOfferMotion||homeOffers.length<2)return;const dx=e.nativeEvent.pageX-start.x,dy=e.nativeEvent.pageY-start.y;if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.5)offerSlide.setValue(Math.max(-100,Math.min(100,dx*.65)));}} onTouchCancel={()=>{swipeStart.current=null;Animated.timing(offerSlide,{toValue:0,duration:160,useNativeDriver:true}).start()}} onTouchEnd={e=>{const start=swipeStart.current;swipeStart.current=null;if(!start)return;const dx=e.nativeEvent.pageX-start.x,dy=e.nativeEvent.pageY-start.y;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5)moveHomeOffer(offerIndex+(dx<0?1:-1));else Animated.timing(offerSlide,{toValue:0,duration:160,useNativeDriver:true}).start()}}>
            <Animated.View style={{transform:[{translateX:offerSlide}]}}>
              <HomeReferenceRequestCard trade={newestOffer.trade} compact={firstFold.compact}
                title={homeRequestTitle(postedBrief(newestOffer.issue).title||newestOffer.issue)}
                detail={homeRequestDetail(postedBrief(newestOffer.issue).body)}
                location={homePublicArea(newestOffer.locationLabel)}
                kind={urgentHomeOffer?'Urgent · ASAP':homeRequestKind(newestOffer)==='route'?'On my way':homeRequestKind(newestOffer)==='street_run'?'Street run':'Flexible'}
                age={homeOfferAge(newestOffer.offeredAt,homeClock)} distance={newestOffer.distance} score={homeScore}
                urgent={urgentHomeOffer} countdown={countdownLabel(homeRemaining)}
                budget={urgentHomeOffer?'Confirm fee':customerBudgetLabel(budgetRangeFromIssue(newestOffer.issue),newestOffer.price)} stale={homeOffersError||homeOffersLoading}
                onPass={()=>hideHomeOffer(newestOffer.offerId)} onReview={()=>reviewIncoming(newestOffer)}/>
            </Animated.View>
          </View>:emptyHomeRadar?<View style={{backgroundColor:'white',borderRadius:22,padding:19,gap:12,alignItems:'center',borderWidth:1,borderColor:'#E2E9E6'}}>
          {active?<HomeQuietRadar/>:null}
          <Text style={{fontSize:11,fontWeight:'800',letterSpacing:1.3,color:'#788B8C'}}>{currentHomeOffers.length?'NO REQUESTS LEFT TO REVIEW':'NO REQUESTS YET'}</Text>
          <Text style={{fontWeight:'900',fontSize:22,color:'#10272C',letterSpacing:-.7,textAlign:'center'}}>It's quiet {quietDistrict?'in '+quietDistrict:'in your area'} right now</Text>
          <Text style={{color:'#566B6F',fontSize:14,lineHeight:20,textAlign:'center'}}>{available===null?'Check your saved availability to receive new requests.':available?"You're online. New requests matching your trade and work area will appear here.":"You're offline, so you won't receive new live job offers. Go online to receive matching requests."}</Text>
          <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'center',gap:8}}>
            {available===true?<View style={{flexDirection:'row',alignItems:'center',gap:6,paddingVertical:10}}><LiveStatusDot active={active} online style={{width:9,height:9}}/><Text style={{fontSize:12,fontWeight:'800',color:'#236F5B'}}>Online · ready for requests</Text></View>:<MotionPressable accessibilityRole="button" disabled={savingAvailability||(available===null&&!availabilityReadFailed)} onPress={()=>changeAvailable(true)} style={{backgroundColor:'#10272C',borderRadius:25,paddingHorizontal:17,paddingVertical:12,flexDirection:'row',alignItems:'center',gap:7,opacity:savingAvailability?.6:1}}><Power size={17} color="white"/><Text style={{fontWeight:'800',fontSize:13,color:'white'}}>{savingAvailability?'Updating…':available===null?'Check status':'Go online'}</Text></MotionPressable>}
            <MotionPressable accessibilityRole="button" accessibilityState={{expanded:showQuietRadius}} onPress={()=>setShowQuietRadius(v=>!v)} style={{borderWidth:1,borderColor:'#D4DFDB',borderRadius:25,paddingHorizontal:15,paddingVertical:12,flexDirection:'row',alignItems:'center',gap:6}}><Crosshair size={17} color="#10272C"/><Text style={{fontWeight:'800',fontSize:13,color:'#10272C'}}> {radius>=50?'Work area':'Widen my area'}</Text></MotionPressable>
          </View>
          {showQuietRadius&&<View style={{alignSelf:'stretch',padding:12,gap:8,backgroundColor:'#F4F7F5',borderRadius:14}}><Text style={{fontWeight:'800',color:'#10272C'}}>Work radius · {radius} mi</Text><Text style={{fontSize:12,color:'#566B6F'}}>Choose how far you're happy to travel.</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>{[5,10,15,25,50].map(value=><MotionPressable key={value} accessibilityRole="button" accessibilityState={{selected:radius===value}} disabled={savingAvailability} onPress={()=>{if(value===radius)setShowQuietRadius(false);else changeRadius(value)}} style={{borderWidth:1,borderColor:'#D4DFDB',backgroundColor:radius===value?'#10272C':'white',paddingHorizontal:11,paddingVertical:9,borderRadius:18}}><Text style={{fontWeight:'800',fontSize:12,color:radius===value?'white':'#10272C'}}>{value} mi</Text></MotionPressable>)}</View></View>}
         </View>:homeOffersLoading?<View style={{padding:18,backgroundColor:'white',borderRadius:18,flexDirection:'row',alignItems:'center',gap:9}}><ActivityIndicator color="#236F5B"/><Text style={{color:'#566B6F'}}>Checking incoming requests…</Text></View>:homeOffersError?null:<View style={{backgroundColor:'white',borderRadius:16,padding:14,gap:7}}><Text style={{fontWeight:'800',fontSize:14,color:'#10272C'}}>No matching requests</Text><Text style={{fontSize:12,color:'#647976'}}>Try another filter to see available work.</Text><MotionPressable accessibilityRole="button" onPress={()=>{setHomeRequestFilter('all');setHomeOfferIndex(0)}}><Text style={{fontSize:12,color:'#20565A',fontWeight:'800'}}>Show all requests →</Text></MotionPressable></View>}
        </View>
        {homeOffersError&&!newestOffer&&<MotionPressable accessibilityRole="button" onPress={()=>setOffersRefreshKey(v=>v+1)} style={styles.homeIncomingRetry}><RotateCw size={17} color={theme.colors.coralDark}/><Text style={{flex:1,color:theme.colors.coralDark,fontSize:12,fontWeight:'700'}}>Couldn’t check incoming jobs · tap to retry</Text></MotionPressable>}
        </View>

        {emptyHomeRadar?<View style={{gap:9}}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={{color:'#10272C',fontWeight:'900',fontSize:18}}>While you wait</Text><MotionPressable accessibilityRole="button" onPress={()=>setShowHomeExtras(true)}><Text style={{color:'#236F5B',fontSize:12,fontWeight:'800'}}>More ›</Text></MotionPressable></View>
          {([{title:profileCompletion===null||profileCompletion===100?'Your profile':'Finish your profile',sub:profileCompletion===null?'Review profile details':profileCompletion+'% complete',Icon:UserRound,tint:'#DEEFE7',color:'#236F5B',action:()=>navigate('tradeProfile'),progress:true},{title:'Chase an invoice',sub:'Review invoices and payments',Icon:ClipboardList,tint:'#FCF0DA',color:'#A86F1B',action:()=>navigate('tradeInvoices'),progress:false},{title:'Make a quote',sub:'Ready for your next job',Icon:FileText,tint:'#E3EBEF',color:'#35535E',action:()=>navigate('tradeQuotes'),progress:false}]).map(item=><MotionPressable key={item.title} accessibilityRole="button" onPress={item.action} style={{backgroundColor:'white',borderRadius:17,padding:11,flexDirection:'row',alignItems:'center',gap:10,borderWidth:1,borderColor:'#E2E9E6'}}><View style={{width:39,height:39,borderRadius:13,backgroundColor:item.tint,alignItems:'center',justifyContent:'center'}}><item.Icon size={21} color={item.color}/></View><View style={{flex:1,gap:3}}><Text style={{fontWeight:'900',fontSize:14,color:'#10272C'}}>{item.title}</Text><Text style={{color:'#687D80',fontSize:12}}>{item.sub}</Text>{item.progress&&profileCompletion!==null&&<View accessibilityRole="progressbar" accessibilityLabel="Profile completion" accessibilityValue={{min:0,max:100,now:profileCompletion}} style={{height:4,borderRadius:9,backgroundColor:'#E8EEEB',overflow:'hidden'}}><View style={{height:4,width:(Math.min(100,Math.max(0,profileCompletion))+'%') as `${number}%`,backgroundColor:'#28876B',borderRadius:9}}/></View>}</View><ChevronRight size={19} color="#8B9B9D"/></MotionPressable>)}</View>:<>
        <View style={[styles.tradeDiscoverIntro,styles.referenceHomeIntro]}>
          <Text style={[styles.tradeDiscoverTitle,{flex:1}]}>Find your next job</Text>
          <MotionPressable style={styles.refinedHomeMoreButton} onPress={()=>setShowHomeExtras(true)}
            accessibilityRole="button" accessibilityLabel="More business tools, opportunities and work preferences">
            <Text style={styles.refinedHomeMoreText}>More</Text><ChevronRight size={15} color={theme.colors.teal}/>
          </MotionPressable>
        </View>
        <MotionPressable style={[styles.tradeDiscoverMain,styles.referenceJobOffer,newestOffer&&styles.referenceOfferSecondary]} onPress={() => setShowHomeOffers(true)}
          accessibilityRole="button" accessibilityLabel="View all matched job offers">
          <View style={[styles.referenceOfferGlyph,newestOffer&&{backgroundColor:theme.colors.tealTint}]}><Search size={23} color={newestOffer?theme.colors.teal:theme.colors.white} strokeWidth={2.2}/></View>
          <View style={{flex:1,minWidth:0}}>
            <Text style={[styles.referenceOfferTitle,newestOffer&&{color:theme.colors.ink}]}>View job offers</Text>
            <Text style={[styles.referenceOfferHint,newestOffer&&{color:theme.colors.muted}]}>{homeOffersError?'Check your connection':homeOffersLoading?'Checking for offers…':homeOffers.length?homeOffers.length+' ready to review':'Matched to your trade and area'}</Text>
          </View>
          <View style={[styles.referenceOfferArrow,newestOffer&&{backgroundColor:theme.colors.tealTint}]}><ArrowRight size={20} color={newestOffer?theme.colors.teal:theme.colors.white} strokeWidth={2.4}/></View>
        </MotionPressable>

        <View style={styles.referenceHomeQuickGrid}>
          {([
            {label:'Urgent call-outs',Icon:Zap,orange:true,hint:incomingOffers.length?incomingOffers.length+' ready to review':'View urgent nearby call-out offers',action:()=>openJobs('offers', 'urgent')},
            {label:'Flexible jobs',Icon:CalendarDays,orange:false,hint:'View scheduled and flexible job offers',action:()=>openJobs('offers', 'flexible')},
            {label:'Route jobs',Icon:Route,orange:false,hint:'Open On My Way and Street Run',action:()=>navigate('tradeRoutes')},
            {label:'Merchants nearby',Icon:MapPin,orange:false,hint:'Find nearby trade suppliers',action:()=>navigate('tradeMap')},
          ]).map(({label,Icon,orange,hint,action})=><MotionPressable key={label}
            style={[styles.referenceHomeQuickTile,shortHome&&{minHeight:64},homeFontScale>1.4&&{flexBasis:'100%'}]}
            onPress={action} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint}>
            <View style={[styles.referenceQuickGlyph,orange&&{backgroundColor:theme.colors.coralTint}]}>
              <Icon size={22} strokeWidth={2} color={orange?theme.colors.coralDark:theme.colors.darkTeal}/>
            </View>
            <Text style={styles.referenceQuickLabel}>{label}</Text><ChevronRight size={15} color={theme.colors.muted}/>
          </MotionPressable>)}
        </View>

        </>}
        <MotionPressable style={styles.referenceActiveJobs} onPress={()=>openJobs('active', 'all')} accessibilityRole="button" accessibilityLabel="View accepted active jobs">
          <View style={styles.referenceActiveGlyph}><BriefcaseBusiness size={21} strokeWidth={2} color={theme.colors.darkTeal}/></View>
          <Text style={styles.referenceActiveTitle}>Active jobs</Text>
          <View style={styles.referenceActiveCount}><Text style={styles.referenceActiveCountText}>{activeJobCount===null?'View jobs':activeJobCount+' active'}</Text></View><ChevronRight size={16} color={theme.colors.muted}/>
        </MotionPressable>

      </CompactDashboardFrame>
      <Modal visible={active&&showHomeOffers} animationType="slide" presentationStyle="pageSheet" onRequestClose={()=>setShowHomeOffers(false)}>
        <ModalSafeArea style={{flex:1,backgroundColor:'#F1F5F3'}}><View style={[styles.dashboardDetailHeader,{paddingVertical:12}]}><View style={{flex:1}}><Text style={styles.tradeDiscoverTitle}>Job offers</Text><Text style={{color:theme.colors.muted}}>{currentHomeOffers.length} ready to review</Text></View><MotionPressable accessibilityRole="button" accessibilityLabel="Close job offers" onPress={()=>setShowHomeOffers(false)} style={styles.dashboardPageButton}><X size={22} color={theme.colors.teal}/></MotionPressable></View><ScrollView contentContainerStyle={{padding:16,gap:12,paddingBottom:28}}>{currentHomeOffers.map(o=><View key={o.offerId} style={{backgroundColor:'white',borderRadius:18,padding:15,gap:10,borderWidth:1,borderColor:o.source==='urgent'?'#B42318':'#DCE7E2'}}>{o.source==='urgent'&&<View style={{backgroundColor:'#B42318',borderRadius:9,padding:8,flexDirection:'row',alignItems:'center',gap:6}}><Zap size={15} color="white"/><Text style={{color:'white',fontWeight:'900'}}>URGENT CALL-OUT · ASAP</Text></View>}<Text style={{color:theme.colors.teal,fontWeight:'800'}}>{o.trade} · {o.source==='urgent'?'ASAP':o.urgency}</Text><Text style={{fontWeight:'900',fontSize:18,color:theme.colors.ink}}>{postedBrief(o.issue).title||o.issue}</Text><Text style={{color:theme.colors.muted}}>{Number.isFinite(o.distance)?o.distance.toFixed(1)+' mi · ':''}{o.source==='urgent'?'Confirm your call-out fee':'Customer budget (not agreed): '+customerBudgetLabel(budgetRangeFromIssue(o.issue),o.price)}</Text><MotionPressable accessibilityRole="button" onPress={()=>reviewIncoming(o)} style={[styles.homeIncomingReview,o.source==='urgent'&&{backgroundColor:'#B42318'}]}><Text style={styles.homeIncomingReviewText}>{o.source==='urgent'?'Review urgent call-out':'Review offer'}</Text><ArrowRight size={18} color="white"/></MotionPressable></View>)}{!currentHomeOffers.length&&<Text style={{color:theme.colors.muted}}>{homeOffersError?'Could not refresh offers.':homeOffersLoading?'Loading offers…':'No job offers waiting.'}</Text>}<MotionPressable accessibilityRole="button" onPress={()=>setOffersRefreshKey(v=>v+1)} style={styles.compactUtilityRow}><RotateCw size={18} color={theme.colors.teal}/><Text style={styles.compactUtilityTitle}>Refresh offers</Text></MotionPressable></ScrollView></ModalSafeArea>
      </Modal>
      <Modal visible={active&&showHomeExtras} animationType="slide" presentationStyle="pageSheet" onRequestClose={()=>setShowHomeExtras(false)}>
        <ModalSafeArea style={styles.dashboardDetail}>
          <View style={styles.dashboardDetailHeader}>
            <Text style={styles.tradeDiscoverTitle}>More</Text>
            <MotionPressable style={styles.dashboardPageButton} onPress={()=>setShowHomeExtras(false)} accessibilityRole="button" accessibilityLabel="Close more tools and settings"><X size={22} color={theme.colors.teal}/></MotionPressable>
          </View>
          <ScrollView contentContainerStyle={{paddingHorizontal:18,paddingTop:16,paddingBottom:24}}>
        <MotionPressable onPress={()=>navigate('tradeGrid')} style={[styles.tradeGridHomeCard,styles.compactGridHome]}
          accessibilityRole="button" accessibilityLabel="Publish your spare time on Grid">
          <View style={[styles.tradeGridHomeIcon,{width:35,height:35,borderRadius:11}]}><Route size={23} color={theme.colors.teal}/></View>
          <View style={{flex:1}}><Text style={styles.tradeGridHomeTitle}>A gap in your diary?</Text>
            <Text style={styles.tradeGridHomeSub}>Publish a Grid slot for local enquiries.</Text></View>
          <ChevronRight color={theme.colors.teal} size={20}/>
        </MotionPressable>
        <View style={styles.compactUrgentRow}>
          <MotionPressable style={styles.compactUrgentLink} onPress={()=>openJobs('offers','urgent')} accessibilityRole="button" accessibilityLabel="Review urgent job matches">
            <View style={styles.compactUtilityIcon}><Zap size={19} color={theme.colors.coralDark}/></View>
            <View style={{flex:1,minWidth:0}}><Text style={styles.compactUtilityTitle}>Urgent job matches</Text><Text style={styles.compactUtilitySub}>{incomingOffers.length?incomingOffers.length+' ready to review':'No current matches'}</Text></View>
            <ChevronRight size={17} color={theme.colors.teal}/>
          </MotionPressable>
          <MotionPressable style={styles.compactRefreshButton} onPress={()=>setOffersRefreshKey(value=>value+1)} accessibilityRole="button" accessibilityLabel="Refresh incoming opportunities"><RotateCw size={17} color={theme.colors.teal}/></MotionPressable>
        </View>

        <MotionPressable style={styles.compactUtilityRow} onPress={()=>setShowHomePulse(v=>!v)} accessibilityRole="button" accessibilityState={{expanded:showHomePulse}}>
          <View style={styles.compactUtilityIcon}><TrendingUp size={19} color={theme.colors.teal}/></View>
          <View style={{flex:1,minWidth:0}}><Text style={styles.compactUtilityTitle}>Tradar Pulse</Text><Text style={styles.compactUtilitySub}>Local demand & opportunities</Text></View>
          <ChevronRight size={18} color={theme.colors.teal} style={showHomePulse?{transform:[{rotate:'90deg'}]}:undefined}/>
        </MotionPressable>
        {showHomePulse&&<TradarrPulse onOpen={()=>navigate('tradePulse')} onProfile={()=>navigate('tradeProfile')}/>}
        <MotionPressable style={styles.compactUtilityRow} onPress={()=>setShowHomeMore(v=>!v)} accessibilityRole="button" accessibilityState={{expanded:showHomeMore}}>
          <View style={styles.compactUtilityIcon}><AppIcon icon={{ios:'slider.horizontal.3',android:'tune'}} size={19} color={theme.colors.teal}/></View>
          <View style={{flex:1,minWidth:0}}><Text style={styles.compactUtilityTitle}>Business & settings</Text><Text style={styles.compactUtilitySub}>{profileCompletion===100?'Profile complete · preferences':profileCompletion===null?'Profile & preferences':profileCompletion+'% profile complete · preferences'}</Text></View>
          <ChevronRight size={18} color={theme.colors.teal} style={showHomeMore?{transform:[{rotate:'90deg'}]}:undefined}/>
        </MotionPressable>
        {showHomeMore&&<>
        <MotionPressable style={styles.premiumProgress} onPress={() => navigate('tradeProfile')}
          accessibilityRole="button" accessibilityLabel="Continue setting up your trade profile">
          <View style={styles.premiumProgressCircle}><Text style={styles.premiumProgressPercent}>{profileCompletion===null?"—":profileCompletion+"%"}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.premiumProgressTitle}>{profileCompletion === null ? 'Your profile' : profileCompletion === 100 ? 'Your profile is complete' : 'Finish your profile'}</Text>
            <Text style={styles.premiumProgressSub}>Help customers trust you</Text>
          </View>
          <View style={styles.premiumSmallButton}><Text style={styles.premiumSmallButtonText}>{profileCompletion === null || profileCompletion === 100 ? 'View' : 'Continue'}</Text></View>
        </MotionPressable>

        <View style={styles.proReferenceSettingsList}>
        <MotionPressable style={styles.proV3DetailsToggle} onPress={()=>{setShowHomeExtras(false);openWorkPreferences()}}
          accessibilityRole="button" accessibilityLabel="Open work preferences">
          <View style={styles.proV3DetailsIcon}><SlidersHorizontal size={19} color={theme.colors.teal}/></View>
          <View style={{flex:1}}><Text style={styles.proV3DetailsTitle}>Work Preferences</Text><Text style={styles.proV3DetailsSub}>Service area, map privacy and working hours</Text></View>
          <ChevronRight size={19} color={theme.colors.teal}/>
        </MotionPressable>
        <MotionPressable
          style={styles.proV3DetailsToggle}
          onPress={() => setShowWorkSettings(value => !value)}
          accessibilityRole="button"
          accessibilityState={{ expanded: showWorkSettings }}
        >
          <View style={styles.proV3DetailsIcon}>
            <AppIcon icon={{ ios: 'slider.horizontal.3', android: 'tune' }} size={19} color="#456A82" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.proV3DetailsTitle}>Live job matching</Text>
            <Text style={styles.proV3DetailsSub}>{duration} · {radius} mi</Text>
          </View>
          <AppIcon icon={{ ios: showWorkSettings ? 'chevron.up' : 'chevron.down', android: showWorkSettings ? 'expand_less' : 'expand_more' }} size={18} color="#9EB0C2" />
        </MotionPressable>
        {showWorkSettings ? (
          <>
        <View style={styles.proV3ControlCard}>
          <View style={styles.proV3ControlHeader}>
            <View>
              <Text style={styles.proV3ControlTitle}>Availability window</Text>
              <Text style={styles.proV3ControlSub}>Automatically come off the live list later.</Text>
            </View>
            <Text style={styles.proV3ControlValue}>{duration}</Text>
          </View>
          <View style={styles.tradeChipWrap}>
            {['1 hour', '2 hours', '4 hours', 'All day'].map(item => (
              <MotionPressable
                key={item}
                style={[styles.tradeChip, duration === item && styles.tradeChipActive]}
                disabled={savingAvailability||available===null}
                onPress={() => changeDuration(item)}
              >
                <Text style={[styles.tradeChipText, duration === item && { color: C.white }]}>{item}</Text>
              </MotionPressable>
            ))}
          </View>
        </View>

        <View style={styles.proV3ControlCard}>
          <View style={styles.proV3ControlHeader}>
            <View>
              <Text style={styles.proV3ControlTitle}>Work radius</Text>
              <Text style={styles.proV3ControlSub}>Only receive opportunities inside this distance.</Text>
            </View>
            <Text style={styles.proV3ControlValue}>{radius} mi</Text>
          </View>
          <View style={styles.radiusOptions}>
            {[5, 10, 15, 25].map(value => (
              <MotionPressable
                key={value}
                disabled={savingAvailability}
                onPress={() => changeRadius(value)}
                style={[styles.radiusDot, radius === value && styles.radiusDotActive]}
              >
                <Text style={[styles.radiusDotText, radius === value && { color: C.white }]}>{value}</Text>
              </MotionPressable>
            ))}
          </View>
        </View>

          </>
        ) : null}

        <MotionPressable
          style={styles.proV3DetailsToggle}
          onPress={() => setShowPlanning(value => !value)}
          accessibilityRole="button"
          accessibilityState={{ expanded: showPlanning }}
        >
          <View style={styles.proV3DetailsIcon}>
            <AppIcon icon={{ ios: 'square.grid.2x2.fill', android: 'apps' }} size={18} color="#456A82" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.proV3DetailsTitle}>Admin Tools</Text>
            <Text style={styles.proV3DetailsSub}>Work areas, scheduling & tools</Text>
          </View>
          <AppIcon icon={{ ios: showPlanning ? 'chevron.up' : 'chevron.down', android: showPlanning ? 'expand_less' : 'expand_more' }} size={18} color="#9EB0C2" />
        </MotionPressable>
        {showPlanning ? (
          <>
            <View style={styles.radarCard}>
              <Text style={styles.radarEyebrow}>WORK AREA</Text>
              <Text style={styles.radarTitle}>Where would you like to work?</Text>
              <Text style={styles.radarSub}>Select an area to update where customers can find you. These are suggested areas, not live demand figures.</Text>
              {demandAreas.map(area => (
                <MotionPressable
                  key={area.name}
                  style={styles.radarArea}
                  onPress={() => workDemandArea(area)}
                  disabled={savingAvailability}
                >
                  <View style={styles.proV3AreaIcon}>
                    <AppIcon icon={{ ios: 'location.fill', android: 'location_on' }} size={20} color="#375D79" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.radarAreaName}>{area.name}</Text>
                    <Text style={styles.radarAreaMeta}>Use as my work area</Text>
                  </View>
                  {radarBusy === area.name
                    ? <ActivityIndicator size="small" color={C.blue} />
                    : <AppIcon icon={{ ios: 'arrow.right', android: 'arrow_forward' }} size={16} color="#375D79" />}
                </MotionPressable>
              ))}
            </View>
            <MotionPressable style={styles.proV3RouteShortcut} onPress={() => navigate('tradeJobs')}>
              <View style={styles.proV3AreaIcon}>
                <AppIcon icon={{ ios: 'arrow.triangle.branch', android: 'alt_route' }} size={20} color="#375D79" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.proV3RouteShortcutTitle}>Fill gaps in your schedule</Text>
                <Text style={styles.proV3RouteShortcutSub}>See flexible jobs you could take alongside nearby work</Text>
              </View>
              <AppIcon icon={{ ios: 'arrow.right', android: 'arrow_forward' }} size={17} color="#375D79" />
            </MotionPressable>
          </>
        ) : null}

        </View>
        </>}
          </ScrollView>
        </ModalSafeArea>
      </Modal>
    </TradeShell>
  );
}

/** Jobs empty-state illustration. A native looping briefcase, not a video.
 * Decorative only: the copy describes real availability, never simulated demand. */
function TradeJobsEmptyMotion({online}:{online:boolean|null}){
  const progress=useRef(new Animated.Value(0)).current;
  const reduce=useReducedMotion();
  const foreground=useAppForeground();
  useEffect(()=>{
    progress.setValue(0);
    if(reduce||!foreground)return;
    const loop=Animated.loop(Animated.sequence([
      Animated.timing(progress,{toValue:1,duration:1450,easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false}),
      Animated.timing(progress,{toValue:0,duration:1450,easing:Easing.inOut(Easing.sin),useNativeDriver:true,isInteraction:false}),
    ]));
    loop.start();
    return()=>loop.stop();
  },[progress,reduce,foreground]);
  const rise=progress.interpolate({inputRange:[0,1],outputRange:[0,-6]});
  const shadow=progress.interpolate({inputRange:[0,1],outputRange:[1,.85]});
  const accent=progress.interpolate({inputRange:[0,1],outputRange:[.48,1]});
  return <View style={styles.tradeJobsEmpty}>
    <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      pointerEvents="none" style={styles.tradeJobsEmptyArt}>
      <Animated.View style={[styles.tradeJobsEmptyShadow,{transform:[{scaleX:shadow}]}]}/>
      <Animated.View style={[styles.tradeJobsEmptyBag,{transform:[{translateY:rise}]}]}>
        <BriefcaseBusiness size={61} color={theme.colors.teal} strokeWidth={1.65}/>
        <Animated.View style={[styles.tradeJobsEmptyRays,{opacity:accent}]}>
          <View style={[styles.tradeJobsEmptyRay,{left:1,top:0,transform:[{rotate:'16deg'}]}]}/>
          <View style={[styles.tradeJobsEmptyRay,{left:12,top:5,transform:[{rotate:'46deg'}]}]}/>
          <View style={[styles.tradeJobsEmptyRay,{left:18,top:16,transform:[{rotate:'73deg'}]}]}/>
        </Animated.View>
      </Animated.View>
    </View>
    <Text style={styles.tradeJobsEmptyTitle}>No offers yet</Text>
    <Text style={styles.tradeJobsEmptyCopy}>{online===true
      ?'When new work matches your trade and area, it will appear here.'
      :online===false?'Turn on your availability to receive nearby and relevant job offers.'
      :'Check your availability above to make sure you can receive new job offers.'}</Text>
  </View>;
}

function TradeJobsScreen({
  navigate,
  jobsEntry,
  openJobTool,
  openJobsDiary,
  onOpenSandbox,inlinePreview,onOpenTestChat,
}: {
  inlinePreview?:InlinePreview;
  onOpenTestChat?:(id:string)=>void;
  screen: TradeScreen;
  navigate: (screen: TradeScreen) => void;
  switchToCustomer: () => void;
  jobsEntry: TradeJobsEntry;
  openJobTool:(tool:StageTool,job:JobDocumentTarget,origin:TradeJobsEntry)=>void;
  openJobsDiary:(day:string,appointmentStart?:string)=>void;
  onOpenSandbox?:()=>void;
}) {
  type OfferJob = {
    offerId: string;
    offerStatus: string;
    distance: number;
    eta: number;
    request: any;
  };

  type MarketOfferJob = {
    offerId: string;
    offerStatus: string;
    distance: number;
    eta: number;
    quotedPrice: number | null;
    routePrice: number | null;
    detourMinutes: number | null;
    request: any;
  };

  const [jobs, setJobs] = useState<OfferJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [marketJobs, setMarketJobs] = useState<MarketOfferJob[]>([]);
  const [loadingMarket, setLoadingMarket] = useState(true);
  const [urgentLoadError,setUrgentLoadError]=useState(false);
  const [marketLoadError,setMarketLoadError]=useState(false);
  const urgentRequest=useRef(0);
  const marketRequest=useRef(0);
  const {width:jobsWidth,fontScale:jobsFontScale}=usePhoneViewport();
  const roomyJobsText=jobsFontScale>1.35||jobsWidth<305;

  
  const [jobsClock,setJobsClock]=useState(Date.now);
  useEffect(()=>{const timer=setInterval(()=>setJobsClock(Date.now()),15000);return()=>clearInterval(timer)},[]);
  const today=ukDayKey(jobsClock)!;
  const [agendaDay,setAgendaDay]=useState(jobsEntry.agendaDay||today);
  const [agendaStart,setAgendaStart]=useState(jobsEntry.agendaDay||today);
  const [allUpcoming,setAllUpcoming]=useState(false);
  const [mapVisible,setMapVisible]=useState(true);
  const [selectedAreaId,setSelectedAreaId]=useState<string|null>(null);
  const [jobsOrigin,setJobsOrigin]=useState<{lat:number;lng:number}|null>(null);
  const [jobsView, setJobsView] = useState<TradeJobsEntry['view']>(jobsEntry.view);
  const [offerFilter, setOfferFilter] = useState<TradeJobsEntry['filter']>(jobsEntry.filter);
  const [flexibleMode, setFlexibleMode] = useState<'all' | 'normal' | 'route' | 'street_run'>('all');
  const [testPack,setTestPack]=useState('all');
  const [testPackMenu,setTestPackMenu]=useState(false);
  const testRows=(inlinePreview?.jobs||[]).filter(j=>testPack==='all'||j.pack===testPack);
  const [jobQuery,setJobQuery]=useState('');
  const [savedJobsOnly,setSavedJobsOnly]=useState(false);
  const [savedJobRecord,setSavedJobRecord]=useState<{owner:string|null;keys:string[]}>({owner:null,keys:[]});
  const savedJobKeys=savedJobRecord.owner===currentUserId?savedJobRecord.keys:[];
  useEffect(()=>{
    let keys:string[]=[];
    if(currentUserId){try{const parsed=JSON.parse(localStorage.getItem('tradarr:saved-jobs:'+currentUserId)||'[]');if(Array.isArray(parsed))keys=parsed.filter((v:unknown):v is string=>typeof v==='string');}catch{}}
    setSavedJobRecord({owner:currentUserId,keys});setSavedJobsOnly(false);
  },[currentUserId]);
  const toggleSavedJob=(key:string)=>{
    if(!currentUserId||savedJobRecord.owner!==currentUserId)return;
    const next=savedJobKeys.includes(key)?savedJobKeys.filter(v=>v!==key):[...savedJobKeys,key];
    try{localStorage.setItem('tradarr:saved-jobs:'+currentUserId,JSON.stringify(next));setSavedJobRecord({owner:currentUserId,keys:next});}catch{Alert.alert('Could not save job','Your device could not store this bookmark. Please try again.');}
  };
  const [testTool,setTestTool]=useState<{job:InlineJob;tool:StageTool}|null>(null);
  const [jobContact,setJobContact]=useState<{jobId:string;conversationId:string;name:string}|null>(null);
  const [offerContact,setOfferContact]=useState<{jobId:string;name:string}|null>(null);
  const [detailKey,setDetailKey]=useState<string|null>(null);
  // Hold a confirmed acceptance by request ID, not the transient offer row ID.
  const [acceptedNotice,setAcceptedNotice]=useState<{source:"urgent"|"market";requestId:string}|null>(null);
  const [acceptedTarget,setAcceptedTarget]=useState<{source:'urgent'|'market';requestId:string;title:string}|null>(null);
  const openAcceptedJob=(job:OfferJob|MarketOfferJob,source:'urgent'|'market')=>{
    notificationJobPending.current=undefined;restoreDetail.current=undefined;
    setAcceptedNotice({source,requestId:String(job.request.id)});
    setAcceptedTarget({source,requestId:String(job.request.id),title:postedBrief(job.request.issue).title||'Job'});
    setDetailKey(null);setTestTool(null);setJobsView('active');setOfferFilter('all');setFlexibleMode('all');setJobQuery('');setSavedJobsOnly(false);
  };
  const closeJobDetail=()=>{setAcceptedNotice(null);setAcceptedTarget(null);setDetailKey(null);};
  const restoreDetail=useRef(jobsEntry.detailKey);
  const notificationJobPending=useRef(jobsEntry.notificationJobId);
  const [showJobFilters,setShowJobFilters]=useState(false);
  const [marketEtaPickerJobId,setMarketEtaPickerJobId]=useState<string|null>(null);
  const [isReceivingOffers, setIsReceivingOffers] = useState<boolean | null>(null);
  const [availabilityCheckError, setAvailabilityCheckError] = useState(false);
  const availabilityRequest = useRef(0);
  const availabilityWrite = useRef(false);
  const availabilityMounted = useRef(false);
  const [savingJobsAvailability,setSavingJobsAvailability]=useState(false);
  const [jobsAvailableUntil,setJobsAvailableUntil]=useState<string|null>(null);

  const refreshAvailability = useCallback(async () => {
    if(availabilityWrite.current)return;
    const request = ++availabilityRequest.current;
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (request !== availabilityRequest.current) return;
    if (authError || !user) {
      setIsReceivingOffers(null);
      setAvailabilityCheckError(true);
      return;
    }
    const { data, error } = await supabase.from('trade_availability')
      .select('is_available,available_until,work_area_latitude,work_area_longitude').eq('user_id', user.id).maybeSingle();
    if (request !== availabilityRequest.current) return;
    if (error || !data) {
      // A network/permissions error is "unknown", NOT a confirmed offline state.
      setIsReceivingOffers(null);
      setAvailabilityCheckError(true);
      return;
    }
    setAvailabilityCheckError(false);
    setJobsOrigin(coarseJobArea(data.work_area_latitude,data.work_area_longitude));
    setJobsAvailableUntil(data.available_until);
    setIsReceivingOffers(tradeAvailabilityActive(data));
  }, []);

  useEffect(() => {
    availabilityMounted.current=true;
    void refreshAvailability();
    const foreground = AppState.addEventListener('change', state => {
      if (state === 'active') void refreshAvailability();
    });
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') void refreshAvailability();
    }, 30000);
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    const subscribe = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!active || !user) return;
      channel = supabase.channel('trade-jobs-availability-' + user.id)
        .on('postgres_changes', {
          event: '*', schema: 'public', table: 'trade_availability',
          filter: 'user_id=eq.' + user.id,
        }, () => { void refreshAvailability(); })
        .subscribe();
    };
    void subscribe();
    return () => {
      active = false;
      availabilityMounted.current=false;
      availabilityRequest.current += 1;
      foreground.remove();
      clearInterval(interval);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [refreshAvailability]);

  // Use the same persisted availability row as Home. Change only the status
  // and expiry; never overwrite the trader's saved radius or map privacy mode.
  const changeJobsAvailability=async(next:boolean)=>{
    if(availabilityWrite.current||isReceivingOffers===null||next===isReceivingOffers)return;
    availabilityWrite.current=true;
    availabilityRequest.current+=1; // discard a read that began before this write
    setSavingJobsAvailability(true);
    let savedUserId:string|null=null;
    try{
      const {data:{user},error:authError}=await supabase.auth.getUser();
      if(authError||!user)throw new Error('Please sign in again to update availability.');
      const {data:saved,error}=await supabase.from('trade_availability')
        .update({
          is_available:next,
          available_until:next?new Date(Date.now()+2*60*60*1000).toISOString():null,
          updated_at:new Date().toISOString(),
        }).eq('user_id',user.id).select('is_available,available_until').maybeSingle();
      if(error||!saved)throw new Error(error?.message||'Availability was not confirmed. Refresh and try again.');
      if(!availabilityMounted.current)return;
      const confirmed=tradeAvailabilityActive(saved);
      setIsReceivingOffers(confirmed);
      setJobsAvailableUntil(saved.available_until);
      setAvailabilityCheckError(false);
      if(confirmed!==next)throw new Error('The server did not confirm the requested availability.');
      savedUserId=user.id;
    }catch(e){
      if(availabilityMounted.current){
        // A lost response might have followed a successful write. Re-read rather
        // than misleading the trader with an optimistic online/offline label.
        setIsReceivingOffers(null);
        setAvailabilityCheckError(true);
        Alert.alert('Could not confirm availability',e instanceof Error?e.message:'Please retry.');
      }
    }finally{
      availabilityWrite.current=false;
      if(availabilityMounted.current){
        setSavingJobsAvailability(false);
        void refreshAvailability();
        if(savedUserId){
          void loadJobs(savedUserId);
          void loadMarketJobs(savedUserId);
        }
      }
    }
  };

  const loadJobs = async (knownUserId?: string, passive=false) => {
    if(!passive)setLoading(true);
    const request=++urgentRequest.current;
    const current=()=>availabilityMounted.current&&request===urgentRequest.current;
    try {
      const userId=knownUserId||(await supabase.auth.getUser()).data.user?.id;
      if(!current())return;
      if(!userId)throw new Error('Sign in to load job offers.');
      setCurrentUserId(userId);

      const columns='id, trade, issue, urgency, latitude, longitude, status, customer_id, created_at, accepted_tradesperson_id, estimated_arrival_minutes, standard_price';
      const [{data:offerRows,error:offerError},{data:assignedRows,error:assignedError}]=await Promise.all([
        supabase.from('urgent_request_offers')
          .select('id, request_id, status, distance_miles, eta_minutes, offered_at')
          .eq('tradesperson_id',userId).in('status',['offered','accepted']).order('offered_at',{ascending:false}),
        supabase.from('urgent_requests').select(columns).eq('accepted_tradesperson_id',userId)
          .in('status',activeUrgentAssignmentStatuses).order('created_at',{ascending:false}).order('id')
          .limit(assignedJobReadLimit),
      ]);
      if(!current())return;
      if(offerError||assignedError)throw offerError||assignedError;
      const offers=offerRows??[];
      const assignments=(assignedRows??[]).filter(row=>row.accepted_tradesperson_id===userId&&activeUrgentAssignmentStatuses.includes(row.status));
      const offerIds=[...new Set(offers.map(row=>row.request_id))];
      const {data:requestRows,error:requestError}=await readJobIdPages(offerIds,ids=>supabase.from('urgent_requests').select(columns).in('id',ids));
      if(!current())return;
      if(requestError)throw requestError;
      const rows=mergeAssignedJobRows({owner:userId,statuses:activeUrgentAssignmentStatuses,offerableStatuses:['searching'],assigned:assignments,
        offeredJobs:requestRows??[],offers,reference:row=>row.request_id});
      const locationIds=rows.filter(({job})=>job.accepted_tradesperson_id===userId&&activeUrgentAssignmentStatuses.includes(job.status)).map(({job})=>job.id);
      const permittedLocations=new Set(locationIds);
      const exactLocationRows=await withRequestDeadline(()=>readJobIdPages(locationIds,ids=>supabase.from('urgent_request_locations')
        .select('request_id, latitude, longitude').in('request_id',ids)),5000,'Could not refresh the job location.')
        .then(response=>response.data??[]).catch(()=>[]);
      if(!current())return;

      const exactMap=new Map((exactLocationRows??[]).flatMap(row=>{
        if(!permittedLocations.has(row.request_id)||row.latitude==null||row.longitude==null)return [];
        const latitude=Number(row.latitude),longitude=Number(row.longitude);
        return Number.isFinite(latitude)&&Number.isFinite(longitude)&&Math.abs(latitude)<=90&&Math.abs(longitude)<=180
          ?[[row.request_id,{latitude,longitude}] as const]:[];
      }));
      setJobs(rows.filter(({job,offerStatus})=>offerStatus!=='offered'||urgentRemaining(job.created_at)!==0).map(({job,offer,offerStatus})=>({
        offerId:offer?.id??'assignment:'+job.id,
        offerStatus,
        distance:knownJobEstimate(offer?.distance_miles),
        eta:knownJobEstimate(job.estimated_arrival_minutes??offer?.eta_minutes),
        request:{...job,exactLocation:job.accepted_tradesperson_id===userId?exactMap.get(job.id)??null:null},
      })));
      setUrgentLoadError(false);
    }catch{
      if(current())setUrgentLoadError(true);
    }finally{
      if(current())setLoading(false);
    }
  };

  const loadMarketJobs = async (knownUserId?: string, passive=false) => {
    if(!passive)setLoadingMarket(true);
    const request=++marketRequest.current;
    const current=()=>availabilityMounted.current&&request===marketRequest.current;
    try {
      const userId=knownUserId||(await supabase.auth.getUser()).data.user?.id;
      if(!current())return;
      if(!userId)throw new Error('Sign in to load job offers.');

      const columns='id, customer_id, trade, issue, job_mode, timing, status, accepted_tradesperson_id, standard_price, route_price, detour_minutes, requested_start, requested_end, appointment_id, estimated_arrival_minutes, eta_updated_at, flexible_deadline, created_at, location_label, latitude, longitude';
      const [{data:offerRows,error:offerError},{data:assignedRows,error:assignedError}]=await Promise.all([
        supabase.from('job_offers')
          .select('id, job_id, status, distance_miles, eta_minutes, quoted_price, route_price, detour_minutes, offered_at')
          .eq('tradesperson_id',userId).in('status',['offered','accepted']).order('offered_at',{ascending:false}),
        supabase.from('jobs').select(columns).eq('accepted_tradesperson_id',userId)
          .in('status',activeMarketAssignmentStatuses).order('created_at',{ascending:false}).order('id')
          .limit(assignedJobReadLimit),
      ]);
      if(!current())return;
      if(offerError||assignedError)throw offerError||assignedError;
      const offers=offerRows??[];
      const assignments=(assignedRows??[]).filter(row=>row.accepted_tradesperson_id===userId&&activeMarketAssignmentStatuses.includes(row.status));
      const offerIds=[...new Set(offers.map(row=>row.job_id))];
      const {data:jobRows,error:jobError}=await readJobIdPages(offerIds,ids=>supabase.from('jobs').select(columns).in('id',ids));
      if(!current())return;
      if(jobError)throw jobError;
      const rows=mergeAssignedJobRows({owner:userId,statuses:activeMarketAssignmentStatuses,offerableStatuses:['posted','offered'],assigned:assignments,
        offeredJobs:jobRows??[],offers,reference:row=>row.job_id});
      const locationIds=rows.filter(({job})=>job.accepted_tradesperson_id===userId&&activeMarketAssignmentStatuses.includes(job.status)).map(({job})=>job.id);
      const permittedLocations=new Set(locationIds);
      const exactLocationRows=await withRequestDeadline(()=>readJobIdPages(locationIds,ids=>supabase.from('job_locations')
        .select('job_id, latitude, longitude, address_label').in('job_id',ids)),5000,'Could not refresh the job location.')
        .then(response=>response.data??[]).catch(()=>[]);
      if(!current())return;

      const exactMap=new Map((exactLocationRows??[]).flatMap(row=>{
        if(!permittedLocations.has(row.job_id)||row.latitude==null||row.longitude==null)return [];
        const latitude=Number(row.latitude),longitude=Number(row.longitude);
        return Number.isFinite(latitude)&&Number.isFinite(longitude)&&Math.abs(latitude)<=90&&Math.abs(longitude)<=180
          ?[[row.job_id,{latitude,longitude,addressLabel:row.address_label||'Customer location'}] as const]:[];
      }));
      setMarketJobs(rows.map(({job,offer,offerStatus})=>{
        const routePrice=offer?.route_price??job.route_price;
        const detourMinutes=offer?.detour_minutes??job.detour_minutes;
        return {
          offerId:offer?.id??'assignment:'+job.id,
          offerStatus,
          distance:knownJobEstimate(offer?.distance_miles),
          eta:knownJobEstimate(job.estimated_arrival_minutes??offer?.eta_minutes),
          quotedPrice:offer?.quoted_price==null?null:Number(offer.quoted_price),
          routePrice:routePrice==null?null:Number(routePrice),
          detourMinutes:detourMinutes==null?null:Number(detourMinutes),
          request:{...job,exactLocation:job.accepted_tradesperson_id===userId?exactMap.get(job.id)??null:null},
        };
      }));
      setMarketLoadError(false);
    }catch{
      if(current())setMarketLoadError(true);
    }finally{
      if(current())setLoadingMarket(false);
    }
  };

  // Reconcile assigned jobs across both clients. Realtime is an invalidation
  // hint, not an ordered queue; REST must also catch up after any missed event.
  useEffect(() => {
    let mounted=true;
    let userId:string|null=null;
    let lookupRunning=false;
    let channel:ReturnType<typeof supabase.channel>|null=null;
    let trailing:ReturnType<typeof setTimeout>|null=null;
    const reconcile=(passive=true)=>{
      if(!mounted||!userId)return;
      if(trailing!==null){clearTimeout(trailing);trailing=null;}
      void loadJobs(userId,passive);
      void loadMarketJobs(userId,passive);
    };
    const invalidate=()=>{
      if(!mounted||AppState.currentState!=='active'||trailing!==null)return;
      trailing=setTimeout(()=>{trailing=null;reconcile();},150);
    };
    const start=async()=>{
      if(!mounted||lookupRunning)return;
      lookupRunning=true;
      try{
        const {data:{user},error}=await supabase.auth.getUser();
        if(!mounted)return;
        if(error||!user)throw error||new Error('Sign in to load job offers.');
        userId=user.id;
        const offerFilter='tradesperson_id=eq.'+userId;
        const jobFilter='accepted_tradesperson_id=eq.'+userId;
        if(!channel){
          try{
            channel=supabase.channel('assigned-jobs-'+userId)
              .on('postgres_changes',{event:'*',schema:'public',table:'urgent_request_offers',filter:offerFilter},invalidate)
              .on('postgres_changes',{event:'*',schema:'public',table:'job_offers',filter:offerFilter},invalidate)
              .on('postgres_changes',{event:'UPDATE',schema:'public',table:'urgent_requests',filter:jobFilter},invalidate)
              .on('postgres_changes',{event:'UPDATE',schema:'public',table:'jobs',filter:jobFilter},invalidate);
            // Once the subscription is effective, re-read to close any gap
            // between the initial REST snapshot and WebSocket registration.
            channel.subscribe(status=>{if(status==='SUBSCRIBED')invalidate();});
          }catch{
            if(channel){void supabase.removeChannel(channel);channel=null;}
            // A realtime setup failure must not stop REST and periodic catch-up.
          }
        }
        reconcile(false);
      }catch{
        if(mounted){setUrgentLoadError(true);setMarketLoadError(true);setLoading(false);setLoadingMarket(false);}
      }finally{lookupRunning=false;}
    };
    void start();
    const catchUp=()=>userId&&channel?reconcile():void start();
    const foreground=AppState.addEventListener('change',state=>{
      if(state==='active')catchUp();
      else if(trailing!==null){clearTimeout(trailing);trailing=null;}
    });
    const timer=setInterval(()=>{if(AppState.currentState==='active')catchUp();},30000);
    return()=>{
      mounted=false;
      urgentRequest.current++;marketRequest.current++;
      if(trailing!==null)clearTimeout(trailing);
      clearInterval(timer);foreground.remove();
      if(channel)void supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    const hasActiveTrackingJob = jobs.some(
      job =>
        job.offerStatus === 'accepted' &&
        ['matched', 'en_route', 'arrived'].includes(job.request.status)
    );

    if (!hasActiveTrackingJob) return;

    let active = true;
    let subscription: Location.LocationSubscription | null = null;

    const startTracking = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user || !active) return;

      const { data: availability } = await supabase
        .from('trade_availability')
        .select('location_mode')
        .eq('user_id', user.id)
        .single();

      if (availability?.location_mode !== 'live') return;

      const permission = await Location.getForegroundPermissionsAsync();
      if (permission.status !== 'granted' || !active) return;

      subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          distanceInterval: 20,
          timeInterval: 8000,
        },
        async position => {
          if (!active) return;

          const exactLatitude = position.coords.latitude;
          const exactLongitude = position.coords.longitude;
          const publicLatitude = Number(exactLatitude.toFixed(2));
          const publicLongitude = Number(exactLongitude.toFixed(2));
          const now = new Date().toISOString();

          await Promise.all([
            supabase.from('trade_locations').upsert({
              user_id: user.id,
              latitude: exactLatitude,
              longitude: exactLongitude,
              accuracy_meters: position.coords.accuracy,
              updated_at: now,
            }),
            supabase.from('trade_map_presence').upsert({
              user_id: user.id,
              latitude: publicLatitude,
              longitude: publicLongitude,
              source_mode: 'live',
              updated_at: now,
            }),
          ]);
        }
      );
    };

    startTracking();

    return () => {
      active = false;
      subscription?.remove();
    };
  }, [jobs]);

  const respondToOffer = async (job: OfferJob, response: 'accepted' | 'declined') => {
    if(testId(job.offerId)){
      if(!inlinePreview?.enabled)return;
      if(response==='accepted'){inlinePreview.advance(job.offerId,'booked');openAcceptedJob(job,'urgent');}
      else{inlinePreview.decline(job.offerId);closeJobDetail();}
      return;
    }
    if(response==='accepted'&&urgentRemaining(job.request.created_at)===0){Alert.alert('Call-out expired','The one-hour response window has ended.');await loadJobs(currentUserId||undefined);return;}
    setBusyId(job.offerId);

    const { data: updatedOffer, error } = await supabase
      .from('urgent_request_offers')
      .update({
        status: response,
        responded_at: new Date().toISOString(),
      })
      .eq('id', job.offerId)
      .eq('status', 'offered')
      .select('id')
      .maybeSingle();

    setBusyId(null);

    // A conditional UPDATE affecting zero rows is not an error in PostgREST.
    // Detect expired/already-accepted offers rather than showing a false success.
    if (error || !updatedOffer) {
      if (response==='accepted' && error?.message?.includes('Free job acceptance allowance reached')) {
        Alert.alert('Free monthly allowance reached',
          'You have used your free new-job acceptances for this month. Your existing jobs and messages are still available.',
          [{text:'Not now',style:'cancel'},{text:'View Pro',onPress:()=>navigate('tradePro')}]);
        await loadJobs(currentUserId || undefined);
        return;
      }
      Alert.alert(
        response === 'accepted' ? 'Job no longer available' : 'Could not decline',
        response === 'accepted'
          ? 'Another tradesperson may have accepted this job first.'
          : error?.message || 'This offer is no longer available.'
      );
      await loadJobs(currentUserId || undefined);
      return;
    }

    if(response==='accepted')openAcceptedJob(job,'urgent');
    else closeJobDetail();
    await loadJobs(currentUserId || undefined);
  };

  const advanceJob = async (job: OfferJob) => {
    if(testId(job.offerId)){const next=({booked:'en_route',en_route:'arrived',arrived:'completed',in_progress:'completed'} as Record<string,string>)[job.request.testJob.stage];if(next)inlinePreview?.advance(job.offerId,next);return;}
    const current = job.request.status;
    const next =
      current === 'matched'
        ? 'en_route'
        : current === 'en_route'
          ? 'arrived'
          : current === 'arrived'
            ? 'completed'
            : null;

    if (!next || !currentUserId) return;

    setBusyId(job.offerId);
    const { data: updatedRequest, error } = await supabase
      .from('urgent_requests')
      .update({ status: next, updated_at: new Date().toISOString() })
      .eq('id', job.request.id)
      .eq('accepted_tradesperson_id', currentUserId)
      .eq('status', current)
      .select('id')
      .maybeSingle();

    setBusyId(null);

    if (error || !updatedRequest) {
      Alert.alert('Could not update job', error?.message || 'The job has changed. Refreshing its latest status.');
      await loadJobs(currentUserId);
      return;
    }

    await loadJobs(currentUserId);
    if(next==='completed')Alert.alert('Job completed','The job is saved to your history. You can review its records and prepare an invoice from Tools.');
  };

  const openDirections = (job: OfferJob) => {
    if(testId(job.offerId)){Alert.alert('Test location',job.request.testJob.area+' · no real customer address');return;}
    const location = job.request.exactLocation;
    if (!location) {
      Alert.alert('Exact location unavailable', 'The exact job location becomes available after the request is accepted.');
      return;
    }

    Linking.openURL(
      'https://maps.google.com/?daddr=' + location.latitude + ',' + location.longitude
    );
  };


  const respondToMarketOffer = async (job: MarketOfferJob, response: 'accepted' | 'declined') => {
    if(testId(job.offerId)){
      if(!inlinePreview?.enabled)return;
      if(response==='accepted'){inlinePreview.advance(job.offerId,'booked');openAcceptedJob(job,'market');}
      else{inlinePreview.decline(job.offerId);closeJobDetail();}
      return;
    }
    setBusyId(job.offerId);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setBusyId(null);
      return;
    }

    const { data: updatedOffer, error } = await supabase
      .from('job_offers')
      .update({
        status: response,
        responded_at: new Date().toISOString(),
      })
      .eq('id', job.offerId)
      .eq('tradesperson_id', user.id)
      .eq('status', 'offered')
      .select('id, status')
      .maybeSingle();

    setBusyId(null);

    if (error || !updatedOffer) {
      if (response==='accepted' && error?.message?.includes('Free job acceptance allowance reached')) {
        Alert.alert('Free monthly allowance reached',
          'Your free new-job acceptance allowance has been used. You can still complete existing bookings and access messages.',
          [{text:'Not now',style:'cancel'},{text:'View Pro',onPress:()=>navigate('tradePro')}]);
        await loadMarketJobs(user.id);
        return;
      }
      Alert.alert(
        response === 'accepted' ? 'Job no longer available' : 'Could not decline',
        response === 'accepted'
          ? 'Another tradesperson may have accepted this job first.'
          : error?.message || 'Please try again.'
      );
      await loadMarketJobs(user.id);
      return;
    }

    if(response==='accepted')openAcceptedJob(job,'market');
    else closeJobDetail();
    await loadMarketJobs(user.id);
  };

  const advanceMarketJob = async (job: MarketOfferJob) => {
    if(testId(job.offerId)){if(job.request.testJob.stage==='booked'){setMarketEtaPickerJobId(job.request.id);return;}const next=({en_route:'arrived',arrived:'in_progress',in_progress:'completed'} as Record<string,string>)[job.request.testJob.stage];if(next)inlinePreview?.advance(job.offerId,next);return;}
    const current = job.request.status;
    if(current==='accepted'){
      if(['route','street_run'].includes(job.request.job_mode)&&!job.request.appointment_id){
        Alert.alert('Booking not confirmed','Confirm an appointment with the customer before starting the journey.');return;
      }
      setMarketEtaPickerJobId(job.request.id);
      return;
    }
    const next =
      current === 'accepted'
        ? 'en_route'
        : current === 'en_route'
          ? 'arrived'
          : current === 'arrived'
            ? 'in_progress'
            : current === 'in_progress'
              ? 'completed'
              : null;

    if (!next || !currentUserId) return;

    setBusyId(job.offerId);

    const { data: updatedJob, error } = await supabase
      .from('jobs')
      .update({
        status: next,
        completed_at: next === 'completed' ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', job.request.id)
      .eq('accepted_tradesperson_id', currentUserId)
      .eq('status', current)
      .select('id')
      .maybeSingle();

    setBusyId(null);

    if (error || !updatedJob) {
      Alert.alert('Could not update job', error?.message || 'The job has changed. Refreshing its latest status.');
      await loadMarketJobs(currentUserId);
      return;
    }

    await loadMarketJobs(currentUserId);
    if(next==='completed')Alert.alert('Job completed','The job is saved to your history. You can review its records and prepare an invoice from Tools.');
  };

  const setMarketJourneyEta=async(job:MarketOfferJob,minutes:number)=>{
    if(testId(job.offerId)){inlinePreview?.updateEta(job.offerId,minutes);setMarketEtaPickerJobId(null);return;}
    if(busyId||!currentUserId)return;
    setBusyId(job.offerId);
    try{
      await shareJobArrivalEstimate({jobId:job.request.id,
        tradespersonId:currentUserId,status:job.request.status,minutes});
      setMarketEtaPickerJobId(null);
      await loadMarketJobs(currentUserId);
    }catch(e:any){Alert.alert('ETA could not be shared',e?.message||'Refresh the job and try again.');}
    finally{setBusyId(null);}
  };

  const openMarketDirections = (job: MarketOfferJob) => {
    if(testId(job.offerId)){Alert.alert('Test location',job.request.testJob.area+' · no real customer address');return;}
    const location = job.request.exactLocation;
    if (!location) {
      Alert.alert('Location protected', 'The exact customer location becomes available after you accept the job.');
      return;
    }

    Linking.openURL(
      'https://maps.google.com/?daddr=' + location.latitude + ',' + location.longitude
    );
  };

  const waitingJobQuotes=usePendingJobQuotes(currentUserId||'','tradesperson');
  const waitingQuotesFor=(job: OfferJob|MarketOfferJob,source:'job'|'urgent')=>!job.request.testJob&&job.offerStatus==='accepted'&&canShowJobQuote(job.request.status)?waitingJobQuotes.get(source+':'+job.request.id)||0:0;
  const visibleUrgent=[...inlineOffers(testRows,true),...jobs].filter(j=>j.offerStatus!=='offered'||j.request.testJob||urgentRemaining(j.request.created_at,jobsClock)!==0);
  const visibleMarket=[...inlineOffers(testRows,false),...marketJobs].filter(j=>j.offerStatus!=='offered'||j.request.testJob||!j.request.flexible_deadline||Date.parse(j.request.flexible_deadline)>jobsClock);
  const allRows:Array<{key:string;source:'urgent'|'market';job:OfferJob|MarketOfferJob}>= [...visibleUrgent.map(job=>({key:'urgent:'+job.offerId,source:'urgent' as const,job})),...visibleMarket.map(job=>({key:'market:'+job.offerId,source:'market' as const,job}))];
  const offersLoadError=urgentLoadError||marketLoadError;
  const visibleJobs=allRows.filter(row=>jobBucket(row.job)===jobsView&&(jobsView!=='offers'||row.source==='urgent'||['posted','offered'].includes(row.job.request.status)||row.job.request.testJob)).filter(row=>!savedJobsOnly||savedJobKeys.includes(row.key))
    .filter(row=>jobsView!=='offers'||(offerFilter==='all'||(offerFilter==='urgent'?row.source==='urgent':row.source==='market'&&(flexibleMode==='all'||row.job.request.job_mode===flexibleMode))))
    .filter(row=>!jobQuery.trim()||[row.job.request.issue,row.job.request.trade,row.job.request.testJob?.area,row.job.request.location_label,row.job.request.testJob?.customer,jobDisplayStage(jobStage(row.job)),jobMode(row.job,row.source==='urgent'),jobQuoteCopy(waitingQuotesFor(row.job,row.source==='urgent'?'urgent':'job'),'tradesperson')].join(' ').toLowerCase().includes(jobQuery.trim().toLowerCase()));
  const mapAreas=groupJobAreas(visibleJobs.filter(r=>jobsView==='offers'&&!r.job.request.testJob).map(r=>({key:r.key,urgent:r.source==='urgent',area:coarseJobArea(r.job.request.latitude,r.job.request.longitude)})));
  const mapOrigin=jobsOrigin||mapAreas[0]||null;
  const selectedArea=mapAreas.find(g=>g.id===selectedAreaId);
  const nearRows=visibleJobs.filter(r=>!selectedArea||selectedArea.keys.includes(r.key)).sort((a,b)=>Number(b.source==='urgent')-Number(a.source==='urgent')||(Number.isFinite(a.job.distance)?a.job.distance:Infinity)-(Number.isFinite(b.job.distance)?b.job.distance:Infinity));
  const agendaRows=allRows.filter(r=>jobBucket(r.job)==='active'||['completed','paid','invoice'].includes(jobStage(r.job))).filter(r=>!savedJobsOnly||savedJobKeys.includes(r.key)).filter(r=>!jobQuery.trim()||[r.job.request.issue,r.job.request.trade,r.job.request.testJob?.customer,r.job.request.location_label,jobDisplayStage(jobStage(r.job))].join(' ').toLowerCase().includes(jobQuery.trim().toLowerCase())).map(r=>{const visit=appointmentWindow(r.job.request);return {...r,start:visit.confirmed?visit.requested:null}});
  const timedRows=allUpcoming?agendaRows.filter(r=>jobBucket(r.job)==='active'&&r.start).sort((a,b)=>Date.parse(a.start!)-Date.parse(b.start!)):orderAgenda(agendaRows,agendaDay);
  const untimedRows=agendaRows.filter(r=>jobBucket(r.job)==='active'&&!r.start);
  const privateDiary=usePrivateJobsCalendar(currentUserId,agendaDay,allUpcoming,jobsView==='active');
  const privateRows=privateDiary.rows.filter(row=>!savedJobsOnly&&(!jobQuery.trim()||[row.title,row.customer_name,row.address,row.status,'private job'].join(' ').toLowerCase().includes(jobQuery.trim().toLowerCase())));
  const combinedAgenda=combineAgenda(timedRows,privateRows);
  const timingForecasts=useJobTimingForecasts(currentUserId,jobsView==='active').filter(f=>allRows.some(r=>jobBucket(r.job)==='active'&&!r.job.request.testJob&&(r.source==='market'?'job':'urgent')+':'+r.job.request.id===f.key));
  const acceptedRow=acceptedTarget?allRows.find(row=>row.source===acceptedTarget.source&&String(row.job.request.id)===acceptedTarget.requestId&&row.job.offerStatus==='accepted'&&jobBucket(row.job)!=='offers'):undefined;
  const selectedJob=acceptedTarget?acceptedRow:allRows.find(row=>row.key===detailKey);
  const contactJobId=selectedJob?.job.request.id;
  const contactCustomerId=selectedJob?.job.request.customer_id;
  const offerContactSource=selectedJob?.source;
  const canLoadOfferContact=!!selectedJob&&selectedJob.job.offerStatus==='offered'&&!testId(selectedJob.job.offerId);
  useEffect(()=>{setOfferContact(null);if(!canLoadOfferContact||!contactJobId)return;let active=true;void supabase.rpc('tradarr_quote_job_context',{p_job:contactJobId,p_source:offerContactSource==='urgent'?'urgent':'job'}).then(({data,error})=>{if(active&&!error&&data?.customer_name)setOfferContact({jobId:contactJobId,name:data.customer_name})});return()=>{active=false}},[contactJobId,offerContactSource,canLoadOfferContact]);
  const canLoadContact=!!selectedJob&&selectedJob.job.offerStatus==='accepted'&&!testId(selectedJob.job.offerId);
  useEffect(()=>{setJobContact(null);if(!canLoadContact||!contactCustomerId||!contactJobId||!currentUserId)return;let active=true;void(async()=>{try{const {data,error}=await supabase.from('conversations').select('id,customer_display_name').eq('customer_id',contactCustomerId).eq('tradesperson_id',currentUserId).order('updated_at',{ascending:false}).limit(1).maybeSingle();if(active&&!error&&data)setJobContact({jobId:contactJobId,conversationId:data.id,name:data.customer_display_name||'Customer'});}catch{/* contact remains private/unavailable */}})();return()=>{active=false}},[contactJobId,contactCustomerId,currentUserId,canLoadContact]);
  useEffect(()=>{if(!acceptedTarget){setDetailKey(null);setTestTool(null)}},[jobsView,offerFilter,flexibleMode,testPack]);
  useEffect(()=>{if(detailKey&&!selectedJob&&!acceptedTarget)setDetailKey(null)},[detailKey,selectedJob,acceptedTarget]);
  useEffect(()=>{
    if(!acceptedTarget||!acceptedRow)return;
    const bucket=jobBucket(acceptedRow.job);
    if(jobsView!==bucket){setJobsView(bucket);return;}
    setDetailKey(acceptedRow.key);setAcceptedTarget(null);
  },[acceptedTarget,acceptedRow,jobsView]);
  useEffect(()=>{
    const id=notificationJobPending.current;if(!id)return;
    const row=allRows.find(r=>r.job.request.id===id||r.job.offerId===id);if(!row)return;
    const bucket=jobBucket(row.job);
    if(jobsView!==bucket){setJobsView(bucket);return;}
    if(offerFilter!=='all'){setOfferFilter('all');return;}
    notificationJobPending.current=undefined;setDetailKey(row.key);
  },[allRows,jobsView,offerFilter]);
  useEffect(()=>{const key=restoreDetail.current;if(key&&allRows.some(row=>row.key===key)){restoreDetail.current=undefined;setDetailKey(key)}},[allRows]);
  const stageLinks=(job:OfferJob|MarketOfferJob,kind:'job'|'urgent',offering=false)=>{
    const test=job.request.testJob as InlineJob|undefined;
    const stage=test?test.stage as import('./lib/jobStageTools').JobStage:offering?'offer':liveStage(job.request.status);if(!stage||!job.request.id)return null;
    const quoteCount=waitingQuotesFor(job,kind);
    const visit=appointmentWindow(job.request);
    const ref={id:String(job.request.id),kind,title:postedBrief(job.request.issue).title||job.request.trade||'Job',
      appointmentStart:visit.confirmed?visit.requested||undefined:undefined};

    const route=(tool:StageTool)=>()=>{
      if(test){setTestTool({job:test,tool});return;}
      setDetailKey(null);
      openJobTool(tool,ref,{view:jobsView,filter:offerFilter,agendaDay,detailKey:(kind==='job'?'market:':'urgent:')+job.offerId});
    };
    return <>{quoteCount>0?<MotionPressable accessibilityRole="button" accessibilityLabel="Open job quotes" onPress={route('quotes')} style={styles.compactUtilityRow}>
      <FileText size={19} color={theme.colors.teal}/><View style={{flex:1,minWidth:0}}><Text style={styles.compactUtilityTitle}>{jobQuoteCopy(quoteCount,'tradesperson')}</Text>
        <Text style={styles.compactUtilitySub}>View the quotations for this job.</Text></View><ChevronRight size={16} color={theme.colors.teal}/>
    </MotionPressable>:null}<JobStageActions role="tradesperson" stage={stage} compact={offering} flat={!offering} actions={test?Object.fromEntries(stageActions('tradesperson',stage).map(action=>[action.key,route(action.key)])):{
      quotes:route('quotes'),diary:route('diary'),materials:route('materials'),
      handover:route('handover'),rams:route('rams'),invoice:route('invoice'),
      ...(kind==='job'&&!offering&&stage==='en_route'?{route:()=>setMarketEtaPickerJobId(job.request.id)}:{}),
    }}/></>;
  };
  const uiInk='#102A30', uiMuted='#637476', uiOrange='#C94F31', uiRule='#E0E5E2';
  const listTitle={fontSize:16,fontWeight:'700' as const,color:uiInk,lineHeight:21};
  const small={fontSize:13,color:uiMuted,lineHeight:18};
  const line={borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:uiRule};
  const sheetRow={flexDirection:'row' as const,alignItems:'center' as const,gap:10,minHeight:58,paddingVertical:12,...line};
  const openRow=(key:string)=>{setAcceptedNotice(null);setTestTool(null);setDetailKey(key)};
  const showHistory=()=>{setJobsView(jobsView==='history'?'active':'history');setJobQuery('');setSavedJobsOnly(false)};
  const setOfferKind=(kind:'all'|'urgent'|'flexible'|'route'|'street_run')=>{
    setSelectedAreaId(null);setOfferFilter(kind==='route'||kind==='street_run'?'flexible':kind);
    setFlexibleMode(kind==='route'||kind==='street_run'?kind:'all');setSavedJobsOnly(false);
  };
  const currentKind=offerFilter==='flexible'&&(flexibleMode==='route'||flexibleMode==='street_run')?flexibleMode:offerFilter;
  const scheduleHeading=dateHeading(agendaDay,today);
  const renderAgenda=(row:typeof agendaRows[number],withDate=false)=>{
    const j=row.job,stage=jobStage(j),done=jobBucket(j)==='history',running=['en_route','arrived','in_progress'].includes(stage);
    const place=jobAreaLabel(j.request.testJob?.area||j.request.location_label);
    const customer=j.request.testJob?.customer;
    const quote=jobQuoteCopy(waitingQuotesFor(j,row.source==='urgent'?'urgent':'job'),'tradesperson');
    const forecastKey=(row.source==='urgent'?'urgent':'job')+':'+j.request.id;
    const forecast=timingForecasts.find(f=>f.key===forecastKey);
    const atRisk=!done&&forecastAffectsVisit(timingForecasts,row.start,jobsClock,forecastKey);
    return <View key={row.key} style={{flexDirection:'row',alignItems:'stretch',gap:10}}>
      <View style={{width:roomyJobsText?70:53,paddingTop:15}}><Text style={{fontSize:13,fontWeight:'600',color:done?uiMuted:uiInk}}>{row.start?jobTime(row.start):'—'}</Text>{withDate&&row.start?<Text style={{fontSize:11,color:uiMuted}}>{dateHeading(ukDayKey(row.start)!,today).subtitle}</Text>:null}</View>
      <View style={{width:12,alignItems:'center',paddingTop:19}}><View style={{position:'absolute',top:0,bottom:0,width:1,backgroundColor:uiRule}}/>{done?<CheckCircle2 size={14} color="#8A9996" fill="#F7F8F7"/>:<View style={{width:10,height:10,borderRadius:5,backgroundColor:running?'#26775D':'#9EADAA',borderWidth:1,borderColor:'white'}}/>}</View>
      <MotionPressable accessibilityRole="button" accessibilityLabel={'Open job '+postedBrief(j.request.issue).title+' '+jobDisplayStage(stage)} onPress={()=>openRow(row.key)} style={{flex:1,minWidth:0,...sheetRow}}>
        <View style={{flex:1,minWidth:0}}><Text style={listTitle}>{postedBrief(j.request.issue).title||j.request.trade||'Job'}{j.request.testJob?' · Test':''}</Text><Text style={small}>{[customer,j.request.trade,place].filter(Boolean).join(' · ')||'Job details'}</Text><Text style={{fontSize:12,fontWeight:'500',color:running?'#206D58':uiMuted}}>{jobDisplayStage(stage)}</Text>{quote?<Text style={{fontSize:12,color:uiOrange}}>{quote}</Text>:null}{forecast?<Text style={{fontSize:12,color:uiOrange}}>{Date.parse(forecast.finish)>jobsClock?'Estimated finish '+jobTime(forecast.finish):'Finish estimate elapsed · update needed'}</Text>:null}{atRisk?<Text style={{fontSize:12,color:uiOrange}}>Earlier job may affect this visit</Text>:null}</View>
        <ChevronRight size={18} color={uiInk}/>
      </MotionPressable>
      {currentUserId&&savedJobRecord.owner===currentUserId?<MotionPressable accessibilityRole="button" accessibilityLabel={savedJobKeys.includes(row.key)?'Remove saved job':'Save job'} onPress={()=>toggleSavedJob(row.key)} style={{width:28,alignItems:'center',justifyContent:'center'}}><Bookmark size={15} color={savedJobKeys.includes(row.key)?uiOrange:uiMuted} fill={savedJobKeys.includes(row.key)?uiOrange:'none'}/></MotionPressable>:null}
    </View>
  };
  const renderPrivateAgenda=(row:PrivateCalendarJob,withDate=false)=>{
    const done=row.status==='completed';
    return <View key={'private:'+row.id} style={{flexDirection:'row',alignItems:'stretch',gap:10}}>
      <View style={{width:roomyJobsText?70:53,paddingTop:15}}><Text style={{fontSize:13,fontWeight:'600',color:done?uiMuted:uiInk}}>{jobTime(row.starts_at)}</Text>{withDate?<Text style={{fontSize:11,color:uiMuted}}>{dateHeading(ukDayKey(row.starts_at)!,today).subtitle}</Text>:null}<Text style={{fontSize:11,color:uiMuted}}>{jobTime(row.ends_at)}</Text></View>
      <View style={{width:12,alignItems:'center',paddingTop:19}}><View style={{position:'absolute',top:0,bottom:0,width:1,backgroundColor:uiRule}}/><View style={{width:10,height:10,borderRadius:5,backgroundColor:done?'#9EADAA':'#26775D',borderWidth:1,borderColor:'white'}}/></View>
      <MotionPressable accessibilityRole="button" accessibilityLabel={'Open private job '+row.title} onPress={()=>openJobsDiary(ukDayKey(row.starts_at)||agendaDay,row.starts_at)} style={{flex:1,minWidth:0,...sheetRow}}><View style={{flex:1,minWidth:0}}><Text style={listTitle}>{row.title}</Text>{row.customer_name?<Text style={small}>{row.customer_name}</Text>:null}<Text style={{fontSize:12,fontWeight:'500',color:done?uiMuted:theme.colors.teal}}>Private job · {done?'Completed':'Booked'}</Text>{!done&&forecastAffectsVisit(timingForecasts,row.starts_at,jobsClock)?<Text style={{fontSize:12,color:uiOrange}}>Earlier job may affect this visit</Text>:null}</View><ChevronRight size={18} color={uiInk}/></MotionPressable><View style={{width:28}}/>
    </View>;
  };
  const emptyPanel=(title:string,detail:string)=><View style={{paddingVertical:22,alignItems:'center',gap:5}}><Text style={listTitle}>{title}</Text><Text style={[small,{textAlign:'center'}]}>{detail}</Text></View>;
  const linkRow=(title:string,onPress:()=>void)=><MotionPressable accessibilityRole="button" onPress={onPress} style={sheetRow}><Text style={[listTitle,{flex:1,fontWeight:'600'}]}>{title}</Text><ChevronRight size={18} color={uiInk}/></MotionPressable>;
  return (
    <TradeShell current="tradeJobs" navigate={navigate} androidHeader topBackgroundColor={theme.colors.jobsBackground} swipeEdgeOnly onTabReselect={()=>{if(busyId)return;setAcceptedTarget(null);setJobsView('offers');setOfferFilter('all');setFlexibleMode('all');setJobQuery('');setDetailKey(null);setSavedJobsOnly(false);setShowJobFilters(false);setMarketEtaPickerJobId(null);setSelectedAreaId(null);setAgendaDay(today);setAgendaStart(today);setAllUpcoming(false)}}>
      <ScrollView style={{flex:1,minHeight:0,backgroundColor:theme.colors.jobsBackground}} contentContainerStyle={{paddingTop:ANDROID_TRADE_UI?0:4,paddingBottom:16}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator>
        <View style={ANDROID_TRADE_UI&&styles.androidTradeHeader}>
        <View style={[{paddingHorizontal:16,flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:44},ANDROID_TRADE_UI&&{minHeight:48,paddingTop:2}]}>
          <Text style={{fontSize:25,letterSpacing:ANDROID_TRADE_UI?-.35:-.8,fontWeight:'700',color:ANDROID_TRADE_UI?'white':uiInk}}>Jobs</Text><GuideButton role="tradesperson" topic="jobs" light={ANDROID_TRADE_UI} offerMode={jobsView==='offers'?currentKind:undefined} onShowOffers={mode=>{if(jobsView==='offers'&&currentKind===mode)return;setJobsView('offers');setJobQuery('');setOfferKind(mode)}}/>
        </View>
        <View style={[{flexDirection:'row',alignItems:'center',marginHorizontal:16,...line},ANDROID_TRADE_UI&&styles.androidHeaderSegment]}>
          {([['offers','Find work'],['active','My jobs']] as const).map(([id,label])=>{
            const selected=jobsView===id||id==='active'&&jobsView==='history';
            return <MotionPressable key={id} accessibilityRole="tab" accessibilityState={{selected}} onPress={()=>{setJobsView(id);setJobQuery('');setSavedJobsOnly(false);setSelectedAreaId(null);setAllUpcoming(false)}} style={[{flex:1,alignItems:'center',justifyContent:'center',minHeight:44,borderBottomWidth:2.5,borderBottomColor:selected?uiInk:'transparent'},ANDROID_TRADE_UI&&styles.androidHeaderSegmentItem,ANDROID_TRADE_UI&&selected&&styles.androidHeaderSegmentSelected]}><Text style={{fontSize:15,fontWeight:selected?'700':'500',textAlign:'center',color:ANDROID_TRADE_UI?(selected?uiInk:'white'):(selected?uiInk:uiMuted)}}>{label}</Text></MotionPressable>
          })}
        </View>
        </View>
        <ContentSwap quick value={jobsView+':'+offerFilter+':'+flexibleMode+':'+testPack+':'+savedJobsOnly}>
        {jobsView==='offers'?<>
          <View style={{marginHorizontal:16,flexDirection:'row',alignItems:'center',minHeight:ANDROID_TRADE_UI?50:43,gap:7}}>
            <View style={{width:8,height:8,borderRadius:4,backgroundColor:isReceivingOffers===true?'#278759':'#A4AEAD'}}/>
            <Text style={{flex:1,fontSize:13,color:uiInk}}>{isReceivingOffers===null?(availabilityCheckError?'Availability unknown':'Checking availability…'):isReceivingOffers?(ANDROID_TRADE_UI?'Available for jobs':'Available'):'Offline'}</Text>
            <MotionPressable accessibilityRole="button" accessibilityLabel={isReceivingOffers===null?'Refresh job availability':isReceivingOffers?'Go offline':'Go online'} disabled={savingJobsAvailability||isReceivingOffers===null&&!availabilityCheckError} onPress={()=>isReceivingOffers===null?void refreshAvailability():void changeJobsAvailability(!isReceivingOffers)} style={[{minHeight:44,justifyContent:'center',paddingHorizontal:10},ANDROID_TRADE_UI&&styles.androidJobAvailability]}>{savingJobsAvailability?<ActivityIndicator color={uiInk}/>:<Text style={{fontSize:13,fontWeight:'700',color:ANDROID_TRADE_UI?uiInk:uiOrange}}>{isReceivingOffers===null?'Retry':isReceivingOffers?'Go offline':'Go online'}</Text>}</MotionPressable>
          </View>
          <View style={{height:mapVisible?(ANDROID_TRADE_UI?Math.min(240,Math.max(190,Math.round(jobsWidth*.58))):190):ANDROID_TRADE_UI?58:44,backgroundColor:'#E8EEEB',position:'relative'}}>
            {mapVisible?(mapOrigin?<JobsNearMap origin={mapOrigin} areas={mapAreas} onSelect={id=>setSelectedAreaId(old=>old===id?null:id)}/>:<View style={{flex:1,justifyContent:'center',alignItems:'center',padding:12}}><Text style={small}>Set your work area to see the map.</Text><MotionPressable accessibilityRole="button" onPress={()=>navigate('tradeProfile')} style={{padding:12}}><Text style={{color:uiInk,fontWeight:'600'}}>Set work area</Text></MotionPressable></View>):null}
            <View style={{position:'absolute',top:7,right:14,flexDirection:'row',backgroundColor:'white',borderRadius:22,borderWidth:1,borderColor:uiRule,padding:2}}>
              {([['map',MapIcon],['list',ListIcon]] as const).map(([mode,Icon])=><MotionPressable key={mode} accessibilityRole="button" accessibilityLabel={mode==='map'?'Show job map':'Show job list only'} accessibilityState={{selected:mapVisible===(mode==='map')}} onPress={()=>{setMapVisible(mode==='map');setSelectedAreaId(null)}} style={[{width:44,height:44,borderRadius:22,backgroundColor:mapVisible===(mode==='map')?uiInk:'white',alignItems:'center',justifyContent:'center'},ANDROID_TRADE_UI&&styles.androidJobsMapSwitch]}><Icon size={17} color={mapVisible===(mode==='map')?'white':uiInk}/>{ANDROID_TRADE_UI&&jobsWidth>=345&&jobsFontScale<=1.2?<Text style={{fontSize:12,fontWeight:'600',color:mapVisible===(mode==='map')?'white':uiInk}}>{mode==='map'?'Map':'List'}</Text>:null}</MotionPressable>)}
            </View>
          </View>
          <View style={{marginTop:mapVisible?-12:0,borderTopLeftRadius:20,borderTopRightRadius:20,backgroundColor:'#FFFFFF',paddingHorizontal:16,paddingTop:ANDROID_TRADE_UI?9:14,paddingBottom:10}}>
            {ANDROID_TRADE_UI&&mapVisible?<View style={styles.referenceSheetHandle}/>:null}
            <View style={{flexDirection:'row',alignItems:'center',gap:8,minHeight:42}}>
              <Text style={{flex:1,color:uiInk,fontSize:23,fontWeight:'700',letterSpacing:-.5}}>Near you</Text><Text style={small}>{loading||loadingMarket?'Loading…':offersLoadError?'Refresh':nearRows.length+' requests'}</Text>
              <MotionPressable accessibilityRole="button" accessibilityLabel="Job filters" onPress={()=>setShowJobFilters(true)} style={{width:44,height:44,borderLeftWidth:StyleSheet.hairlineWidth,borderColor:uiRule,alignItems:'center',justifyContent:'center'}}><SlidersHorizontal size={20} color={uiInk}/></MotionPressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:19,alignItems:'center'}} style={line}>
              {([['all','All'],['urgent','Urgent'],['flexible','Flexible'],['route','On my way'],['street_run','Street run']] as const).map(([kind,label])=><MotionPressable key={kind} accessibilityRole="tab" accessibilityState={{selected:currentKind===kind}} onPress={()=>setOfferKind(kind)} style={{minHeight:44,minWidth:44,justifyContent:'center',alignItems:'center',borderBottomWidth:2.5,borderBottomColor:currentKind===kind?uiOrange:'transparent'}}><Text style={{fontSize:13,fontWeight:currentKind===kind?'700':'500',color:currentKind===kind?uiInk:uiMuted}}>{label}</Text></MotionPressable>)}
            </ScrollView>
            {mapVisible&&mapAreas.length>0?<Text style={{fontSize:11,color:uiMuted,paddingTop:7}}>Pins show approximate request areas.</Text>:null}
            {(jobQuery.trim()||savedJobsOnly||currentKind!=='all'||selectedArea)&&<MotionPressable accessibilityRole="button" style={{minHeight:44,flexDirection:'row',alignItems:'center',gap:8}} onPress={()=>{setJobQuery('');setSavedJobsOnly(false);setSelectedAreaId(null);setOfferKind('all')}}><X size={16} color={theme.colors.teal}/><Text style={{flex:1,color:theme.colors.teal,fontWeight:'600',fontSize:13}}>Clear filters{savedJobsOnly?' · Saved jobs':jobQuery.trim()?' · '+jobQuery:''}</Text></MotionPressable>}
            {nearRows.length?nearRows.map(row=>{
              const j=row.job,urgent=row.source==='urgent',test=j.request.testJob;
              const remain=urgent&&!test?urgentRemaining(j.request.created_at,jobsClock):null;
              const value=test?test.amountPence==null?'Price to agree':'£'+(test.amountPence/100).toLocaleString('en-GB'):urgent?'Confirm fee':customerBudgetLabel(budgetRangeFromIssue(j.request.issue),j.request.standard_price);
              const area=jobAreaLabel(test?.area||j.request.location_label);
              const distance=Number.isFinite(j.distance)?j.distance.toFixed(1)+' mi':'Distance unknown';
              const mode=urgent?(test?'Urgent · Test':remain===null?'Urgent · time unknown':Math.ceil(remain/60000)+' min left'):jobMode(j,false).replace(' booking','');
              return <View key={row.key} style={[{flexDirection:'row',alignItems:'center',...line},ANDROID_TRADE_UI&&styles.androidJobRow]}>
                <MotionPressable accessibilityRole="button" accessibilityLabel={'View request '+postedBrief(j.request.issue).title+' '+value} onPress={()=>openRow(row.key)} style={{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',paddingVertical:12,gap:10}}>
                  <View style={{width:3,height:32,borderRadius:2,backgroundColor:urgent?uiOrange:'transparent',alignSelf:'flex-start',marginTop:2}}/>
                  <View style={{flex:1,minWidth:0}}><Text style={listTitle}>{postedBrief(j.request.issue).title||j.request.trade||'Work request'}{test?' · Test':''}</Text><Text style={small}>{[area||j.request.trade,distance].filter(Boolean).join(' · ')}</Text><View style={{flexDirection:'row',alignItems:'center',gap:4,flexWrap:'wrap'}}>{urgent?<Clock3 size={13} color={uiOrange}/>:null}<Text style={{fontSize:12,fontWeight:urgent?'600':'400',color:urgent?uiOrange:uiMuted}}>{mode}</Text></View></View>
                  <Text style={{fontWeight:'700',color:uiInk,fontSize:14,maxWidth:ANDROID_TRADE_UI&&roomyJobsText?85:105,textAlign:'right'}}>{value}</Text><ChevronRight size={17} color={uiInk}/>
                </MotionPressable>
                {currentUserId&&savedJobRecord.owner===currentUserId?<MotionPressable accessibilityRole="button" accessibilityLabel={savedJobKeys.includes(row.key)?'Remove saved request':'Save request'} onPress={()=>toggleSavedJob(row.key)} style={{width:44,minHeight:44,alignItems:'center',justifyContent:'center'}}><Bookmark size={15} color={savedJobKeys.includes(row.key)?uiOrange:uiMuted} fill={savedJobKeys.includes(row.key)?uiOrange:'none'}/></MotionPressable>:null}
              </View>
            }):loading||loadingMarket?<View accessibilityRole="progressbar" accessibilityLabel="Checking matching jobs" accessibilityState={{busy:true}} style={{paddingVertical:12,gap:12}}><View style={{flexDirection:'row',alignItems:'center',gap:9}}><ActivityIndicator color={theme.colors.teal}/><Text style={small}>Checking matching jobs…</Text></View>{[0,1,2].map(i=><View key={i} accessible={false} style={{flexDirection:'row',alignItems:'center',gap:12,minHeight:61,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:uiRule}}><View style={{backgroundColor:'#E7EFEC',width:42,height:42,borderRadius:11}}/><View style={{flex:1,gap:8}}><View style={{height:12,width:'72%',borderRadius:6,backgroundColor:'#E7EFEC'}}/><View style={{height:9,width:'46%',borderRadius:5,backgroundColor:'#EFF3F1'}}/></View></View>)}</View>:offersLoadError?emptyPanel('Could not load requests','Refresh using job filters.'):savedJobsOnly||jobQuery?emptyPanel('No matching jobs','Change filters or search.'): <TradeJobsEmptyMotion online={isReceivingOffers}/>}
            {nearRows.length>0?<Text style={{fontSize:11,color:uiMuted,paddingTop:12}}>Customer budgets, not agreed prices.</Text>:null}
            {linkRow('Open opportunities',()=>navigate('tradePulse'))}
          </View>
        </>:jobsView==='active'?<View style={{paddingHorizontal:16,paddingTop:8,backgroundColor:'white',flex:1}}>
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',...line,paddingVertical:4}}>
            <MotionPressable accessibilityRole="button" accessibilityLabel="Previous dates" onPress={()=>{const d=offsetDay(agendaStart,-5);setAgendaStart(d);setAgendaDay(d);setAllUpcoming(false)}} style={{width:28,minHeight:44,justifyContent:'center'}}><ArrowLeft size={15} color={uiInk}/></MotionPressable>
            {dayStrip(agendaStart).map(d=><MotionPressable key={d.key} accessibilityRole="button" accessibilityLabel={d.weekday+' '+d.key} accessibilityState={{selected:agendaDay===d.key&&!allUpcoming}} onPress={()=>{setAgendaDay(d.key);setAllUpcoming(false)}} style={{flex:1,alignItems:'center',gap:4,paddingVertical:4,minHeight:57}}><Text style={{fontSize:12,color:uiMuted}}>{d.weekday}</Text><View style={{width:30,height:30,borderRadius:15,alignItems:'center',justifyContent:'center',backgroundColor:agendaDay===d.key&&!allUpcoming?uiInk:'transparent'}}><Text style={{fontSize:14,fontWeight:'600',color:agendaDay===d.key&&!allUpcoming?'white':uiInk}}>{d.day}</Text></View></MotionPressable>)}
            <MotionPressable accessibilityRole="button" accessibilityLabel="Next dates" onPress={()=>{const d=offsetDay(agendaStart,5);setAgendaStart(d);setAgendaDay(d);setAllUpcoming(false)}} style={{width:28,minHeight:44,justifyContent:'center',alignItems:'flex-end'}}><ArrowRight size={15} color={uiInk}/></MotionPressable>
          </View>
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingTop:15,paddingBottom:7}}>
            <View style={{flex:1}}><Text style={{fontSize:25,color:uiInk,fontWeight:'700',letterSpacing:-.6}}>{allUpcoming?'Upcoming jobs':scheduleHeading.title}</Text><Text style={small}>{allUpcoming?'All confirmed active visits':scheduleHeading.subtitle}</Text></View>
            <MotionPressable accessibilityRole="button" accessibilityLabel="Add your own job" onPress={()=>openJobsDiary(allUpcoming?today:agendaDay)} style={{minHeight:44,flexDirection:'row',gap:4,paddingHorizontal:10,alignItems:'center',justifyContent:'center',borderRadius:22,backgroundColor:uiInk}}><Plus size={17} color="white"/><Text style={{fontSize:12,fontWeight:'700',color:'white'}}>Add job</Text></MotionPressable>
            <MotionPressable accessibilityRole="button" accessibilityLabel="Return to today" onPress={()=>{setAgendaStart(today);setAgendaDay(today);setAllUpcoming(false)}} style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}><CalendarDays size={22} color={uiInk}/></MotionPressable><MotionPressable accessibilityRole="button" accessibilityLabel="Job filters" onPress={()=>setShowJobFilters(true)} style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}><SlidersHorizontal size={20} color={uiInk}/></MotionPressable>
          </View>
          {combinedAgenda.length?combinedAgenda.map(item=>item.kind==='private'?renderPrivateAgenda(item.row,allUpcoming):renderAgenda(item.row,allUpcoming)):privateDiary.loading?<View style={{paddingVertical:22,alignItems:'center'}}><ActivityIndicator color={theme.colors.teal}/></View>:privateDiary.error?null:emptyPanel('No confirmed visits','Add your own job or arrange a visit below.')}
          {privateDiary.error?<MotionPressable accessibilityRole="button" onPress={privateDiary.retry} style={{paddingVertical:10}}><Text style={{fontSize:12,color:uiOrange}}>{privateDiary.error} Tap to retry.</Text></MotionPressable>:null}
          {untimedRows.length?<><Text style={{fontSize:16,fontWeight:'700',color:uiInk,paddingTop:17,paddingBottom:3}}>To arrange / ongoing</Text>{untimedRows.map(row=>renderAgenda(row))}</>:null}
          {linkRow(allUpcoming?'Back to today':'Upcoming jobs',()=>{setAllUpcoming(v=>!v);if(allUpcoming){setAgendaStart(today);setAgendaDay(today)}})}
          {linkRow('View job history',showHistory)}
        </View>:<View style={{paddingHorizontal:16,paddingTop:12}}>
          {linkRow('Back to my jobs',showHistory)}
          <Text style={{fontSize:23,fontWeight:'700',color:uiInk,paddingVertical:8}}>Job history</Text>
          {visibleJobs.length?visibleJobs.map(row=><JobBoardCard key={row.key} job={row.job} urgent={row.source==='urgent'} saved={savedJobKeys.includes(row.key)} onSave={currentUserId&&savedJobRecord.owner===currentUserId?()=>toggleSavedJob(row.key):undefined} quoteCount={waitingQuotesFor(row.job,row.source==='urgent'?'urgent':'job')} onOpen={()=>openRow(row.key)}/>):emptyPanel('No past jobs yet','Closed and completed jobs appear here.')}
        </View>}
        </ContentSwap>
        {offersLoadError?<MotionPressable accessibilityRole="button" onPress={()=>{void loadJobs(currentUserId||undefined);void loadMarketJobs(currentUserId||undefined)}} style={{marginHorizontal:16,paddingVertical:12}}><Text style={{fontSize:13,color:uiOrange}}>Some jobs could not be refreshed · retry</Text></MotionPressable>:null}
        {inlinePreview?<MotionPressable accessibilityRole="button" onPress={inlinePreview.toggle} style={{marginHorizontal:16,paddingVertical:12}}><Text style={small}>{inlinePreview.enabled?'Test data · hide':'Test data · show'}</Text></MotionPressable>:null}
        <View style={{paddingHorizontal:16}}>{linkRow('Publish an On My Way or Street Run journey',()=>navigate('tradeRoutes'))}{linkRow('ScopeGuard & FinishProof',()=>navigate('tradeAssurance'))}</View>
      </ScrollView>
      <Modal visible={Boolean(selectedJob||acceptedTarget)} animationType="slide" presentationStyle="fullScreen" statusBarTranslucent={false} onRequestClose={()=>{if(busyId)return;if(testTool)setTestTool(null);else closeJobDetail()}}>
        <ModalSafeArea style={[styles.dashboardDetail,{backgroundColor:'white'}]}>
        <StatusBar barStyle="dark-content"/>
        {testTool?<TestJobToolPanel key={testTool.job.id+':'+testTool.tool} job={testTool.job} tool={testTool.tool} role="tradesperson" onClose={()=>setTestTool(null)}/>:acceptedTarget&&!acceptedRow?<><View style={[styles.dashboardDetailHeader,{backgroundColor:'white',paddingHorizontal:16,minHeight:52,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:theme.colors.line,gap:10}]}><MotionPressable accessibilityRole="button" accessibilityLabel="Back to active jobs" onPress={closeJobDetail} style={{width:44,minHeight:44,alignItems:'flex-start',justifyContent:'center'}}><ArrowLeft size={22} color={theme.colors.ink}/></MotionPressable><Text style={{flex:1,fontSize:20,fontWeight:'700',color:theme.colors.ink}}>Job accepted</Text></View><View style={{flex:1,backgroundColor:theme.colors.proBackground,alignItems:'center',justifyContent:'center',padding:24,gap:14}}>{(acceptedTarget.source==='urgent'?loading:loadingMarket)?<ActivityIndicator color={theme.colors.teal}/>:<CheckCircle2 size={36} color={theme.colors.teal}/>}<Text style={{fontSize:20,fontWeight:'800',color:theme.colors.ink,textAlign:'center'}}>{acceptedTarget.title}</Text><Text style={{color:theme.colors.muted,textAlign:'center'}}>Your acceptance is saved. Loading the latest job details.</Text><MotionPressable accessibilityRole="button" onPress={()=>acceptedTarget.source==='urgent'?void loadJobs(currentUserId||undefined):void loadMarketJobs(currentUserId||undefined)} style={styles.compactUtilityRow}><RotateCw size={18} color={theme.colors.teal}/><Text style={styles.compactUtilityTitle}>Refresh job details</Text></MotionPressable></View></>:selectedJob?(()=>{
          const job=selectedJob.job,urgent=selectedJob.source==='urgent',stage=jobStage(job),bucket=jobBucket(job),test=job.request.testJob as InlineJob|undefined;
          const actionLabel=(stage==='booked'||stage==='matched'||stage==='arrange')?'Start journey':stage==='en_route'?"I've arrived":stage==='arrived'?(urgent?'Complete job':'Start job'):stage==='in_progress'?'Complete job':null;
          const bookingWindow=appointmentWindow(job.request);
          const market=job as MarketOfferJob;
          return <>{bucket==='offers'?<View style={[styles.dashboardDetailHeader,{backgroundColor:'white',paddingHorizontal:16,minHeight:52,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:theme.colors.line,gap:10}]}><MotionPressable accessibilityRole="button" accessibilityLabel="Back to jobs" disabled={busyId===job.offerId} onPress={closeJobDetail} style={{width:44,minHeight:44,alignItems:'flex-start',justifyContent:'center'}}><ArrowLeft strokeWidth={1.9} size={23} color={theme.colors.ink}/></MotionPressable><Text accessibilityRole="header" style={{flex:1,fontSize:20,fontWeight:'700',color:theme.colors.ink,letterSpacing:-.45}}>Review offer</Text><GuideButton role="tradesperson" topic="jobs" offerMode={urgent?'urgent':job.request.job_mode==='route'?'route':job.request.job_mode==='street_run'?'street_run':'flexible'}/></View>:<View style={[styles.dashboardDetailHeader,{backgroundColor:'white',paddingHorizontal:16,minHeight:52,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:theme.colors.line,gap:10}]}><MotionPressable accessibilityRole="button" accessibilityLabel="Back to jobs" disabled={busyId===job.offerId} onPress={closeJobDetail} style={{width:44,minHeight:44,alignItems:'flex-start',justifyContent:'center'}}><ArrowLeft strokeWidth={1.9} size={23} color={theme.colors.ink}/></MotionPressable><Text accessibilityRole="header" style={{flex:1,textAlign:'center',fontSize:20,fontWeight:'700',color:theme.colors.ink,letterSpacing:-.4}}>Job details</Text><View style={{width:44,alignItems:'flex-end'}}><GuideButton role="tradesperson" topic="job"/></View></View>}

          <ScrollView key={job.offerId+":"+bucket} style={{flex:1,backgroundColor:'white'}} contentContainerStyle={{paddingHorizontal:16,paddingTop:0,paddingBottom:20,gap:bucket==='offers'?0:8}} contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator>
            {acceptedNotice?.source===selectedJob.source&&acceptedNotice.requestId===String(job.request.id)&&bucket==='active'&&<View style={[styles.tradeInlineNotice,{marginTop:12,paddingVertical:8,gap:10}]} accessibilityLiveRegion="polite">
              <CheckCircle2 size={25} color="#176B56"/><View style={{flex:1,minWidth:0,gap:3}}><Text accessibilityRole="header" style={{fontWeight:'700',fontSize:15,color:theme.colors.ink}}>{test?'Test job accepted':'Job accepted'}</Text><Text style={styles.tradeNoticeCopy}>{bookingWindow.confirmed?'It is in My jobs. Review the visit details.':'It is in My jobs. Check the next step below.'}</Text></View>
              <MotionPressable accessibilityLabel="Dismiss acceptance confirmation" onPress={()=>setAcceptedNotice(null)} style={styles.tradeSmallTarget}><X size={18} color={theme.colors.teal}/></MotionPressable>
            </View>}
            <JobDetailOverview job={job} urgent={urgent} contactName={!test&&offerContact&&offerContact.jobId===job.request.id?offerContact.name:!test&&jobContact&&jobContact.jobId===job.request.id?jobContact.name:undefined} onChat={test?()=>{setDetailKey(null);onOpenTestChat?.(job.offerId)}:jobContact&&jobContact.jobId===job.request.id?()=>{setDetailKey(null);onOpenTestChat?.(jobContact.conversationId)}:undefined}/>
            {bucket==='offers'?<JobGuideHint role="tradesperson" offer={bucket==='offers'} compact={bucket==='offers'}/>:null}
            {!test&&<JobPriceProposals key={'price:'+job.request.id} jobId={job.request.id} source={urgent?'urgent':'job'} budget={urgent?null:job.request.standard_price==null?null:Number(job.request.standard_price)} budgetRange={urgent?null:budgetRangeFromIssue(job.request.issue)} canSend={bucket==='offers'||bucket==='active'}>{!test&&(bucket==='offers'||bucket==='active')&&<QuickJobQuote key={'quote:'+job.request.id} jobId={job.request.id} source={urgent?'urgent':'job'} brief={postedBrief(job.request.issue).title||job.request.issue} onDetailed={()=>{setDetailKey(null);openJobTool('quotes',{id:String(job.request.id),kind:urgent?'urgent':'job',title:postedBrief(job.request.issue).title||job.request.issue},{view:jobsView,filter:offerFilter,detailKey:(urgent?'urgent:':'market:')+job.offerId})}}/>}</JobPriceProposals>}
            {bucket==='active'&&currentUserId&&(test||job.request.customer_id)&&['accepted','matched','en_route','arrived','in_progress'].includes(job.request.status)?<JobPlanning demo={!!test} jobId={String(job.request.id)} owner={currentUserId} customerId={String(job.request.customer_id)} source={urgent?'urgent':'job'} title={postedBrief(job.request.issue).title||job.request.trade||'Job'} plannedEnd={bookingWindow.confirmed?bookingWindow.end:null}/>:null}
            {bucket==='active'&&!urgent&&!test&&['accepted','en_route'].includes(job.request.status)?<BookingReschedulePanel viewerId={currentUserId||''} jobId={job.request.id} currentStart={bookingWindow.confirmed?bookingWindow.requested:null} currentEnd={bookingWindow.confirmed?bookingWindow.end:null} onUpdated={()=>{void loadMarketJobs(currentUserId||undefined)}}/>:null}
            {bucket==='active'&&!urgent&&job.request.status==='en_route'?<MotionPressable accessibilityRole="button" onPress={()=>setMarketEtaPickerJobId(job.request.id)} style={styles.compactUtilityRow}><Clock3 size={18} color={theme.colors.teal}/><Text style={styles.compactUtilityTitle}>Update arrival estimate</Text></MotionPressable>:null}
            {marketEtaPickerJobId===job.request.id?<View style={{padding:14,borderRadius:16,backgroundColor:'#EAF2EF',gap:8}}><Text style={styles.compactUtilityTitle}>Choose estimated arrival</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{ARRIVAL_ETA_PRESETS.map(minutes=><MotionPressable key={minutes} disabled={busyId===job.offerId} onPress={()=>void setMarketJourneyEta(market,minutes)} accessibilityRole="button" style={{padding:12,borderRadius:12,backgroundColor:'white'}}><Text style={{color:theme.colors.teal,fontWeight:'800'}}>{minutes} min</Text></MotionPressable>)}</View></View>:null}
            {stageLinks(job,urgent?'urgent':'job',bucket==='offers')}
            {bucket!=='offers'?<JobGuideHint role="tradesperson" compact/>:null}
            {test&&stage==='invoice'?<MotionPressable accessibilityRole="button" onPress={()=>setTestTool({job:test,tool:'invoice'})} style={styles.compactUtilityRow}><FileText size={18} color={theme.colors.teal}/><Text style={styles.compactUtilityTitle}>Review outstanding invoice</Text></MotionPressable>:null}
          </ScrollView>
          {bucket==='offers'?<View style={{paddingHorizontal:16,paddingVertical:12,backgroundColor:'white',flexDirection:'row',gap:10,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:theme.colors.line}}><MotionPressable accessibilityRole="button" disabled={busyId===job.offerId} style={[styles.dispatchTradeDecline,{flex:1.0,backgroundColor:'white',borderWidth:1,borderColor:'#08665F',height:undefined,minHeight:48,paddingVertical:8}]} onPress={()=>urgent?void respondToOffer(job,'declined'):void respondToMarketOffer(market,'declined')}><Text style={[styles.dispatchTradeDeclineText,{fontSize:15,fontWeight:'700',textAlign:'center'}]}>Decline</Text></MotionPressable><MotionPressable accessibilityRole="button" disabled={busyId===job.offerId} style={[styles.dispatchTradeAccept,{flex:1.55,backgroundColor:'#08665F',flexDirection:'row',gap:7,height:undefined,minHeight:48,paddingVertical:8}]} onPress={()=>urgent?void respondToOffer(job,'accepted'):void respondToMarketOffer(market,'accepted')}>{busyId!==job.offerId?<Check size={20} color="white"/>:<ActivityIndicator color="white" size="small"/>}<Text style={[styles.dispatchTradeAcceptText,{fontSize:15,fontWeight:'700',textAlign:'center',flexShrink:1}]}>{busyId===job.offerId?'Updating…':'Accept job'}</Text></MotionPressable></View>:bucket==='active'&&actionLabel?<View style={{padding:14,backgroundColor:'white',flexDirection:'row',gap:10,borderTopWidth:1,borderTopColor:'#DCE7E2'}}><MotionPressable accessibilityRole="button" style={[styles.dispatchTradeDirections,{flex:1,backgroundColor:'white',borderWidth:1,borderColor:theme.colors.teal,borderRadius:23,height:undefined,minHeight:48,paddingVertical:8,paddingHorizontal:5}]} onPress={()=>{if(test){setTestTool({job:test,tool:'route'});return}urgent?openDirections(job):openMarketDirections(market)}}><Navigation2 size={17} color={theme.colors.teal}/><Text style={[styles.dispatchTradeDirectionsText,{fontWeight:'700',fontSize:14,flexShrink:1}]}>Directions</Text></MotionPressable><MotionPressable accessibilityRole="button" disabled={busyId===job.offerId} style={[styles.dispatchTradeAdvance,{flex:1.5,flexDirection:'row',gap:7,borderRadius:23,height:undefined,minHeight:48,paddingVertical:8,paddingHorizontal:6}]} onPress={()=>urgent?void advanceJob(job):void advanceMarketJob(market)}><Text style={[styles.dispatchTradeAdvanceText,{fontSize:15,fontWeight:'700',flexShrink:1,textAlign:'center'}]}>{busyId===job.offerId?'Updating…':actionLabel}</Text>{busyId!==job.offerId?<ArrowRight size={18} color="white"/>:<ActivityIndicator color="white" size="small"/>}</MotionPressable></View>:null}
          </>;
        })():null}
        </ModalSafeArea>
      </Modal>
      <Modal visible={testPackMenu} animationType="slide" presentationStyle="pageSheet" onRequestClose={()=>setTestPackMenu(false)}><ModalSafeArea style={styles.dashboardDetail}><View style={styles.dashboardDetailHeader}><Text style={styles.compactUtilityTitle}>Test job types</Text><MotionPressable accessibilityLabel="Close test types" onPress={()=>setTestPackMenu(false)} style={styles.dashboardPageButton}><X size={22} color={theme.colors.teal}/></MotionPressable></View><ScrollView contentContainerStyle={{padding:14,gap:8}}>{[["all","All 78 examples"],["mixed","Mixed"],["urgent","Urgent call-outs"],["flexible","Flexible bookings"],["on-my-way","On My Way"],["street-run","Street Run"],["opportunities","Open opportunities"]].map(([id,label])=><MotionPressable key={id} accessibilityRole="button" onPress={()=>{setTestPack(id);setTestPackMenu(false);setJobQuery('')}} style={styles.compactUtilityRow}><Text style={[styles.compactUtilityTitle,{flex:1}]}>{label}</Text>{testPack===id?<Check size={19} color={theme.colors.teal}/>:null}</MotionPressable>)}</ScrollView></ModalSafeArea></Modal>
      <Modal visible={showJobFilters} animationType="slide" presentationStyle="pageSheet" onRequestClose={()=>setShowJobFilters(false)}>
        <ModalSafeArea style={{flex:1,backgroundColor:'white'}}>
          <View style={{alignItems:'center',paddingTop:8,paddingBottom:3}}>
            <View style={{width:34,height:4,borderRadius:2,backgroundColor:'#CFDAD6'}}/>
          </View>
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:18,paddingVertical:10,gap:12}}>
            <View style={{flex:1,minWidth:0}}>
              <Text accessibilityRole="header" style={{fontSize:25,lineHeight:31,fontWeight:'700',letterSpacing:-.7,color:uiInk}}>Job filters</Text>
              <Text style={{fontSize:13,lineHeight:18,color:uiMuted,marginTop:2}}>Find the right work for your day.</Text>
            </View>
            <MotionPressable accessibilityRole="button" accessibilityLabel="Close job filters" onPress={()=>setShowJobFilters(false)} style={{width:44,height:44,borderRadius:22,backgroundColor:'#EFF4F2',alignItems:'center',justifyContent:'center'}}>
              <X size={22} strokeWidth={1.8} color={uiInk}/>
            </MotionPressable>
          </View>
          <ScrollView style={{flex:1,minHeight:0}} contentContainerStyle={{paddingHorizontal:18,paddingTop:7,paddingBottom:18,gap:17}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator>
            <View style={{flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:13,minHeight:48,backgroundColor:'#F5F7F6',borderWidth:1,borderColor:uiRule,borderRadius:15}}>
              <Search size={20} strokeWidth={1.8} color={uiMuted}/>
              <TextInput accessibilityLabel="Search jobs" placeholder="Search jobs, area or stage" placeholderTextColor="#647777" value={jobQuery} onChangeText={setJobQuery} returnKeyType="search" style={{flex:1,minWidth:0,minHeight:46,fontSize:15,fontWeight:'400',color:uiInk,paddingVertical:8}}/>
              {jobQuery.length>0&&<MotionPressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={()=>setJobQuery('')} style={{width:44,minHeight:44,alignItems:'center',justifyContent:'center'}}><X size={18} strokeWidth={1.8} color={uiMuted}/></MotionPressable>}
            </View>
            <View style={{gap:8}}>
              <Text accessibilityRole="header" style={{fontSize:13,fontWeight:'600',color:uiMuted}}>Quick actions</Text>
              <View style={{flexDirection:'row',gap:10}}>
                <MotionPressable accessibilityRole="button" accessibilityState={{selected:savedJobsOnly}} onPress={()=>{setSavedJobsOnly(v=>!v);setShowJobFilters(false)}} style={{flex:1,minWidth:0,minHeight:48,flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,paddingVertical:10,borderRadius:13,borderWidth:1,borderColor:savedJobsOnly?'#9BC3B8':uiRule,backgroundColor:savedJobsOnly?'#E7F2EE':'white'}}>
                  <Bookmark size={19} strokeWidth={1.8} color={savedJobsOnly?'#236D60':uiInk} fill={savedJobsOnly?'#B9DAD0':'none'}/><Text style={{flex:1,color:uiInk,fontSize:14,fontWeight:'600'}}>{savedJobsOnly?'Show all jobs':'Show saved jobs'}</Text>
                </MotionPressable>
                <MotionPressable accessibilityRole="button" onPress={()=>{setShowJobFilters(false);void refreshAvailability();void loadJobs(currentUserId||undefined);void loadMarketJobs(currentUserId||undefined)}} style={{flex:1,minWidth:0,minHeight:48,flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,paddingVertical:10,borderRadius:13,borderWidth:1,borderColor:uiRule,backgroundColor:'white'}}>
                  <RotateCw size={19} strokeWidth={1.8} color={uiInk}/><Text style={{flex:1,color:uiInk,fontSize:14,fontWeight:'600'}}>Refresh jobs</Text>
                </MotionPressable>
              </View>
            </View>
            <View style={{gap:9}}>
              <View>
                <Text accessibilityRole="header" style={{color:uiInk,fontSize:18,fontWeight:'600',letterSpacing:-.3}}>Job type</Text>
                <Text style={{fontSize:13,lineHeight:18,color:uiMuted,marginTop:3}}>Choose which offers appear in Find work.</Text>
              </View>
              <View style={{borderWidth:1,borderColor:uiRule,borderRadius:17,overflow:'hidden'}}>
                {([
                  {mode:'all',label:'All job offers',detail:'See every available job',Icon:Layers},
                  {mode:'urgent',label:'Urgent call-outs',detail:'Help needed as soon as possible',Icon:Zap},
                  {mode:'flexible',label:'All flexible',detail:'Bookings and work along your route',Icon:CalendarDays},
                  {mode:'normal',label:'Bookings',detail:'Arrange a time that suits you',Icon:CalendarClock},
                  {mode:'route',label:'On My Way',detail:'Pick up jobs along your journey',Icon:Route},
                  {mode:'street_run',label:'Street Run',detail:'Group local jobs in one area',Icon:MapPin},
                ] as const).map(({mode,label,detail,Icon},index)=>{
                  const selected=jobsView==='offers'&&(mode==='all'||mode==='urgent'?offerFilter===mode:offerFilter==='flexible'&&flexibleMode===(mode==='flexible'?'all':mode));
                  return <MotionPressable key={mode} accessibilityRole="radio" accessibilityState={{checked:selected}} accessibilityLabel={label+', '+detail} onPress={()=>{
                    setJobsView('offers');
                    setSelectedAreaId(null);
                    setOfferFilter(mode==='all'||mode==='urgent'?mode:'flexible');
                    setFlexibleMode(mode==='normal'||mode==='route'||mode==='street_run'?mode:'all');
                    setShowJobFilters(false);
                  }} style={{minHeight:57,paddingVertical:9,paddingHorizontal:11,gap:10,flexDirection:'row',alignItems:'center',backgroundColor:selected?'#EAF4EF':'white',borderTopWidth:index?StyleSheet.hairlineWidth:0,borderTopColor:uiRule}}>
                    <View style={{width:34,height:34,borderRadius:10,backgroundColor:mode==='urgent'?'#FBECE5':selected?'#D7EAE1':'#F0F4F2',alignItems:'center',justifyContent:'center'}}>
                      <Icon size={18} strokeWidth={1.8} color={mode==='urgent'?uiOrange:'#27645D'}/>
                    </View>
                    <View style={{flex:1,minWidth:0,gap:2}}>
                      <Text style={{fontSize:15,lineHeight:19,fontWeight:selected?'600':'500',color:uiInk}}>{label}</Text>
                      <Text style={{fontSize:12,lineHeight:16,color:uiMuted}}>{detail}</Text>
                    </View>
                    <View style={{width:23,height:23,borderRadius:12,borderWidth:selected?0:1.3,borderColor:'#BCCBC5',backgroundColor:selected?'#256F60':'transparent',alignItems:'center',justifyContent:'center'}}>
                      {selected&&<Check size={15} strokeWidth={2.4} color="white"/>}
                    </View>
                  </MotionPressable>;
                })}
              </View>
            </View>
            {inlinePreview?.enabled&&<MotionPressable accessibilityRole="button" onPress={()=>{setShowJobFilters(false);setTestPackMenu(true)}} style={{flexDirection:'row',alignItems:'center',minHeight:48,gap:10,paddingHorizontal:12,paddingVertical:9,borderWidth:1,borderColor:uiRule,borderRadius:13}}>
              <View style={{backgroundColor:'#F1F4F2',borderRadius:7,paddingHorizontal:7,paddingVertical:4}}><Text style={{fontSize:10,fontWeight:'600',color:uiMuted}}>TEST</Text></View>
              <Text style={{fontSize:14,fontWeight:'500',color:uiInk,flex:1}}>Choose test job type</Text><ChevronRight size={18} color={uiMuted}/>
            </MotionPressable>}
          </ScrollView>
          <View style={{flexDirection:'row',gap:12,paddingHorizontal:18,paddingTop:12,paddingBottom:12,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:uiRule,backgroundColor:'white'}}>
            <MotionPressable accessibilityRole="button" onPress={()=>{setJobQuery('');setSavedJobsOnly(false);setOfferFilter('all');setFlexibleMode('all');setSelectedAreaId(null)}} style={{minHeight:48,flex:1,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:uiRule,borderRadius:24,paddingHorizontal:10}}>
              <Text style={{fontSize:15,fontWeight:'500',color:uiInk}}>Reset</Text>
            </MotionPressable>
            <MotionPressable accessibilityRole="button" onPress={()=>setShowJobFilters(false)} style={{minHeight:48,flex:2,alignItems:'center',justifyContent:'center',backgroundColor:uiInk,borderRadius:24,paddingHorizontal:10}}>
              <Text style={{fontSize:15,fontWeight:'600',color:'white'}}>Done</Text>
            </MotionPressable>
          </View>
        </ModalSafeArea>
      </Modal>
    </TradeShell>
  );
}

function TradeMapScreen({ navigate }: { screen: TradeScreen; navigate: (screen: TradeScreen) => void; switchToCustomer: () => void }) {
  const [view,setView]=useState<'merchants'|'demand'>('merchants');
  const mapHeader=<>
      <View style={[{flexDirection:"row",alignItems:"center",justifyContent:"space-between",paddingHorizontal:14,paddingTop:0,paddingBottom:0},ANDROID_TRADE_UI&&styles.androidMapHeader]}><Text style={{fontSize:27,fontWeight:"700",color:ANDROID_TRADE_UI?"white":theme.colors.ink,letterSpacing:ANDROID_TRADE_UI?-.35:-.8}}>Map</Text><GuideButton role="tradesperson" topic="map" light={ANDROID_TRADE_UI}/></View>
      <View style={[styles.referenceMapSegment,ANDROID_TRADE_UI&&styles.androidMapSegment]}>
       {(['merchants','demand'] as const).map(v=><Pressable key={v} accessibilityRole="button" accessibilityState={{selected:view===v}} onPress={()=>setView(v)} style={[styles.referenceMapSegmentItem,ANDROID_TRADE_UI&&{minHeight:44},view===v&&styles.referenceMapSegmentActive]}><Text style={[styles.referenceMapSegmentText,view===v&&{color:theme.colors.white}]}>{v==='merchants'?'Merchants':'Local demand'}</Text></Pressable>)}
      </View>
  </>;
  return (
    <TradeShell current="tradeMap" navigate={navigate} androidHeader onTabReselect={()=>setView('merchants')}>
      <View style={{flex:1,minHeight:0,backgroundColor:theme.colors.white}}>
      {view==='merchants'?<TradeSuppliersMap topContent={mapHeader}/>:<>{mapHeader}<ScrollView style={{flex:1}} contentContainerStyle={{paddingBottom:12}}><TradarrPulse mode="map" onProfile={()=>navigate('tradeProfile')} onOpen={()=>navigate('tradePulse')}/></ScrollView></>}
      </View>
    </TradeShell>
  );
}

function TradeMessagesScreen({navigate,initialConversationId,openActivity,onNativeIntentConsumed,onOpenSandbox,inlinePreview,onNotificationOpen,onOpenLinkedJob}:{
 inlinePreview?:InlinePreview;
 screen:TradeScreen;navigate:(screen:TradeScreen)=>void;switchToCustomer:()=>void;
 initialConversationId?:string|null;openActivity?:boolean;
 onNativeIntentConsumed?:()=>void;onOpenSandbox?:()=>void;onNotificationOpen?:(id:string)=>void;onOpenLinkedJob?:(id:string)=>void;
}){
 const [resetRequest,setResetRequest]=useState(0);
 const [threadOpen,setThreadOpen]=useState(false);
 return <TradeShell current="tradeMessages" navigate={navigate} androidHeader hideNavigation={threadOpen} swipeActions={threadOpen?{}:undefined} onTabReselect={()=>setResetRequest(n=>n+1)}>
   <TradarrInboxScreen role="tradesperson" onThreadChange={setThreadOpen} resetRequest={resetRequest} onOpenSandbox={onOpenSandbox} inlinePreview={inlinePreview} onOpenLinkedJob={onOpenLinkedJob}
     initialConversationId={initialConversationId}
     openActivity={openActivity}
     onNativeIntentConsumed={onNativeIntentConsumed}
     onOpenOther={notice=>{
       if(notice.title!=='Open job'&&onNotificationOpen){onNotificationOpen(notice.id);return;}
       const target=resolveNotificationTarget('tradesperson',notice.kind,notice.data);
       if(!target.activity)navigate(target.screen as TradeScreen);
     }}/>
 </TradeShell>;
}

type TradeProfileReturnPage='overview'|'account'|'preferences'|'setup'|'preview'|'insights';
type TradeProfilePage=TradeProfileReturnPage|'edit'|'location'|'studio';

function TradeSettingsScreen({
  navigate,
  navigateFromSettings,
  initialProfilePage='overview',
  preferencesBackHome,
  clearHomePreferenceEntry,
  switchToCustomer,
  signOut,
  staffAccess,
  onTradeProfileActivated,
}: {
  screen: TradeScreen;
  navigate: (screen: TradeScreen) => void;
  navigateFromSettings:(screen:TradeScreen,returnPage?:TradeProfileReturnPage)=>void;
  initialProfilePage?:TradeProfileReturnPage;
  preferencesBackHome?:()=>void;
  clearHomePreferenceEntry:()=>void;
  switchToCustomer: () => void;
  signOut: () => void;
  staffAccess:boolean;
  onTradeProfileActivated:()=>void;
}) {
  const [accountEmail,setAccountEmail]=useState('');
  const [displayName, setDisplayName] = useState('Your trade profile');
  const [primaryTrade, setPrimaryTrade] = useState('Tradesperson');
  const [secondaryTrades,setSecondaryTrades]=useState<TradeCategory[]>([]);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [locationMode, setLocationMode] = useState<'work_area' | 'live'>('work_area');
  const [workAreaSaved, setWorkAreaSaved] = useState(false);
  const [savingLocation, setSavingLocation] = useState(false);
  const [serviceRadius, setServiceRadius] = useState(20);
  const [emergencyOptIn, setEmergencyOptIn] = useState(false);
  const [workPostcode, setWorkPostcode] = useState('');
  const [workAreaLabel, setWorkAreaLabel] = useState('');
  const [savingCoverage, setSavingCoverage] = useState(false);
  const [bio, setBio] = useState('');
  const [publicPhone, setPublicPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const publicProfileBaseline=useRef<{owner:string;value:ProfileFields|null}|null>(null);
  const profileWrites=useRef(createSingleFlight()).current,coverageWrites=useRef(createSingleFlight()).current;
  const profileFields='user_id,display_name,business_name,primary_trade,secondary_trades,avatar_url,bio,public_phone,updated_at';
  const [uploadingAvatar,setUploadingAvatar]=useState(false);
  const [workingHoursConfigured,setWorkingHoursConfigured]=useState(false);
  const [notificationPreference, setNotificationPreference] = useState(true);
  const [savingNotifications, setSavingNotifications] = useState(false);
  const changeNotificationPreference = async (next:boolean) => {
    if (savingNotifications) return;
    setSavingNotifications(true);
    try {
      const {data:{user}} = await supabase.auth.getUser();
      if (!user) throw new Error('Please sign in again.');
      const {error} = await supabase.from('profiles').update({
        notifications_enabled:next,updated_at:new Date().toISOString()
      }).eq('id',user.id);
      if (error) throw error;
      setNotificationPreference(next);
    } catch (error:any) {
      Alert.alert('Could not save preference',error?.message || 'Please try again.');
    } finally {
      setSavingNotifications(false);
    }
  };
  // Public identity and private work preferences have separate destinations.
  const [profilePage, setProfilePage] = useState<TradeProfilePage>(initialProfilePage);
  const [studioBusy,setStudioBusy]=useState(false),[studioDirty,setStudioDirty]=useState(false);
  const studioLeave=(action:()=>void)=>{if(studioBusy)return;if(studioDirty)Alert.alert('Unpublished changes','Leave the studio without publishing?',[{text:'Keep editing',style:'cancel'},{text:'Discard',style:'destructive',onPress:action}]);else action()};
  const [preferencesReturnHome,setPreferencesReturnHome]=useState(Boolean(preferencesBackHome));
  const [locationBackPage,setLocationBackPage]=useState<'preferences'|'setup'>('preferences');
  const [editBackPage,setEditBackPage]=useState<'overview'|'setup'|'preview'>('overview');
  const openLocation=(from:'preferences'|'setup')=>{setLocationBackPage(from);setProfilePage('location');};
  const openEdit=(from:'overview'|'setup'|'preview')=>{setEditBackPage(from);setProfilePage('edit');};
  const profileSteps = [
    !!displayName.trim() && displayName !== 'Your trade profile',
    customerCategoryOrder.includes(primaryTrade as TradeCategory),
    avatarUrl != null,
    !!bio.trim(),
    workAreaSaved,
    workingHoursConfigured,
  ];
  const completedProfileSteps = profileSteps.filter(Boolean).length;
  const profileProgress = Math.round(completedProfileSteps / profileSteps.length * 100);
  // Same six checks as the percentage. Show the exact unfinished tasks,
  // rather than sending everyone back to the generic edit form.
  const missingProfileStepLabels = [
    !profileSteps[0] ? 'Business / display name' : null,
    !profileSteps[1] ? 'Main trade' : null,
    !profileSteps[2] ? 'Profile photo' : null,
    !profileSteps[3] ? 'Business bio' : null,
    !profileSteps[4] ? 'Service area' : null,
    !profileSteps[5] ? 'Working hours' : null,
  ].filter((x):x is string=>Boolean(x));

  useEffect(() => {
    let active = true;

    const loadTradeProfile = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user || !active) return;
      setAccountEmail(user.email||'');

      const [{ data: profile,error:profileError }, { data: availability }, { data: person }, { data: hours }] = await Promise.all([
        supabase
          .from('tradesperson_profiles')
          .select(profileFields)
          .eq('user_id', user.id)
          .maybeSingle(),
        supabase
          .from('trade_availability')
          .select('location_mode, work_area_latitude, work_area_longitude, work_area_label, service_radius_miles, emergency_opt_in')
          .eq('user_id', user.id)
          .single(),
        supabase.from('profiles').select('notifications_enabled').eq('id',user.id).maybeSingle(),
        supabase.from('trade_working_hours').select('weekday,enabled').eq('tradesperson_id',user.id),
      ]);

      if (!active) return;
      if (person) setNotificationPreference(person.notifications_enabled !== false);
      setWorkingHoursConfigured(Boolean(hours?.some(h=>h.enabled)));

      if(!profileError)publicProfileBaseline.current={owner:user.id,value:profile as ProfileFields|null};
      if (profile) {
        setDisplayName(publicTradeDraft(profile).name || 'Your trade profile');
        setPrimaryTrade(profile.primary_trade || 'Tradesperson');
        setSecondaryTrades(Array.isArray(profile.secondary_trades)?profile.secondary_trades:[]);
        setAvatarUrl(profile.avatar_url || null);
        setBio(profile.bio || '');
        setPublicPhone(profile.public_phone || '');
      }

      if (availability) {
        setLocationMode(availability.location_mode === 'live' ? 'live' : 'work_area');
        setServiceRadius(Number(availability.service_radius_miles) || 20);
        setEmergencyOptIn(Boolean(availability.emergency_opt_in));
        setWorkAreaLabel(availability.work_area_label || '');
        setWorkAreaSaved(
          typeof availability.work_area_latitude === 'number' &&
          typeof availability.work_area_longitude === 'number'
        );
      }
    };

    loadTradeProfile();

    return () => {
      active = false;
    };
  }, []);

  const chooseProfilePhoto=async()=>{
    if(uploadingAvatar)return;
    setUploadingAvatar(true);
    // Keep track of an uploaded-but-unlinked image so failed DB writes don't
    // leave orphaned public files. Never delete a file owned by another user.
    let uploadedPath:string|null=null;
    try{
      const picker=await ImagePicker.launchImageLibraryAsync({
        mediaTypes:['images'],allowsEditing:true,aspect:[1,1],quality:0.7,base64:true
      });
      if(picker.canceled||!picker.assets?.[0])return;
      const photo=picker.assets[0];
      if(!photo.base64)throw new Error('The chosen photo could not be read. Choose a different image.');
      const mime=detectChatPhotoMime(photo.base64);
      const bytes=decodeChatPhotoBase64(photo.base64);
      if(bytes.length>2*1024*1024)throw new Error('Choose a smaller photo. Profile photos can be up to 2 MB.');
      const {data:{user}}=await supabase.auth.getUser();
      if(!user)throw new Error('Sign in to upload your profile photo.');
      const extension=mime==='image/jpeg'?'jpg':mime==='image/png'?'png':'webp';
      const key=Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,13);
      const path=user.id+'/'+key+'.'+extension;
      const {error:uploadError}=await supabase.storage.from('tradarr-avatars')
        .upload(path,bytes,{contentType:mime,cacheControl:'3600',upsert:false});
      if(uploadError)throw uploadError;
      uploadedPath=path;
      const {data:publicAsset}=supabase.storage.from('tradarr-avatars').getPublicUrl(path);
      if(!publicAsset.publicUrl)throw new Error('The photo link could not be generated.');
      const {data:saved,error:profileError}=await supabase.from('tradesperson_profiles')
        .update({avatar_url:publicAsset.publicUrl,updated_at:new Date().toISOString()})
        .eq('user_id',user.id).select('user_id').maybeSingle();
      if(profileError||!saved)throw new Error(profileError?.message||'Your trade profile was not found.');

      // Once the database points to the new image, old same-account uploads
      // can be removed. A failed cleanup must not undo a saved profile photo.
      uploadedPath=null;
      const prefix='/storage/v1/object/public/tradarr-avatars/';
      const oldPath=avatarUrl?.includes(prefix)
        ?avatarUrl.split(prefix)[1]?.split(/[?#]/)[0]:null;
      if(oldPath?.startsWith(user.id+'/')&&oldPath!==path){
        try{
          const {error:cleanupError}=await supabase.storage.from('tradarr-avatars').remove([oldPath]);
          if(cleanupError)console.warn('Tradar old avatar cleanup:',cleanupError.message);
        }catch(cleanupError){console.warn('Tradar old avatar cleanup delayed:',cleanupError);}
      }
      setAvatarUrl(publicAsset.publicUrl);
      Alert.alert('Profile photo updated','Your new photo will appear publicly on your profile and map marker.');
    }catch(error:any){
      if(uploadedPath){
        try{
          const {error:cleanupError}=await supabase.storage.from('tradarr-avatars').remove([uploadedPath]);
          if(cleanupError)console.warn('Tradar failed avatar cleanup:',cleanupError.message);
        }catch(cleanupError){console.warn('Tradar failed avatar cleanup delayed:',cleanupError);}
      }
      Alert.alert('Could not update photo',error?.message||'Please check your connection and retry.');
    }finally{setUploadingAvatar(false);}
  };

  const savePublicProfile = async () => {
    const cleanName=displayName.trim(),cleanPhone=publicPhone.replace(/\s/g,'');
    if(!cleanName||cleanName==='Your trade profile'){Alert.alert('Business name needed','Add the name customers should see.');return;}
    if(cleanPhone&&!/^07\d{9}$/.test(cleanPhone)){Alert.alert('Check phone number','Use a UK mobile number beginning with 07, or leave it blank.');return;}
    if(!customerCategoryOrder.includes(primaryTrade as TradeCategory)){Alert.alert('Choose your trade','Select the main trade customers should find you under.');return;}
    if(primaryTrade==='Multi-trade'&&secondaryTrades.length<2){Alert.alert('Choose your trades','Select at least two trades you offer.');return;}
    const finish=profileWrites.start();if(!finish)return;
    setSavingProfile(true);
    try{
      const {data:{user},error:authError}=await withRequestDeadline(()=>supabase.auth.getUser(),10000,'Could not verify your account.');
      if(authError||!user)throw Error('Sign in again before saving.');
      const baseline=publicProfileBaseline.current;
      if(!baseline||baseline.owner!==user.id)throw Error('Reopen your profile to check its latest saved details.');
      const read=()=>withRequestDeadline(()=>supabase.from('tradesperson_profiles').select(profileFields)
        .eq('user_id',user.id).maybeSingle(),12000,'Could not confirm your profile.');
      const {data:existing,error:readError}=await read();
      if(readError)throw readError;
      const fields=tradeProfilePatch(baseline.value,existing as ProfileFields|null,{name:cleanName,primaryTrade,
        secondaryTrades:primaryTrade==='Multi-trade'?secondaryTrades:[],phone:cleanPhone,bio:bio.trim()});
      let persisted=existing;
      if(!existing||Object.keys(fields).length){
        const updated_at=new Date(Math.max(Date.now(),(Date.parse(existing?.updated_at||'')||0)+1)).toISOString();
        const body={...fields,updated_at};
        const matches=(row:any)=>!!row&&row.user_id===user.id&&Object.entries(fields).every(([key,value])=>JSON.stringify(row[key]??null)===JSON.stringify(value??null));
        persisted=await confirmedWrite({
          write:()=>withRequestDeadline(()=>{
            if(!existing)return supabase.from('tradesperson_profiles').insert({user_id:user.id,...body}).select(profileFields).maybeSingle();
            const q=supabase.from('tradesperson_profiles').update(body).eq('user_id',user.id);
            return (existing.updated_at?q.eq('updated_at',existing.updated_at):q.is('updated_at',null)).select(profileFields).maybeSingle();
          },15000,'Saving your profile took too long to confirm.'),
          verify:read,matches,
        });
      }
      if(!persisted)throw Error('Your profile could not be verified.');
      publicProfileBaseline.current={owner:user.id,value:persisted as ProfileFields};
      const latest=publicTradeDraft(persisted);
      setDisplayName(latest.name);setPrimaryTrade(latest.primaryTrade);setSecondaryTrades(latest.secondaryTrades as TradeCategory[]);
      setPublicPhone(latest.phone);setBio(latest.bio);
      const {data:roleSaved,error:roleError}=await supabase.from('profiles')
        .update({account_type:'tradesperson',updated_at:new Date().toISOString()}).eq('id',user.id).select('id').maybeSingle();
      if(roleError||!roleSaved){Alert.alert('Trade profile saved, setup incomplete',roleError?.message||'Your customer account still needs the tradesperson role. Try saving again.');return;}
      onTradeProfileActivated();
      Alert.alert('Tradesperson profile saved','Your account now supports both tradesperson and customer views. Switch between them in Account.');
    }catch(error:any){
      Alert.alert('Could not save trade profile',/TRADARR_PHONE_IN_USE/.test(error?.message||'')?'This number is already in use. Use a different number or sign in to your existing account.':error?.message||'Reconnect and retry.');
    }finally{finish();setSavingProfile(false);}
  };

  const saveCoverage = async (patch:{service_radius_miles?:number;emergency_opt_in?:boolean}) => {
    const finish=coverageWrites.start();if(!finish)return;
    setSavingCoverage(true);
    try {
      const {data:{user},error:authError}=await withRequestDeadline(()=>supabase.auth.getUser(),10000,'Could not verify your account.');
      if(authError||!user)throw Error('Sign in again before saving.');
      // Changing radius never republishes the stale emergency flag, and
      // toggling emergency availability never rewrites another client's radius.
      const columns='user_id,service_radius_miles,emergency_opt_in';
      const row=await confirmedWrite<{user_id:string;service_radius_miles:number;emergency_opt_in:boolean}>({
        write:()=>withRequestDeadline(()=>supabase.from('trade_availability').upsert({
          user_id:user.id,...patch,updated_at:new Date().toISOString()
        },{onConflict:'user_id',defaultToNull:false}).select(columns).maybeSingle(),15000,'Saving work preferences took too long.'),
        verify:()=>withRequestDeadline(()=>supabase.from('trade_availability').select(columns).eq('user_id',user.id).maybeSingle(),12000,'Could not confirm work preferences.'),
        matches:row=>!!row&&row.user_id===user.id&&
          (patch.service_radius_miles===undefined||Number(row.service_radius_miles)===patch.service_radius_miles)&&
          (patch.emergency_opt_in===undefined||row.emergency_opt_in===patch.emergency_opt_in),
      });
      setServiceRadius(Number(row.service_radius_miles)||20);
      setEmergencyOptIn(Boolean(row.emergency_opt_in));
    } catch (error:any) {
      Alert.alert('Could not save work settings', error?.message || 'Please try again.');
    } finally {
      finish();setSavingCoverage(false);
    }
  };

  const savePostcode = async () => {
    const cleaned = workPostcode.replace(/\s/g,'').toUpperCase();
    if (!/^[A-Z]{1,2}[0-9][0-9A-Z]?[0-9][A-Z]{2}$/.test(cleaned)) {
      Alert.alert('Check the postcode', 'Enter a full UK postcode, such as LE1 7RH.');
      return;
    }
    setSavingLocation(true);
    try {
      const result = await lookupUkPostcode(cleaned);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Please sign in again.');
      // Only outward postcode and coarse coordinates reach the customer map.
      const latitude = Number(Number(result.latitude).toFixed(2));
      const longitude = Number(Number(result.longitude).toFixed(2));
      const label = String(result.outcode || cleaned.slice(0,-3)).toUpperCase() + ' service area';
      const now = new Date().toISOString();
      const { error } = await supabase.from('trade_availability').upsert({
        user_id:user.id, work_area_label:label,
        work_area_latitude:latitude, work_area_longitude:longitude,
        updated_at:now,
      }, {onConflict:'user_id'});
      if (error) throw error;
      // Updating the permanent area must not unexpectedly switch off Nearby Now.
      if (locationMode === 'work_area') {
        const { error:presenceError } = await supabase.from('trade_map_presence').upsert({
          user_id:user.id,latitude,longitude,source_mode:'work_area',updated_at:now
        },{onConflict:'user_id'});
        if (presenceError) throw presenceError;
      }
      setWorkAreaSaved(true);
      setWorkAreaLabel(label);
      setWorkPostcode('');
      Alert.alert('Service area saved', 'Customers within your chosen travel radius can now find you.');
    } catch (error:any) {
      Alert.alert('Could not save postcode', error?.message || 'Check your connection and try again.');
    } finally {
      setSavingLocation(false);
    }
  };

  const setModeOnly = async (mode: 'work_area' | 'live') => {
    if (mode === 'live') {
      await saveCurrentPosition('live');
      return;
    }
    setSavingLocation(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Please sign in again.');
      const { data: area, error:loadError } = await supabase.from('trade_availability')
        .select('work_area_latitude, work_area_longitude').eq('user_id',user.id).single();
      if (loadError) throw loadError;
      if (area?.work_area_latitude == null || area?.work_area_longitude == null) {
        throw new Error('Save a postcode or work area before switching to work-area mode.');
      }
      const now = new Date().toISOString();
      const { error } = await supabase.from('trade_availability')
        .update({location_mode:'work_area',updated_at:now}).eq('user_id',user.id);
      if (error) throw error;
      const { error:presenceError } = await supabase.from('trade_map_presence').upsert({
        user_id:user.id, latitude:Number(area.work_area_latitude),
        longitude:Number(area.work_area_longitude),source_mode:'work_area',updated_at:now
      },{onConflict:'user_id'});
      if (presenceError) throw presenceError;
      setLocationMode('work_area');
    } catch(error:any) {
      Alert.alert('Could not update map sharing',error?.message || 'Please try again.');
    } finally {
      setSavingLocation(false);
    }
  };

  const saveCurrentPosition = async (mode: 'work_area' | 'live') => {
    setSavingLocation(true);

    try {
      const permission = await Location.requestForegroundPermissionsAsync();

      if (permission.status !== 'granted') {
        setSavingLocation(false);
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setSavingLocation(false);
        return;
      }

      const exactLatitude = position.coords.latitude;
      const exactLongitude = position.coords.longitude;

      // Public browsing uses a softened position. Exact GPS remains private.
      const publicLatitude = Number(exactLatitude.toFixed(2));
      const publicLongitude = Number(exactLongitude.toFixed(2));
      const now = new Date().toISOString();

      if (mode === 'live') {
        const { data: savedArea, error: areaError } = await supabase.from('trade_availability')
          .select('work_area_latitude, work_area_longitude').eq('user_id', user.id).maybeSingle();
        if (areaError) throw areaError;
        const needsDefaultWorkArea = savedArea?.work_area_latitude == null ||
          savedArea?.work_area_longitude == null;
        const updates: any = {
          user_id:user.id, location_mode:'live', updated_at:now
        };
        if (needsDefaultWorkArea) {
          updates.work_area_latitude = publicLatitude;
          updates.work_area_longitude = publicLongitude;
          updates.work_area_label = 'Saved approximate work area';
        }
        const {error:areaWriteError} = await supabase.from('trade_availability')
          .upsert(updates,{onConflict:'user_id'});
        if (areaWriteError) throw areaWriteError;
        const {error:privateError} = await supabase.from('trade_locations').upsert({
          user_id:user.id,latitude:exactLatitude,longitude:exactLongitude,
          accuracy_meters:position.coords.accuracy,updated_at:now
        },{onConflict:'user_id'});
        if (privateError) throw privateError;
        if (needsDefaultWorkArea) {
          setWorkAreaSaved(true);
          setWorkAreaLabel('Saved approximate work area');
        }
      } else {
        const {error:areaWriteError} = await supabase.from('trade_availability').upsert({
          user_id:user.id,location_mode:'work_area',
          work_area_label:'Saved approximate work area',
          work_area_latitude:publicLatitude,work_area_longitude:publicLongitude,
          updated_at:now
        },{onConflict:'user_id'});
        if (areaWriteError) throw areaWriteError;
        setWorkAreaSaved(true);
        setWorkAreaLabel('Saved approximate work area');
      }
      const {error:publicError} = await supabase.from('trade_map_presence').upsert({
        user_id:user.id,latitude:publicLatitude,longitude:publicLongitude,
        source_mode:mode,updated_at:now
      },{onConflict:'user_id'});
      if (publicError) throw publicError;

      setLocationMode(mode);
      if (mode === 'live') Alert.alert('Nearby Now selected',
        'Your approximate location is shown only while you are online and using Tradar. Turn it off here any time.');
    } catch (error:any) {
      Alert.alert('Could not save location',error?.message || 'Please check your connection and try again.');
    } finally {
      setSavingLocation(false);
    }
  };

  return (
    <TradeShell current="tradeProfile" navigate={next=>{if(!savingProfile&&!uploadingAvatar&&!savingCoverage&&!savingLocation&&!savingNotifications)studioLeave(()=>navigate(next))}} onTabReselect={()=>{if(!savingProfile&&!uploadingAvatar&&!savingCoverage&&!savingLocation&&!savingNotifications){studioLeave(()=>{clearHomePreferenceEntry();setPreferencesReturnHome(false);setProfilePage('overview')})}}}>
      <ScrollView key={profilePage} contentContainerStyle={styles.tradeProfilePage} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {profilePage === 'overview' ? (
          <TradeProfileOverview displayName={displayName} primaryTrade={primaryTrade} avatarUrl={avatarUrl}
            progress={profileProgress} completed={completedProfileSteps} total={profileSteps.length}
            missing={missingProfileStepLabels.length} workAreaSaved={workAreaSaved} workAreaLabel={workAreaLabel} serviceRadius={serviceRadius}
            guide={<GuideButton role="tradesperson" topic="all"/>}
            onEdit={()=>openEdit('overview')} onStudio={()=>setProfilePage('studio')} onPreview={()=>setProfilePage('preview')} onSetup={()=>setProfilePage('setup')}
            onPreferences={()=>{clearHomePreferenceEntry();setPreferencesReturnHome(false);setProfilePage('preferences')}} onVerification={()=>navigateFromSettings('tradeTrust','overview')}
            onInsights={()=>setProfilePage('insights')} onAccount={()=>setProfilePage('account')} onSwitch={switchToCustomer}/>
        ) : profilePage === 'preferences' ? (
          <>
            <SettingsHeader title="Work preferences" subtitle="Private settings for receiving work" onBack={()=>{if(!savingCoverage&&!savingLocation){if(preferencesReturnHome&&preferencesBackHome)preferencesBackHome();else setProfilePage('overview')}}}/>
            <TradeWorkPreferences areaSaved={workAreaSaved} areaLabel={workAreaLabel} radius={serviceRadius} locationMode={locationMode}
              hoursConfigured={workingHoursConfigured} emergency={emergencyOptIn} saving={savingCoverage}
              onLocation={()=>{if(!savingCoverage)openLocation('preferences')}} onHours={()=>{if(!savingCoverage)navigateFromSettings('tradeHours','preferences')}}
              onEmergency={value=>{void saveCoverage({emergency_opt_in:value})}}/>
          </>
        ) : profilePage === 'insights' ? (
          <>
            <SettingsHeader title="Business insights" subtitle="Understand how customers find and reach you" onBack={()=>setProfilePage('overview')}/>
            <TradarrPulse mode="reach" onProfile={()=>setProfilePage('overview')}/>
          </>
        ) : profilePage === 'edit' ? (
          <>
            <View style={styles.premiumProfileEditHeader}>
              <MotionPressable style={styles.premiumBackButton} onPress={()=>{if(!savingProfile&&!uploadingAvatar)setProfilePage(editBackPage)}}
                accessibilityRole="button" accessibilityLabel="Back to profile">
                <ArrowLeft size={22} color={theme.colors.ink} strokeWidth={2} />
              </MotionPressable>
              <Text style={styles.premiumProfileEditTitle}>Public profile</Text>
              <MotionPressable onPress={savePublicProfile} disabled={savingProfile} style={styles.premiumProfileSaveTop}
                accessibilityRole="button" accessibilityLabel="Save public profile">
                <Text style={styles.premiumProfileSaveTopText}>Save</Text>
              </MotionPressable>
            </View>
            <Text style={styles.premiumProfileEditHint}>These are the details customers see when they explore tradespeople and after a match.</Text>
            <View style={styles.premiumPhotoCard}>
              {avatarUrl
                ? <Image source={{ uri: avatarUrl }} style={styles.premiumProfileAvatar} />
                : <View style={styles.premiumProfileAvatar}><Text style={styles.premiumProfileAvatarLetter}>{displayName.charAt(0).toUpperCase()}</Text></View>}
              <View style={{ flex: 1 }}>
                <Text style={styles.premiumChecklistTitle}>Profile photo</Text>
                <Text style={styles.premiumChecklistSubtitle}>Your current customer-facing photo</Text>
                <Text style={styles.premiumPhotoFootnote}>Your photo is public on your Tradar profile. Choose a clear picture customers can recognise.</Text>
              </View>
            </View>
            <MotionPressable onPress={()=>{void chooseProfilePhoto()}}
              disabled={uploadingAvatar} accessibilityRole="button"
              style={[styles.premiumProfileSaveTop,{alignSelf:'flex-start',marginBottom:14,paddingHorizontal:18,gap:8}]}>
              {uploadingAvatar?<ActivityIndicator color={theme.colors.teal} size="small"/>:
                <Camera size={16} color={theme.colors.teal}/>}
              <Text style={styles.premiumProfileSaveTopText}>
                {uploadingAvatar?'Uploading photo…':avatarUrl?'Change profile photo':'Upload profile photo'}
              </Text>
            </MotionPressable>
        <View style={styles.tradeEditCard}>
          <Text style={styles.tradeEditTitle}>Business details</Text>
          <Text style={styles.tradeEditSub}>Help customers understand what you do and how to contact you.</Text>
          <Text style={styles.tradeEditLabel}>Business / display name</Text>
          <TextInput
            value={displayName}
            accessibilityLabel="Business / display name"
            onChangeText={setDisplayName}
            style={styles.tradeEditInput}
            placeholder="e.g. AJ Plumbing"
            placeholderTextColor="#92A0AA"
            maxLength={80}
          />

          <Text style={styles.tradeEditLabel}>Main trade</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tradeEditTradeRow}>
            {customerCategoryOrder.map(item => (
              <MotionPressable
                key={item}
                style={[styles.tradeEditChip, primaryTrade === item && styles.tradeEditChipActive]}
                onPress={() => setPrimaryTrade(item)} accessibilityRole="button" accessibilityState={{selected:primaryTrade===item}}
              >
                <Text style={[styles.tradeEditChipText, primaryTrade === item && styles.tradeEditChipTextActive]}>{item}</Text>
              </MotionPressable>
            ))}
          </ScrollView>

          {primaryTrade==='Multi-trade'&&<><Text style={styles.tradeEditLabel}>Trades offered (choose at least two)</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{customerCategoryOrder.filter(item=>item!=='Multi-trade').map(item=><MotionPressable key={item} accessibilityRole="button" accessibilityState={{selected:secondaryTrades.includes(item)}} style={[styles.tradeEditChip,secondaryTrades.includes(item)&&styles.tradeEditChipActive]} onPress={()=>setSecondaryTrades(prev=>prev.includes(item)?prev.filter(value=>value!==item):[...prev,item])}><Text style={[styles.tradeEditChipText,secondaryTrades.includes(item)&&styles.tradeEditChipTextActive]}>{item}</Text></MotionPressable>)}</View></>}
          <Text style={styles.tradeEditLabel}>Public phone (optional)</Text>
          <TextInput
            value={publicPhone}
            accessibilityLabel="Public phone (optional)"
            onChangeText={setPublicPhone}
            style={styles.tradeEditInput}
            placeholder="07..."
            placeholderTextColor="#92A0AA"
            keyboardType="phone-pad"
            maxLength={11}
          />

          <Text style={styles.tradeEditLabel}>About your business</Text>
          <TextInput
            value={bio}
            accessibilityLabel="About your business"
            onChangeText={setBio}
            style={[styles.tradeEditInput, styles.tradeEditBio]}
            placeholder="What do you specialise in? What areas do you cover?"
            placeholderTextColor="#92A0AA"
            multiline
            maxLength={600}
          />

          <MotionPressable
            style={[styles.tradeEditSave, savingProfile && { opacity: 0.5 }]} accessibilityRole="button" accessibilityLabel="Save changes"
            onPress={savePublicProfile}
            disabled={savingProfile}
          >
            {savingProfile ? (
              <ActivityIndicator color={C.white} />
            ) : (
              <>
                <Text style={styles.tradeEditSaveText}>Save changes</Text>
                <AppIcon icon={{ ios: 'checkmark', android: 'check' }} size={15} color={C.white} />
              </>
            )}
          </MotionPressable>
        </View>


          </>

        ) : profilePage === 'setup' ? (
          <>
            <View style={styles.premiumProfileEditHeader}>
              <MotionPressable style={styles.premiumBackButton} onPress={()=>setProfilePage('overview')}
                accessibilityRole="button" accessibilityLabel="Back to profile">
                <ArrowLeft size={22} color={theme.colors.ink}/>
              </MotionPressable>
              <Text style={styles.premiumProfileEditTitle}>Your setup checklist</Text>
              <View style={{width:44}}/>
            </View>
            <View style={styles.tradeSetupSummary}>
              <Text style={styles.tradeSetupEyebrow}>Your business profile</Text>
              <Text style={styles.tradeSetupNumber}>{completedProfileSteps} / {profileSteps.length} complete</Text>
              <Text style={styles.tradeSetupDetail}>
                {missingProfileStepLabels.length
                  ? 'Still to do: '+missingProfileStepLabels.join(', ')+'.'
                  : 'All six setup steps are complete. You can update them any time.'}
              </Text>
            </View>
            <Text style={styles.tradeSetupSectionHeading}>
              {missingProfileStepLabels.length?'Finish these steps':'Your setup steps'}
            </Text>
            {[
              {name:'Business / display name',hint:'How customers recognise your business',done:profileSteps[0],target:'edit'},
              {name:'Choose your main trade',hint:'The type of work you do',done:profileSteps[1],target:'edit'},
              {name:'Profile photograph',hint:'Help customers recognise you',done:profileSteps[2],target:'edit'},
              {name:'About your business',hint:'Explain your services and experience',done:profileSteps[3],target:'edit'},
              {name:'Service area',hint:'Where you take customer work',done:profileSteps[4],target:'location'},
              {name:'Working hours',hint:'Times customers can request appointments',done:profileSteps[5],target:'hours'},
            ].sort((a,b)=>Number(a.done)-Number(b.done)).map((step,index)=>
              <MotionPressable key={step.name} style={styles.tradeSetupStep}
                onPress={()=>step.target==='hours'?navigateFromSettings('tradeHours','setup'):step.target==='location'?openLocation('setup'):openEdit('setup')}
                accessibilityRole="button"
                accessibilityLabel={(step.done?'Completed: ':'Complete: ')+step.name}>
                <View style={[styles.tradeSetupStepIcon,step.done&&styles.tradeSetupStepDone]}>
                  {step.done?<CheckCircle2 size={21} color={theme.colors.teal}/>
                    :<Text style={styles.tradeSetupIndex}>{index+1}</Text>}
                </View>
                <View style={{flex:1,gap:3}}>
                  <Text style={styles.tradeSetupStepName}>{step.name}</Text>
                  <Text style={styles.tradeSetupStepHint}>{step.hint}</Text>
                  <Text style={[styles.tradeSetupStepStatus,step.done&&{color:theme.colors.teal}]}>
                    {step.done?'Completed':'Needs completing · tap to open'}
                  </Text>
                </View>
                <ChevronRight size={21} color={theme.colors.teal}/>
              </MotionPressable>
            )}
            <Text style={[styles.premiumProfileEditHint,{marginTop:10}]}>
              Identity and insurance verification are separate reviews, not automatically counted as approved.
            </Text>
          </>
        ) : profilePage === 'preview' || profilePage === 'studio' ? (
          <TradeStorefrontStudio key={profilePage} identity={{name:displayName,role:primaryTrade,image:avatarUrl,about:bio,area:workAreaSaved?(workAreaLabel||'Service area set')+' · '+serviceRadius+' mi radius':'Service area not yet set'}}
            initialPreview={profilePage==='preview'} onBack={()=>setProfilePage('overview')} onIdentity={()=>openEdit('preview')}
            onBusyChange={setStudioBusy} onDirtyChange={setStudioDirty}/>
        ) : profilePage === 'location' ? (
          <>
            <SettingsHeader title="Service area & map" subtitle="Choose where customers can find you." onBack={()=>{if(!savingLocation&&!savingCoverage)setProfilePage(locationBackPage)}}/>
            <View style={styles.locationSettingsCard}>
              <View style={styles.locationSettingsHeader}><View style={styles.locationSettingsIcon}><MapPin size={21} color={theme.colors.teal}/></View>
                <View style={{flex:1,minWidth:0}}><Text style={styles.locationSettingsTitle}>Your main work area</Text><Text style={styles.locationSettingsSub}>{workAreaSaved?'Saved: '+(workAreaLabel||'Approximate work area'):'Set a postcode or use your current area. Your exact address is not shown.'}</Text></View>
              </View>
              <Text style={styles.tradeEditLabel}>Work area postcode</Text>
              <TextInput value={workPostcode} onChangeText={setWorkPostcode} accessibilityLabel="Work area postcode" placeholder="e.g. LE1 7RH" placeholderTextColor="#7F8A98" autoCapitalize="characters" autoCorrect={false} style={styles.tradeEditInput}/>
              <MotionPressable style={styles.locationSaveButton} onPress={savePostcode} disabled={savingLocation||savingCoverage} accessibilityRole="button" accessibilityLabel="Save service area postcode"><Text style={styles.locationSaveButtonText}>{savingLocation?'Saving…':'Save postcode work area'}</Text></MotionPressable>
              <MotionPressable onPress={()=>saveCurrentPosition('work_area')} disabled={savingLocation||savingCoverage} accessibilityRole="button" style={styles.tradeProfileSecondaryAction}><Crosshair size={17} color={theme.colors.teal}/><Text style={styles.tradeProfileSecondaryActionText}>{workAreaSaved?'Update area from my location':'Use my current area'}</Text></MotionPressable>
            </View>
            <View style={styles.locationSettingsCard}>
              <Text style={styles.locationSettingsTitle}>Travel radius</Text><Text style={styles.locationSettingsSub}>How far you are happy to travel for customer work.</Text>
              <View style={{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:14}}>
                {[5,10,20,30,50].map(miles=><MotionPressable key={miles} onPress={()=>saveCoverage({service_radius_miles:miles})} disabled={savingCoverage||savingLocation} accessibilityRole="button" accessibilityLabel={miles+' miles'} accessibilityState={{selected:serviceRadius===miles,disabled:savingCoverage||savingLocation}} style={[styles.tradeProfileRadiusChip,serviceRadius===miles&&styles.tradeProfileRadiusSelected]}><Text style={[styles.tradeProfileRadiusText,serviceRadius===miles&&{color:theme.colors.white}]}>{miles} mi</Text></MotionPressable>)}
              </View>
            </View>
            <View style={styles.locationSettingsCard}>
              <View style={styles.locationSettingsHeader}><View style={styles.locationSettingsIcon}><Crosshair size={21} color={theme.colors.teal}/></View><View style={{flex:1,minWidth:0}}><Text style={styles.locationSettingsTitle}>Map location sharing</Text><Text style={styles.locationSettingsSub}>Choose how your location appears to customers.</Text></View></View>
              <MotionPressable style={[styles.locationChoice,locationMode==='work_area'&&styles.locationChoiceActive]} onPress={()=>setModeOnly('work_area')} disabled={savingLocation||savingCoverage} accessibilityRole="radio" accessibilityState={{selected:locationMode==='work_area',disabled:savingLocation||savingCoverage}}>
                <View style={styles.locationChoiceRadio}>{locationMode==='work_area'?<View style={styles.locationChoiceRadioInner}/>:null}</View><View style={{flex:1,minWidth:0}}><View style={styles.locationChoiceTitleRow}><Text style={styles.locationChoiceTitle}>Work area</Text><View style={styles.recommendedPill}><Text style={styles.recommendedText}>Recommended</Text></View></View><Text style={styles.locationChoiceText}>Show a general service area instead of your exact position.</Text></View>
              </MotionPressable>
              <MotionPressable style={[styles.locationChoice,locationMode==='live'&&styles.locationChoiceActive,{marginTop:10}]} onPress={()=>setModeOnly('live')} disabled={savingLocation||savingCoverage} accessibilityRole="radio" accessibilityState={{selected:locationMode==='live',disabled:savingLocation||savingCoverage}}>
                <View style={styles.locationChoiceRadio}>{locationMode==='live'?<View style={styles.locationChoiceRadioInner}/>:null}</View><View style={{flex:1,minWidth:0}}><Text style={styles.locationChoiceTitle}>Nearby Now</Text><Text style={styles.locationChoiceText}>Share an approximate nearby area only while available and using Tradar. Public updates expire after 10 minutes.</Text></View>
              </MotionPressable>
              {locationMode==='live'?<MotionPressable style={styles.locationSaveButton} onPress={()=>saveCurrentPosition('live')} disabled={savingLocation||savingCoverage} accessibilityRole="button" accessibilityLabel="Update live position now"><Text style={styles.locationSaveButtonText}>{savingLocation?'Updating…':'Update live position now'}</Text></MotionPressable>:null}
              <Text style={styles.locationPrivacyNote}>Your saved work area remains listed when offline. Nearby Now never displays exact GPS coordinates.</Text>
            </View>
          </>
        ) : (
          <>
            <SettingsHeader title="Account & settings" subtitle="Manage your private Tradar account" onBack={()=>{if(!savingNotifications)setProfilePage('overview')}}/>
            <View style={styles.settingsIdentityCard}>
              {avatarUrl?<Image source={{uri:avatarUrl}} style={styles.settingsIdentityAvatar}/>:<View style={styles.settingsIdentityAvatar}><Text style={styles.tradeProfileAccountInitial}>{displayName.charAt(0).toUpperCase()}</Text></View>}
              <View style={{flex:1,minWidth:0,gap:4}}>
                <Text style={styles.tradeProfileAccountName}>{displayName}</Text>
                <Text style={styles.tradeProfileAccountDetail}>Tradesperson account</Text>
                {accountEmail?<Text style={styles.tradeProfileAccountDetail}>{accountEmail}</Text>:null}
              </View>
            </View>
            <SettingsGroup title="Notifications">
              <SettingsRow icon={<Bell size={20} color={theme.colors.teal}/>} title="Job & message alerts" detail="Your Tradar notification preference" control={<Switch value={notificationPreference} onValueChange={changeNotificationPreference} disabled={savingNotifications} accessibilityLabel="Allow Tradar notification preferences" trackColor={{false:'#B7C1C0',true:theme.colors.success}}/>} last/>
            </SettingsGroup>
            <Text style={styles.tradeProfileSettingsNote}>Push alerts require a compatible production build and notification delivery setup.</Text>
            <SettingsGroup title="Membership"><SettingsRow icon={<Sparkles size={20} color={theme.colors.teal}/>} title="Tradar Pro" detail="Membership access and benefits" onPress={()=>navigateFromSettings('tradePro')} last/></SettingsGroup>
            <SettingsGroup title="Privacy & support">
              <SettingsRow icon={<LockKeyhole size={20} color={theme.colors.teal}/>} title="Privacy & account safety" detail="Blocks, reports, appeals and account deletion" onPress={()=>navigateFromSettings('tradeSafety')}/>
              <SettingsRow icon={<CircleHelp size={20} color={theme.colors.teal}/>} title="Help & support" detail="Get help and review support cases" onPress={()=>navigateFromSettings('tradeSupport')} last={!staffAccess}/>
              {staffAccess?<SettingsRow icon={<ShieldCheck size={20} color={theme.colors.teal}/>} title="Admin Gateway" detail="Secure staff access" onPress={()=>navigateFromSettings('tradeStaff')} last/>:null}
            </SettingsGroup>
            <SettingsGroup title="Account actions">
              <SettingsRow icon={<UserRound size={20} color={theme.colors.teal}/>} title="Switch to customer view" detail="Use the same sign-in account" onPress={switchToCustomer}/>
              <SettingsRow icon={<ArrowLeft size={20} color={theme.colors.coralText}/>} title="Log out" onPress={signOut} danger last/>
            </SettingsGroup>
          </>
        )}
      </ScrollView>
    </TradeShell>
  );
}

function HeaderBack({ title, back }: { title: string; back: () => void }) {
  return (
    <View style={styles.headerBack}>
      <MotionPressable onPress={back}><Text style={styles.backPlain}>‹</Text></MotionPressable>
      <Text style={styles.headerBackTitle}>{title}</Text>
      <View style={{ width: 30 }} />
    </View>
  );
}

function Badge({ text, green, dark, gold }: { text: string; green?: boolean; blue?: boolean; dark?: boolean; gold?: boolean }) {
  const backgroundColor = green ? C.greenSoft : dark ? '#E9EEF5' : gold ? '#FFF4D6' : '#E6F0FF';
  const color = green ? '#087A4E' : dark ? '#233144' : gold ? '#8A6400' : '#0867D8';
  return <View style={[styles.badge, { backgroundColor }]}><Text style={[styles.badgeText, { color }]}>{text}</Text></View>;
}

function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <MotionPressable style={[styles.chip, active && styles.chipActive]} onPress={onPress}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </MotionPressable>
  );
}

function Stat({ icon, value, label }: { icon: string; value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statIcon}>{icon}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function FormStep({ number, title, children }: { number: string; title: string; children: React.ReactNode }) {
  return (
    <View style={styles.formStep}>
      <View style={styles.formTitleRow}><View style={styles.stepCircle}><Text style={styles.stepNumber}>{number}</Text></View><Text style={styles.formTitle}>{title}</Text></View>
      <View style={styles.formContent}>{children}</View>
    </View>
  );
}

function DirectoryRow({ trade, onPress }: { trade: Trade; onPress: () => void }) {
  return (
    <MotionPressable style={styles.directoryRow} accessibilityRole="button" accessibilityLabel={'View '+trade.name+' profile'} onPress={onPress}>
      {trade.image ? <Image source={{uri:trade.image}} style={styles.directoryAvatar}/> :
        <View style={[styles.directoryAvatar,{alignItems:'center',justifyContent:'center',backgroundColor:'#E4EEEB'}]}>
          <Text style={{fontWeight:'900',fontSize:19,color:theme.colors.teal}}>
            {trade.name.trim().split(' ').slice(0,2).map(n=>n.charAt(0)).join('').toUpperCase()}
          </Text>
        </View>}
      <View style={{ flex: 1 }}>
        <Text style={styles.directoryName}>{trade.name}</Text>
        {trade.promoted?<Text style={{fontSize:10,fontWeight:'900',color:theme.colors.coralDark,marginTop:2}}>
          Promoted · paid placement
        </Text>:null}
        <Text style={styles.directoryRole}>{trade.role} · {trade.nearbyNow
          ? 'Nearby now · approx. '+trade.distance+' mi'
          : trade.id.startsWith('live-') ? 'Covers your area'
          : trade.distance+' mi · demo'}</Text>
        <View style={styles.customerMapPreviewMetaRow}>{trade.reviews>0?<Star size={14} color={theme.colors.teal}/>:null}<Text style={styles.directoryRating}>{trade.reviews > 0
          ? trade.rating.toFixed(1)+' ('+trade.reviews+' reviews)'
          : 'No reviews yet'} · {trade.available ? 'Accepting jobs' : 'Check availability'}</Text></View>
      </View>
      <View style={styles.callCircle}><ChevronRight size={20} color={theme.colors.teal}/></View>
    </MotionPressable>
  );
}

function TradeSummary({ trade, onPress }: { trade: Trade; onPress: () => void }) {
  return (
    <MotionPressable style={styles.tradeSummary} onPress={onPress}>
      <Image source={{ uri: trade.image }} style={styles.summaryImage} />
      <View style={{ flex: 1 }}>
        <View style={styles.summaryNameRow}><Text style={styles.summaryName}>{trade.name}</Text><Text style={styles.verifiedTick}>✓</Text></View>
        <Text style={styles.summaryRole}>{trade.role}</Text>
        <Text style={styles.summaryMeta}>⭐ {trade.rating} ({trade.reviews}) · {trade.distance} miles</Text>
        <View style={styles.availablePill}><Text style={styles.availableText}>
          {trade.available ? '● Accepting new work' : '○ Available for future bookings'}
        </Text></View>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={styles.summaryPrice}>{trade.callout > 0 ? '£'+trade.callout : 'Ask'}</Text>
        <Text style={styles.summaryCallout}>{trade.callout > 0 ? 'Call-out' : 'For price'}</Text>
      </View>
    </MotionPressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.canvas },
  screen: { flex: 1, backgroundColor: C.canvas },
  homeContent: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20 },
  brandRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  heroBlock: { marginTop: 28 },
  heroAccent: { color: C.cyan },
  categoryIconWrap: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  navIconWrap: { height: 26, alignItems: 'center', justifyContent: 'center' },
  navIconWrapActive: { transform: [{ scale: 1.03 }] },
  logoBubble: { width: 46, height: 46, borderRadius: 15, backgroundColor: '#0C2D4D', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#17466F' },
  logoMark: { fontSize: 23 },
  brandWhite: { color: C.white, fontSize: 29, fontWeight: '800', marginLeft: 11, letterSpacing: -0.7 },
  settingsBubble: { marginLeft: 'auto', width: 46, height: 46, borderRadius: 23, backgroundColor: '#0E3C68', borderWidth: 1, borderColor: '#1B5583', alignItems: 'center', justifyContent: 'center' },
  settingsIcon: { fontSize: 25, color: C.white },
  hero: {fontFamily:theme.font.editorial,  color: C.white, fontSize: 42, lineHeight: 45, fontWeight: '800', letterSpacing: -1.5 },
  heroSub: { color: '#B9C9D8', fontSize: 15, lineHeight: 21, marginTop: 14, marginBottom: 22 },
  searchBox: { backgroundColor: C.white, minHeight: 60, borderRadius: 18, flexDirection: 'row', alignItems: 'center', paddingLeft: 18, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } },
  searchIcon: { fontSize: 24, color: C.text },
  searchPlaceholder: { flex: 1, color: '#8B97A6', fontSize: 16, marginLeft: 11 },
  searchButton: { width: 50, alignSelf: 'stretch', margin: 6, backgroundColor: C.navy2, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  searchButtonText: { color: C.white, fontSize: 22 },
  categoryPanel: { backgroundColor: C.white, borderRadius: 22, paddingHorizontal: 10, paddingVertical: 12, marginTop: 20, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  categoryTile: { width: '24%', height: 88, marginVertical: 4, borderRadius: 17, backgroundColor: '#F6F8FB', alignItems: 'center', justifyContent: 'center' },
  categoryTileSelected: { backgroundColor: '#E8F2FF', borderWidth: 1, borderColor: '#B5D6FF' },
  categoryIcon: { fontSize: 27 },
  categoryLabel: { fontSize: 11, fontWeight: '700', color: C.text, marginTop: 8 },
  urgentBanner: { backgroundColor: '#0E3C68', borderRadius: 20, padding: 14, flexDirection: 'row', alignItems: 'center', marginTop: 18, borderWidth: 1, borderColor: '#174E7A' },
  urgentCircle: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center', marginRight: 13 },
  urgentBolt: { fontSize: 30 },
  urgentTitle: { color: C.white, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  urgentSub: { color: '#C3D3E1', fontSize: 11, lineHeight: 16, marginTop: 3 },
  urgentArrow: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center' },
  urgentArrowText: { color: C.white, fontSize: 27 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginTop: 22, marginBottom: 10 },
  darkSectionTitle: { color: C.white, fontSize: 19, fontWeight: '900', flex: 1 },
  seeAll: { color: C.blue, fontWeight: '800', fontSize: 14 },
  miniTradeCard: { width: 150, backgroundColor: C.white, borderRadius: 18, padding: 10, marginRight: 10 },
  miniImage: { width: 58, height: 58, borderRadius: 29, marginBottom: 8 },
  miniName: { fontWeight: '900', fontSize: 14, color: C.text },
  miniRole: { fontSize: 12, color: C.muted, marginTop: 2 },
  miniRating: { fontSize: 12, fontWeight: '800', marginTop: 5 },
  miniReviews: { fontWeight: '500', color: C.muted },
  miniDistance: { color: C.muted, fontSize: 11, marginTop: 5 },
  availablePill: { alignSelf: 'flex-start', backgroundColor: C.greenSoft, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4, marginTop: 6 },
  availableText: { color: '#087A4E', fontSize: 10, fontWeight: '800' },
  nav: { height: 78, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: '#E9EDF2', flexDirection: 'row', paddingBottom: 7, paddingTop: 5, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: -5 } },
  tradeNav: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 82, backgroundColor: C.homeInk, borderTopWidth: 1, borderTopColor: '#314559', flexDirection: 'row', paddingBottom: 9, paddingTop: 4 },
  tradeNavIconActive: { backgroundColor: '#C86B50', width: 39, height: 34, borderRadius: 11, justifyContent: 'center', alignItems: 'center' },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 58 },
  navIcon: { fontSize: 24, color: '#7C8795' },
  navLabel: { fontSize: 11, color: '#AEBACA', marginTop: 4, fontWeight: '700' },
  navActive: { color: C.blue, fontWeight: '800' },
  mapTop: { paddingHorizontal: 15, paddingTop: 8, backgroundColor: theme.colors.customerBackground, zIndex: 5, paddingBottom: 4 },
  mapSearchRow: {flexDirection:'row',alignItems:'center',gap:8},
  mapSearch: {flex:1,minWidth:0,minHeight:48,borderRadius:24,backgroundColor:'#fff',paddingHorizontal:12,flexDirection:'row',alignItems:'center',borderWidth:1,borderColor:CV.colors.border},
  mapSearchText: { marginLeft: 9, color: C.muted, fontSize: 15 },
  mapSearchInput: {flex:1,minWidth:0,marginLeft:8,color:theme.colors.ink,fontSize:CV.type.body,paddingVertical:8},
  mapControlButton: {width:44,height:44,borderRadius:22,backgroundColor:'#fff',alignItems:'center',justifyContent:'center',position:'relative',borderWidth:1,borderColor:CV.colors.border},
  mapControlButtonActive: { backgroundColor: theme.colors.darkTeal },
  filterBadge: { position: 'absolute', right: -3, top: -3, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.blue, borderWidth: 2, borderColor: C.white, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  filterBadgeText: { color: C.white, fontSize: 9, fontWeight: '900' },
  chipRow: { paddingTop: 7, paddingBottom: 3, paddingRight: 10 },
  chip: { backgroundColor: '#FFFFFF', borderRadius: 19, minHeight: 34, paddingHorizontal: 12, paddingVertical: 8, marginRight: 6 },
  chipActive: { backgroundColor: theme.colors.darkTeal },
  chipText: { color: theme.colors.ink, fontSize: 12, fontWeight: '800' },
  chipTextActive: { color: '#FFFFFF' },
  filterModalRoot: { flex: 1, justifyContent: 'flex-end' },
  filterModalBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(7, 27, 49, 0.35)' },
  filterSheet: { backgroundColor: theme.colors.customerBackground, borderTopLeftRadius: 27, borderTopRightRadius: 27, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 24, maxHeight: '86%', ...theme.shadow },
  filterSheetScroll: { flexShrink:1, flexGrow:0 },
  filterSheetScrollContent: { paddingBottom:8 },
  filterHelp: { fontSize:10, lineHeight:16, marginTop:4, color:C.muted },
  mapCompactControls: {flexDirection:'row',alignItems:'center',gap:8,marginTop:8,marginBottom:4},
  mapCompactAction: {flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,minHeight:44,backgroundColor:'#fff',borderRadius:22,borderWidth:1,borderColor:CV.colors.border,paddingHorizontal:12,maxWidth:'54%'},
  mapCompactActionSelected: { borderColor:theme.colors.teal },
  mapCompactActionText: {fontSize:CV.type.caption,fontWeight:'600',color:theme.colors.teal,flexShrink:1},
  mapCompactStatus: {flex:1,flexDirection:'row',minHeight:44,alignItems:'center',justifyContent:'flex-end',gap:8,backgroundColor:CV.colors.panel,borderRadius:22,paddingHorizontal:12},
  mapCompactStatusText: {fontSize:CV.type.caption,fontWeight:'500',color:theme.colors.muted,flexShrink:1},
  mapCompactLink: {fontSize:CV.type.caption,fontWeight:'600',color:theme.colors.teal},
  mapAreaSearchPanel: { marginTop:6, padding:10, backgroundColor:'#F5F7F4', borderRadius:16, gap:7 },
  mapAreaSearchInputWrap: { flex:1, flexDirection:'row', alignItems:'center', gap:7, paddingHorizontal:9, borderRadius:13, borderColor:'#E0E7E3', borderWidth:1, backgroundColor:'#FFFFFF' },
  mapAreaSearchSubmit: { minHeight:39, minWidth:58, borderRadius:12, backgroundColor:theme.colors.darkTeal, justifyContent:'center', alignItems:'center' },
  filterSheetHandle: { width: 42, height: 5, borderRadius: 3, backgroundColor: '#D8DEE6', alignSelf: 'center', marginBottom: 16 },
  filterPanelHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 6 },
  filterPanelTitle: { fontSize: 20, fontWeight: '900', color: C.text, letterSpacing: -0.4 },
  filterPanelSub: { color: C.muted, fontSize: 12, marginTop: 3 },
  clearFiltersText: { color: C.blue, fontSize: 12, fontWeight: '800', paddingTop: 4 },
  filterSectionLabel: { color: C.muted, fontSize: 11, fontWeight: '800', marginTop: 14, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  filterOptionRow: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 },
  filterOption: { minHeight: 38, paddingHorizontal: 12, borderRadius: 20, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', margin: 3 },
  filterOptionActive: { backgroundColor: theme.colors.darkTeal },
  filterOptionText: { color: C.text, fontSize: 12, fontWeight: '700' },
  filterOptionTextActive: { color: C.white },
  filterApplyButton: { minHeight: 56, paddingHorizontal:12,paddingVertical:8, borderRadius: 28, backgroundColor: theme.colors.darkTeal, alignItems: 'center', justifyContent: 'center', marginTop: 22 },
  filterApplyText: { color: C.white, fontSize: 15, fontWeight: '900' },
  mapMock: { flex: 1, minHeight: 0, backgroundColor: '#E9EEF3', position: 'relative' },
  mapCanvas: { ...StyleSheet.absoluteFill, backgroundColor: '#E9EEF3' },
  realMarkerWrap: { alignItems: 'center' },
  mapLocationPill: { position: 'absolute', top: 14, left: 14, minHeight: 40, borderRadius: 20, paddingHorizontal: 12, backgroundColor: '#FFFFFFEE', flexDirection: 'row', alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.09, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  mapLocationText: { marginLeft: 7, color: C.navy2, fontSize: 12, fontWeight: '700' },
  mapResultsPill: { position: 'absolute', top: 14, right: 14, minHeight: 38, borderRadius: 19, paddingHorizontal: 13, backgroundColor: '#FFFFFFEE', flexDirection: 'row', alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  mapResultsText: { color: C.navy2, fontSize: 12, fontWeight: '800' },
  mapReferenceLocationButton: { position: 'absolute', right: 14, bottom: 18, width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', ...theme.shadow },
  customerMapChipLabel:{fontSize:CV.type.caption,fontWeight:'600',color:theme.colors.ink},
  customerMapGlass:{backgroundColor:CV.colors.glass,borderWidth:1,borderColor:'#FFFFFF',shadowColor:theme.colors.ink,shadowOpacity:.10,shadowRadius:12,shadowOffset:{width:0,height:4}},
  customerMapLegend:{position:'absolute',left:16,top:16,borderRadius:16,backgroundColor:'#FFFFFF',paddingHorizontal:12,paddingVertical:8,borderWidth:1,borderColor:CV.colors.border,gap:4},
  customerMapSheetIndicator:{height:4,width:32,borderRadius:2,backgroundColor:'#BAC9C6',alignSelf:'center',marginBottom:12},
  customerMapPreviewMetaRow:{flexDirection:'row',alignItems:'center',gap:4,flexWrap:'wrap',minWidth:0},
  mapPreviewCard: {position:'absolute',left:12,right:12,bottom:12,backgroundColor:'#fff',borderRadius:28,padding:16,borderWidth:1,borderColor:CV.colors.border,...theme.shadow},
  mapPreviewClose: {position:'absolute',right:12,top:16,zIndex:2,width:44,height:44,borderRadius:22,backgroundColor:CV.colors.panel,alignItems:'center',justifyContent:'center'},
  mapPreviewTop: {flexDirection:'row',alignItems:'center',paddingRight:40,gap:12},
  mapPreviewImage: {width:56,height:56,borderRadius:28,flexShrink:0},
  mapPreviewMain: {flex:1,minWidth:0,gap:4},
  mapPreviewNameRow: {flexDirection:'row',alignItems:'center',gap:4,flexWrap:'wrap'},
  mapPreviewName: {color:theme.colors.ink,fontSize:CV.type.section,fontWeight:'700',letterSpacing:-.4,flexShrink:1},
  mapPreviewRole: {color:theme.colors.muted,fontSize:CV.type.secondary,fontWeight:'500'},
  mapPreviewMeta: {color:theme.colors.muted,fontSize:CV.type.caption,flexShrink:1},
  mapPreviewInfoRow: {flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,marginTop:16,flexWrap:'wrap'},
  mapPreviewAvailable: {flexDirection:'row',alignItems:'center',backgroundColor:theme.colors.tealTint,paddingHorizontal:8,paddingVertical:8,borderRadius:12,flexShrink:1},
  mapPreviewDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.green, marginRight: 6 },
  mapPreviewAvailableText: {color:theme.colors.teal,fontSize:CV.type.caption,fontWeight:'600',flexShrink:1},
  mapPreviewPrice: {color:theme.colors.ink,fontSize:CV.type.secondary,fontWeight:'600',flexShrink:1},
  mapPreviewActions: {flexDirection:'row',marginTop:16,gap:8},
  mapPreviewSecondary: {minHeight:48,paddingHorizontal:16,borderRadius:24,backgroundColor:CV.colors.panel,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,borderWidth:1,borderColor:CV.colors.border},
  mapPreviewSecondaryText: {color:theme.colors.teal,fontSize:CV.type.button,fontWeight:'600'},
  mapPreviewPrimary: {flex:1,minHeight:48,borderRadius:24,backgroundColor:theme.colors.darkTeal,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,paddingHorizontal:12},
  mapPreviewPrimaryText: {color:'#fff',fontSize:CV.type.button,fontWeight:'600',flexShrink:1},
  mapMockCompact: { height: 320, minHeight: 320 },
  mapGridV1: { position: 'absolute', top: -40, bottom: -40, left: '22%', width: 30, backgroundColor: '#FFFFFF', transform: [{ rotate: '10deg' }] },
  mapGridV2: { position: 'absolute', top: -40, bottom: -40, left: '52%', width: 18, backgroundColor: '#FFFFFF', transform: [{ rotate: '-18deg' }] },
  mapGridV3: { position: 'absolute', top: -40, bottom: -40, left: '78%', width: 24, backgroundColor: '#FFFFFF', transform: [{ rotate: '8deg' }] },
  mapGridH1: { position: 'absolute', left: -60, right: -60, top: '28%', height: 24, backgroundColor: '#FFFFFF', transform: [{ rotate: '7deg' }] },
  mapGridH2: { position: 'absolute', left: -60, right: -60, top: '55%', height: 18, backgroundColor: '#FFFFFF', transform: [{ rotate: '-8deg' }] },
  mapGridH3: { position: 'absolute', left: -60, right: -60, top: '78%', height: 26, backgroundColor: '#FFFFFF', transform: [{ rotate: '4deg' }] },
  parkBlob: { position: 'absolute', width: 180, height: 160, borderRadius: 60, backgroundColor: '#D9F0D7', top: 30, right: -30, transform: [{ rotate: '20deg' }] },
  mapPlace: { position: 'absolute', top: 38, left: 20, fontSize: 20, color: '#68847B', fontWeight: '700' },
  youPulseOuter: { position: 'absolute', width: 95, height: 95, borderRadius: 48, backgroundColor: '#0A7AFF2B', alignItems: 'center', justifyContent: 'center', top: '42%', left: '39%' },
  youPulseInner: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.blue, borderWidth: 5, borderColor: C.white },
  mapMarker: { position: 'absolute', alignItems: 'center' },
  markerRing: { width: 58, height: 58, borderRadius: 29, borderWidth: 4, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  markerImage: { width: 48, height: 48, borderRadius: 24 },
  markerOnline: { position: 'absolute', width: 13, height: 13, borderRadius: 7, backgroundColor: C.green, top: -1, right: 0, borderWidth: 2, borderColor: C.white },
  markerLabel: { marginTop: 3, backgroundColor: C.white, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, alignItems: 'center' },
  markerRole: { fontSize: 10, fontWeight: '900', color: C.text },
  markerDistance: { fontSize: 9, color: C.muted },
  locationButton: { position: 'absolute', bottom: 20, right: 18, width: 48, height: 48, borderRadius: 24, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  tradeSummary: { flexDirection: 'row', alignItems: 'center' },
  summaryImage: { width: 66, height: 66, borderRadius: 20, marginRight: 12 },
  summaryNameRow: { flexDirection: 'row', alignItems: 'center' },
  summaryName: { fontWeight: '900', color: C.text, fontSize: 16 },
  verifiedTick: { color: C.blue, fontWeight: '900', marginLeft: 5 },
  summaryRole: { color: C.muted, fontSize: 12, marginTop: 2 },
  summaryMeta: { color: C.text, fontSize: 11, marginTop: 4 },
  summaryPrice: { fontSize: 20, fontWeight: '900', color: C.text },
  summaryCallout: { fontSize: 10, color: C.muted },
  directoryList: { flex: 1, backgroundColor: theme.colors.customerBackground, paddingHorizontal: 20 },
  directoryHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, marginBottom: 7 },
  directoryTitle: {fontSize:CV.type.section,fontWeight:'700',color:theme.colors.ink},
  directoryCount: {color:theme.colors.muted,fontSize:CV.type.caption,fontWeight:'500'},
  noResults: { paddingVertical: 54, paddingHorizontal: 24, alignItems: 'center' },
  noResultsTitle: { color: C.text, fontSize: 17, fontWeight: '900', textAlign: 'center' },
  noResultsSub: { color: C.muted, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 7 },
  directoryRow: {flexDirection:'row',alignItems:'center',padding:16,borderRadius:16,backgroundColor:'#fff',marginVertical:4,borderWidth:1,borderColor:CV.colors.border,gap:12},
  directoryAvatar: {width:48,height:48,borderRadius:24,flexShrink:0},
  directoryName: {fontWeight:'600',fontSize:CV.type.title,color:theme.colors.ink},
  directoryRole: {fontSize:CV.type.secondary,color:theme.colors.muted,marginTop:4},
  directoryRating: {fontSize:CV.type.caption,color:theme.colors.muted,flexShrink:1},
  callCircle: {width:32,height:32,borderRadius:16,backgroundColor:CV.colors.panel,alignItems:'center',justifyContent:'center'},
  profileHero: { height: 280, backgroundColor: '#DDE7EF', position: 'relative' },
  profileHeroImage: { width: '100%', height: '100%' },
  backCircle: { position: 'absolute', top: 14, left: 15, width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFFE8', alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 38, lineHeight: 38, color: C.text },
  profileHeroActions: { position: 'absolute', top: 14, right: 15, flexDirection: 'row' },
  smallCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFFE8', alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
  profileSheet: { marginTop: -28, backgroundColor: C.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20 },
  profileName: { fontSize: 27, fontWeight: '900', color: C.text },
  profileRole: { fontSize: 16, color: C.muted, marginTop: 2 },
  profileMetaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 9 },
  ratingText: { color: C.text, fontWeight: '800' },
  muted: { color: C.muted },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  badge: { alignSelf: 'flex-start', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 5, marginRight: 6, marginTop: 6 },
  badgeText: { fontSize: 10, fontWeight: '900' },
  statRow: { flexDirection: 'row', marginTop: 18, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line, paddingVertical: 14 },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 3 },
  statIcon: { fontSize: 23 },
  statValue: { fontSize: 11, fontWeight: '900', color: C.text, textAlign: 'center', marginTop: 5 },
  statLabel: { fontSize: 9, color: C.muted, textAlign: 'center', marginTop: 2 },
  tabs: { flexDirection: 'row', marginTop: 14, borderBottomWidth: 1, borderBottomColor: C.line },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 12 },
  tabActive: { borderBottomWidth: 3, borderBottomColor: C.blue },
  tabText: { color: C.muted, fontSize: 12, fontWeight: '700' },
  tabTextActive: { color: C.blue, fontWeight: '900' },
  contentHeading: { color: C.text, fontSize: 17, fontWeight: '900', marginTop: 18, marginBottom: 8 },
  bodyText: { color: '#4E5B6C', fontSize: 13, lineHeight: 20 },
  serviceGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  serviceCard: { width: '24%', minHeight: 90, backgroundColor: C.pale, borderRadius: 14, alignItems: 'center', justifyContent: 'center', padding: 6 },
  serviceIcon: { fontSize: 24 },
  serviceText: { fontSize: 10, fontWeight: '800', color: C.text, textAlign: 'center', marginTop: 7 },
  lineRow: { height: 58, borderBottomWidth: 1, borderColor: C.line, flexDirection: 'row', alignItems: 'center' },
  lineTitle: { flex: 1, fontWeight: '800', color: C.text },
  lineRight: { color: C.muted },
  reviewCard: { marginTop: 18, padding: 16, borderRadius: 16, backgroundColor: C.pale },
  reviewName: { fontWeight: '900', marginBottom: 8 },
  galleryGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 16, gap: 8 },
  galleryTile: { width: '48%', aspectRatio: 1.3, backgroundColor: C.pale, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  galleryEmoji: { fontSize: 55 },
  actionBar: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 84, backgroundColor: C.white, borderTopWidth: 1, borderColor: C.line, padding: 10, flexDirection: 'row' },
  secondaryAction: { flex: 1, borderWidth: 1, borderColor: '#BFD7F6', borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 7 },
  secondaryActionText: { color: C.blue, fontWeight: '900' },
  primaryAction: { flex: 1.25, borderRadius: 12, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center' },
  primaryActionText: { color: C.white, fontWeight: '900' },
  urgentHeader: { backgroundColor: theme.colors.darkTeal, padding: 20, paddingBottom: 30, flexDirection: 'row', alignItems: 'center' },
  urgentBack: { color: C.white, fontSize: 36, marginRight: 12 },
  greenBoltCircle: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#073B42', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  urgentScreenTitle: { color: '#FFFFFF', fontWeight: '800', fontSize: 25 },
  urgentScreenSub: { color: '#D2DCE7', fontSize: 12, lineHeight: 17, marginTop: 4 },
  formCard: { backgroundColor: theme.colors.customerBackground, marginTop: -13, borderTopLeftRadius: 31, borderTopRightRadius: 31, padding: 21 },
  formStep: { marginBottom: 19 },
  formTitleRow: { flexDirection: 'row', alignItems: 'center' },
  stepCircle: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center' },
  stepNumber: { color: C.white, fontWeight: '900', fontSize: 12 },
  formTitle: { color: C.text, fontWeight: '900', marginLeft: 10 },
  formContent: { marginLeft: 36, marginTop: 9 },
  issueInput: { minHeight: 70, borderWidth: 1, borderColor: '#D6DEE8', borderRadius: 12, padding: 12, color: C.text, textAlignVertical: 'top' },
  urgencyRow: { flexDirection: 'row', justifyContent: 'space-between' },
  urgencyCard: { width: '32%', minHeight: 95, borderRadius: 21, borderWidth: 1, borderColor: '#E7E2D9', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', padding: 8 },
  urgencyCardActive: { borderColor: theme.colors.teal, backgroundColor: theme.colors.tealTint },
  urgencyIcon: { fontSize: 21 },
  urgencyName: { fontWeight: '900', fontSize: 12, marginTop: 4 },
  urgencySub: { color: theme.colors.muted, fontSize: 12, marginTop: 5, textAlign: 'center' },
  photoRow: { flexDirection: 'row' },
  photoDemo: { width: 100, height: 85, borderRadius: 12, backgroundColor: '#EEE7DF', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  addPhoto: { width: 100, height: 85, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: '#B9C9DA', alignItems: 'center', justifyContent: 'center' },
  plus: { fontSize: 29, color: C.text },
  addPhotoText: { color: C.muted, fontSize: 11 },
  locationField: { height: 52, borderWidth: 1, borderColor: '#D6DEE8', borderRadius: 12, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  locationFieldText: { flex: 1, marginLeft: 8, color: C.text },
  findButton: { height: 56, borderRadius: 13, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center' },
  findButtonText: { color: C.white, fontWeight: '900', fontSize: 15 },
  resultsSection: { padding: 16, backgroundColor: '#F7FAFC' },
  resultsTitle: { fontSize: 20, fontWeight: '900', color: C.text },
  resultsSub: { color: C.muted, marginTop: 3, marginBottom: 12 },
  matchCard: { backgroundColor: C.white, borderRadius: 18, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: C.line },
  matchButtons: { flexDirection: 'row', marginTop: 12 },
  viewButton: { flex: 1, borderWidth: 1, borderColor: '#BFD7F6', borderRadius: 10, height: 42, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  viewButtonText: { color: C.text, fontWeight: '800' },
  contactButton: { flex: 1, backgroundColor: C.blue, borderRadius: 10, height: 42, alignItems: 'center', justifyContent: 'center' },
  contactButtonText: { color: C.white, fontWeight: '900' },
  plainPage: { paddingHorizontal: 22, paddingTop: 24, backgroundColor: theme.colors.customerBackground },
  headerBack: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  backPlain: { fontSize: 36, color: C.text },
  headerBackTitle: { fontSize: 22, fontWeight: '900', color: C.text },
  bookTradeRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  bookAvatar: { width: 58, height: 58, borderRadius: 29, marginRight: 12 },
  bookTradeName: { fontSize: 17, fontWeight: '900', color: C.text },
  stepLine: { fontSize: 11, color: C.muted, marginBottom: 12 },
  radioRow: { minHeight: 54, borderWidth: 1, borderColor: C.line, borderRadius: 11, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, marginBottom: 8 },
  radioRowActive: { borderColor: C.blue, backgroundColor: '#F2F7FF' },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1, borderColor: '#9DABBC', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  radioActive: { borderColor: C.blue },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.blue },
  radioText: { color: C.text, fontWeight: '700' },
  twoCol: { flexDirection: 'row', gap: 9 },
  pickCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 22, padding: 16, ...theme.shadow },
  pickLabel: { color: theme.colors.muted, fontSize: 12 },
  pickValue: { color: C.text, fontWeight: '900', marginTop: 4 },
  pickHint: { color: C.muted, fontSize: 9, marginTop: 5 },
  largeBlueButton: { minHeight: 52, borderRadius: 16, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center', marginTop: 22, paddingHorizontal: 20 },
  largeBlueText: { color: C.white, fontSize: 13, fontWeight: '800', letterSpacing: 0.1 },
  pageTitle: { color: C.text, fontFamily: DISPLAY_FONT, fontWeight: '800', fontSize: 32, letterSpacing: -1.1 },
  pageSub: { color: C.muted, fontSize: 14, lineHeight: 20, marginTop: 5, marginBottom: 22 },
  emptyCard: { backgroundColor: C.white, borderRadius: 24, paddingHorizontal: 26, paddingVertical: 34, alignItems: 'center', marginTop: 24, borderWidth: 1, borderColor: C.line, shadowColor: '#27291F', shadowOpacity: 0.04, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
  emptyIcon: { fontSize: 34, color: C.blue },
  emptyTitle: { fontFamily: DISPLAY_FONT, fontSize: 21, fontWeight: '800', color: C.text, marginTop: 12, letterSpacing: -0.45 },
  emptyBody: { color: C.muted, fontSize: 13, textAlign: 'center', lineHeight: 20, marginTop: 7, maxWidth: 270 },
  requestCard: { borderRadius: 20, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, padding: 18, marginBottom: 12, shadowColor: '#22241E', shadowOpacity: 0.035, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } },
  requestTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  requestTrade: { fontFamily: DISPLAY_FONT, fontWeight: '800', color: C.text, fontSize: 17, letterSpacing: -0.3 },
  requestIssue: { color: C.text, fontSize: 14, lineHeight: 20, marginTop: 11, marginBottom: 5 },
  chatHeader: { height: 68, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: C.line },
  chatAvatar: { width: 44, height: 44, borderRadius: 22, marginRight: 10 },
  chatName: { fontWeight: '900', color: C.text },
  onlineText: { color: C.green, fontSize: 11, marginTop: 2 },
  chatCall: { color: C.blue, fontSize: 25 },
  chatBody: { flex: 1, backgroundColor: '#F5F7FA', padding: 14 },
  myBubble: { alignSelf: 'flex-end', maxWidth: '78%', borderRadius: 16, borderBottomRightRadius: 5, backgroundColor: '#DDEBFF', padding: 12, marginBottom: 12 },
  myBubbleText: { color: C.text, lineHeight: 19 },
  theirRow: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 12 },
  bubbleAvatar: { width: 28, height: 28, borderRadius: 14, marginRight: 6 },
  theirBubble: { maxWidth: '76%', backgroundColor: C.white, borderRadius: 16, borderBottomLeftRadius: 5, padding: 12 },
  theirBubbleText: { color: C.text, lineHeight: 19 },
  photoBubble: { alignSelf: 'flex-end', width: 170, height: 130, borderRadius: 16, backgroundColor: '#EFE7DF', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  composer: { height: 72, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.white, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 8 },
  composerInput: { flex: 1, height: 45, borderRadius: 22, backgroundColor: C.pale, paddingHorizontal: 16 },
  sendButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.blue, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
  sendText: { color: C.white, fontSize: 23, fontWeight: '900' },
  messagesPage: { flex: 1, backgroundColor: theme.colors.customerBackground, paddingHorizontal: 23, paddingTop: 28 },
  messagesTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 17 },
  messagesTitle: {fontFamily:theme.font.heading,  color: theme.colors.ink, fontSize: 32, fontWeight: '800', letterSpacing: -1.1 },
  messagesSub: { color: theme.colors.muted, fontSize: 14, lineHeight: 20, marginTop: 5 },
  messagesLoading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  messagesMuted: { color: theme.colors.muted, fontSize: 13, marginTop: 9 },
  inboxRow: { minHeight: 91, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#E8E1D7', paddingVertical: 13 },
  inboxAvatar: { width: 53, height: 53, borderRadius: 27, marginRight: 13 },
  inboxAvatarFallback: { width: 53, height: 53, borderRadius: 27, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center', marginRight: 13 },
  inboxAvatarFallbackText: { color: theme.colors.teal, fontSize: 18, fontWeight: '800' },
  inboxMain: { flex: 1, paddingRight: 8 },
  inboxNameRow: { flexDirection: 'row', alignItems: 'center' },
  inboxName: { flex: 1, color: theme.colors.ink, fontSize: 15, fontWeight: '800' },
  inboxTime: { color: theme.colors.muted, fontSize: 12, fontWeight: '600' },
  inboxTrade: { color: theme.colors.teal, fontSize: 12, fontWeight: '700', marginTop: 3 },
  inboxLast: { color: theme.colors.muted, fontSize: 13, lineHeight: 19, marginTop: 5 },
  messagesEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 25, paddingBottom: 60 },
  messagesEmptyIcon: { width: 66, height: 66, borderRadius: 22, backgroundColor: C.cyan, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  messagesEmptyTitle: { color: theme.colors.ink, fontSize: 21, fontWeight: '800', letterSpacing: -0.4, textAlign: 'center' },
  messagesEmptySub: { color: theme.colors.muted, fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 9, maxWidth: 300 },
  messagesBrowseButton: { minHeight: 54, borderRadius: 27, backgroundColor: theme.colors.darkTeal, paddingHorizontal: 25, alignItems: 'center', justifyContent: 'center', marginTop: 23, flexDirection: 'row', gap: 10 },
  messagesBrowseText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  liveChatHeader: { minHeight: 73, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, borderBottomWidth: 1, borderBottomColor: '#EAE5DB', backgroundColor: theme.colors.customerBackground },
  liveChatBack: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginRight: 11, ...theme.shadow },
  liveChatAvatar: { width: 45, height: 45, borderRadius: 23, marginRight: 11 },
  liveChatAvatarFallback: { width: 45, height: 45, borderRadius: 23, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  liveChatAvatarText: { color: theme.colors.teal, fontWeight: '800', fontSize: 18 },
  liveChatName: { color: theme.colors.ink, fontSize: 16, fontWeight: '800' },
  liveChatRole: { color: theme.colors.muted, fontSize: 12, marginTop: 3 },
  liveChatBody: { flex: 1, backgroundColor: theme.colors.customerBackground },
  liveChatContent: { padding: 18, paddingBottom: 30 },
  liveBubble: { maxWidth: '82%', paddingHorizontal: 15, paddingVertical: 12, borderRadius: 23, marginBottom: 10, ...theme.shadow },
  liveBubbleMine: { alignSelf: 'flex-end', backgroundColor: theme.colors.darkTeal, borderBottomRightRadius: 6 },
  liveBubbleTheirs: { alignSelf: 'flex-start', backgroundColor: '#FFFFFF', borderBottomLeftRadius: 6 },
  liveBubbleText: { color: theme.colors.ink, fontSize: 14, lineHeight: 21 },
  liveBubbleTextMine: { color: '#FFFFFF' },
  threadEmpty: { alignItems: 'center', paddingTop: 75, paddingHorizontal: 30 },
  threadEmptyTitle: { color: theme.colors.ink, fontSize: 17, fontWeight: '800' },
  threadEmptySub: { color: theme.colors.muted, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 6 },
  liveComposer: { minHeight: 75, flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 15, paddingTop: 11, paddingBottom: 11, backgroundColor: theme.colors.customerTabBar, borderTopWidth: 1, borderTopColor: '#EAE4DA', gap: 8 },
  liveComposerInput: { flex: 1, minHeight: 49, maxHeight: 125, borderRadius: 25, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EAE4DA', paddingHorizontal: 16, paddingTop: 13, paddingBottom: 11, color: theme.colors.ink, fontSize: 14 },
  liveSendButton: { width: 49, height: 49, borderRadius: 25, backgroundColor: theme.colors.darkTeal, alignItems: 'center', justifyContent: 'center', marginLeft: 2 },
  liveSendButtonDisabled: { opacity: 0.35 },
  customerProfileCard: { backgroundColor: '#12362C', borderRadius: 24, padding: 20, flexDirection: 'row', alignItems: 'center', marginTop: 18, marginBottom: 18, borderWidth: 1, borderColor: '#275044' },
  customerAvatar: { width: 58, height: 58, borderRadius: 20, backgroundColor: C.orange, alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  customerAvatarText: { color: C.navy, fontFamily: DISPLAY_FONT, fontWeight: '900', fontSize: 23 },
  customerName: { fontFamily: DISPLAY_FONT, fontSize: 20, fontWeight: '800', color: C.white, letterSpacing: -0.4 },
  profileModalRoot: { flex: 1, justifyContent: 'flex-end' },
  profileModalBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(7,27,49,0.35)' },
  profileModalSheet: { backgroundColor: C.white, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 18, paddingTop: 10, paddingBottom: 30 },
  savedTradeRow: { minHeight: 66, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#E5E1D8', paddingVertical: 10 },
  savedTradeInitial: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#DCE7ED', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  savedTradeInitialText: { color: '#385A71', fontSize: 17, fontWeight: '900' },
  savedTradeName: { color: '#1B2C3B', fontSize: 14, fontWeight: '900' },
  savedTradeRole: { color: '#677887', fontSize: 11, marginTop: 3 },
  savedTradeAction: { paddingHorizontal: 13, paddingVertical: 9, backgroundColor: '#E4EBEF', borderRadius: 10 },
  savedTradeActionText: { color: '#315D76', fontWeight: '900', fontSize: 11 },
  profileModalTitle: { color: C.text, fontSize: 21, fontWeight: '900', marginBottom: 10 },
  profileModalHint: { color: C.muted, fontSize: 12, lineHeight: 17, marginBottom: 12 },
  profileFieldLabel: { color: C.muted, fontSize: 11, fontWeight: '800', marginTop: 10, marginBottom: 6 },
  profileField: { minHeight: 48, borderRadius: 13, backgroundColor: '#F3F5F8', color: C.text, paddingHorizontal: 13, fontSize: 14 },
  profileAddressField: { minHeight: 88, paddingTop: 12, textAlignVertical: 'top' },
  notificationSettingRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16 },

  settingsRow: {
    minHeight: 74,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2DED2',
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: 9,
  },
  settingsLabel: { fontFamily: DISPLAY_FONT, fontWeight: '700', color: C.text, fontSize: 14, lineHeight: 18 },
  settingsSubText: { color: C.muted, fontSize: 11, lineHeight: 16, marginTop: 4, maxWidth: 270 },
  settingsChevron: { fontSize: 23, color: '#96998F', marginLeft: 12 },
  proSwitchCard: { backgroundColor: C.navy2, borderRadius: 22, padding: 20, marginTop: 22, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#394234' },
  proSwitchTitle: { color: C.white, fontFamily: DISPLAY_FONT, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  proSwitchSub: { color: '#C3C9BC', fontSize: 12, lineHeight: 18, marginTop: 5, maxWidth: 260 },
  proSwitchArrow: { color: C.cyan, fontSize: 30, marginLeft: 'auto' },
  proSharedEyebrow: { color: '#BF715A', fontSize: 10, fontWeight: '900', letterSpacing: 1.6, marginBottom: 9 },
  proSharedHeadingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 },
  proSharedRefresh: { width: 44, height: 44, borderRadius: 13, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8EC', alignItems: 'center', justifyContent: 'center' },
  proJobsOverview: { marginBottom: 8, minHeight: 80, borderRadius: 17, backgroundColor: '#E8F0F0', padding: 15, flexDirection: 'row', gap: 13, alignItems: 'center' },
  proJobsOverviewIcon: { width: 43, height: 43, borderRadius: 13, backgroundColor: '#F2E5DC', alignItems: 'center', justifyContent: 'center' },
  proJobsOverviewTitle: { color: '#243F47', fontSize: 15, fontWeight: '900' },
  proJobsOverviewSub: { color: '#6A818A', fontSize: 11, marginTop: 4, lineHeight: 16 },
  proEmptyIcon: { width: 53, height: 53, borderRadius: 17, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center', marginBottom: 5 },
  tradePage: { paddingHorizontal: 20, paddingTop: 25, paddingBottom: 122, backgroundColor: '#F7F8FA' },
  tradeEmptyLarge: { marginTop: 8, marginBottom: 18, backgroundColor: theme.colors.white, borderRadius: 28, paddingVertical: 26, paddingHorizontal: 20, alignItems: 'center', ...theme.shadow },
  tradeEmptyLargeTitle: { color: theme.colors.ink, fontSize: 17, fontWeight: '800', marginTop: 5, textAlign: 'center' },
  tradeEmptyLargeText: { color: theme.colors.muted, fontSize: 14, lineHeight: 21, marginTop: 6, textAlign: 'center' },
  tradeChatHeader: { backgroundColor: theme.colors.proBackground, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: theme.colors.line },
  tradeChatBack: { minWidth: 44, minHeight: 44, backgroundColor: theme.colors.white, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  tradeChatName: { color: theme.colors.ink, fontSize: 19, fontWeight: '800' },
  tradeChatSub: { color: theme.colors.muted, fontSize: 13, marginTop: 4 },
  tradeChatBody: { flex: 1, backgroundColor: theme.colors.proBackground },
  tradeChatContent: { paddingHorizontal: 20, paddingTop: 17, paddingBottom: 30 },
  tradeChatBubble: { maxWidth: '82%', borderRadius: 17, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 11 },
  tradeChatMine: { alignSelf: 'flex-end', backgroundColor: theme.colors.darkTeal, borderBottomRightRadius: 6 },
  tradeChatTheirs: { alignSelf: 'flex-start', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8EC', borderBottomLeftRadius: 5 },
  tradeChatBubbleText: { color: '#243A46', fontSize: 13, lineHeight: 19 },
  tradeChatComposer: { backgroundColor: theme.colors.white, minHeight: 79, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 12 },
  tradeChatInput: { flex: 1, minHeight: 52, borderRadius: 26, backgroundColor: theme.colors.proBackground, paddingHorizontal: 17, fontSize: 15, color: theme.colors.ink },
  tradeChatSend: { width: 52, height: 52, borderRadius: 26, backgroundColor: theme.colors.darkTeal, alignItems: 'center', justifyContent: 'center' },

  tradeHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 22 },
  tradeBrand: { color: C.white, fontSize: 24, fontWeight: '900' },
  tradeHello: { color: '#9FB5C7', marginTop: 4 },
  customerMini: { marginLeft: 'auto', borderWidth: 1, borderColor: '#31536E', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8 },
  customerMiniText: { color: C.cyan, fontSize: 11, fontWeight: '800' },
  availablePanel: { backgroundColor: '#0C2B45', borderRadius: 18, padding: 17, flexDirection: 'row', alignItems: 'center' },
  availablePanelTitle: { color: C.white, fontSize: 24, fontWeight: '900' },
  availablePanelSub: { color: C.green, fontSize: 12, marginTop: 4 },
  tradeLabel: { color: '#D9E4EC', fontWeight: '800', marginTop: 19, marginBottom: 9 },
  tradeChipWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  tradeChip: { borderRadius: 22, backgroundColor: theme.colors.tealTint, paddingHorizontal: 15, paddingVertical: 10, marginRight: 8, marginBottom: 7 },
  tradeChipActive: { backgroundColor: C.blue },
  tradeChipText: { color: '#BFD0DD', fontWeight: '700', fontSize: 12 },
  radiusRow: { flexDirection: 'row', alignItems: 'center' },
  radiusValue: { marginLeft: 'auto', color: C.white, fontWeight: '900', marginTop: 19 },
  radiusOptions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  radiusDot: { width: 54, height: 42, borderRadius: 22, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center' },
  radiusDotActive: { backgroundColor: C.blue },
  radiusDotText: { color: '#BFD0DD', fontWeight: '900' },
  tradeStats: { flexDirection: 'row', marginTop: 23, gap: 8 },
  tradeStat: { flex: 1, backgroundColor: '#0C2B45', borderRadius: 16, padding: 14 },
  tradeStatNumber: {fontFamily:theme.font.numeric,  color: C.white, fontSize: 24, fontWeight: '900' },
  tradeStatLabel: { color: '#8FA9BD', fontSize: 10, marginTop: 3 },
  tradeSectionHeader: { flexDirection: 'row', alignItems: 'center', marginTop: 25, marginBottom: 10 },
  tradeSectionTitle: { color: C.white, fontSize: 20, fontWeight: '900', flex: 1 },
  tradeLink: { color: '#F2A78E', fontWeight: '800' },
  opportunity: { backgroundColor: '#0D2A43', borderRadius: 17, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#173F5F' },
  opportunityTop: { flexDirection: 'row', alignItems: 'center' },
  opportunityTitle: { color: C.white, fontSize: 16, fontWeight: '900' },
  opportunityMeta: { color: '#94ABBD', fontSize: 11, marginTop: 4 },
  viewJobButton: { backgroundColor: C.blue, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 },
  viewJobText: { color: C.white, fontSize: 11, fontWeight: '900' },
  opportunityBottom: { flexDirection: 'row', marginTop: 12, alignItems: 'center' },
  opportunityPrice: { color: C.green, fontWeight: '900', flex: 1 },
  opportunityTag: { color: '#9EB1C1', fontSize: 10 },
  tradePageTitle: {fontFamily:theme.font.heading,  color: '#162936', fontSize: 31, fontWeight: '900', letterSpacing: -0.9, marginBottom: 5 },
  tradePageSub: { color: '#738390', fontSize: 12, lineHeight: 18, marginTop: 3, marginBottom: 5 },
  tradeMapStatus: { margin: 14, marginBottom: 0, backgroundColor: '#0C2B45', borderRadius: 16, padding: 14 },
  tradeMapStatusTitle: { color: C.green, fontWeight: '900', fontSize: 16 },
  tradeMapStatusSub: { color: '#A5BAC9', fontSize: 11, marginTop: 4 },
  customerJobPin: { position: 'absolute', bottom: 115, left: 35, backgroundColor: C.navy, borderRadius: 14, padding: 10, flexDirection: 'row', alignItems: 'center' },
  customerJobPinIcon: { fontSize: 20, marginRight: 7 },
  customerJobPinText: { color: C.white, fontWeight: '900', fontSize: 11 },
  darkMessageRow: { backgroundColor: '#FFFFFF', borderRadius: 17, borderWidth: 1, borderColor: '#E2E8EC', padding: 14, flexDirection: 'row', alignItems: 'center', marginTop: 11 },
  darkAvatar: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#DCE9EA', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  darkAvatarText: { color: '#315E63', fontWeight: '900', fontSize: 19 },
  darkMessageName: { color: '#1B3440', fontSize: 14, fontWeight: '900' },
  darkMessageJob: { color: C.cyan, fontSize: 11, marginTop: 2 },
  darkMessageLast: { color: '#718491', fontSize: 11, lineHeight: 16, marginTop: 5 },
  darkMessageTime: { color: '#718A9D', fontSize: 10 },
  proProfileSectionLabel: { color: '#19313E', fontSize: 17, fontWeight: '900', marginBottom: 13, marginTop: 3, letterSpacing: -0.2 },
  proProfile: { backgroundColor: '#244D54', borderRadius: 20, padding: 18, flexDirection: 'row', alignItems: 'center', marginTop: 11, marginBottom: 20 },
  proProfileImage: { width: 66, height: 66, borderRadius: 20, marginRight: 14 },
  proProfileFallback: { width: 66, height: 66, borderRadius: 20, marginRight: 14, backgroundColor: '#3C7073', alignItems: 'center', justifyContent: 'center' },
  proProfileFallbackText: { color: '#FFFFFF', fontSize: 26, fontWeight: '900' },
  tradeProfilePage:{paddingHorizontal:18,paddingTop:18,paddingBottom:24,flexGrow:1,backgroundColor:theme.colors.proBackground},
  tradeProfileAccountInitial:{fontFamily:theme.font.heading,fontSize:22,fontWeight:'600',color:theme.colors.teal},
  tradeProfileAccountName:{fontFamily:theme.font.heading,fontSize:18,fontWeight:'600',color:theme.colors.ink},
  tradeProfileAccountDetail:{fontFamily:theme.font.body,fontSize:13,lineHeight:19,color:theme.colors.muted},
  tradeProfileSettingsNote:{fontFamily:theme.font.body,fontSize:12,lineHeight:18,color:theme.colors.muted,marginTop:-8,marginBottom:20,paddingHorizontal:2},
  settingsIdentityCard:{flexDirection:'row',alignItems:'center',gap:14,backgroundColor:theme.colors.white,borderWidth:1,borderColor:theme.colors.line,borderRadius:20,padding:16,marginBottom:23},
  settingsIdentityAvatar:{width:56,height:56,borderRadius:18,backgroundColor:theme.colors.tealTint,alignItems:'center',justifyContent:'center'},
  tradeProfileSecondaryAction:{minHeight:44,flexDirection:'row',justifyContent:'center',alignItems:'center',gap:7,marginTop:6,paddingHorizontal:8},
  tradeProfileSecondaryActionText:{fontSize:14,fontFamily:theme.font.body,color:theme.colors.teal,fontWeight:'600',flexShrink:1,textAlign:'center'},
  tradeProfileRadiusChip:{minHeight:44,paddingHorizontal:13,justifyContent:'center',borderRadius:12,backgroundColor:theme.colors.white,borderWidth:1,borderColor:theme.colors.line},
  tradeProfileRadiusSelected:{backgroundColor:theme.colors.darkTeal,borderColor:theme.colors.darkTeal},
  tradeProfileRadiusText:{fontFamily:theme.font.body,fontSize:13,fontWeight:'600',color:theme.colors.ink},
  locationSettingsCard: { backgroundColor: theme.colors.white, borderRadius: 20, padding: 16, marginBottom: 20, borderWidth:1,borderColor:theme.colors.line },
  locationSettingsHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 17 },
  locationSettingsIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: '#E4F0F0', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  locationSettingsTitle: { color: theme.colors.ink, fontSize: 17, fontWeight: '600' },
  locationSettingsSub: { color: theme.colors.muted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  locationChoice: { flexDirection: 'row', alignItems: 'flex-start', padding: 15, borderRadius: 20, backgroundColor: theme.colors.proBackground, borderWidth: 1, borderColor: theme.colors.line },
  locationChoiceActive: { borderColor: theme.colors.teal, backgroundColor: theme.colors.tealTint },
  locationChoiceRadio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: '#9CAEB4', alignItems: 'center', justifyContent: 'center', marginRight: 12, marginTop: 1 },
  locationChoiceRadioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: theme.colors.teal },
  locationChoiceTitleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  locationChoiceTitle: { color: theme.colors.ink, fontSize: 14, fontWeight: '600' },
  locationChoiceText: { color: theme.colors.muted, fontSize: 13, lineHeight: 19, marginTop: 6 },
  recommendedPill: { marginLeft: 8, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: '#DCECE2' },
  recommendedText: { color: '#3B7862', fontSize: 9, fontWeight: '600' },
  locationSaveButton: { minHeight: 52, borderRadius: 26, backgroundColor: theme.colors.darkTeal, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  locationSaveButtonText: { color: theme.colors.white, fontSize: 14, fontWeight: '600' },
  locationPrivacyNote: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, marginTop: 15 },

  proName: { color: '#FFFFFF', fontWeight: '900', fontSize: 19, letterSpacing: -0.3 },
  proRole: { color: '#D5E6E5', marginTop: 4, fontSize: 12 },
  proVerify: { color: '#BEDDD3', fontSize: 11, marginTop: 7 },
  darkSettingsRow: { minHeight: 62, borderRadius: 14, borderWidth: 1, borderColor: '#E2E8EA', backgroundColor: '#FFFFFF', paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  darkSettingsLabel: { flex: 1, color: '#27414C', fontSize: 13, fontWeight: '800' },
  darkChevron: { color: '#8FA4B5', fontSize: 26 },
  backCustomerButton: { height: 56, borderRadius: 28, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center', marginTop: 15 },
  backCustomerText: { color: theme.colors.teal, fontSize: 14, fontWeight: '800' },
  signOutButton: { height: 56, borderRadius: 28, backgroundColor: theme.colors.white, alignItems: 'center', justifyContent: 'center', marginTop: 11, ...theme.shadow },
  signOutText: { color: theme.colors.coralDark, fontSize: 14, fontWeight: '800' },

  photoPicked: { width: 120, height: 105, borderRadius: 15 },
  tradeEmptyCard: { backgroundColor: '#1D3042', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#354C60' },
  tradeEmptyTitle: { color: C.white, fontSize: 14, fontWeight: '900' },
  tradeEmptyText: { color: '#B0BECC', fontSize: 11, lineHeight: 17, marginTop: 6 },
  darkSettingsStatus: { color: '#8B9BA3', fontSize: 11, fontWeight: '700' },
  dispatchPromiseCard: {
    marginHorizontal: 18,
    marginBottom: 14,
    padding: 14,
    borderRadius: 18,
    backgroundColor: '#EEF6FF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dispatchPromiseIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dispatchPromiseTitle: { fontSize: 14, fontWeight: '900', color: C.navy2 },
  dispatchPromiseText: { marginTop: 3, fontSize: 11, lineHeight: 16, color: C.muted },
  locationPrivacyText: { marginTop: 3, fontSize: 10, lineHeight: 14, color: C.muted },
  dispatchEstimate: {
    marginTop: 6,
    marginBottom: 14,
    padding: 14,
    borderRadius: 16,
    backgroundColor: C.pale,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  dispatchEstimateLabel: { fontSize: 10, fontWeight: '700', color: C.muted },
  dispatchEstimatePrice: { marginTop: 2, fontSize: 20, fontWeight: '900', color: C.navy2 },
  dispatchEstimateNote: { maxWidth: 130, fontSize: 10, lineHeight: 14, textAlign: 'right', color: C.muted },
  dispatchSearchingPage: {
    flex: 1,
    backgroundColor: C.white,
    paddingHorizontal: 22,
    paddingBottom: 30,
    alignItems: 'center',
  },
  dispatchTopBar: {
    width: '100%',
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dispatchBackButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: C.pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dispatchTopTitle: { fontSize: 16, fontWeight: '900', color: C.navy2 },
  dispatchRadar: {
    width: 230,
    height: 230,
    marginTop: 34,
    marginBottom: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dispatchRadarRingLarge: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 1,
    borderColor: '#DCEBFA',
    backgroundColor: '#F8FBFF',
  },
  dispatchRadarRingMedium: {
    position: 'absolute',
    width: 154,
    height: 154,
    borderRadius: 77,
    borderWidth: 1,
    borderColor: '#C7E2FF',
    backgroundColor: '#F1F8FF',
  },
  dispatchRadarRingSmall: {
    position: 'absolute',
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 1,
    borderColor: '#A8D3FF',
    backgroundColor: '#EAF5FF',
  },
  dispatchRadarCentre: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: C.blue,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: C.blue,
    shadowOpacity: 0.24,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  dispatchSearchingTitle: { marginTop: 16, fontSize: 24, fontWeight: '900', color: C.navy2, textAlign: 'center' },
  dispatchSearchingSub: { marginTop: 8, maxWidth: 340, fontSize: 13, lineHeight: 19, color: C.muted, textAlign: 'center' },
  dispatchSearchInfoCard: {
    width: '100%',
    marginTop: 28,
    padding: 16,
    borderRadius: 20,
    backgroundColor: C.pale,
  },
  dispatchInfoRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  dispatchInfoTitle: { fontSize: 13, fontWeight: '800', color: C.navy2 },
  dispatchInfoSub: { marginTop: 3, fontSize: 11, lineHeight: 16, color: C.muted },
  dispatchDivider: { height: 1, backgroundColor: C.line, marginVertical: 14 },
  dispatchCancelButton: {
    marginTop: 'auto',
    width: '100%',
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#D9E0E8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dispatchCancelText: { fontSize: 14, fontWeight: '800', color: C.red },
  dispatchMatchedPage: { paddingHorizontal: 20, paddingBottom: 36, backgroundColor: C.white },
  dispatchSuccessIcon: {
    alignSelf: 'center',
    marginTop: 18,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: C.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dispatchMatchedTitle: { marginTop: 14, fontSize: 25, fontWeight: '900', color: C.navy2, textAlign: 'center' },
  dispatchMatchedSub: { marginTop: 7, fontSize: 12, lineHeight: 17, color: C.muted, textAlign: 'center' },
  dispatchProgress: {
    marginTop: 24,
    marginBottom: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dispatchProgressItem: { alignItems: 'center', width: '24%' },
  dispatchProgressDot: {
    width: 23,
    height: 23,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#CBD4DE',
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dispatchProgressDotActive: { borderColor: C.blue, backgroundColor: C.blue },
  dispatchProgressText: { marginTop: 5, fontSize: 9, fontWeight: '700', color: '#96A0AC', textAlign: 'center' },
  dispatchProgressTextActive: { color: C.navy2 },
  dispatchMatchCard: {
    padding: 17,
    borderRadius: 22,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.line,
    shadowColor: '#0B2745',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 7 },
  },
  dispatchMatchTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dispatchAvatar: { width: 64, height: 64, borderRadius: 20, backgroundColor: C.pale },
  dispatchNameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dispatchName: { fontSize: 17, fontWeight: '900', color: C.navy2, flexShrink: 1 },
  dispatchRole: { marginTop: 2, fontSize: 12, fontWeight: '700', color: C.muted },
  dispatchRating: { marginTop: 4, fontSize: 11, color: C.text },
  dispatchEtaBox: { alignItems: 'flex-end' },
  dispatchEtaNumber: { fontSize: 18, fontWeight: '900', color: C.navy2 },
  dispatchEtaLabel: { fontSize: 9, color: C.muted },
  dispatchTrustRow: { marginTop: 14, flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  dispatchAgreementNote: { marginTop: 14, fontSize: 10, lineHeight: 15, color: C.muted },
  dispatchActionRow: { marginTop: 16, flexDirection: 'row', gap: 8 },
  dispatchSecondaryAction: {
    height: 46,
    paddingHorizontal: 13,
    borderRadius: 14,
    backgroundColor: C.pale,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dispatchSecondaryText: { fontSize: 12, fontWeight: '800', color: C.navy2 },
  dispatchPrimaryAction: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: C.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dispatchPrimaryText: { fontSize: 12, fontWeight: '900', color: C.white },
  dispatchJobSummary: { marginTop: 16, padding: 16, borderRadius: 18, backgroundColor: C.pale },
  dispatchSummaryTitle: { fontSize: 12, fontWeight: '900', color: C.navy2 },
  dispatchSummaryTrade: { marginTop: 8, fontSize: 11, fontWeight: '800', color: C.blue },
  dispatchSummaryIssue: { marginTop: 5, fontSize: 13, lineHeight: 19, color: C.text },
  dispatchCancelOutline: {
    marginTop: 16,
    height: 50,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#D9E0E8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dispatchCancelOutlineText: { fontSize: 13, fontWeight: '800', color: C.red },
  dispatchTradeSectionTitle: { marginTop: 23, marginBottom: 13, fontSize: 20, fontWeight: '800', color: theme.colors.ink, letterSpacing: -0.4 },
  dispatchTradeActiveCard: { padding: 19, borderRadius: 28, backgroundColor: theme.colors.white, marginBottom: 15, ...theme.shadow },
  dispatchTradeOfferCard: { padding: 19, borderRadius: 28, backgroundColor: theme.colors.white, marginBottom: 15, ...theme.shadow },
  dispatchTradeTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dispatchTradeUrgentIcon: { width: 42, height: 42, borderRadius: 15, backgroundColor: theme.colors.coralTint, alignItems: 'center', justifyContent: 'center' },
  dispatchTradeUrgency: { fontSize: 12, fontWeight: '800', color: theme.colors.coralText, letterSpacing: 0.4 },
  dispatchTradeJobTitle: { marginTop: 5, fontSize: 19, fontWeight: '800', color: theme.colors.ink },
  dispatchTradeIssue: { marginTop: 12, fontSize: 14, lineHeight: 21, color: theme.colors.muted },
  dispatchTradeMetaRow: { marginTop: 14, flexDirection: 'row', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  dispatchTradeMeta: { flexShrink: 1, fontSize: 13, color: theme.colors.muted },
  dispatchTradeEtaPill: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 16, backgroundColor: theme.colors.tealTint, alignItems: 'center' },
  dispatchTradeEtaValue: { fontSize: 13, fontWeight: '800', color: theme.colors.teal },
  dispatchTradeEtaSmall: { fontSize: 12, color: theme.colors.muted },
  dispatchTradeDecisionRow: { marginTop: 18, flexDirection: 'row', gap: 10 },
  dispatchTradeDecline: { flex: 1, height: 52, borderRadius: 26, backgroundColor: theme.colors.soft, alignItems: 'center', justifyContent: 'center' },
  dispatchTradeDeclineText: { fontSize: 14, fontWeight: '800', color: theme.colors.ink },
  dispatchTradeAccept: { flex: 1.5, height: 52, borderRadius: 26, backgroundColor: theme.colors.darkTeal, alignItems: 'center', justifyContent: 'center' },
  dispatchTradeAcceptText: { fontSize: 14, fontWeight: '800', color: theme.colors.white },
  dispatchTradeActionRow: { marginTop: 16, flexDirection: 'row', gap: 10 },
  dispatchTradeDirections: { flex: 1, height: 52, borderRadius: 26, backgroundColor: theme.colors.soft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  dispatchTradeDirectionsText: { fontSize: 13, fontWeight: '800', color: theme.colors.ink },
  dispatchTradeAdvance: { flex: 1.4, height: 52, borderRadius: 26, backgroundColor: theme.colors.darkTeal, alignItems: 'center', justifyContent: 'center' },
  dispatchTradeAdvanceText: { fontSize: 13, fontWeight: '800', color: theme.colors.white },

  dispatchTrackingMapWrap: {
    marginTop: 2,
    marginBottom: 16,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: C.pale,
  },
  dispatchTrackingLabelRow: {
    height: 36,
    paddingHorizontal: 13,
    backgroundColor: C.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  dispatchTrackingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: C.green,
  },
  dispatchTrackingLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: C.navy2,
  },

  requestCardPressable: {
    borderWidth: 1,
    borderColor: C.line,
  },
  requestCardPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.995 }],
  },
  requestStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  requestTapHint: {
    marginTop: 12,
    fontSize: 10,
    fontWeight: '800',
    color: C.blue,
  },
  requestDetailPage: { paddingHorizontal: 22, paddingTop: 11, paddingBottom: 95, backgroundColor: theme.colors.customerBackground },
  requestDetailHeader: { minHeight: 66, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  requestDetailHeaderTitle: { fontSize: 16, fontWeight: '800', color: theme.colors.ink },
  requestDetailLoading: {
    minHeight: 280,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  requestDetailStatusCard: { marginTop: 9, padding: 20, borderRadius: 28, backgroundColor: '#FFFFFF', ...theme.shadow },
  requestDetailStatusTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  requestDetailTrade: { fontSize: 19, fontWeight: '800', color: theme.colors.ink },
  requestDetailUrgency: { marginTop: 7, fontSize: 12, fontWeight: '700', color: theme.colors.coralText },
  requestDetailIssue: { marginTop: 16, fontSize: 22, fontWeight: '800', letterSpacing: -0.4, lineHeight: 28, color: theme.colors.ink },
  requestDemoNotice: {
    marginTop: 12,
    padding: 13,
    borderRadius: 15,
    backgroundColor: '#EEF6FF',
    flexDirection: 'row',
    gap: 9,
    alignItems: 'flex-start',
  },
  requestDemoNoticeText: {
    flex: 1,
    fontSize: 10,
    lineHeight: 15,
    color: C.muted,
  },
  requestDetailSectionTitle: { marginTop: 25, marginBottom: 11, fontSize: 19, fontWeight: '800', color: theme.colors.ink },
  requestDetailMap: {
    height: 210,
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 12,
    backgroundColor: C.pale,
  },
  requestDetailTradeCard: { padding: 17, borderRadius: 26, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 13, ...theme.shadow },
  requestDetailAvatar: { width: 57, height: 57, borderRadius: 28 },
  requestDetailName: { fontSize: 16, fontWeight: '800', color: theme.colors.ink, flexShrink: 1 },
  requestDetailRole: { marginTop: 4, fontSize: 12, fontWeight: '700', color: theme.colors.muted },
  requestDetailMeta: { marginTop: 6, fontSize: 12, color: theme.colors.muted },
  requestDetailActions: { marginTop: 12, flexDirection: 'row', gap: 9 },
  requestDetailSecondary: { height: 49, paddingHorizontal: 13, borderRadius: 25, backgroundColor: theme.colors.tealTint, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  requestDetailSecondaryText: { fontSize: 12, fontWeight: '800', color: theme.colors.ink },
  requestDetailPrimary: { flex: 1, height: 49, borderRadius: 25, backgroundColor: theme.colors.darkTeal, alignItems: 'center', justifyContent: 'center' },
  requestDetailPrimaryText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  requestDetailSearchingCard: { marginTop: 22, padding: 17, borderRadius: 25, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 13, ...theme.shadow },
  requestDetailSearchingTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: C.navy2,
  },
  requestDetailSearchingText: {
    marginTop: 3,
    fontSize: 10,
    lineHeight: 15,
    color: C.muted,
  },
  requestDetailCancel: { marginTop: 23, minHeight: 50, borderRadius: 25, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', ...theme.shadow },
  requestDetailCancelText: {
    fontSize: 12,
    fontWeight: '800',
    color: C.red,
  },

  customerAccountType: {
    color: '#C6CBBF',
    fontSize: 12,
    marginTop: 3,
  },
  v2HomeScreen: {
    flex: 1,
    backgroundColor: C.canvas,
  },
  v2HomeContent: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 34,
  },
  v2TopBar: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  v2BrandLockup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  v2BrandMark: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: C.cyan,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  v2Brand: {
    color: C.text,
    fontFamily: DISPLAY_FONT,
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  v2BrandSub: {
    color: C.muted,
    fontSize: 9,
    marginTop: 1,
  },
  v2LocationPill: {
    minHeight: 36,
    borderRadius: 18,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  v2LocationText: {
    color: C.text,
    fontSize: 11,
    fontWeight: '700',
  },
  v2HeroCard: {
    backgroundColor: C.navy,
    borderRadius: 28,
    paddingHorizontal: 21,
    paddingTop: 20,
    paddingBottom: 18,
    marginTop: 10,
    overflow: 'hidden',
  },
  v2HeroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  v2Eyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  v2EyebrowDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: C.cyan,
  },
  v2EyebrowText: {
    color: '#CFD4C8',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  v2HeroMiniMark: {
    width: 34,
    height: 28,
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 3,
  },
  v2HeroMiniLine: {
    width: 25,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#5B6255',
  },
  v2HeroTitle: {
    color: C.white,
    fontFamily: DISPLAY_FONT,
    fontSize: 34,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -1.25,
    marginTop: 18,
  },
  v2HeroBody: {
    color: '#BFC5B8',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
    maxWidth: 315,
  },
  v2Search: {
    height: 58,
    borderRadius: 18,
    backgroundColor: C.white,
    marginTop: 20,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  v2SearchIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: C.pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  v2SearchText: {
    flex: 1,
    marginLeft: 11,
    color: '#676C63',
    fontSize: 14,
    fontWeight: '600',
  },
  v2SearchGo: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: C.cyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
  v2TrustRow: {
    marginTop: 17,
    flexDirection: 'row',
    alignItems: 'center',
  },
  v2TrustItem: {
    flex: 1,
  },
  v2TrustValue: {
    color: C.cyan,
    fontFamily: DISPLAY_FONT,
    fontSize: 14,
    fontWeight: '800',
  },
  v2TrustLabel: {
    color: '#9FA79A',
    fontSize: 9,
    marginTop: 2,
  },
  v2TrustDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#3B4037',
    marginHorizontal: 14,
  },
  v2SectionHead: {
    marginTop: 27,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  v2SectionEyebrow: {
    color: C.blue,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.2,
    marginBottom: 3,
  },
  v2SectionTitle: {
    color: C.text,
    fontFamily: DISPLAY_FONT,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.65,
  },
  v2SectionLink: {
    color: C.blue,
    fontSize: 11,
    fontWeight: '800',
    paddingBottom: 2,
  },
  v2CategoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -4,
  },
  v2CategoryTile: {
    width: '25%',
    paddingHorizontal: 4,
    marginBottom: 9,
    alignItems: 'center',
  },
  v2CategoryTileActive: {},
  v2CategoryIcon: {
    width: '100%',
    height: 61,
    borderRadius: 17,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  v2CategoryIconActive: {
    backgroundColor: C.cyan,
    borderColor: C.cyan,
  },
  v2CategoryLabel: {
    color: C.text,
    fontSize: 10,
    fontWeight: '700',
    marginTop: 7,
  },
  v2UrgentCard: {
    marginTop: 13,
    borderRadius: 24,
    backgroundColor: C.clay,
    padding: 19,
    flexDirection: 'row',
    alignItems: 'center',
  },
  v2UrgentLeft: {
    flex: 1,
    paddingRight: 12,
  },
  v2UrgentTag: {
    alignSelf: 'flex-start',
    minHeight: 23,
    borderRadius: 12,
    backgroundColor: 'rgba(24,27,23,0.13)',
    paddingHorizontal: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  v2UrgentTagDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: C.navy,
  },
  v2UrgentTagText: {
    color: C.navy,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  v2UrgentTitle: {
    color: '#201A17',
    fontFamily: DISPLAY_FONT,
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: -0.5,
    marginTop: 10,
  },
  v2UrgentBody: {
    color: '#56352A',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
    maxWidth: 275,
  },
  v2UrgentAction: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: C.cyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
  v2NearbyRow: {
    paddingRight: 8,
    paddingBottom: 4,
  },
  v2NearbyCard: {
    width: 168,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 22,
    padding: 12,
    marginRight: 10,
  },
  v2NearbyImageWrap: {
    position: 'relative',
    marginBottom: 11,
  },
  v2NearbyImage: {
    width: '100%',
    height: 112,
    borderRadius: 16,
    backgroundColor: C.pale,
  },
  v2OnlineDot: {
    position: 'absolute',
    right: 7,
    bottom: 7,
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: C.green,
    borderWidth: 2,
    borderColor: C.white,
  },
  v2NearbyName: {
    color: C.text,
    fontFamily: DISPLAY_FONT,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.25,
  },
  v2NearbyRole: {
    color: C.muted,
    fontSize: 10,
    marginTop: 2,
  },
  v2NearbyMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 7,
  },
  v2NearbyRating: {
    color: C.text,
    fontSize: 10,
    fontWeight: '800',
  },
  v2NearbyDotText: {
    color: '#AAA99F',
    marginHorizontal: 5,
    fontSize: 9,
  },
  v2NearbyDistance: {
    color: C.muted,
    fontSize: 10,
  },
  v2NearbyFooter: {
    marginTop: 11,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: C.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  v2NearbyEta: {
    color: C.blue,
    fontSize: 10,
    fontWeight: '800',
  },
  v2NearbyArrow: {
    width: 29,
    height: 29,
    borderRadius: 10,
    backgroundColor: C.cyan,
    alignItems: 'center',
    justifyContent: 'center',
  },
  v2MapCallout: {
    marginTop: 18,
    minHeight: 78,
    borderRadius: 20,
    backgroundColor: C.stone,
    paddingHorizontal: 15,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
  },
  v2MapGlyph: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  v2MapCalloutTitle: {
    color: C.text,
    fontFamily: DISPLAY_FONT,
    fontSize: 14,
    fontWeight: '800',
  },
  v2MapCalloutSub: {
    color: C.muted,
    fontSize: 10,
    lineHeight: 14,
    marginTop: 3,
    maxWidth: 240,
  },
  v2Nav: { minHeight: 81, backgroundColor: C.homeInk, borderTopWidth: 1, borderTopColor: '#2B3848', flexDirection: 'row', paddingTop: 7, paddingBottom: 6 },
  v2NavItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
  },
  v2NavIconWrap: {
    width: 34,
    height: 31,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  v2NavIconWrapActive: {
    backgroundColor: C.orange,
  },
  v2NavLabel: { color: '#A8B3C0', fontSize: 11, fontWeight: '600', marginTop: 4 },
  v2NavLabelActive: {
    color: C.white,
    fontWeight: '800',
  },

  v2SettingIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: C.pale,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  marketHome: { flex: 1, backgroundColor: C.homeInk },
  marketActionPair: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginBottom: 25 },
  marketActionCard: { width: '48.5%', minHeight: 145, borderRadius: 16, padding: 14, justifyContent: 'space-between' },
  marketActionUrgent: { backgroundColor: '#B9573D' },
  marketActionFlexible: { backgroundColor: '#DCE7ED' },
  marketActionTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 },
  marketActionUrgentIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#A34A33', alignItems: 'center', justifyContent: 'center' },
  marketActionFlexibleIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#C9D9E3', alignItems: 'center', justifyContent: 'center' },
  marketActionUrgentTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '900', letterSpacing: -0.35 },
  marketActionUrgentSub: { color: '#FFE3DB', fontSize: 11, lineHeight: 16, marginTop: 5 },
  marketActionFlexibleTitle: { color: '#193247', fontSize: 17, fontWeight: '900', letterSpacing: -0.35 },
  marketActionFlexibleSub: { color: '#4E6374', fontSize: 11, lineHeight: 16, marginTop: 5 },
  marketExploreCard: { marginTop: 18, minHeight: 82, borderRadius: 16, backgroundColor: '#E0E8EC', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 },
  marketExploreIcon: { width: 44, height: 44, borderRadius: 13, backgroundColor: '#CADAE3', alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  marketExploreTitle: { color: '#1A3244', fontWeight: '900', fontSize: 15 },
  marketExploreSub: { color: '#586D7F', fontSize: 11, marginTop: 4 },
  marketExploreArrow: { width: 30, height: 30, borderRadius: 10, backgroundColor: '#CEDBE4', alignItems: 'center', justifyContent: 'center', marginLeft: 4 },
  marketHomeContent: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 34 },
  marketHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 15 },
  marketGreeting: { color: '#F9F6EF', fontFamily:theme.font.editorial, fontSize: 27, fontWeight: '800', letterSpacing: -0.7 },
  marketGreetingSub: { color: '#B6C0CD', fontSize: 13, marginTop: 5 },
  marketAccountButton: { width: 44, height: 44, borderRadius: 15, borderWidth: 1, borderColor: '#405063', backgroundColor: C.homeSurface, alignItems: 'center', justifyContent: 'center' },
  marketAddressCard: { minHeight: 64, borderRadius: 14, borderWidth: 1, borderColor: '#33485C', backgroundColor: C.homeSurface, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, marginBottom: 12 },
  marketAddressIcon: { width: 37, height: 37, borderRadius: 11, backgroundColor: '#2E455C', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  marketAddressEyebrow: { color: '#9FB1C3', fontSize: 9, fontWeight: '800', letterSpacing: 1.3 },
  marketAddressText: { color: C.white, fontSize: 15, fontWeight: '800', marginTop: 3, maxWidth: 245 },
  marketSearchCard: { minHeight: 88, backgroundColor: '#FFFFFF', borderRadius: 16, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, marginBottom: 12 },
  marketSearchIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#EEE4D7', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  marketSearchTitle: { color: '#182632', fontSize: 18, fontWeight: '900', letterSpacing: -0.35 },
  marketSearchSub: { color: '#69727D', fontSize: 12, lineHeight: 16, marginTop: 4 },
  marketSearchArrow: { width: 39, height: 39, borderRadius: 12, backgroundColor: C.orange, alignItems: 'center', justifyContent: 'center', marginLeft: 9 },
  marketUrgentCard: { minHeight: 96, borderRadius: 17, backgroundColor: '#B9543A', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, marginBottom: 26 },
  marketUrgentIcon: { width: 48, height: 48, borderRadius: 12, backgroundColor: 'rgba(17,28,41,0.19)', alignItems: 'center', justifyContent: 'center', marginRight: 13 },
  marketUrgentEyebrow: { color: '#FFE3D8', fontSize: 9, fontWeight: '900', letterSpacing: 1.4 },
  marketUrgentTitle: { color: C.white, fontFamily: DISPLAY_FONT, fontSize: 20, fontWeight: '800', marginTop: 2 },
  marketUrgentSub: { color: '#FFE6DC', fontSize: 11, lineHeight: 16, marginTop: 3, maxWidth: 230 },
  marketSectionHead: { marginBottom: 12 },
  marketSectionTitle: { color: '#F7F2EA', fontFamily: DISPLAY_FONT, fontSize: 21, fontWeight: '800', letterSpacing: -0.5 },
  marketSectionSub: { color: '#B4BFCC', fontSize: 12, lineHeight: 17, marginTop: 5 },
  marketCategoryGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  marketCategoryCard: { width: '48.5%', minHeight: 137, borderRadius: 15, backgroundColor: C.homeStone, borderWidth: 1, borderColor: '#DDD6CA', marginBottom: 10, padding: 13, justifyContent: 'space-between' },
  marketCategoryCardAlt: { backgroundColor: '#E6EAED', borderColor: '#D2DBE1' },
  marketCategoryTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  marketCategoryIndex: { color: '#A4ACB5', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  marketCategoryFoot: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 6 },
  marketCategoryIcon: { width: 38, height: 38, borderRadius: 11, backgroundColor: '#F1DDCF', alignItems: 'center', justifyContent: 'center' },
  marketCategoryTitle: { color: '#1A2835', fontFamily: DISPLAY_FONT, fontSize: 17, fontWeight: '800', marginTop: 8, letterSpacing: -0.3 },
  marketCategorySub: { flex: 1, color: '#64717E', fontSize: 11, lineHeight: 15, marginTop: 3 },
  marketCategoryGo: { width: 29, height: 29, borderRadius: 10, backgroundColor: '#DED9D1', alignItems: 'center', justifyContent: 'center', marginLeft: 5 },
  marketMoreServices: { minHeight: 68, borderRadius: 15, backgroundColor: '#EEE9E0', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, marginTop: 2 },
  marketMoreIcon: { width: 40, height: 40, borderRadius: 11, backgroundColor: '#DEE5EB', alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  marketMoreTitle: { color: C.text, fontSize: 14, fontWeight: '800' },
  marketMoreSub: { color: C.muted, fontSize: 10, marginTop: 2 },
  marketNearbyHeader: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 28, marginBottom: 12 },
  marketSeeAll: { color: '#EFA887', fontSize: 12, fontWeight: '800', paddingBottom: 2 },
  marketNearbyRow: { paddingRight: 18 },
  marketProCard: { width: 166, borderRadius: 22, backgroundColor: '#FFFFFF', marginRight: 10, padding: 10, overflow: 'hidden' },
  marketProImage: { width: '100%', height: 108, borderRadius: 16, marginBottom: 9 },
  marketProAvailable: { position: 'absolute', top: 18, left: 17, borderRadius: 11, backgroundColor: '#E2F3E8', paddingHorizontal: 7, paddingVertical: 4, flexDirection: 'row', alignItems: 'center' },
  marketProDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.green, marginRight: 4 },
  marketProAvailableText: { color: C.green, fontSize: 8, fontWeight: '900' },
  marketProName: { color: C.text, fontSize: 14, fontWeight: '900' },
  marketProRole: { color: C.muted, fontSize: 10, marginTop: 2 },
  marketProMeta: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  marketProMetaStrong: { color: C.text, fontSize: 10, fontWeight: '900', marginRight: 8 },
  marketProMetaText: { color: C.muted, fontSize: 9, marginRight: 8 },
  marketTrustCard: { minHeight: 78, borderRadius: 15, borderWidth: 1, borderColor: '#33475B', backgroundColor: C.homeSurface, marginTop: 13, padding: 13, flexDirection: 'row', alignItems: 'center' },
  marketTrustIcon: { width: 43, height: 43, borderRadius: 12, backgroundColor: '#DDE7EF', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  marketTrustTitle: { color: C.white, fontSize: 14, fontWeight: '800' },
  marketTrustSub: { color: '#B1BFCE', fontSize: 11, lineHeight: 16, marginTop: 4 },
  marketFlowRoot: { flex: 1, justifyContent: 'flex-end' },
  marketFlowBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(3,15,11,0.64)' },
  marketFlowSheet: { maxHeight: '82%', minHeight: '58%', backgroundColor: '#FFFFFF', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 18, paddingTop: 10, paddingBottom: 28 },
  marketFlowHandle: { width: 42, height: 5, borderRadius: 3, backgroundColor: '#C9C5BA', alignSelf: 'center', marginBottom: 16 },
  marketFlowHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  marketFlowStep: { color: C.orange, fontSize: 9, fontWeight: '900', letterSpacing: 1.3 },
  marketFlowTitle: { color: C.text, fontFamily:theme.font.heading, fontSize: 25, fontWeight: '800', letterSpacing: -0.7, marginTop: 3 },
  marketFlowClose: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#E9E5D9', alignItems: 'center', justifyContent: 'center' },
  marketFlowProgress: { flexDirection: 'row', gap: 5, marginTop: 15, marginBottom: 14 },
  marketFlowProgressBar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: '#DDD8CB' },
  marketFlowProgressBarActive: { backgroundColor: C.blue },
  marketFlowList: { maxHeight: 520 },
  marketFlowRow: { minHeight: 70, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#E4E0D6' },
  marketFlowRowIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#E8EEE7', alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  marketFlowRowTitle: { color: C.text, fontSize: 15, fontWeight: '800' },
  marketFlowRowSub: { color: C.muted, fontSize: 10, marginTop: 2 },
  marketFlowBackLink: { alignSelf: 'flex-start', minHeight: 36, borderRadius: 12, backgroundColor: '#E8EEE7', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, marginBottom: 5 },
  marketFlowBackText: { color: C.blue, fontSize: 11, fontWeight: '800', marginLeft: 3 },
  marketFlowServiceRow: { minHeight: 61, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#E4E0D6' },
  marketFlowServiceText: { flex: 1, color: C.text, fontSize: 15, fontWeight: '600' },
  marketTimingRow: { minHeight: 75, borderRadius: 17, borderWidth: 1, borderColor: '#DDD8CC', backgroundColor: '#FFFFFF', paddingHorizontal: 13, marginBottom: 8, flexDirection: 'row', alignItems: 'center' },
  marketTimingRowActive: { borderColor: C.blue, backgroundColor: '#ECF1E9' },
  marketRadio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: '#A6A89F', alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  marketRadioActive: { borderColor: C.blue },
  marketRadioDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: C.blue },
  marketTimingTitle: { color: C.text, fontSize: 15, fontWeight: '800' },
  marketTimingSub: { color: C.muted, fontSize: 10, lineHeight: 14, marginTop: 2 },
  marketUrgentMini: { borderRadius: 9, backgroundColor: '#FFE0D4', paddingHorizontal: 7, paddingVertical: 4 },
  marketUrgentMiniText: { color: C.orange, fontSize: 8, fontWeight: '900', letterSpacing: 0.8 },
  marketContinue: { minHeight:55,paddingHorizontal:12,paddingVertical:8, borderRadius: 14, backgroundColor: C.orange, marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  marketContinueDisabled: { opacity: 0.38 },
  marketContinueText: { color:C.white,fontSize:13,fontWeight:'900',flexShrink:1,textAlign:'center' },

  tradePageV3: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 118, backgroundColor: '#F7F8FA' },
  proReferenceHeader: { minHeight: 160, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 15, marginBottom: 21 },
  proReferenceGreetingArea: { flex: 1, minWidth: 0, paddingTop: 2 },
  proReferenceEyebrow: { fontSize: 10, letterSpacing: 1.7, fontWeight: '900', color: '#28313B', marginBottom: 13 },
  proReferenceGreeting: { color: '#101010', fontFamily: theme.font.heading, fontSize: 37, lineHeight: 40, letterSpacing: -1.6, includeFontPadding: false },
  proReferenceProfileCard: { width: 156, minHeight: 159, borderRadius: 14, backgroundColor: '#FAFCFB', borderWidth: 1, borderColor: '#AFC8C9', alignItems: 'center', paddingTop: 13, paddingHorizontal: 9, paddingBottom: 10, overflow: 'hidden', elevation: 3, shadowColor: '#142E38', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.12, shadowRadius: 9 },
  proReferenceProfileTopLine: { position: 'absolute', left: 0, right: 0, top: 0, height: 4, backgroundColor: '#6B9A9B' },
  proReferenceAvatarWrap: { marginBottom: 8, position: 'relative' },
  proReferenceAvatar: { width: 61, height: 61, borderRadius: 31, backgroundColor: '#4C7E83', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  proReferenceAvatarLetter: { color: '#FFFFFF', fontSize: 25, fontWeight: '900' },
  proReferenceProgressDot: { position: 'absolute', right: -3, bottom: 0, width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: '#FFFFFF', backgroundColor: '#915B6A', alignItems: 'center', justifyContent: 'center' },
  proReferenceProgressDotText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  proReferenceProfileLabel: { fontSize: 10, lineHeight: 14, color: '#22343A', marginBottom: 8, textAlign: 'center' },
  proReferenceSetupButton: { minHeight: 30, borderRadius: 8, alignSelf: 'stretch', backgroundColor: '#426F72', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  proReferenceSetupText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  proReferenceMapWrap: { height: 185, marginBottom: 24, position: 'relative', borderRadius: 18, backgroundColor: '#E7ECEE' },
  proReferenceMapVisual: { ...StyleSheet.absoluteFill, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: '#D5DEE2' },
  proReferenceMapHit: { ...StyleSheet.absoluteFill, borderRadius: 18 },
  proReferenceStatusPill: { position: 'absolute', left: 38, right: 38, top: 14, height: 38, borderRadius: 23, backgroundColor: '#8F515E', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingLeft: 13, paddingRight: 7, shadowColor: '#442332', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.24, shadowRadius: 5, elevation: 5 },
  proReferenceOnlinePill: { backgroundColor: '#915260' },
  proReferenceOfflinePill: { backgroundColor: '#506773' },
  proReferenceStatusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#F7D7D5', marginRight: 7 },
  proReferenceStatusText: { flex: 1, color: '#FFFFFF', fontSize: 10.5, fontWeight: '900' },
  proReferenceMapPlus: { position: 'absolute', bottom: -19, right: 3, width: 62, height: 62, borderRadius: 31, borderWidth: 4, borderColor: '#EFF4F2', backgroundColor: '#4A7B7D', alignItems: 'center', justifyContent: 'center', shadowColor: '#18393E', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.26, shadowRadius: 7, elevation: 8 },
  proReferenceSectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 1, marginBottom: 11 },
  proReferenceSectionTitle: { color: '#161D24', fontSize: 20, fontWeight: '900', letterSpacing: -0.45 },
  proReferenceOpportunityList: { gap: 9 },
  proReferenceOpportunityCard: { minHeight: 91, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DEE3E4', borderRadius: 17, paddingHorizontal: 16, paddingVertical: 12 },
  proReferenceOpportunityName: { fontSize: 14, color: '#1B3139', fontWeight: '900' },
  proReferenceOpportunityDetail: { fontSize: 11, lineHeight: 15, color: '#6D7D82', marginTop: 5 },
  proReferenceOpportunityDistance: { fontSize: 10, color: '#B16860', marginTop: 5, fontWeight: '800' },
  proReferenceEmptyCard: { minHeight: 96, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDDFDF', borderRadius: 17, paddingHorizontal: 16, paddingVertical: 15, flexDirection: 'row', alignItems: 'center', gap: 10 },
  proReferenceEmptyTitle: { color: '#1D252B', fontSize: 14, fontWeight: '900' },
  proReferenceEmptySub: { color: '#8C9294', fontSize: 11, lineHeight: 16, marginTop: 5 },
  proReferenceRefreshButton: { minHeight: 38, borderRadius: 11, paddingHorizontal: 12, backgroundColor: '#E8EFF0', alignItems: 'center', justifyContent: 'center' },
  proReferenceRefreshText: { color: '#294148', fontSize: 11, fontWeight: '800' },
  proReferenceTiles: { flexDirection: 'row', gap: 11, marginTop: 12, marginBottom: 12 },
  proReferenceTile: { flex: 1, minWidth: 0, minHeight: 132, borderRadius: 17, padding: 11, justifyContent: 'space-between', shadowColor: '#152F35', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.14, shadowRadius: 6, elevation: 3 },
  proReferenceTileIcon: { width: 37, height: 37, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', marginBottom: 5 },
  proReferenceTileTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '900', letterSpacing: -0.2 },
  proReferenceTileSub: { color: '#DAE1E0', fontSize: 10, lineHeight: 13, marginTop: 5 },
  proReferenceSettingsList: { gap: 6, marginTop: 4 },

  proHomeBottomNav: { backgroundColor: '#FFFFFF', borderTopColor: '#E4E9ED' },
  proHomeBottomActive: { backgroundColor: '#E4ECEE', width: 39, height: 34, borderRadius: 11, justifyContent: 'center', alignItems: 'center' },
  proHomeHeroOrb: { position: 'absolute', width: 128, height: 128, top: -60, right: -46, borderRadius: 64, backgroundColor: '#28475E', opacity: 0.8 },
  proHomeHeroHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  proHomeHeroEyebrow: { color: '#C9D5DD', fontSize: 10, fontWeight: '900', letterSpacing: 1.3 },
  proHomeHeroProgressPill: { borderRadius: 9, backgroundColor: '#36556B', paddingHorizontal: 9, paddingVertical: 6 },
  proHomeHeroProgressText: { color: '#F5BF9F', fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  proHomeHeroBody: { flexDirection: 'row', alignItems: 'center' },
  proHomeHeroArrow: { width: 32, height: 32, borderRadius: 11, backgroundColor: '#344E62', alignItems: 'center', justifyContent: 'center', marginLeft: 9 },
  proHomeIncomingHeading: { flexDirection: 'row', alignItems: 'center', marginTop: 26, marginBottom: 13 },
  proHomeSectionEyebrow: { color: '#C16C50', fontSize: 10, fontWeight: '900', letterSpacing: 1.35, marginBottom: 6 },
  proHomeSectionTitle: { color: '#1A2B3D', fontFamily: DISPLAY_FONT, fontSize: 21, fontWeight: '900', letterSpacing: -0.5 },
  proHomeViewAll: { color: '#B45D47', fontSize: 12, fontWeight: '900' },
  proHomeEmptyJobs: { minHeight: 105, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#E4EAEE', backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center' },
  proHomeEmptyIcon: { width: 48, height: 48, borderRadius: 15, backgroundColor: '#E8F0F4', alignItems: 'center', justifyContent: 'center', marginRight: 13 },
  proHomeEmptyTitle: { color: '#1F3344', fontSize: 14, fontWeight: '900' },
  proHomeEmptySub: { color: '#738290', fontSize: 11, lineHeight: 17, marginTop: 6 },
  proHomeMapSection: { marginTop: 29, marginBottom: 24 },
  proHomeMapHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 13 },
  proHomeMapLink: { color: '#B66047', fontSize: 12, fontWeight: '900', paddingBottom: 4 },
  proHomeMapCard: { borderRadius: 21, borderWidth: 1, borderColor: '#DEE6EA', backgroundColor: '#FFFFFF', overflow: 'hidden' },
  proHomeMapCanvas: { height: 166, backgroundColor: '#E4EDF0', overflow: 'hidden', position: 'relative' },
  proHomeMapFlag: { position: 'absolute', top: 12, left: 12, backgroundColor: '#FFFFFF', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 5 },
  proHomeMapFlagText: { color: '#243B4C', fontSize: 9, fontWeight: '900', letterSpacing: 0.7 },
  proHomeMapFooter: { minHeight: 79, flexDirection: 'row', alignItems: 'center', padding: 14 },
  proHomeMapFooterIcon: { width: 44, height: 44, borderRadius: 13, backgroundColor: '#E6EFF3', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  proHomeMapAreaTitle: { color: '#1B3042', fontSize: 15, fontWeight: '900' },
  proHomeMapAreaSub: { color: '#718493', fontSize: 11, lineHeight: 15, marginTop: 5 },
  proHomeMapFooterArrow: { width: 32, height: 32, borderRadius: 11, backgroundColor: '#F0F3F4', alignItems: 'center', justifyContent: 'center', marginLeft: 9 },
  proHomeToolsHeader: { marginTop: 4, marginBottom: 14 },
  proHomeQuickTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  proHomeQuickAlt: { backgroundColor: '#EAF1F5', borderColor: '#DCE7ED' },

  proV3DetailsToggle: { minHeight: 78, borderRadius: 25, backgroundColor: theme.colors.white, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 17, paddingVertical: 13, marginBottom: 15, ...theme.shadow },
  proV3DetailsIcon: { width: 44, height: 44, borderRadius: 15, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  proV3DetailsTitle: { color: theme.colors.ink, fontSize: 16, fontWeight: '800' },
  proV3DetailsSub: { color: theme.colors.muted, fontSize: 13, marginTop: 5 },
  proV3AreaIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  proV3RouteShortcut: { minHeight: 76, borderRadius: 24, backgroundColor: theme.colors.white, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, marginBottom: 15, ...theme.shadow },
  proV3RouteShortcutTitle: { color: theme.colors.ink, fontSize: 14, fontWeight: '800' },
  proV3RouteShortcutSub: { color: theme.colors.muted, fontSize: 12, marginTop: 4 },
  proV3Header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 21 },
  proV3Eyebrow: { color: '#C16F54', fontSize: 10, fontWeight: '900', letterSpacing: 1.5 },
  proV3Hello: { color: '#152638', fontFamily:theme.font.editorial, fontSize: 33, fontWeight: '900', letterSpacing: -0.8, marginTop: 6 },
  proV3Sub: { color: '#6E7E8C', fontSize: 12, marginTop: 7 },
  proV3CustomerButton: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E4E9EE', alignItems: 'center', justifyContent: 'center' },
  proV3ProfileCard: { minHeight: 158, borderRadius: 22, backgroundColor: '#182E40', padding: 18, marginBottom: 18, overflow: 'hidden', position: 'relative' },
  proV3Avatar: { width: 57, height: 57, borderRadius: 16, marginRight: 13 },
  proV3AvatarFallback: { width: 57, height: 57, borderRadius: 16, backgroundColor: '#CB7555', alignItems: 'center', justifyContent: 'center', marginRight: 13 },
  proV3AvatarFallbackText: { color: C.white, fontSize: 24, fontWeight: '900' },
  proV3ProfileName: { color: '#FFFEFC', fontSize: 17, fontWeight: '900', letterSpacing: -0.25 },
  proV3ProfileTrade: { color: '#B7C7D2', fontSize: 12, marginTop: 4 },
  proV3ProgressTrack: { height: 5, borderRadius: 3, backgroundColor: '#405A6D', marginTop: 12, overflow: 'hidden' },
  proV3ProgressFill: { height: 5, borderRadius: 3, backgroundColor: '#F3A987' },
  proV3Completion: { color: '#C5D2DA', fontSize: 10, marginTop: 7, fontWeight: '700' },
  proV3Availability: { minHeight: 87, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E4E8EB', padding: 14, flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  proV3AvailabilityLive: { backgroundColor: '#EAF5F0', borderColor: '#D4E9DD' },
  proV3AvailabilityIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#E0ECE8', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  proV3AvailabilityTitle: { color: '#1A2D3B', fontSize: 15, fontWeight: '900' },
  proV3AvailabilitySub: { color: '#637583', fontSize: 11, lineHeight: 16, marginTop: 4, paddingRight: 6 },
  proV3ControlCard: { borderRadius: 24, backgroundColor: theme.colors.white, padding: 18, marginBottom: 13, ...theme.shadow },
  proV3ControlHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 11 },
  proV3ControlTitle: { color: theme.colors.ink, fontSize: 15, fontWeight: '800' },
  proV3ControlSub: { color: theme.colors.muted, fontSize: 13, lineHeight: 19, marginTop: 5, maxWidth: 235 },
  proV3ControlValue: { color: theme.colors.coralText, fontSize: 13, fontWeight: '800' },
  proV3QuickGrid: { flexDirection: 'row', gap: 13, marginBottom: 22 },
  proV3QuickCard: { flex: 1, minHeight: 142, borderRadius: 19, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3E8EC', padding: 15, justifyContent: 'space-between' },
  proV3QuickIcon: { width: 41, height: 41, borderRadius: 13, backgroundColor: '#F7E6DE', alignItems: 'center', justifyContent: 'center' },
  proV3QuickValue: { color: '#1B3041', fontSize: 17, fontWeight: '900', letterSpacing: -0.4 },
  proV3QuickLabel: { color: '#657989', fontSize: 11, lineHeight: 15, marginTop: 4 },

  mapIntentCard: { minHeight: 58, borderRadius: 17, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E1DCCF', marginBottom: 10, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center' },
  mapIntentIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: '#FFE4D8', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  mapIntentLabel: { color: C.muted, fontSize: 8, fontWeight: '900', letterSpacing: 1.1 },
  mapIntentText: { color: C.text, fontSize: 13, fontWeight: '800', marginTop: 2, maxWidth: 210 },
  mapIntentTiming: { borderRadius: 10, backgroundColor: '#E7EFE7', paddingHorizontal: 8, paddingVertical: 6 },
  mapIntentTimingText: { color: C.blue, fontSize: 9, fontWeight: '900' },

  routeHomeCard: { minHeight: 160, borderRadius: 17, backgroundColor: C.homeSlate, padding: 16, marginBottom: 13, overflow: 'hidden', borderWidth: 1, borderColor: '#C5D2DB' },
  routeHomeTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  routeHomeBadge: { minHeight: 28, borderRadius: 8, backgroundColor: '#C3D3DF', paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 6 },
  routeHomeBadgeText: { color: '#203748', fontSize: 9, fontWeight: '900', letterSpacing: 1.0 },
  routeHomeSaving: { color: '#315A74', fontSize: 9, fontWeight: '900', letterSpacing: 0.6 },
  routeHomeTitle: { color: '#172E40', fontFamily: DISPLAY_FONT, fontSize: 23, fontWeight: '800', letterSpacing: -0.6, marginTop: 14, maxWidth: 315 },
  routeHomeSub: { color: '#526776', fontSize: 11, lineHeight: 17, marginTop: 6, maxWidth: 315 },
  routeHomeFooter: { flexDirection: 'row', alignItems: 'center', marginTop: 16 },
  routeMiniPath: { flexDirection: 'row', alignItems: 'center', marginRight: 10 },
  routeMiniDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#355F79' },
  routeMiniLine: { width: 16, height: 1.5, backgroundColor: '#819CAA' },
  routeHomeAction: { flex: 1, color: '#1B3549', fontSize: 11, fontWeight: '900' },

  routeScreen: { flex: 1, backgroundColor: theme.colors.customerBackground },
  routeScreenContent: { paddingHorizontal: 22, paddingTop: 18, paddingBottom: 65 },
  routeHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 21 },
  routeBack: { width: 40, height: 40, borderRadius: 14, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  routeEyebrow: { color: theme.colors.coralDark, fontSize: 12, fontWeight: '800', letterSpacing: 1.2 },
  routeTitle: { color: theme.colors.ink, fontFamily:theme.font.heading, fontSize: 29, fontWeight: '800', letterSpacing: -0.85 },
  routeSavePill: { borderRadius: 19, backgroundColor: theme.colors.tealTint, paddingHorizontal: 12, paddingVertical: 9 },
  routeSavePillText: { color: C.navy, fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  routeExplainCard: { borderRadius: 28, backgroundColor: theme.colors.darkTeal, padding: 21, marginBottom: 25, ...theme.shadow },
  routeExplainIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: '#12362C', alignItems: 'center', justifyContent: 'center', marginBottom: 13 },
  routeExplainTitle: { color: '#FFFFFF', fontFamily: DISPLAY_FONT, fontSize: 20, fontWeight: '800', letterSpacing: -0.45 },
  routeExplainText: { color: '#BDD0CF', fontSize: 13, lineHeight: 20, marginTop: 8 },
  routeExplainSteps: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 15, paddingTop: 13, borderTopWidth: 1, borderTopColor: '#24473C' },
  routeExplainStep: { color: '#C7D0C9', fontSize: 8, fontWeight: '700', maxWidth: '31%' },
  routeSectionLabel: { color: theme.colors.muted, fontSize: 12, fontWeight: '800', letterSpacing: 1.1, marginBottom: 11, marginTop: 9 },
  routeTradeRow: { paddingRight: 10, paddingBottom: 9 },
  routeTradeChip: { minHeight: 45, borderRadius: 23, backgroundColor: '#FFFFFF', paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', marginRight: 8, ...theme.shadow },
  routeTradeChipActive: { backgroundColor: theme.colors.darkTeal },
  routeTradeChipText: { color: theme.colors.ink, fontSize: 13, fontWeight: '800' },
  routeTradeChipTextActive: { color: C.white },
  routeServiceRow: { paddingRight: 10, paddingBottom: 18 },
  routeServiceChip: { minHeight: 42, borderRadius: 22, backgroundColor: '#FFFFFF', paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  routeServiceChipActive: { backgroundColor: theme.colors.tealTint, borderWidth: 1, borderColor: theme.colors.teal },
  routeServiceChipText: { color: theme.colors.muted, fontSize: 12, fontWeight: '700' },
  routeServiceChipTextActive: { color: theme.colors.teal, fontWeight: '800' },
  routeDeadlineRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 23 },
  routeDeadline: { width: '31.5%', minHeight: 53, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EAE4DC', alignItems: 'center', justifyContent: 'center' },
  routeDeadlineActive: { backgroundColor: theme.colors.tealTint, borderColor: theme.colors.teal },
  routeDeadlineText: { color: theme.colors.muted, fontSize: 12, fontWeight: '800' },
  routeDeadlineTextActive: { color: theme.colors.teal },
  routeMatchHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  routeMatchTitle: { color: C.text, fontFamily: DISPLAY_FONT, fontSize: 20, fontWeight: '800' },
  routeMatchSub: { color: C.muted, fontSize: 9, marginTop: 2 },
  routeMatchCount: { width: 31, height: 31, borderRadius: 16, backgroundColor: '#E3EADD', alignItems: 'center', justifyContent: 'center' },
  routeMatchCountText: { color: C.blue, fontSize: 11, fontWeight: '900' },
  routeSlotCard: { borderRadius: 22, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, padding: 13, marginBottom: 10 },
  routeSlotCardActive: { borderColor: C.green, borderWidth: 2, backgroundColor: '#FAFCF8' },
  routeSlotTop: { flexDirection: 'row', alignItems: 'center' },
  routeSlotAvatar: { width: 48, height: 48, borderRadius: 15, marginRight: 10 },
  routeSlotName: { color: C.text, fontSize: 14, fontWeight: '900' },
  routeSlotMeta: { color: C.muted, fontSize: 9, marginTop: 3 },
  routeSlotSaving: { borderRadius: 10, backgroundColor: '#E6F5E8', paddingHorizontal: 7, paddingVertical: 5 },
  routeSlotSavingText: { color: C.green, fontSize: 8, fontWeight: '900' },
  routeSlotJourney: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F1EEE5', borderRadius: 15, padding: 10, marginTop: 12 },
  routeSlotJourneyItem: { flex: 1 },
  routeSlotJourneyLabel: { color: C.muted, fontSize: 7, fontWeight: '900', letterSpacing: 0.8 },
  routeSlotJourneyValue: { color: C.text, fontSize: 10, fontWeight: '800', marginTop: 2 },
  routeSlotDivider: { width: 1, height: 28, backgroundColor: '#D9D4C8', marginHorizontal: 10 },
  routePriceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: 10 },
  routeWasPrice: { color: '#99998F', fontSize: 9, textDecorationLine: 'line-through', marginRight: 8 },
  routePrice: { color: C.text, fontSize: 19, fontWeight: '900' },
  routeReserveButton: { minHeight: 56, borderRadius: 28, backgroundColor: theme.colors.darkTeal, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 17 },
  routeReserveText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  routeFootnote: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 15, paddingHorizontal: 12 },
  routeNoMatch: { borderRadius: 26, backgroundColor: '#FFFFFF', padding: 21, alignItems: 'center', ...theme.shadow },
  routeNoMatchTitle: { color: theme.colors.ink, fontSize: 16, fontWeight: '800' },
  routeNoMatchText: { color: theme.colors.muted, fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 8 },

  relayCard: { borderRadius: 22, backgroundColor: '#071C16', padding: 15, marginTop: 14, marginBottom: 10 },
  relayHeader: { flexDirection: 'row', alignItems: 'center' },
  relayIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#12362C', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  relayEyebrow: { color: C.orange, fontSize: 8, fontWeight: '900', letterSpacing: 1.2 },
  relayTitle: { color: C.white, fontSize: 14, fontWeight: '900', marginTop: 2 },
  relayText: { color: '#91A198', fontSize: 9, lineHeight: 14, marginTop: 10 },
  relayOptions: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10, gap: 6 },
  relayOption: { minHeight: 36, borderRadius: 13, backgroundColor: '#12362C', borderWidth: 1, borderColor: '#285044', paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  relayOptionText: { color: C.white, fontSize: 9, fontWeight: '800' },

  radarCard: { borderRadius: 24, backgroundColor: theme.colors.white, padding: 17, marginBottom: 12, ...theme.shadow },
  radarTopRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 },
  radarEyebrow: { color: theme.colors.coralText, fontSize: 12, fontWeight: '800', letterSpacing: 1.1 },
  radarTitle: { color: theme.colors.ink, fontSize: 19, fontWeight: '800', marginTop: 6 },
  radarSub: { color: theme.colors.muted, fontSize: 13, lineHeight: 19, marginTop: 6, marginBottom: 12 },
  radarPulse: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#E2EFDE', alignItems: 'center', justifyContent: 'center' },
  radarPulseDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.green },
  radarArea: { minHeight: 66, borderRadius: 19, backgroundColor: theme.colors.proBackground, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, paddingVertical: 9, marginBottom: 8 },
  radarAreaCount: { width: 46, height: 46, borderRadius: 14, backgroundColor: '#E8EEE7', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  radarAreaCountValue: { color: C.blue, fontSize: 16, fontWeight: '900' },
  radarAreaCountLabel: { color: C.muted, fontSize: 7, fontWeight: '700' },
  radarAreaName: { color: theme.colors.ink, fontSize: 14, fontWeight: '800' },
  radarAreaMeta: { color: theme.colors.muted, fontSize: 12, marginTop: 4 },
  radarAreaAction: { minWidth: 61, minHeight: 32, borderRadius: 12, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  radarAreaActionText: { color: C.navy, fontSize: 8, fontWeight: '900' },

  routeFillCard: { borderRadius: 23, backgroundColor: '#12362C', borderWidth: 1, borderColor: '#275044', padding: 14, marginBottom: 18 },
  routeFillHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  routeFillIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#1D493D', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  routeFillEyebrow: { color: C.orange, fontSize: 8, fontWeight: '900', letterSpacing: 1.1 },
  routeFillTitle: { color: C.white, fontSize: 16, fontWeight: '900', marginTop: 2 },
  routeFillText: { color: '#91A198', fontSize: 9, lineHeight: 14, marginBottom: 10 },
  routeFillRow: { minHeight: 55, borderTopWidth: 1, borderTopColor: '#285044', flexDirection: 'row', alignItems: 'center' },
  routeFillTime: { width: 48 },
  routeFillTimeText: { color: C.lime, fontSize: 10, fontWeight: '900' },
  routeFillJob: { color: C.white, fontSize: 10, fontWeight: '800' },
  routeFillMeta: { color: '#8FA299', fontSize: 8, marginTop: 2 },
  routeFillPay: { color: C.white, fontSize: 14, fontWeight: '900' },
  routeFillButton: { minHeight: 45, borderRadius: 14, backgroundColor: C.lime, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 10 },
  routeFillButtonText: { color: C.navy, fontSize: 10, fontWeight: '900' },

  streetRunCard: { borderRadius: 20, backgroundColor: '#FFF3EA', borderWidth: 1, borderColor: '#F0D5C5', padding: 13, flexDirection: 'row', alignItems: 'center', marginBottom: 17 },
  streetRunCardActive: { backgroundColor: C.lime, borderColor: C.lime },
  streetRunIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.58)', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  streetRunTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 3 },
  streetRunEyebrow: { color: C.orange, fontSize: 8, fontWeight: '900', letterSpacing: 1.1, marginRight: 7 },
  streetRunSave: { borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.65)', paddingHorizontal: 6, paddingVertical: 3 },
  streetRunSaveText: { color: C.green, fontSize: 7, fontWeight: '900' },
  streetRunTitle: { color: C.text, fontSize: 13, fontWeight: '900' },
  streetRunText: { color: '#696B64', fontSize: 9, lineHeight: 13, marginTop: 3, paddingRight: 5 },
  streetRunCheck: { width: 25, height: 25, borderRadius: 13, borderWidth: 1.5, borderColor: '#B7B6AB', alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
  streetRunCheckActive: { backgroundColor: C.white, borderColor: C.white },

  jobReviewCard: { borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: C.line, padding: 15, marginTop: 14 },
  reviewHeaderRow: { flexDirection: 'row', alignItems: 'center' },
  reviewIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#F5EDD8', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  reviewEyebrow: { color: C.green, fontSize: 8, fontWeight: '900', letterSpacing: 1.1 },
  reviewTitle: { color: C.text, fontSize: 16, fontWeight: '900', marginTop: 2 },
  reviewText: { color: C.muted, fontSize: 10, lineHeight: 15, marginTop: 11 },
  reviewStars: { flexDirection: 'row', marginTop: 10, marginBottom: 10 },
  reviewStarButton: { paddingRight: 7, paddingVertical: 3 },
  reviewStar: { fontSize: 31, color: '#D8D5CB' },
  reviewStarActive: { color: C.gold },
  reviewInput: { minHeight: 78, borderRadius: 15, backgroundColor: C.pale, borderWidth: 1, borderColor: C.line, paddingHorizontal: 12, paddingVertical: 10, color: C.text, fontSize: 11, textAlignVertical: 'top' },
  reviewSubmit: { minHeight: 47, borderRadius: 15, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  reviewSubmitText: { color: C.navy, fontSize: 11, fontWeight: '900' },
  reviewSubmittedRow: { marginTop: 12, borderRadius: 15, backgroundColor: '#F2F5EA', padding: 12 },
  reviewSubmittedStars: { color: C.gold, fontSize: 20, letterSpacing: 2 },
  reviewSubmittedText: { color: C.muted, fontSize: 9, lineHeight: 14, marginTop: 5 },

  incomingLiveWrap: { gap: 9 },
  incomingLiveCard: { borderRadius: 21, backgroundColor: C.white, borderWidth: 1, borderColor: '#D8D5C9', padding: 14 },
  incomingLiveTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 9 },
  incomingLivePulse: { width: 17, height: 17, borderRadius: 9, backgroundColor: '#DFF2E7', alignItems: 'center', justifyContent: 'center', marginRight: 6 },
  incomingLivePulseDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.green },
  incomingLiveUrgency: { color: C.green, fontSize: 8, fontWeight: '900', letterSpacing: 1.1, flex: 1 },
  incomingLiveDistance: { color: C.muted, fontSize: 9, fontWeight: '800' },
  incomingLiveTrade: { color: C.text, fontFamily: DISPLAY_FONT, fontSize: 17, fontWeight: '900' },
  incomingLiveIssue: { color: C.muted, fontSize: 10, lineHeight: 15, marginTop: 3 },
  incomingLiveFooter: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  incomingLiveEta: { flex: 1, color: C.text, fontSize: 9, fontWeight: '800' },
  incomingLiveButton: { minHeight: 34, borderRadius: 12, backgroundColor: C.lime, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 5 },
  incomingLiveButtonText: { color: C.navy, fontSize: 8, fontWeight: '900' },

  marketDataBanner: { minHeight: 34, borderRadius: 12, backgroundColor: '#F1EEE5', flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 10, marginTop: 7 },
  marketDataBannerLive: { backgroundColor: '#E8F3E8' },
  marketDataDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.green },
  marketDataBannerText: { color: C.muted, fontSize: 8.5, fontWeight: '700', flex: 1 },

  tradeEditCard: {borderRadius:20,backgroundColor:theme.colors.white,padding:16,marginBottom:18,borderWidth:1,borderColor:theme.colors.line},
  tradeEditHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  tradeEditIcon: { width: 44, height: 44, borderRadius: 15, backgroundColor: theme.colors.coralTint, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  tradeEditTitle: { color: theme.colors.ink, fontSize: 17, fontWeight: '600' },
  tradeEditSub: { color: theme.colors.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  tradeEditLabel: {color:theme.colors.ink,fontFamily:theme.font.body,fontSize:14,fontWeight:'500',marginTop:15,marginBottom:8},
  tradeEditInput: {minHeight:50,borderRadius:12,borderWidth:1,borderColor:theme.colors.line,backgroundColor:theme.colors.white,color:theme.colors.ink,paddingHorizontal:14,fontFamily:theme.font.body,fontSize:15},
  tradeEditBio: { minHeight: 118, paddingTop: 15, paddingBottom: 14, textAlignVertical: 'top' },
  tradeEditTradeRow: { paddingRight: 10, paddingVertical: 2 },
  tradeEditChip: { minHeight: 43, borderRadius: 22, backgroundColor: theme.colors.proBackground, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  tradeEditChipActive: { backgroundColor: theme.colors.darkTeal },
  tradeEditChipText: { color: theme.colors.muted, fontSize: 13, fontWeight: '600' },
  tradeEditChipTextActive: { color: theme.colors.white, fontSize: 13, fontWeight: '600' },
  tradeEditSave: { minHeight: 56, borderRadius: 28, backgroundColor: theme.colors.darkTeal, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 22 },
  tradeEditSaveText: { color: theme.colors.white, fontSize: 15, fontWeight: '600' },

  marketTradeActiveCard: { borderRadius: 28, backgroundColor: theme.colors.white, padding: 19, marginBottom: 15, ...theme.shadow },
  marketTradeOfferCard: { borderRadius: 28, backgroundColor: theme.colors.white, padding: 19, marginBottom: 15, ...theme.shadow },
  marketTradeMode: { color: theme.colors.coralText, fontSize: 12, fontWeight: '800', letterSpacing: 0.6, marginBottom: 4 },
  marketTradeTiming: { color: theme.colors.muted, fontSize: 13, fontWeight: '700', marginTop: 9 },
  marketTradePrice: { color: theme.colors.teal, fontSize: 17, fontWeight: '800' },
  marketTradeOfferIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: theme.colors.coralTint, alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  marketTradePayPill: { minWidth: 74, borderRadius: 18, backgroundColor: theme.colors.tealTint, paddingHorizontal: 10, paddingVertical: 8, alignItems: 'center' },
  marketTradePay: { color: theme.colors.teal, fontSize: 15, fontWeight: '800' },
  marketTradePaySmall: { color: theme.colors.muted, fontSize: 12, fontWeight: '500', marginTop: 2 },
  marketTradeAccept: { flex: 1, minHeight: 52, borderRadius: 26, backgroundColor: theme.colors.darkTeal, alignItems: 'center', justifyContent: 'center' },
  marketTradeAcceptText: { color: theme.colors.white, fontSize: 14, fontWeight: '800' },
  tradeEmptyCompact: { borderRadius: 28, backgroundColor: theme.colors.white, paddingVertical: 25, paddingHorizontal: 20, alignItems: 'center', marginBottom: 18, gap: 7, ...theme.shadow },

  // Premium pro UI – shared across the tradesperson tabs.
  tradeInvoiceHero: { minHeight: 126, borderRadius: 24, backgroundColor: theme.colors.darkTeal,
    padding: 18, flexDirection: 'row', alignItems: 'center', gap: 13, marginBottom: 15,
    ...theme.shadow },
  tradeInvoiceHeroIcon: { width: 49, height: 49, backgroundColor: '#31595D',
    borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  tradeInvoiceHeroEyebrow: { color: '#B5DAD2', fontSize: 10, letterSpacing: 1.15, fontWeight: '900' },
  tradeInvoiceHeroTitle: { color: theme.colors.white, fontSize: 19, lineHeight: 24, fontWeight: '900' },
  tradeInvoiceHeroSub: { color: '#D3E7E1', fontSize: 12, lineHeight: 18 },
  tradeToolsPowerRow: {flexDirection:'row',justifyContent:'space-between',gap:11,marginBottom:25},
  tradeToolsPowerCard: {width:'48%',minHeight:172,borderRadius:23,padding:17,justifyContent:'space-between'},
  tradeToolsPowerTitle: {color:'#FFFFFF',fontSize:16,fontWeight:'800',marginTop:12,lineHeight:22},
  tradeToolsPowerText: {color:'#D5E6E2',fontSize:11,lineHeight:17,marginTop:7},
  // Ordered business workspace — one destination per tool, no duplicated panels.
  tradeToolsPage:{paddingHorizontal:20,paddingTop:20,paddingBottom:120,backgroundColor:theme.colors.proBackground},
  tradeToolsHeading:{marginBottom:24},
  tradeToolsEyebrow:{fontSize:10,color:theme.colors.teal,fontFamily:theme.font.heading,letterSpacing:1.6,marginBottom:4},
  tradeToolsHeadingTitle:{fontFamily:theme.font.editorial,fontSize:39,lineHeight:46,fontWeight:'800',color:theme.colors.ink,letterSpacing:-1.1},
  tradeToolsHeadingCopy:{fontSize:13,lineHeight:19,color:theme.colors.muted,marginTop:5},
  tradeToolsSectionKicker:{fontFamily:theme.font.heading,letterSpacing:1.2,fontSize:10,color:'#617D73',marginBottom:10},
  tradeToolsFeatured:{flexDirection:'row',alignItems:'center',minHeight:105,gap:13,padding:17,
    backgroundColor:theme.colors.darkTeal,borderRadius:23,marginBottom:11},
  tradeToolsFeaturedIcon:{width:47,height:47,borderRadius:15,backgroundColor:'#36595D',alignItems:'center',justifyContent:'center'},
  tradeToolsFeaturedTitle:{color:'#FFFFFF',fontFamily:theme.font.heading,fontSize:17,letterSpacing:-0.3},
  tradeToolsFeaturedDetail:{color:'#CCDCD8',fontSize:11,lineHeight:17,marginTop:5},
  tradeToolsQuickRow:{flexDirection:'row',gap:10,marginBottom:29},
  tradeToolsQuickCard:{flex:1,minWidth:0,backgroundColor:'#FFFFFF',borderColor:'#E4EAE6',borderWidth:1,
    borderRadius:18,paddingHorizontal:11,paddingVertical:15,alignItems:'center',gap:9,
    flexDirection:'row',minHeight:83},
  tradeToolsQuickGlyph:{width:35,height:35,borderRadius:12,backgroundColor:'#EAF1EE',alignItems:'center',justifyContent:'center'},
  tradeToolsQuickTitle:{fontFamily:theme.font.heading,color:theme.colors.ink,fontSize:12,lineHeight:17},
  tradeToolsQuickDetail:{fontFamily:theme.font.body,color:theme.colors.muted,fontSize:10,marginTop:2},
  tradeToolsIndex:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:20},
  tradeToolsIndexTitle:{fontFamily:theme.font.heading,fontSize:22,color:theme.colors.ink,letterSpacing:-.5},
  tradeToolsIndexCaption:{color:theme.colors.muted,fontSize:11,lineHeight:17,marginTop:3},
  tradeToolsIndexCount:{fontFamily:theme.font.numeric,fontSize:9,color:'#5E8072',letterSpacing:.2},
  tradeToolsCategory:{marginBottom:24},
  tradeToolsCategoryHeading:{flexDirection:'row',alignItems:'center',gap:11,marginBottom:11},
  tradeToolsNumber:{width:33,height:33,backgroundColor:'#E4EEE8',borderRadius:12,alignItems:'center',justifyContent:'center'},
  tradeToolsNumberText:{fontFamily:theme.font.numeric,fontSize:12,color:theme.colors.teal},
  tradeToolsCategoryTitle:{fontFamily:theme.font.heading,fontSize:16,color:theme.colors.ink,letterSpacing:-.3},
  tradeToolsCategoryCaption:{fontFamily:theme.font.body,fontSize:10,color:theme.colors.muted,marginTop:3,lineHeight:15},
  tradeToolsCategoryCount:{color:'#71877D',fontFamily:theme.font.numeric,fontSize:11},
  tradeToolsCategoryCard:{backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#E0E8E3',borderRadius:21,
    paddingHorizontal:14,overflow:'hidden'},
  tradeToolsCategoryRow:{flexDirection:'row',alignItems:'center',gap:12,minHeight:77,paddingVertical:13},
  tradeToolsCategoryDivider:{borderTopWidth:1,borderTopColor:'#EDF1ED'},
  tradeToolsCategoryIcon:{width:41,height:41,borderRadius:13,backgroundColor:'#EBF2EF',alignItems:'center',justifyContent:'center'},
  tradeToolsCategoryRowTitle:{fontFamily:theme.font.heading,fontSize:13,color:theme.colors.ink,letterSpacing:-.15},
  tradeToolsCategoryRowDesc:{fontFamily:theme.font.body,fontSize:11,lineHeight:16,color:theme.colors.muted,marginTop:4},
  // One unified list; invoices and every other tool share the same row.
  tradeToolsUnifiedPage:{paddingHorizontal:18,paddingTop:19},
  tradeToolsOrbit:{width:132,height:115,position:'relative',alignItems:'center',justifyContent:'center'},
  tradeToolsOrbitHalo:{position:'absolute',width:108,height:100,borderRadius:54,backgroundColor:theme.colors.tealTint,opacity:.85},
  tradeToolsOrbitRing:{position:'absolute',width:111,height:66,borderRadius:56,borderWidth:1.5,borderColor:theme.colors.tealMid,opacity:.28,transform:[{rotate:'-18deg'}]},
  tradeToolsOrbitCore:{width:57,height:57,borderRadius:19,backgroundColor:theme.colors.darkTeal,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:theme.colors.tealMid,shadowColor:theme.colors.ink,shadowOpacity:.19,shadowRadius:10,shadowOffset:{width:0,height:5},elevation:4},
  tradeToolsOrbitSatellite:{position:'absolute',width:31,height:31,borderRadius:11,alignItems:'center',justifyContent:'center',backgroundColor:theme.colors.white,borderWidth:1,borderColor:theme.colors.line,shadowColor:theme.colors.ink,shadowOpacity:.08,shadowRadius:5,shadowOffset:{width:0,height:2},elevation:2},
  tradeToolsOrbitDot:{position:'absolute',width:6,height:6,borderRadius:4,backgroundColor:theme.colors.tealMid,left:63,top:54},
  tradeToolsShortcutBar:{flexDirection:'row',backgroundColor:theme.colors.white,borderRadius:21,borderWidth:1,borderColor:theme.colors.line,paddingVertical:9,paddingHorizontal:4,marginBottom:19,shadowColor:theme.colors.ink,shadowOpacity:.05,shadowRadius:9,shadowOffset:{width:0,height:3},elevation:1},
  tradeToolsShortcutButton:{flex:1,minWidth:0,minHeight:66,alignItems:'center',justifyContent:'center',paddingHorizontal:2,paddingVertical:4,gap:5},
  tradeToolsShortcutDivider:{borderLeftWidth:1,borderLeftColor:theme.colors.line},
  tradeToolsShortcutGlyph:{width:37,height:37,borderRadius:12,backgroundColor:theme.colors.tealTint,alignItems:'center',justifyContent:'center'},
  tradeToolsShortcutLabel:{fontSize:11,fontWeight:'700',color:theme.colors.ink,textAlign:'center'},
  tradeToolsIndexRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:4,marginBottom:9},
  tradeToolsSectionTitleNew:{fontFamily:theme.font.heading,fontSize:17,fontWeight:'800',color:theme.colors.ink},
  tradeToolsIndexMeta:{fontSize:11,color:theme.colors.muted,fontWeight:'500'},
  tradeToolsTileGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:10},
  tradeToolsTile:{width:'48.5%',minHeight:160,backgroundColor:theme.colors.white,borderWidth:1,borderColor:theme.colors.line,borderRadius:21,padding:13,overflow:'hidden',position:'relative'},
  tradeToolsTileBody:{flex:1,minWidth:0,justifyContent:'space-between'},
  tradeToolsTileWide:{width:'100%',minHeight:102,flexDirection:'row',alignItems:'center',gap:11},
  tradeToolsTileAccent:{position:'absolute',width:98,height:75,top:-24,left:-21,borderRadius:45,transform:[{rotate:'-22deg'}],backgroundColor:theme.colors.tealTint,opacity:.68},
  tradeToolsTileGlyph:{width:41,height:41,borderRadius:13,backgroundColor:theme.colors.tealTint,alignItems:'center',justifyContent:'center',marginBottom:8},
  tradeToolsTileTitle:{fontFamily:theme.font.heading,fontSize:15,lineHeight:19,fontWeight:'800',color:theme.colors.ink,letterSpacing:-.2},
  tradeToolsTileDetail:{fontSize:12,lineHeight:17,color:theme.colors.muted,marginTop:4},
  tradeToolsTileCount:{alignSelf:'flex-start',borderRadius:10,backgroundColor:theme.colors.tealTint,paddingHorizontal:8,paddingVertical:3,marginTop:7},
  tradeToolsTileCountText:{fontSize:10.5,fontWeight:'800',color:theme.colors.teal},
  tradeToolsTileArrow:{position:'absolute',right:10,top:13,width:28,height:28,alignItems:'center',justifyContent:'center',borderRadius:14,backgroundColor:theme.colors.soft},
  tradeToolsTileArrowWide:{width:28,height:28,alignItems:'center',justifyContent:'center',borderRadius:14,backgroundColor:theme.colors.soft},
  tradeToolsUnifiedList:{backgroundColor:theme.colors.white,borderRadius:22,
    paddingHorizontal:16,borderWidth:1,borderColor:'#E3EAE6',overflow:'hidden'},
  tradeToolsUnifiedGroupHeader:{paddingTop:17,paddingBottom:9,paddingHorizontal:2},
  tradeToolsUnifiedGroupDivider:{borderTopWidth:1,borderTopColor:'#E2EAE5',marginTop:7,paddingTop:20},
  tradeToolsUnifiedGroupTitle:{fontSize:13,color:theme.colors.teal,fontWeight:'800',letterSpacing:.2},
  tradeToolsUnifiedRow:{flexDirection:'row',alignItems:'center',gap:12,minHeight:71,paddingVertical:13},
  tradeToolsSectionTitle: { fontSize: 18, fontWeight: '800', color: theme.colors.ink, marginTop: 11, marginBottom: 14 },
  tradeToolsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12, marginBottom: 26 },
  tradeToolsQuick: { width: '48%', minHeight: 140, backgroundColor: theme.colors.white, borderRadius: 23, padding: 15, ...theme.shadow },
  tradeToolsQuickIcon: { height: 43, width: 43, borderRadius: 15, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  tradeToolsQuickName: { fontSize: 14, fontWeight: '800', color: theme.colors.ink },
  tradeToolsQuickDesc: { fontSize: 12, color: theme.colors.muted, marginTop: 5 },
  tradeToolsList: { backgroundColor: theme.colors.white, borderRadius: 24, paddingHorizontal: 17, ...theme.shadow },
  tradeToolsRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 88, paddingVertical: 15 },
  tradeToolsRowDivider: { borderTopColor: theme.colors.line, borderTopWidth: 1 },
  tradeToolsRowIcon: { width: 43, height: 43, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.tealTint },
  tradeToolsRowTitle: { fontSize: 15, fontWeight: '800', color: theme.colors.ink },
  tradeToolsRowDesc: { fontSize: 12, lineHeight: 18, color: theme.colors.muted, marginTop: 4 },
  tradeToolsFooter: { fontSize: 11, color: theme.colors.muted, lineHeight: 17, marginTop: 22, marginHorizontal: 3 },
  // Android-only polish. The original iOS reference layout stays intact.
  tradeLabelledTab:{flex:1,flexDirection:'column',gap:3,minWidth:44},
  tradeTabLabel:{fontFamily:theme.font.body,fontSize:10.5,fontWeight:'500',color:'#E3EEED',textAlign:'center'},
  tradeTabLabelActive:{fontWeight:'700',color:theme.colors.ink},
  androidTradeTabLabel:{fontFamily:'sans-serif',fontSize:10,fontWeight:'500',color:'#E3EEED',textAlign:'center',includeFontPadding:false},
  androidTradeTabLabelActive:{color:theme.colors.ink,fontWeight:'700'},
  androidTradeHeader:{backgroundColor:theme.colors.darkTeal,paddingBottom:10},
  androidHeaderSegment:{marginHorizontal:16,backgroundColor:'#21434A',borderRadius:25,padding:3,gap:3,borderBottomWidth:0},
  androidHeaderSegmentItem:{minHeight:44,borderBottomWidth:0,borderRadius:22,paddingHorizontal:6,paddingVertical:5},
  androidHeaderSegmentSelected:{backgroundColor:'white'},
  androidHomePage:{paddingTop:0,gap:0},
  androidHomeHeader:{marginHorizontal:-16,marginBottom:0,paddingHorizontal:16,paddingVertical:10,backgroundColor:theme.colors.darkTeal,gap:8},
  androidHomeAvatar:{backgroundColor:'#DDEDEB',borderColor:'#DDEDEB',width:47,height:47},
  androidHeaderSecondary:{color:'#E3EEED',fontSize:13,letterSpacing:0},
  androidHomeName:{color:'white',fontSize:23,letterSpacing:-.3},
  androidHomeBell:{backgroundColor:'transparent',width:48,height:48},
  androidHomeMapCard:{marginHorizontal:-16,borderRadius:0},
  androidHomeMapStatus:{backgroundColor:'white',width:undefined,minWidth:90,paddingVertical:5},
  androidMapLocate:{width:48,height:48,borderRadius:25},
  androidPageArrow:{width:48,height:48,borderRadius:24},
  androidRequestSheet:{borderTopLeftRadius:24,borderTopRightRadius:24,marginTop:0,paddingHorizontal:16,paddingTop:12,gap:8},
  androidJobAvailability:{minHeight:44,borderWidth:1,borderColor:'#CFDAD7',borderRadius:24,paddingHorizontal:12,backgroundColor:'white'},
  androidJobsMapSwitch:{minWidth:48,width:undefined,minHeight:44,paddingHorizontal:9,flexDirection:'row',gap:4,borderRadius:23},
  androidJobRow:{borderWidth:1,borderColor:'#E2E9E6',borderRadius:12,marginTop:5,paddingHorizontal:6,backgroundColor:'white'},
  androidMapHeader:{backgroundColor:theme.colors.darkTeal,minHeight:54,paddingHorizontal:16,paddingVertical:4},
  androidMapSegment:{marginTop:6,marginBottom:4,borderRadius:24},
  premiumTabBar: { height: 64, marginHorizontal:12,marginTop:7,marginBottom:6,borderRadius:34,backgroundColor: theme.colors.darkTeal,flexDirection:'row',padding:6,alignItems:'center',gap:2,shadowColor:theme.colors.ink,shadowOffset:{width:0,height:5},shadowOpacity:.15,shadowRadius:10,elevation:5 },
  premiumTab: { flex:1,minWidth:44,height:50,borderRadius:26,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5 },
  referenceTabActive:{backgroundColor:theme.colors.white},
  referenceTabExpanded:{flex:2.12},
  referenceTabLabel:{fontFamily:theme.font.heading,color:theme.colors.ink,fontSize:12,fontWeight:'700',flexShrink:1},
  referenceMapSegment:{flexDirection:'row',marginHorizontal:12,marginTop:0,marginBottom:0,padding:2,gap:4,borderRadius:11,backgroundColor:'#EAF0EE'},
  referenceMapSegmentItem:{flex:1,minHeight:34,paddingVertical:5,paddingHorizontal:5,borderRadius:9,alignItems:'center',justifyContent:'center'},
  referenceMapSegmentActive:{backgroundColor:theme.colors.darkTeal},
  referenceMapSegmentText:{fontSize:14,fontWeight:'700',color:theme.colors.darkTeal,textAlign:'center'},
  premiumTabIcon: { width: 43, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 19 },
  premiumTabIconActive: { backgroundColor: theme.colors.darkTeal },
  premiumTabLabel: { marginTop: 3, color: theme.colors.muted, fontSize: 10.5, fontWeight: '500' },
  premiumTabLabelActive: { color: theme.colors.ink, fontWeight: '800' },
  premiumPage: { paddingHorizontal: 24, paddingTop: 27, paddingBottom: 124, backgroundColor: theme.colors.proBackground },
  tradeHomePage: { paddingHorizontal: 22, paddingTop: 20 },
  // Compact tradesperson dashboard overrides. Existing detail screens keep their original styles.
  // Map-led Home: the main six actions fit the measured safe-area viewport.
  // Secondary controls live in a separate sheet, not additional dashboard rows.
  refinedHomePage:{paddingHorizontal:16,paddingTop:6,paddingBottom:14,flexGrow:1,gap:9,backgroundColor:theme.colors.white},
  refinedHomeShortPage:{paddingTop:5,paddingBottom:10,gap:8},
  refinedHomeHeader:{marginBottom:3,gap:10},
  referenceHomeAvatar:{width:47,height:47,borderRadius:25,borderWidth:2,borderColor:theme.colors.white,overflow:'hidden',backgroundColor:'#2C494F',shadowOpacity:0,elevation:0},
  referenceGreeting:{fontSize:12.5,fontFamily:theme.font.body,color:'#627172',marginBottom:1},
  referenceHomeName:{fontFamily:theme.font.editorial,fontSize:24,lineHeight:29,letterSpacing:-.85,fontWeight:'700',color:theme.colors.ink},
  referenceHomeBell:{width:44,height:44,borderRadius:23,backgroundColor:theme.colors.white,alignItems:'center',justifyContent:'center'},
  referenceHomeMapCard:{borderRadius:24,overflow:'hidden',backgroundColor:'#E3EDE8'},
  referenceHomeMapCanvas:{position:'relative',overflow:'hidden',backgroundColor:theme.colors.tealTint},
  referenceMapStatus:{position:'absolute',top:14,left:12,maxWidth:'76%',minHeight:33,paddingHorizontal:11,borderRadius:20,flexDirection:'row',alignItems:'center',gap:6,backgroundColor:'#243D43'},
  referenceMapStatusOnline:{backgroundColor:theme.colors.white},
  referenceMapStatusText:{color:theme.colors.white,fontSize:12,fontWeight:'600',flexShrink:1},
  homeMapControls:{position:'absolute',top:10,right:10,flexDirection:'row',alignItems:'center',gap:6},
   homeMapControl:{minWidth:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:'white',...theme.shadow},
   homeMapExplore:{flexDirection:'row',gap:6,paddingHorizontal:10,borderRadius:16},
   homeMapControlText:{fontSize:11,fontWeight:'600',color:theme.colors.ink},
   homeMapModes:{position:'absolute',top:59,left:12,borderRadius:24,padding:3,flexDirection:'row',gap:2,backgroundColor:'white',...theme.shadow},
   homeMapMode:{minHeight:36,borderRadius:20,flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:10},
   homeMapModeSelected:{backgroundColor:theme.colors.darkTeal},homeMapModeText:{fontSize:12,fontWeight:'600',color:theme.colors.ink},
   referenceMapLocate:{position:'absolute',top:11,right:12,width:44,height:44,borderRadius:23,backgroundColor:theme.colors.white,alignItems:'center',justifyContent:'center',...theme.shadow},
  referenceAvailabilityStrip:{minHeight:76,flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:15,paddingVertical:10,backgroundColor:theme.colors.darkTeal},
  referenceAvailabilityTitle:{fontSize:17,fontWeight:'800',color:theme.colors.white,letterSpacing:-.3},
  referenceAvailabilityHint:{fontSize:12,lineHeight:16,color:'#D3E3E1',marginTop:3},
  referenceAvailabilityButton:{position:'relative',bottom:undefined,left:undefined,right:undefined,minWidth:132,paddingHorizontal:15},
  referenceRequestSheet:{marginHorizontal:-16,marginTop:0,paddingHorizontal:19,paddingTop:6,paddingBottom:6,backgroundColor:'white',borderTopLeftRadius:27,borderTopRightRadius:27,gap:8},
   compactHomeRequestSheet:{paddingTop:3,paddingBottom:3,gap:5},
  referenceSheetHandle:{alignSelf:'center',width:36,height:4,borderRadius:3,backgroundColor:'#C9D2CF',marginBottom:5},
  referenceRequestsHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:7},
  referenceRequestsTitle:{fontFamily:theme.font.heading,fontWeight:'700',fontSize:20,lineHeight:26,letterSpacing:-.6,color:theme.colors.ink},
  referenceRequestsPagination:{flexDirection:'row',alignItems:'center',gap:7},
  referenceRequestsCount:{fontSize:12,fontWeight:'500',color:'#647476',paddingVertical:8},
  referencePageArrow:{height:44,width:44,borderRadius:22,borderWidth:1,borderColor:'#E6ECE9',alignItems:'center',justifyContent:'center',backgroundColor:'white'},
  referencePageArrowNext:{backgroundColor:theme.colors.darkTeal,borderColor:theme.colors.darkTeal},
  referencePageArrowDisabled:{backgroundColor:'#FAFBFA',borderColor:'#EDF0EE'},
  referenceRequestFilters:{flexDirection:'row',alignItems:'center',gap:17,paddingBottom:0,flexGrow:1,borderBottomWidth:1,borderBottomColor:'#E8EDEA'},
  referenceRequestFilter:{paddingTop:2,paddingBottom:10,borderBottomWidth:2,borderBottomColor:'transparent',justifyContent:'center',minHeight:44},
  referenceRequestFilterSelected:{borderBottomColor:'#E6633E'},
  referenceRequestFilterText:{fontSize:12.5,color:'#667674',fontWeight:'500'},
  referenceRequestFilterTextSelected:{color:theme.colors.ink,fontWeight:'700'},
  referenceHomeIntro:{alignItems:'center',marginTop:0,marginBottom:0,gap:6},
  homeIncomingCard:{backgroundColor:'#FFF7F3',borderWidth:1.5,borderColor:'#E6633E',borderRadius:21,padding:12,gap:10},
  homeIncomingTop:{flexDirection:'row',alignItems:'flex-start',gap:10},
  homeIncomingIcon:{width:42,height:42,borderRadius:14,backgroundColor:'#E6633E',alignItems:'center',justifyContent:'center',flexShrink:0},
  homeIncomingKicker:{color:'#A54028',fontSize:10,fontWeight:'900',letterSpacing:.7},
  homeIncomingTitle:{fontSize:17,lineHeight:22,fontWeight:'900',color:'#10272C',marginTop:3},
  homeIncomingMeta:{fontSize:12,lineHeight:17,color:'#52666A',flexShrink:1},
  homeIncomingCount:{backgroundColor:'#FBE2D8',borderRadius:18,paddingHorizontal:9,paddingVertical:5},
  homeIncomingCountText:{fontSize:14,fontWeight:'900',color:'#A54028'},
  homeIncomingReview:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,minHeight:43,borderRadius:22,backgroundColor:'#10272C'},
  homeIncomingReviewText:{color:'white',fontSize:14,fontWeight:'800'},
  homeIncomingRetry:{flexDirection:'row',gap:8,alignItems:'center',backgroundColor:'#FFF0EB',borderRadius:14,padding:10},
  referenceJobOffer:{minHeight:70,borderRadius:21,paddingHorizontal:12,paddingVertical:10,gap:10,marginBottom:0},
  referenceOfferGlyph:{width:44,height:44,borderRadius:14,backgroundColor:'#2C494F',alignItems:'center',justifyContent:'center'},
  referenceOfferSecondary:{backgroundColor:theme.colors.white,borderWidth:1,borderColor:theme.colors.line},
  tradeSmallTarget:{minHeight:44,minWidth:44,justifyContent:'center',alignItems:'center'},
  tradeInlineNotice:{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:'#E8F2EE',borderRadius:12,paddingHorizontal:12},
  tradeNoticeCopy:{flex:1,minWidth:0,color:theme.colors.ink,fontSize:12},
  tradeNoticeAction:{color:theme.colors.teal,fontWeight:'700',fontSize:13},
  referenceOfferTitle:{fontSize:17,fontWeight:'700',color:theme.colors.white,letterSpacing:-.3},
  referenceOfferHint:{fontSize:12,color:'#D3E3E1',marginTop:2,lineHeight:16},
  referenceOfferArrow:{width:36,height:36,borderRadius:19,backgroundColor:theme.colors.coralDark,alignItems:'center',justifyContent:'center'},
  referenceHomeQuickGrid:{flexDirection:'row',flexWrap:'wrap',gap:9},
  referenceHomeQuickTile:{flexGrow:1,flexBasis:'46%',minWidth:0,minHeight:68,paddingHorizontal:9,paddingVertical:8,borderRadius:16,backgroundColor:theme.colors.white,borderWidth:1,borderColor:theme.colors.line,flexDirection:'row',alignItems:'center',justifyContent:'flex-start',gap:7},
  referenceQuickGlyph:{width:42,height:42,borderRadius:13,backgroundColor:theme.colors.tealTint,alignItems:'center',justifyContent:'center'},
  referenceQuickLabel:{flex:1,minWidth:0,fontFamily:theme.font.body,fontSize:12,lineHeight:16,fontWeight:'600',color:theme.colors.ink},
  referenceActiveJobs:{minHeight:57,borderRadius:21,backgroundColor:theme.colors.tealTint,padding:8,flexDirection:'row',alignItems:'center',gap:11},
  referenceActiveGlyph:{width:40,height:40,borderRadius:13,backgroundColor:theme.colors.white,alignItems:'center',justifyContent:'center'},
  referenceActiveTitle:{flex:1,minWidth:0,fontSize:16,fontWeight:'600',color:theme.colors.ink},
  referenceActiveCount:{paddingHorizontal:12,paddingVertical:7,borderRadius:20,backgroundColor:theme.colors.white},
  referenceActiveCountText:{fontSize:12,color:theme.colors.ink,fontWeight:'600'},
  refinedHomeMap:{borderRadius:26,marginBottom:0},
  refinedHomeMapStatus:{top:12,left:12,right:68,minHeight:40,paddingHorizontal:11},
  refinedHomeMapLocate:{top:12,right:12},
  refinedHomeAvailability:{height:50,bottom:14,left:14,right:14},
  refinedHomeIntro:{marginTop:0,marginBottom:0,alignItems:'center',gap:5},
  refinedHomeMoreButton:{minHeight:44,minWidth:44,flexDirection:'row',alignItems:'center',justifyContent:'flex-end',gap:2,paddingLeft:4},
  refinedHomeMoreText:{fontSize:12,fontWeight:'700',color:theme.colors.teal},
  refinedHomeMain:{minHeight:74,paddingHorizontal:13,paddingVertical:10,gap:11,marginBottom:10,borderRadius:21},
  refinedHomeMainIcon:{width:44,height:44,borderRadius:14},
  refinedHomeChoices:{gap:9,marginBottom:0},
  refinedHomeChoice:{minHeight:85,paddingHorizontal:9,paddingVertical:10,gap:5,flexDirection:'row',alignItems:'center',justifyContent:'flex-start',borderRadius:20},
  refinedHomeChoiceShort:{minHeight:74,paddingVertical:7},
  refinedHomeShortcuts:{gap:8,marginTop:0,marginBottom:0},
  refinedHomeShortcut:{minHeight:107,padding:10,borderRadius:20},
  refinedHomeShortcutShort:{minHeight:94,padding:8},
  refinedHomeShortcutBody:{flex:1,minWidth:0,justifyContent:'center'},
  compactHomePage:{paddingHorizontal:16,paddingTop:12,paddingBottom:12},
  compactHomeMap:{height:184,marginBottom:9,borderRadius:25},
  compactMapStatus:{top:10,left:10,right:65,minHeight:44,paddingHorizontal:10},
  compactMapLocate:{top:10,right:10},
  compactAvailabilityButton:{height:46,bottom:12,left:12,right:12},
  compactDiscoverMain:{minHeight:62,paddingHorizontal:12,paddingVertical:9,gap:9,marginBottom:7,borderRadius:18},
  compactDiscoverChoices:{gap:8,marginBottom:8},
  compactDiscoverChoice:{minHeight:76,paddingHorizontal:9,paddingVertical:10,gap:7,flexDirection:'row',alignItems:'center',justifyContent:'flex-start',borderRadius:17},
  compactGridHome:{minHeight:57,marginTop:0,marginBottom:7,paddingVertical:8,borderRadius:17},
  compactUrgentRow:{flexDirection:'row',alignItems:'center',backgroundColor:theme.colors.white,borderRadius:16,marginBottom:8},
  compactUrgentLink:{flex:1,minHeight:53,flexDirection:'row',alignItems:'center',paddingHorizontal:9,paddingVertical:6,gap:8},
  compactRefreshButton:{width:44,height:44,alignItems:'center',justifyContent:'center',borderLeftWidth:1,borderLeftColor:theme.colors.line},
  compactUtilityIcon:{width:34,height:34,borderRadius:11,backgroundColor:theme.colors.tealTint,alignItems:'center',justifyContent:'center'},
  compactUtilityTitle:{color:theme.colors.ink,fontSize:14,fontWeight:'800'},
  compactUtilitySub:{color:theme.colors.muted,fontSize:11,lineHeight:15,marginTop:2},
  compactUtilityRow:{backgroundColor:theme.colors.white,borderRadius:15,flexDirection:'row',alignItems:'center',paddingHorizontal:10,paddingVertical:7,minHeight:51,gap:9,marginBottom:7},
  compactHomeShortcuts:{gap:7,marginTop:0,marginBottom:8},
  compactHomeShortcut:{minHeight:72,padding:8,borderRadius:15},
  // Original card hierarchy with responsive spacing and natural text sizing.
  restoredToolsPage:{paddingHorizontal:18,paddingTop:16,paddingBottom:14,flexGrow:1},
  restoredToolsFill:{justifyContent:'flex-start',paddingTop:24},
  restoredOrbitFrame:{width:116,height:101,position:'relative',flexShrink:0},
  restoredOrbitInner:{position:'absolute',left:-8,top:-7,transform:[{scale:.88}]},
  restoredToolShortcuts:{marginBottom:15,paddingVertical:6},
  restoredToolShortcut:{minHeight:65,gap:5,paddingVertical:3},
  restoredToolTile:{padding:11},
  restoredToolGlyph:{width:35,height:35,borderRadius:11,marginBottom:6},
  restoredToolDetail:{fontSize:12,lineHeight:15,color:theme.colors.muted,marginTop:3},
  restoredToolCount:{alignSelf:'flex-start',borderRadius:10,backgroundColor:theme.colors.tealTint,paddingHorizontal:8,paddingVertical:2,marginTop:5},
  restoredToolItem:{minHeight:68,paddingVertical:11},
  restoredJobsPage:{paddingHorizontal:18,paddingTop:14,paddingBottom:10,flexGrow:1},
  restoredJobOverview:{minHeight:80,paddingVertical:11,marginBottom:9,borderRadius:21},
  restoredJobOpportunity:{minHeight:60,backgroundColor:theme.colors.darkTeal,borderRadius:18,paddingHorizontal:13,paddingVertical:10,flexDirection:'row',alignItems:'center',gap:10,marginBottom:9},
  restoredJobSegment:{marginBottom:8},
  restoredJobAvailability:{minHeight:64,paddingVertical:10,borderRadius:18},
  restoredJobContent:{flexGrow:1,justifyContent:'center',paddingVertical:2},
  restoredJobPreview:{padding:13,gap:10,borderRadius:20},
  restoredJobUtilities:{marginTop:6,marginBottom:0,gap:9},
  restoredJobUtility:{minHeight:54,paddingHorizontal:10,paddingVertical:9,borderRadius:16},
  compactToolsPage:{paddingHorizontal:16,paddingTop:12,paddingBottom:12},
  compactToolsTitle:{fontSize:29,lineHeight:35},
  compactOrbitFrame:{width:92,height:80,position:'relative',flexShrink:0},
  compactOrbitInner:{position:'absolute',left:-20,top:-17,transform:[{scale:.69}]},
  compactToolShortcuts:{marginBottom:11,paddingVertical:5},
  compactToolShortcut:{minHeight:57,gap:4,paddingVertical:3},
  compactToolCategories:{backgroundColor:theme.colors.white,borderWidth:1,borderColor:theme.colors.line,borderRadius:19,paddingHorizontal:11,overflow:'hidden'},
  compactToolCategory:{minHeight:63,paddingVertical:8,flexDirection:'row',alignItems:'center',gap:9},
  compactToolCategoryGlyph:{width:38,height:38,borderRadius:12,backgroundColor:theme.colors.tealTint,alignItems:'center',justifyContent:'center'},
  compactToolDetail:{fontSize:11,lineHeight:15,color:theme.colors.muted,marginTop:2},
  compactToolCount:{fontSize:12,fontWeight:'800',color:theme.colors.teal,backgroundColor:theme.colors.tealTint,borderRadius:10,minWidth:25,paddingHorizontal:6,paddingVertical:4,textAlign:'center'},
  compactToolItem:{minHeight:59,paddingVertical:9},
  compactJobsPage:{paddingHorizontal:16,paddingTop:12,paddingBottom:12},
  compactJobOverview:{minHeight:62,paddingVertical:8,marginBottom:8,borderRadius:18},
  compactJobOpportunity:{minHeight:51,backgroundColor:theme.colors.darkTeal,borderRadius:15,paddingHorizontal:11,paddingVertical:7,flexDirection:'row',alignItems:'center',gap:8,marginBottom:8},
  compactJobSegment:{height:48,marginBottom:8,borderRadius:16},
  compactJobAvailability:{minHeight:53,paddingVertical:6,borderRadius:15},
  compactJobUtilities:{flexDirection:'row',gap:7,marginBottom:8},
  compactJobUtility:{flex:1,minWidth:0,minHeight:44,paddingHorizontal:8,paddingVertical:6,backgroundColor:theme.colors.white,borderRadius:13,flexDirection:'row',alignItems:'center',gap:5},
  compactJobUtilityText:{flex:1,minWidth:0,fontSize:12,fontWeight:'700',color:theme.colors.ink},
  dashboardPager:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:7},
  dashboardPageButton:{width:44,height:44,borderRadius:13,alignItems:'center',justifyContent:'center',backgroundColor:theme.colors.tealTint},
  dashboardPageText:{color:theme.colors.muted,fontSize:12,fontWeight:'700'},
  dashboardJobPreview:{backgroundColor:theme.colors.white,borderRadius:17,padding:9,gap:7,marginBottom:8},
  dashboardJobSummary:{flexDirection:'row',alignItems:'center',gap:8,minHeight:49},
  dashboardJobAction:{minHeight:44,borderRadius:12,backgroundColor:theme.colors.darkTeal,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},
  dashboardJobEmpty:{minHeight:79,backgroundColor:theme.colors.white,borderRadius:15,alignItems:'center',justifyContent:'center',padding:8,gap:4,marginBottom:8},
  dashboardDetail:{flex:1,backgroundColor:theme.colors.proBackground},
  dashboardDetailHeader:{minHeight:55,paddingHorizontal:16,flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:theme.colors.white},

  premiumTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  premiumEyebrow: { color: theme.colors.muted, fontSize: 16, fontWeight: '500' },
  premiumPageTitle: {fontFamily:theme.font.editorial,  color: theme.colors.ink, fontSize: 34, lineHeight: 40, letterSpacing: -1.3, fontWeight: '800' },
  premiumHeaderAvatar: { width: 54, height: 54, backgroundColor: theme.colors.darkTeal, borderRadius: 27, alignItems: 'center', justifyContent: 'center', shadowColor: theme.colors.ink, shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.16, shadowRadius: 9, elevation: 4 },
  premiumHeaderAvatarImage: { height: 54, width: 54, borderRadius: 27 },
  premiumHeaderAvatarText: { fontSize: 24, color: theme.colors.white, fontWeight: '800' },
  premiumHomeMap: { height: 246, borderRadius: 28, overflow: 'hidden', position: 'relative', backgroundColor: theme.colors.darkTeal, marginBottom: 11, ...theme.shadow },
  premiumMapPreview: { ...StyleSheet.absoluteFill },
  premiumMapOpen: { ...StyleSheet.absoluteFill },
  premiumMapStatus: { position: 'absolute', top: 18, left: 18, right: 76, minHeight: 43, paddingHorizontal: 14, borderRadius: 23, backgroundColor: '#334A4E', alignItems: 'center', flexDirection: 'row', gap: 8, borderWidth: 1, borderColor: '#51696D' },
  premiumOnlineDot: { width: 10, height: 10, borderRadius: 5 },
  premiumMapStatusText: { color: theme.colors.white, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  premiumMapLocate: { position: 'absolute', right: 16, top: 18, width: 44, height: 44, borderRadius: 23, backgroundColor: '#3C575B', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#658083' },
  premiumAvailabilityButton: { position: 'absolute', bottom: 19, left: 18, right: 18, height: 56, backgroundColor: theme.colors.white, borderRadius: 28, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 12 },
  premiumAvailabilityText: { fontSize: 17, fontWeight: '800', color: theme.colors.ink },
  premiumProgress: { minHeight: 78, backgroundColor: theme.colors.white, borderRadius: 26, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 30, ...theme.shadow },
  premiumProgressCircle: { width: 47, height: 47, borderRadius: 24, backgroundColor: theme.colors.tealTint, borderWidth: 4, borderColor: theme.colors.tealMid, alignItems: 'center', justifyContent: 'center' },
  premiumProgressPercent: { color: theme.colors.ink, fontSize: 13, fontWeight: '800' },
  premiumProgressTitle: { fontSize: 15, fontWeight: '800', color: theme.colors.ink },
  premiumProgressSub: { fontSize: 13, color: theme.colors.muted, marginTop: 3 },
  premiumSmallButton: { minHeight: 40, borderRadius: 22, paddingHorizontal: 17, backgroundColor: theme.colors.darkTeal, justifyContent: 'center' },
  premiumSmallButtonText: { fontSize: 13, fontWeight: '800', color: theme.colors.white },
  premiumSectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2, marginBottom: 18 },
  premiumSectionTitle: { color: theme.colors.ink, fontSize: 20, fontWeight: '800', letterSpacing: -0.55, flexShrink: 1 },
  premiumRefresh: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 6 },
  premiumRefreshText: { color: theme.colors.teal, fontSize: 13, fontWeight: '700' },
  premiumOfferCard: { backgroundColor: theme.colors.white, borderRadius: 28, padding: 18, marginBottom: 12, ...theme.shadow },
  premiumOfferHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  premiumUrgentTag: { backgroundColor: theme.colors.coralTint, borderRadius: 15, paddingHorizontal: 12, paddingVertical: 7 },
  premiumUrgentText: { color: theme.colors.coralText, fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  premiumOfferDistance: { color: theme.colors.muted, fontSize: 12 },
  premiumOfferTitle: { color: theme.colors.ink, fontSize: 19, fontWeight: '800', marginTop: 12 },
  premiumOfferMeta: { fontSize: 13, color: theme.colors.muted, marginTop: 6 },
  premiumPrimaryButton: { marginTop: 13, backgroundColor: theme.colors.darkTeal, minHeight: 48, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  premiumPrimaryText: { color: theme.colors.white, fontSize: 15, fontWeight: '800' },
  premiumEmptyCard: { minHeight: 164, borderRadius: 29, backgroundColor: theme.colors.white, alignItems: 'center', justifyContent: 'center', paddingVertical: 20, paddingHorizontal: 22, marginBottom: 24, ...theme.shadow },
  premiumEmptyIcon: { height: 45, width: 45, borderRadius: 15, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  premiumEmptyTitle: { color: theme.colors.ink, fontSize: 18, fontWeight: '800' },
  premiumEmptyText: { color: theme.colors.muted, fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 6 },
  tradeHomeSectionHint: { color: theme.colors.muted, fontSize: 12, lineHeight: 19, marginTop: -9, marginBottom: 15 },
  tradeDiscoverIntro: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 8, marginBottom: 10 },
  tradeDiscoverTitle: { color: theme.colors.ink, fontSize: 23, fontWeight: '800', letterSpacing: -0.7 },
  tradeDiscoverSubtitle: { color: theme.colors.muted, fontSize: 13, lineHeight: 20, marginTop: 4 },
  tradeDiscoverMain: { minHeight: 91, borderRadius: 23, backgroundColor: theme.colors.darkTeal, flexDirection: 'row',
    alignItems: 'center', gap: 13, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 12, ...theme.shadow },
  tradeDiscoverMainIcon: { width: 47, height: 47, borderRadius: 16, backgroundColor: '#31595D',
    justifyContent: 'center', alignItems: 'center' },
  tradeDiscoverEyebrow: { color: '#ACD1CD', fontSize: 10, fontWeight: '800', letterSpacing: 1.1 },
  tradeDiscoverMainTitle: { color: theme.colors.white, fontSize: 18, fontWeight: '800', marginTop: 3 },
  tradeDiscoverMainSub: { color: '#D3E3E1', fontSize: 12, marginTop: 4, lineHeight: 17 },
  // Two full-height tiles make a complete first-screen action group, rather
  // than a truncated next card peeking above the fixed bottom navigation.
  tradeDiscoverChoices: { flexDirection: 'row', gap: 12, marginBottom: 29 },
  tradeDiscoverChoice: { flex: 1, minWidth: 0, minHeight: 139, backgroundColor: theme.colors.white,
    borderRadius: 23, paddingHorizontal: 14, paddingVertical: 15,
    flexDirection: 'column', alignItems: 'flex-start', justifyContent:'space-between', gap: 10, ...theme.shadow },
  tradeDiscoverChoiceIcon: { width: 43, height: 43, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center' },
  tradeDiscoverChoiceTitle: { color: theme.colors.ink, fontSize: 15, fontWeight: '900', lineHeight: 20, flexShrink: 1 },
  tradeDiscoverChoiceSub: { color: theme.colors.muted, fontSize: 12, lineHeight: 17, marginTop: 3 },
  tradeDiscoverChoiceFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  tradeDiscoverChoiceLink: { color: theme.colors.teal, fontSize: 11, fontWeight: '800' },
  tradeDiscoverEmptyAction: { marginTop: 15, minHeight: 37, flexDirection: 'row', alignItems: 'center', gap: 5,
    borderRadius: 19, paddingHorizontal: 13, backgroundColor: theme.colors.tealTint },
  tradeDiscoverEmptyActionText: { color: theme.colors.teal, fontSize: 12, fontWeight: '800' },
  premiumShortcuts: { flexDirection: 'row', gap: 14, marginTop: 2, marginBottom: 26 },
  premiumShortcut: { flex: 1, minHeight: 113, padding: 10, borderRadius: 22, backgroundColor: theme.colors.white, ...theme.shadow },
  premiumShortcutIcon: { width: 40, height: 40, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  premiumShortcutTitle: { color: theme.colors.ink, fontSize: 14, fontWeight: '800' },
  premiumShortcutSub: { color: theme.colors.muted, fontSize: 12, marginTop: 2 },

  premiumScreenHeading: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 22 },
  premiumScreenSub: { fontSize: 14, color: theme.colors.muted, lineHeight: 21, marginTop: 4 },
  premiumHeaderRefresh: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.white, ...theme.shadow },
  tradeHowToggle: { minHeight: 62, backgroundColor: theme.colors.white, borderRadius: 21,
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 9, ...theme.shadow },
  tradeHowToggleTitle: { color: theme.colors.ink, fontSize: 14, fontWeight: '800' },
  tradeHowToggleSub: { color: theme.colors.muted, fontSize: 12, marginTop: 3 },
  tradeHowPanel: { backgroundColor: theme.colors.white, borderRadius: 22,
    paddingHorizontal: 16, paddingVertical: 12, marginBottom: 17, ...theme.shadow },
  tradeHowStep: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 10 },
  tradeHowNumber: { width: 27, height: 27, borderRadius: 14, backgroundColor: theme.colors.tealTint,
    alignItems: 'center', justifyContent: 'center' },
  tradeHowNumberText: { color: theme.colors.teal, fontSize: 12, fontWeight: '800' },
  tradeHowStepTitle: { color: theme.colors.ink, fontSize: 13, fontWeight: '800' },
  tradeHowStepDetail: { color: theme.colors.muted, fontSize: 12, marginTop: 4, lineHeight: 18 },
  tradeHowExtra: { color: theme.colors.teal, fontSize: 12, lineHeight: 19, marginTop: 6, paddingTop: 12,
    borderTopColor: theme.colors.line, borderTopWidth: 1 },
  tradeOfflineBanner: { flexDirection: 'row', alignItems: 'center', gap: 11, borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 10, minHeight: 64, backgroundColor: '#FFF2E9', borderWidth: 1, borderColor: '#F0DED2' },
  tradeOfflineDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#CF845A' },
  tradeOfflineTitle: { color: theme.colors.ink, fontSize: 13, fontWeight: '800' },
  tradeOfflineSub: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, marginTop: 4 },
  tradeOfferFilterRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  tradeOfferFilter: { flex: 1, minHeight: 42, borderRadius: 15, backgroundColor: theme.colors.white,
    alignItems: 'center', justifyContent: 'center', borderColor: theme.colors.line, borderWidth: 1 },
  tradeOfferFilterActive: { backgroundColor: theme.colors.tealTint, borderColor: theme.colors.teal },
  tradeOfferFilterText: { color: theme.colors.muted, fontWeight: '800', fontSize: 12 },
  tradeOfferFilterTextActive: { color: theme.colors.teal },
  tradeOfferExplanation: { color: theme.colors.muted, fontSize: 12, lineHeight: 19, marginBottom: 14, marginTop: 1 },
  tradeModeOptions: { paddingVertical: 3, paddingRight: 9, gap: 9 },
  tradeModeChip: { minHeight: 42, borderRadius: 21, paddingHorizontal: 15, alignItems: 'center',
    justifyContent: 'center', backgroundColor: theme.colors.white, borderWidth: 1, borderColor: theme.colors.line },
  tradeModeChipActive: { backgroundColor: theme.colors.darkTeal, borderColor: theme.colors.darkTeal },
  tradeModeChipLabel: { fontSize: 12, fontWeight: '800', color: theme.colors.muted },
  tradeModeChipLabelActive: { color: theme.colors.white },
  tradeModeExplanation: { color: theme.colors.muted, fontSize: 12, lineHeight: 19, marginTop: 9, marginBottom: 12 },
  tradeOtherOfferLink: { minHeight: 48, borderRadius: 24, backgroundColor: theme.colors.tealTint,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 13, gap: 9, marginTop: 12 },
  tradeOtherOfferLinkText: { color: theme.colors.teal, fontSize: 12, fontWeight: '800' },
  tradeJobsDashboardPage:{paddingHorizontal:18,paddingTop:20,paddingBottom:18},
  premiumJobOverview: {minHeight:91,backgroundColor:theme.colors.darkTeal,borderRadius:23,paddingHorizontal:13,paddingVertical:14,flexDirection:'row',alignItems:'center',gap:11,marginBottom:13,overflow:'hidden'},
  tradeJobsMetricAccent:{position:'absolute',width:132,height:61,borderRadius:34,right:-37,bottom:-27,backgroundColor:theme.colors.tealMid,opacity:.64,transform:[{rotate:'-25deg'}]},
  premiumJobMetric:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:8},
  tradeJobsMetricIcon:{width:34,height:34,borderRadius:11,backgroundColor:theme.colors.teal,alignItems:'center',justifyContent:'center'},
  premiumJobMetricNumber:{fontFamily:theme.font.numeric,color:theme.colors.white,fontSize:29,fontWeight:'800',letterSpacing:-.7,lineHeight:33},
  premiumJobMetricLabel:{color:'#C0D1D2',fontSize:12,lineHeight:16,marginTop:1},
  premiumJobDivider:{width:1,height:44,backgroundColor:'#355258'},
  tradeJobsOnlineBanner:{backgroundColor:'#EAF4ED',borderColor:'#B8DAC8'},
  tradeJobsSwitchTrack:{width:49,height:29,borderRadius:16,backgroundColor:'#C6CECC',padding:3,justifyContent:'center',alignItems:'flex-start'},
  tradeJobsSwitchTrackOn:{backgroundColor:theme.colors.teal,alignItems:'flex-end'},
  tradeJobsSwitchThumb:{width:23,height:23,borderRadius:12,backgroundColor:theme.colors.white,shadowColor:theme.colors.ink,shadowOpacity:.16,shadowRadius:2,shadowOffset:{width:0,height:1},elevation:1},
  tradeJobsCheckingAvailability:{flexDirection:'row',alignItems:'center',gap:10,minHeight:52,paddingHorizontal:12},
  tradeJobsUtilityIcon:{width:35,height:35,borderRadius:12,backgroundColor:theme.colors.tealTint,alignItems:'center',justifyContent:'center'},
  tradeJobsAssurance:{minHeight:60,flexDirection:'row',alignItems:'center',gap:10,backgroundColor:'#EAF4ED',borderWidth:1,borderColor:'#B8DAC8',borderRadius:17,paddingHorizontal:12,paddingVertical:9,marginBottom:9},
  tradeJobsEmpty:{alignItems:'center',paddingHorizontal:16,paddingTop:8,paddingBottom:10},
  tradeJobsEmptyArt:{width:146,height:95,alignItems:'center',justifyContent:'center'},
  tradeJobsEmptyShadow:{position:'absolute',bottom:6,width:112,height:13,borderRadius:56,backgroundColor:theme.colors.tealTint},
  tradeJobsEmptyBag:{width:88,height:82,alignItems:'center',justifyContent:'center'},
  tradeJobsEmptyRays:{position:'absolute',right:-8,top:0,width:25,height:26},
  tradeJobsEmptyRay:{position:'absolute',width:3.5,height:9,borderRadius:2,backgroundColor:theme.colors.coral},
  tradeJobsEmptyTitle:{fontFamily:theme.font.heading,fontSize:23,fontWeight:'800',color:theme.colors.ink,textAlign:'center',marginTop:4,letterSpacing:-.4},
  tradeJobsEmptyCopy:{fontSize:14,lineHeight:20,color:theme.colors.muted,textAlign:'center',marginTop:6,maxWidth:320},
  premiumOverviewNote: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 12 },
  premiumOverviewNoteText: { color: '#B4C5C5', fontSize: 12 },
  premiumSegment: { height: 54, borderRadius: 19, backgroundColor: '#E6ECEA', padding: 4, flexDirection: 'row', marginBottom: 14 },
  premiumSegmentTab: { flex: 1, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  premiumSegmentActive: { backgroundColor: theme.colors.white, ...theme.shadow },
  premiumSegmentText: { color: theme.colors.muted, fontSize: 15, fontWeight: '700' },
  premiumSegmentTextActive: { color: theme.colors.ink, fontWeight: '800' },
  premiumInboxCard: { borderRadius: 30, backgroundColor: theme.colors.white, overflow: 'hidden', ...theme.shadow },
  premiumMessageRow: { minHeight: 89, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 16, paddingVertical: 14 },
  premiumMessageDivider: { borderTopWidth: 1, borderTopColor: theme.colors.line },
  premiumMessageAvatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center' },
  premiumMessageInitials: { color: theme.colors.teal, fontSize: 19, fontWeight: '800' },
  premiumMessageTitleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10, justifyContent: 'space-between' },
  premiumMessageName: { color: theme.colors.ink, fontSize: 16, fontWeight: '800', flexShrink: 1 },
  premiumMessageTime: { color: theme.colors.muted, fontSize: 12 },
  premiumMessagePreview: { color: theme.colors.muted, fontSize: 14, lineHeight: 19, marginTop: 5 },
  premiumMessageEmpty: { paddingTop: 95, alignItems: 'center', paddingHorizontal: 24 },
  premiumMessageEmptyIcon: { width: 142, height: 142, borderRadius: 71, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  premiumMessageEmptyTitle: { fontSize: 24, fontWeight: '800', color: theme.colors.ink, letterSpacing: -0.5 },
  premiumMessageEmptySub: { color: theme.colors.muted, fontSize: 16, lineHeight: 24, marginTop: 12, textAlign: 'center', maxWidth: 300 },
  premiumMessageOnline: { marginTop: 28, minHeight: 56, backgroundColor: theme.colors.darkTeal, borderRadius: 30, paddingHorizontal: 31, flexDirection: 'row', alignItems: 'center', gap: 12, ...theme.shadow },
  premiumMessageOnlineText: { color: theme.colors.white, fontSize: 16, fontWeight: '800' },

  premiumPreviewButton: { minHeight: 44, paddingHorizontal: 15, borderRadius: 24, backgroundColor: theme.colors.white, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, ...theme.shadow },
  premiumPreviewText: { fontSize: 13, fontWeight: '800', color: theme.colors.ink },
  premiumProfileHero: { borderRadius: 28, backgroundColor: theme.colors.darkTeal, padding: 20, minHeight: 147, marginBottom: 14, overflow: 'hidden', ...theme.shadow },
  premiumProfileHeroTop: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  premiumProfileAvatar: { width: 74, height: 74, borderRadius: 22, backgroundColor: theme.colors.coral, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  premiumProfileAvatarLetter: { color: theme.colors.white, fontSize: 30, fontWeight: '800' },
  premiumProfileHeroName: { color: theme.colors.white, fontSize: 23, fontWeight: '800' },
  premiumProfileHeroTrade: { color: '#D1E2E1', fontSize: 14, marginTop: 4 },
  premiumProfileHeroNote: { marginTop: 8, color: '#A7C5C4', fontSize: 12 },
  premiumProfileChecklist: { borderRadius: 30, backgroundColor: theme.colors.white, padding: 18, marginBottom: 22, ...theme.shadow },
  tradeViewSwitchCard: {minHeight:66,borderRadius:22,backgroundColor:'#FFFFFF',marginBottom:16,
    paddingHorizontal:16,paddingVertical:12,flexDirection:'row',alignItems:'center',gap:12,...theme.shadow},
  tradeViewSwitchIcon: {width:42,height:42,borderRadius:14,backgroundColor:theme.colors.tealTint,
    justifyContent:'center',alignItems:'center'},
  tradeViewSwitchTitle: {fontSize:15,fontWeight:'900',color:theme.colors.ink},
  tradeViewSwitchSub: {fontSize:11,color:theme.colors.muted,marginTop:4},
  tradeSetupSummary: {backgroundColor:theme.colors.darkTeal,padding:20,borderRadius:26,marginBottom:20,gap:8},
  tradeSetupEyebrow: {fontSize:11,color:'#BDE0D9',letterSpacing:1.1,fontWeight:'600'},
  tradeSetupNumber: {fontSize:28,fontWeight:'600',color:'#FFFFFF'},
  tradeSetupDetail: {fontSize:13,lineHeight:20,color:'#D2E8E4'},
  tradeSetupSectionHeading: {color:theme.colors.ink,fontSize:19,fontWeight:'600',marginBottom:13},
  tradeSetupStep: {backgroundColor:'#FFFFFF',borderRadius:19,padding:15,marginBottom:10,
    flexDirection:'row',alignItems:'center',gap:11,...theme.shadow},
  tradeSetupStepIcon: {width:43,height:43,borderRadius:15,backgroundColor:'#FFF0E8',
    alignItems:'center',justifyContent:'center'},
  tradeSetupStepDone: {backgroundColor:theme.colors.tealTint},
  tradeSetupIndex: {fontWeight:'600',fontSize:15,color:theme.colors.coralDark},
  tradeSetupStepName: {fontSize:15,fontWeight:'600',color:theme.colors.ink},
  tradeSetupStepHint: {fontSize:12,lineHeight:18,color:theme.colors.muted},
  tradeSetupStepStatus: {fontSize:11,fontWeight:'600',color:theme.colors.coralDark},
  tradePublicPreviewHeader: {backgroundColor:theme.colors.darkTeal,borderRadius:28,padding:19,
    marginBottom:14,...theme.shadow},
  tradePublicPreviewEyebrow: {color:'#B6D6D0',fontSize:11,fontWeight:'600',letterSpacing:1.1,marginBottom:15},
  tradePublicPreviewPerson: {flexDirection:'row',alignItems:'center',gap:14},
  tradePublicPreviewAvatar: {width:86,height:86,borderRadius:43},
  tradePublicPreviewName: {fontFamily:theme.font.heading, color:'#FFFFFF',fontSize:24,fontWeight:'600'},
  tradePublicPreviewTrade: {color:'#D1E6E2',fontSize:14,fontWeight:'600'},
  tradePublicPreviewBadge: {flexDirection:'row',alignItems:'center',gap:5,alignSelf:'flex-start',padding:6,
    backgroundColor:'#315052',borderRadius:13,maxWidth:'100%'},
  tradePublicPreviewCard: {backgroundColor:'#FFFFFF',borderRadius:23,padding:18,marginBottom:13,gap:12,...theme.shadow},
  tradePublicPreviewCardTitle: {flexDirection:'row',alignItems:'center',gap:10},
  tradePublicPreviewSectionTitle: {fontSize:17,fontWeight:'600',color:theme.colors.ink},
  tradePublicPreviewBody: {fontSize:13,lineHeight:21,color:theme.colors.muted},
  tradePublicPreviewDetailRow: {flexDirection:'row',justifyContent:'space-between',
    alignItems:'flex-start',gap:10,paddingVertical:10,borderBottomWidth:1,borderColor:theme.colors.line},
  tradePublicPreviewLabel: {fontSize:12,color:theme.colors.muted,flexShrink:1},
  tradePublicPreviewValue: {fontSize:12,fontWeight:'600',color:theme.colors.ink,
    flex:1,textAlign:'right'},
  tradePublicPreviewMockAction: {minHeight:52,borderRadius:25,backgroundColor:theme.colors.darkTeal,
    flexDirection:'row',gap:10,alignItems:'center',justifyContent:'center',opacity:.82},
  tradePublicPreviewDisclaimer: {fontSize:11,lineHeight:18,color:theme.colors.muted},
  tradePublicPreviewEdit: {paddingVertical:8,flexDirection:'row',alignItems:'center',gap:7,alignSelf:'flex-start'},
  premiumProfileProgressRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 15 },
  premiumProfileCheckRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 17, borderTopWidth: 1, borderTopColor: theme.colors.line },
  premiumChecklistIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center' },
  premiumChecklistTitle: { fontSize: 14, fontWeight: '600', color: theme.colors.ink },
  premiumChecklistSubtitle: { fontSize: 12, lineHeight: 18, color: theme.colors.muted, marginTop: 3 },
  premiumProfileEditHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  premiumBackButton: { backgroundColor: theme.colors.white, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', ...theme.shadow },
  premiumProfileEditTitle: { fontSize: 16, fontWeight: '600', color: theme.colors.ink },
  premiumProfileSaveTop: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  premiumProfileSaveTopText: { fontSize: 15, fontWeight: '600', color: theme.colors.teal },
  premiumProfileEditHint: { color: theme.colors.muted, fontSize: 14, lineHeight: 21, marginBottom: 18 },
  premiumPhotoCard: { borderRadius: 26, backgroundColor: theme.colors.white, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 14, ...theme.shadow },
  premiumPhotoFootnote: { color: theme.colors.teal, fontSize: 12, marginTop: 10 },
  premiumAccountCard: { borderRadius: 28, backgroundColor: theme.colors.white, paddingHorizontal: 17, paddingVertical: 5, marginTop: 10, marginBottom: 20, ...theme.shadow },
  premiumAccountRow: { minHeight: 65, flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 11, borderBottomWidth: 1, borderColor: theme.colors.line },
  premiumComingSoon: { color: theme.colors.muted, fontSize: 12, fontWeight: '600' },

  // Customer redesign - warm cream palette and compact premium navigation.
  customerNav: { height: 78, flexDirection: 'row', backgroundColor: theme.colors.customerTabBar, borderTopWidth: 1, borderTopColor: '#E9E4DA', paddingHorizontal: 3, paddingTop: 5, paddingBottom: 5 },
  customerNavItem: { flex: 1, minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  customerNavIcon: { width: 42, height: 35, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  customerNavIconActive: { backgroundColor: theme.colors.darkTeal },
  customerNavText: { fontSize: 10, fontWeight: '600', color: theme.colors.muted, marginTop: 3 },
  customerNavTextActive: { fontWeight: '800', color: theme.colors.ink },
  customerHome: { flex: 1, backgroundColor: theme.colors.customerBackground },
  mapHomeContent: {paddingHorizontal:CV.space.section,paddingTop:CV.space.small,paddingBottom:CV.space.inline,flexGrow:1,gap:CV.space.small},
  mapHomeTight: {paddingTop:4,paddingBottom:4,gap:8},
  customerMapTopReference: {paddingTop:4,paddingBottom:8,paddingHorizontal:12},
  customerMapTradeChips: {flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:8},
  customerMapTradeChip: {minHeight:44,borderRadius:22,paddingHorizontal:8,paddingVertical:8,backgroundColor:'#fff',borderWidth:1,borderColor:CV.colors.border,justifyContent:'center',alignItems:'center',flexGrow:1,minWidth:0},
  customerMapOtherTrade:{flexDirection:'row',gap:4,maxWidth:'100%'},
  customerMapReferenceFrame: {flex:1,minHeight:0,marginHorizontal:8,marginBottom:4,borderRadius:20,overflow:'hidden',borderWidth:1,borderColor:CV.colors.border,backgroundColor:CV.colors.mapGround},
  mapHomeHeader: {flexDirection:'row',alignItems:'center',gap:8,minHeight:48},
  mapHomeHeaderTight:{minHeight:44},
  mapHomeGreeting: {fontFamily:theme.font.heading,fontSize:24,fontWeight:'700',letterSpacing:-.6,color:theme.colors.ink},
  mapHomeSubtitle: {fontSize:CV.type.secondary,color:theme.colors.muted,marginBottom:2},
  mapHomeAvatar:{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:'#DCEAE7'},
  mapHomeAvatarText: {fontSize:18,fontWeight:'600',color:theme.colors.ink},
  mapHomeBell:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  mapHomeAddress: {flexDirection:'row',alignItems:'center',gap:CV.space.inline,minHeight:48,borderRadius:16,paddingHorizontal:12,paddingVertical:8,backgroundColor:'#fff',borderWidth:1,borderColor:CV.colors.border},
  mapHomeAddressText:{flex:1,minWidth:0,fontSize:15,fontWeight:'500',color:theme.colors.ink},
  mapHomePanel: {borderRadius:CV.radius.card,backgroundColor:'#fff',borderWidth:1,borderColor:CV.colors.border,padding:CV.space.inline,gap:CV.space.small,flexGrow:1},
  mapHomePanelTight: {padding:8,gap:4},
  mapHomePanelHeader:{flexDirection:'row',alignItems:'center',gap:8,justifyContent:'space-between'},
  mapHomeSection: {flex:1,minWidth:0,fontSize:CV.type.section,fontWeight:'700',letterSpacing:-.4,color:theme.colors.ink},
  mapHomeViewAll:{flexDirection:'row',alignItems:'center',gap:5,minHeight:44},
  mapHomeViewAllText: {fontSize:CV.type.secondary,fontWeight:'600',color:theme.colors.teal},
  mapHomeTabs: {flexDirection:'row',gap:8,borderBottomColor:CV.colors.border,borderBottomWidth:1},
  mapHomeTab:{minHeight:44,justifyContent:'center',alignItems:'center',paddingHorizontal:9,borderBottomWidth:3,borderBottomColor:'transparent'},
  mapHomeTabActive:{borderBottomColor:theme.colors.coral},
  mapHomeTabText: {fontSize:CV.type.secondary,fontWeight:'500',color:theme.colors.muted},
  mapHomeTabTextActive: {fontWeight:'600',color:theme.colors.ink},
  mapHomeRecent: {flexDirection:'row',alignItems:'center',gap:CV.space.inline,minHeight:64,borderRadius:16,borderWidth:1,borderColor:CV.colors.border,padding:8},
  mapHomeRecentTight: {minHeight:56,padding:8},
  mapHomeGlyph:{width:42,height:42,borderRadius:12,backgroundColor:'#E2F0EA',alignItems:'center',justifyContent:'center',flexShrink:0},
  mapHomeGlyphTight:{width:38,height:38},
  mapHomeRecentTitle: {fontSize:CV.type.title,fontWeight:'600',color:theme.colors.ink},
  mapHomeRecentSub: {fontSize:CV.type.caption,color:theme.colors.muted,marginTop:4},
  // Fill only the panel's existing free space; minimum gaps stay unchanged.
  mapHomeBottomActions: {flexGrow:1,flexShrink:0,justifyContent:'space-evenly',gap:8},
  mapHomeBottomActionsTight:{gap:4},
  mapHomeActionStrip: {flexDirection:'row',alignItems:'stretch',borderWidth:1,borderColor:CV.colors.border,borderRadius:16},
  mapHomeAction: {flex:1,minWidth:0,minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,paddingHorizontal:8,paddingVertical:8},
  mapHomeActionText: {fontSize:CV.type.secondary,fontWeight:'600',color:theme.colors.ink,flexShrink:1},
  mapHomeActionDivider:{width:1,backgroundColor:'#DCE4E2',marginVertical:10},
  mapHomeActionDividerHorizontal:{height:1,backgroundColor:'#DCE4E2',marginHorizontal:10},
  mapHomeShortcutRow: {flexDirection:'row',justifyContent:'space-between',gap:8},
  mapHomeShortcut: {flex:1,minWidth:0,alignItems:'center',justifyContent:'flex-start',paddingVertical:4,gap:4,minHeight:64},
  mapHomeShortcutTight:{minHeight:56,paddingVertical:2,gap:3},
  mapHomeShortcutGlyph:{width:43,height:43,borderRadius:12,alignItems:'center',justifyContent:'center'},
  mapHomeShortcutGlyphTight:{width:37,height:37},
  mapHomeShortcutTitle: {fontSize:CV.type.caption,fontWeight:'500',color:theme.colors.ink,textAlign:'center'},
  mapHomeCount:{position:'absolute',top:-5,right:-7,backgroundColor:theme.colors.teal,borderRadius:12,minWidth:18,paddingHorizontal:4,minHeight:18,alignItems:'center',justifyContent:'center'},
  mapHomeCountText:{color:'#fff',fontSize:10,fontWeight:'800'},
  customerLabelledTab:{flexDirection:'column',gap:2},
  customerTabLabel: {fontSize:11,fontWeight:'500',color:'#E3EEED',textAlign:'center'},
  customerTabLabelActive: {fontWeight:'600',color:theme.colors.ink},
  customerHomeContent: { paddingHorizontal: 23, paddingTop: 27, paddingBottom: 40 },
  customerHomeHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 22 },
  customerHomeGreeting: {fontFamily:theme.font.editorial,  color: theme.colors.ink, fontSize: 29, fontWeight: '800', letterSpacing: -0.9 },
  customerHomeSub: { color: theme.colors.muted, fontSize: 14, marginTop: 5 },
  customerHomeAvatar: { width: 51, height: 51, borderRadius: 26, backgroundColor: theme.colors.darkTeal, alignItems: 'center', justifyContent: 'center', ...theme.shadow },
  customerHomeAvatarText: { fontSize: 22, fontWeight: '800', color: '#FFFFFF' },
  customerAddress: { minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: '#FFFFFF', borderRadius: 25, paddingHorizontal: 15, marginBottom: 14, ...theme.shadow },
  customerAddressIcon: { width: 45, height: 45, backgroundColor: theme.colors.tealTint, borderRadius: 15, justifyContent: 'center', alignItems: 'center' },
  customerAddressEyebrow: { fontSize: 12, fontWeight: '800', letterSpacing: 1.1, color: theme.colors.muted },
  customerAddressText: { fontSize: 16, fontWeight: '800', color: theme.colors.ink, marginTop: 4 },
  customerJobHero: { backgroundColor: theme.colors.darkTeal, borderRadius: 30, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 18, marginBottom: 15, overflow: 'hidden', ...theme.shadow },
  customerJobHeroMain: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66 },
  customerJobHeroTitle: { fontSize: 22, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.55, lineHeight: 27 },
  customerJobHeroSub: { fontSize: 14, color: '#CEE0DF', marginTop: 8, lineHeight: 20 },
  customerJobHeroArrow: { width: 50, height: 50, borderRadius: 18, backgroundColor: theme.colors.coral, alignItems: 'center', justifyContent: 'center' },
  customerQuickChips: { paddingTop: 17, gap: 8, paddingRight: 8 },
  customerQuickChip: { borderRadius: 21, backgroundColor: '#334E52', borderWidth: 1, borderColor: '#597478', paddingHorizontal: 13, minHeight: 39, justifyContent: 'center' },
  customerQuickChipText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  customerActionRow: { flexDirection: 'row', gap: 13, marginBottom: 26 },
  customerActionCard: { flex: 1, minHeight: 179, borderRadius: 27, padding: 15, justifyContent: 'space-between', ...theme.shadow },
  customerUrgent: { backgroundColor: '#C44E2B' },
  customerFlexible: { backgroundColor: '#DCEBEA' },
  customerActionTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  customerUrgentIcon: { width: 43, height: 43, backgroundColor: '#DF7351', borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  customerFlexIcon: { width: 43, height: 43, backgroundColor: '#C5D9D8', borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  customerActionTitleWhite: { fontSize: 18, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.45 },
  customerActionBodyWhite: { fontSize: 13, color: '#FFF0E8', lineHeight: 18, marginTop: 6 },
  customerActionTitle: { fontSize: 17, fontWeight: '800', color: theme.colors.ink, letterSpacing: -0.4 },
  customerActionBody: { fontSize: 13, color: theme.colors.muted, lineHeight: 18, marginTop: 6 },
  customerSectionHeading: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginBottom: 15 },
  customerSectionTitle: { color: theme.colors.ink, fontSize: 21, fontWeight: '800', letterSpacing: -0.6 },
  customerSectionSub: { fontSize: 13, color: theme.colors.muted, marginTop: 4 },
  customerSeeAll: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44 },
  customerSeeAllText: { fontSize: 13, color: theme.colors.teal, fontWeight: '800' },
  customerTradeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  customerTradeCard: { width: '48%', backgroundColor: '#FFFFFF', borderRadius: 28, padding: 16, minHeight: 152, ...theme.shadow },
  customerTradeIconRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 13 },
  customerTradeIcon: { width: 47, height: 47, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  customerTradeIconCool: { backgroundColor: theme.colors.tealTint },
  customerTradeIconWarm: { backgroundColor: theme.colors.coralTint },
  customerTradeIndex: { fontSize: 12, color: '#8A999C', fontWeight: '800', letterSpacing: 0.7 },
  customerTradeName: { color: theme.colors.ink, fontSize: 17, fontWeight: '800' },
  customerTradeDesc: { color: theme.colors.muted, fontSize: 12, lineHeight: 17, marginTop: 5 },
  customerMoreTrades: { flexDirection: 'row', alignItems: 'center', gap: 13, marginTop: 12, padding: 14, backgroundColor: '#FFFFFF', borderRadius: 23, minHeight: 65, ...theme.shadow },
  customerSteps: { backgroundColor: '#FFFFFF', borderRadius: 28, padding: 18, ...theme.shadow },
  customerStepRow: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 14 },
  customerStepNumber: { width: 38, height: 38, borderRadius: 19, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center' },
  customerStepNumberFirst: { backgroundColor: theme.colors.darkTeal },
  customerStepDigit: { fontSize: 16, fontWeight: '800', color: theme.colors.teal },
  customerStepTitle: { color: theme.colors.ink, fontSize: 14, fontWeight: '800' },
  customerStepSub: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, marginTop: 3 },

  customerExploreEmpty: { position: 'absolute', left: 13, right: 13, bottom: 12, backgroundColor: '#FFFFFF', borderRadius: 29, padding: 20, ...theme.shadow },
  customerExploreEmptyHeading: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  customerExploreEmptyIcon: { width: 51, height: 51, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.coralTint },
  customerExploreEmptyTitle: { color: theme.colors.ink, fontSize: 17, fontWeight: '800' },
  customerExploreEmptyText: { color: theme.colors.muted, fontSize: 13, lineHeight: 19, marginTop: 5 },
  customerExploreDemoButton: { marginTop: 17, backgroundColor: theme.colors.darkTeal, borderRadius: 27, minHeight: 51, alignItems: 'center', justifyContent: 'center' },
  customerExploreDemoText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  customerExploreDemoNote: { color: theme.colors.muted, fontSize: 12, textAlign: 'center', marginTop: 10, lineHeight: 17 },

  customerProfileScroll: { flex: 1, backgroundColor: theme.colors.customerBackground },
  customerTradeProfileContent: { paddingBottom: 28 },
  customerProfileHero: { backgroundColor: theme.colors.darkTeal, paddingTop: 14, paddingHorizontal: 22, paddingBottom: 27, borderBottomLeftRadius: 29, borderBottomRightRadius: 29 },
  customerProfileToolbar: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 25 },
  customerHeroCircle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#365258', borderWidth: 1, borderColor: '#5D777C' },
  customerProfileIdentity: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  customerProfilePortrait: { width: 76, height: 76, borderRadius: 38, borderWidth: 3, borderColor: '#FFFFFF' },
  customerProfilePortraitFallback: { width: 76, height: 76, borderRadius: 38, backgroundColor: theme.colors.coralTint, alignItems: 'center', justifyContent: 'center' },
  customerProfilePortraitInitials: { color: theme.colors.coralText, fontSize: 25, fontWeight: '800' },
  customerProfileHeroName: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  customerProfileHeroRole: { color: '#B7CBCB', fontSize: 13, marginTop: 6 },
  customerDemoBadge: { paddingHorizontal: 8, paddingVertical: 4, backgroundColor: '#36565B', borderRadius: 11, color: '#E5EEEE', fontSize: 10, fontWeight: '800' },
  customerProfileBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 21 },
  customerProfileBadge: { backgroundColor: '#2B484D', borderWidth: 1, borderColor: '#557277', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 5 },
  customerProfileBadgeText: { color: '#E0EEEE', fontSize: 12, fontWeight: '700' },
  customerProfileStats: { marginHorizontal: 20, marginTop: -12, minHeight: 82, borderRadius: 26, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', padding: 14, ...theme.shadow },
  customerProfileStatsValue: { color: theme.colors.ink, fontSize: 20, fontWeight: '800' },
  customerProfileStatsLabel: { color: theme.colors.muted, marginTop: 5, fontSize: 12 },
  customerProfileStatsDivider: { height: 42, width: 1, backgroundColor: '#E7E1D9' },
  customerTradeProfileBody: { paddingHorizontal: 22, paddingTop: 20 },
  customerProfileAvailability: { minHeight: 76, backgroundColor: '#E3F0E8', borderRadius: 25, padding: 17, flexDirection: 'row', gap: 12, alignItems: 'center' },
  customerAvailableDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: theme.colors.success },
  customerProfileAvailableText: { color: '#155B3D', fontSize: 15, fontWeight: '800' },
  customerProfileAvailableSub: { color: '#49765D', fontSize: 12, lineHeight: 17, marginTop: 4 },
  customerProfileSection: { marginTop: 25, marginBottom: 11, color: theme.colors.ink, fontSize: 18, fontWeight: '800', letterSpacing: -0.4 },
  customerProfileAbout: { color: theme.colors.muted, fontSize: 14, lineHeight: 21 },
  customerProfileServiceWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  customerProfileServicePill: { backgroundColor: '#FFFFFF', borderRadius: 22, paddingHorizontal: 14, paddingVertical: 12, ...theme.shadow },
  customerProfileServiceText: { color: theme.colors.ink, fontSize: 13, fontWeight: '700' },
  customerProfileNeutralCard: { backgroundColor: '#FFFFFF', borderRadius: 25, padding: 17, ...theme.shadow },
  customerProfileCredentialCard: { backgroundColor: '#FFFFFF', borderRadius: 25, paddingHorizontal: 15, ...theme.shadow },
  customerProfileCredentialRow: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: '#ECE7E0' },
  customerProfileCredentialName: { flex: 1, color: theme.colors.ink, fontSize: 14, fontWeight: '700' },
  customerProfileReviewRating: { fontSize: 23, fontWeight: '800', color: theme.colors.ink, marginBottom: 5 },
  customerProfileReviewCount: { fontSize: 13, fontWeight: '500', color: theme.colors.muted },
  customerProfileFootnote: { color: theme.colors.muted, fontSize: 12, marginTop: 10, lineHeight: 18 },
  customerTradeProfileBottom: { minHeight: 82, backgroundColor: theme.colors.customerTabBar, borderTopWidth: 1, borderTopColor: '#EAE4DA', flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 20, paddingVertical: 12 },
  customerProfileMessageButton: { minHeight: 53, flex: 1, borderRadius: 27, backgroundColor: '#E9EFED', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  customerProfileMessageText: { fontSize: 14, color: theme.colors.ink, fontWeight: '800' },
  customerProfileQuoteButton: { minHeight: 53, flex: 1.35, borderRadius: 27, backgroundColor: theme.colors.darkTeal, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  customerProfileQuoteText: { fontSize: 14, color: '#FFFFFF', fontWeight: '800' },

  customerActivityScreen: { flex: 1, backgroundColor: theme.colors.customerBackground },
  customerActivityContent: { paddingHorizontal: 18, paddingTop: 20, paddingBottom: 36 },
  customerActivityNew:{minHeight:44,paddingHorizontal:13,borderRadius:22,backgroundColor:theme.colors.darkTeal,flexDirection:'row',alignItems:'center',gap:5},
  customerActivityQuickRow:{flexDirection:'row',gap:8,marginBottom:12,marginTop:4},
  customerActivityTitle: {fontFamily:theme.font.heading,fontSize:CV.type.page,fontWeight:'700',letterSpacing:-.8,color:theme.colors.ink},
  customerActivitySub: { fontSize: 14, color: theme.colors.muted, marginTop: 5, marginBottom: 18 },
  customerDiscoverLanding:{paddingHorizontal:16,paddingTop:8,paddingBottom:12,flexGrow:1,maxWidth:620,width:'100%',alignSelf:'center'},
  customerDiscoverFill:{flexGrow:1,flexShrink:0},
  customerDiscoverHelp:{alignItems:'flex-end',justifyContent:'center',minHeight:44},
  customerDiscoverLandingHero:{flexDirection:'row',alignItems:'center',gap:12,minHeight:102,paddingTop:4,paddingBottom:18},
  customerDiscoverHeroCopy:{flex:1,minWidth:0,gap:7},
  customerDiscoverLandingTitle: {fontFamily:theme.font.heading,fontSize:CV.type.page,fontWeight:'700',color:theme.colors.ink,letterSpacing:-.8},
  customerDiscoverLandingSubtitle: {fontFamily:theme.font.body,fontSize:CV.type.body,lineHeight:22,color:theme.colors.muted,fontWeight:'400'},
  customerDiscoverShortcuts:{flexDirection:'row',paddingTop:4,paddingBottom:18,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#D9DFDF'},
  customerDiscoverShortcut:{flex:1,minWidth:0,minHeight:75,paddingHorizontal:4,paddingVertical:3,alignItems:'center',gap:6},
  customerDiscoverShortcutIcon: {width:48,height:48,borderRadius:16,backgroundColor:theme.colors.tealTint,alignItems:'center',justifyContent:'center'},
  customerDiscoverShortcutText: {fontFamily:theme.font.body,fontSize:CV.type.caption,fontWeight:'500',lineHeight:16,color:theme.colors.ink,textAlign:'center'},
  customerDiscoverIndex:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',columnGap:8,rowGap:4,paddingVertical:15},
  customerDiscoverIndexTitle:{fontFamily:theme.font.heading,fontSize:22,fontWeight:'700',letterSpacing:-.4,color:theme.colors.ink},
  customerDiscoverIndexMeta:{fontFamily:theme.font.body,fontSize:12.5,fontWeight:'400',color:theme.colors.muted},
  customerDiscoverCategoryRow: {flexDirection:'row',alignItems:'center',minHeight:80,gap:CV.space.inline,paddingVertical:12,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:CV.colors.border},
  customerDiscoverCategoryRowTight: {minHeight:72,paddingVertical:8,gap:8},
  customerDiscoverCategoryGlyph: {width:48,height:48,borderRadius:16,flexShrink:0,backgroundColor:theme.colors.tealTint,alignItems:'center',justifyContent:'center'},
  customerDiscoverCategoryCopy:{flex:1,minWidth:0,gap:4},
  customerDiscoverCategoryTitle: {fontFamily:theme.font.body,fontSize:CV.type.title,fontWeight:'600',color:theme.colors.ink},
  customerDiscoverCategoryDetail: {fontFamily:theme.font.body,fontSize:CV.type.secondary,lineHeight:20,fontWeight:'400',color:theme.colors.muted},
  customerDiscoverCategoryCount: {fontFamily:theme.font.body,fontSize:CV.type.caption,fontWeight:'400',color:theme.colors.muted,flexShrink:1,textAlign:'right'},
  customerDiscoverPage: {paddingHorizontal:16,paddingTop:16,paddingBottom:32},
  customerDiscoverToolRow: {flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:16,paddingVertical:12,minHeight:72,borderBottomWidth:1,borderBottomColor:CV.colors.border},
  customerDiscoverEyebrow:{fontSize:10,fontWeight:'800',color:theme.colors.teal,letterSpacing:1.6},
  customerDiscoverHeading: {fontFamily:theme.font.heading,fontSize:CV.type.hero,fontWeight:'700',color:theme.colors.ink,letterSpacing:-.6,marginTop:8},
  customerDiscoverIntro: {fontSize:CV.type.body,lineHeight:22,color:theme.colors.muted,marginTop:8,marginBottom:16},
  customerDiscoverHero:{flexDirection:'row',alignItems:'center',gap:11,padding:15,
    backgroundColor:theme.colors.darkTeal,borderRadius:23},
  customerDiscoverHeroIcon:{width:43,height:43,borderRadius:15,alignItems:'center',justifyContent:'center',
    backgroundColor:'#326968'},
  customerDiscoverHeroTitle:{fontSize:14,color:'#FFFFFF',fontWeight:'800'},
  customerDiscoverHeroSub:{fontSize:11,color:'#D8E8E5',lineHeight:16,marginTop:5},
  customerDiscoverHeroAction:{width:40,height:40,borderRadius:21,alignItems:'center',
    justifyContent:'center',backgroundColor:'#FFFFFF'},
  customerDiscoverSectionTitle:{fontSize:19,fontWeight:'800',color:theme.colors.ink,marginTop:27,marginBottom:13},
  customerDiscoverGrid:{flexDirection:'row',flexWrap:'wrap',gap:11},
  customerDiscoverFeature:{width:'48%',flexGrow:1,minHeight:188,padding:16,borderRadius:24,
    backgroundColor:theme.colors.white,...theme.shadow},
  customerDiscoverFeatureTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
  customerDiscoverFeatureIcon:{width:45,height:45,borderRadius:16,alignItems:'center',
    justifyContent:'center',backgroundColor:theme.colors.tealTint},
  customerDiscoverFeatureTitle:{fontSize:19,color:theme.colors.ink,fontWeight:'800',marginTop:17},
  customerDiscoverFeatureSubtitle:{fontSize:12,color:theme.colors.teal,fontWeight:'800',marginTop:5},
  customerDiscoverFeatureDescription:{fontSize:11,color:theme.colors.muted,lineHeight:18,marginTop:7},
  customerDiscoverTip:{flexDirection:'row',alignItems:'flex-start',gap:10,
    backgroundColor:theme.colors.tealTint,borderRadius:17,padding:15,marginTop:20},
  customerDiscoverTipText:{flex:1,fontSize:11,color:theme.colors.teal,lineHeight:18},
  customerAdvancedHeading:{marginTop:25,marginBottom:13},
  customerAdvancedGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:11,marginBottom:14},
  customerAdvancedCard:{width:'48%',minHeight:122,borderRadius:22,backgroundColor:theme.colors.white,
    padding:14,justifyContent:'space-between',...theme.shadow},
  customerAdvancedTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
  customerAdvancedIcon:{height:39,width:39,borderRadius:13,alignItems:'center',justifyContent:'center',
    backgroundColor:theme.colors.tealTint},
  customerAdvancedTitle:{fontSize:15,fontWeight:'800',color:theme.colors.ink,marginTop:8},
  customerAdvancedSub:{fontSize:11,color:theme.colors.muted,lineHeight:16,marginTop:3},
  tradeGridHomeCard:{minHeight:83,borderRadius:21,marginTop:12,marginBottom:14,backgroundColor:theme.colors.white,
    flexDirection:'row',alignItems:'center',padding:15,gap:12,...theme.shadow},
  tradeGridHomeIcon:{height:43,width:43,borderRadius:14,backgroundColor:theme.colors.tealTint,
    alignItems:'center',justifyContent:'center'},
  tradeGridHomeTitle:{fontSize:15,fontWeight:'800',color:theme.colors.ink},
  tradeGridHomeSub:{fontSize:11,lineHeight:17,color:theme.colors.muted,marginTop:5},
  customerWorkHubHeader:{marginTop:23,marginBottom:13},
  customerWorkHubRow:{flexDirection:'row',justifyContent:'space-between',gap:11,marginBottom:26},
  customerWorkHubCard:{width:'48%',minHeight:161,borderRadius:22,padding:15,backgroundColor:theme.colors.white,
    justifyContent:'space-between',...theme.shadow},
  customerWorkHubIcon:{width:39,height:39,borderRadius:13,backgroundColor:theme.colors.tealTint,
    alignItems:'center',justifyContent:'center'},
  customerWorkHubTitle:{fontSize:15,fontWeight:'800',color:theme.colors.ink,marginTop:10},
  customerWorkHubSub:{fontSize:11,lineHeight:17,color:theme.colors.muted,marginTop:4,marginBottom:5},
  customerActivityQuoteRow:{gap:9,marginTop:14,marginBottom:16},
  customerActivityQuoteCard:{minHeight:73,borderRadius:20,backgroundColor:theme.colors.white,
    flexDirection:'row',alignItems:'center',padding:13,gap:12,...theme.shadow},
  customerActivityQuoteIcon:{width:43,height:43,borderRadius:14,backgroundColor:theme.colors.tealTint,
    alignItems:'center',justifyContent:'center'},
  customerActivityQuoteTitle:{fontSize:14,color:theme.colors.ink,fontWeight:'800'},
  customerActivityQuoteSub:{fontSize:11,color:theme.colors.muted,lineHeight:17,marginTop:3},
  customerActivitySegment: {backgroundColor:CV.colors.panel,borderRadius:24,padding:4,minHeight:56,flexDirection:'row',gap:4,marginBottom:16,borderWidth:1,borderColor:CV.colors.border},
  customerActivityTab: { flex: 1, borderRadius: 21, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  customerActivityTabActive: { backgroundColor: theme.colors.darkTeal },
  customerActivityTabText: {color:theme.colors.ink,fontSize:CV.type.secondary,fontWeight:'500'},
  customerActivityTabTextActive: {color:'#fff',fontWeight:'600'},
  customerActivityCard: { backgroundColor: '#FFFFFF', borderRadius: 28, padding: 16, marginBottom: 12, ...theme.shadow },
  customerActivityCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  customerActivityCardIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: theme.colors.coralTint, justifyContent: 'center', alignItems: 'center' },
  customerActivityCardTitle: { fontSize: 16, fontWeight: '800', color: theme.colors.ink },
  customerActivityCardMeta: { fontSize: 12, color: theme.colors.muted, marginTop: 5 },
  customerActivityCardBottom: { marginTop: 15, borderTopWidth: 1, borderTopColor: '#F0EBE4', paddingTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  customerActivityStatus: { backgroundColor: theme.colors.tealTint, borderRadius: 14, paddingVertical: 6, paddingHorizontal: 10 },
  customerActivityStatusText: { fontSize: 12, color: theme.colors.teal, fontWeight: '800' },
  customerActivityViewText: { fontSize: 13, color: theme.colors.teal, fontWeight: '700' },
  customerActivityEmptyCard: { backgroundColor: '#FFFFFF', borderRadius: 31, paddingHorizontal: 23, paddingVertical: 35, alignItems: 'center', marginTop: 4, ...theme.shadow },
  customerActivityEmptyGraphic: { height: 116, width: 116, borderRadius: 58, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center', marginBottom: 22 },
  customerActivityEmptyPlus: { position: 'absolute', top: 7, right: 4, width: 33, height: 33, borderRadius: 17, backgroundColor: theme.colors.coral, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' },
  customerActivityEmptyTitle: { fontSize: 21, fontWeight: '800', color: theme.colors.ink, letterSpacing: -0.3 },
  customerActivityEmptyBody: { fontSize: 14, color: theme.colors.muted, lineHeight: 21, textAlign: 'center', marginTop: 10 },
  customerActivityPostButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: theme.colors.darkTeal, minHeight: 54, borderRadius: 28, paddingHorizontal: 28, marginTop: 23, alignSelf: 'stretch' },
  customerActivityPostText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  customerActivityExplainRow: { flexDirection: 'row', gap: 13, paddingVertical: 11, alignItems: 'center' },
  customerActivityExplainIcon: { width: 43, height: 43, borderRadius: 15, backgroundColor: '#EDEAE0', alignItems: 'center', justifyContent: 'center' },
  customerActivityExplainTitle: { color: theme.colors.ink, fontSize: 14, fontWeight: '800' },
  customerActivityExplainSub: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, marginTop: 4 },

  customerInboxSearchWrap: { minHeight: 52, borderRadius: 26, paddingHorizontal: 15, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', marginBottom: 13, ...theme.shadow },
  customerInboxAllPill: { backgroundColor: theme.colors.darkTeal, borderRadius: 18, paddingHorizontal: 14, alignSelf: 'flex-start', marginBottom: 10, minHeight: 35, justifyContent: 'center' },
  customerInboxAllText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  customerInboxNoMatches: { alignItems: 'center', marginTop: 80 },

  customerAccountScreen: { flex: 1, backgroundColor: theme.colors.customerBackground },
  customerAccountContent: { paddingTop: 20, paddingHorizontal: 18, paddingBottom: 40 },
  customerAccountQuickRow:{flexDirection:'row',gap:8,marginBottom:17},
  customerAccountQuickItem:{flex:1,minWidth:0,minHeight:69,backgroundColor:theme.colors.white,borderWidth:1,borderColor:theme.colors.line,borderRadius:17,padding:8,alignItems:'center',justifyContent:'center',gap:5},
  customerAccountTitle: {fontFamily:theme.font.heading,color:theme.colors.ink,fontSize:CV.type.page,fontWeight:'700',letterSpacing:-.8,marginBottom:16},
  customerAccountHero: { backgroundColor: theme.colors.darkTeal, borderRadius: 28, padding: 18, minHeight: 112, flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 15, ...theme.shadow },
  customerAccountAvatar: { width: 66, height: 66, borderRadius: 33, backgroundColor: theme.colors.coralTint, alignItems: 'center', justifyContent: 'center' },
  customerAccountInitial: { color: theme.colors.coralText, fontSize: 25, fontWeight: '800' },
  customerAccountName: {color:'#fff',fontSize:CV.type.section,fontWeight:'600'},
  customerAccountMeta: {color:'#D5E3E2',fontSize:CV.type.secondary,marginTop:4},
  customerAccountHeroEdit: { height: 44, width: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#36555A', borderColor: '#547478', borderWidth: 1 },
  customerAccountGroup: { borderRadius: 20, backgroundColor: '#FFFFFF', paddingHorizontal: 14, marginBottom: 19, overflow: 'hidden',borderWidth:1,borderColor:theme.colors.line },
  customerAccountRow: {flexDirection:'row',alignItems:'center',gap:12,minHeight:72,borderBottomWidth:1,borderBottomColor:CV.colors.border,paddingVertical:12},
  customerAccountRowIcon: { width: 42, height: 42, borderRadius: 12, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center' },
  customerAccountRowText: {color:theme.colors.ink,fontSize:CV.type.title,fontWeight:'600',flexShrink:1},
  customerAccountRowDetail: {marginTop:4,color:theme.colors.muted,fontSize:CV.type.secondary},
  customerAccountRowStatus: { color: theme.colors.muted, fontSize: 12, marginLeft: 'auto' },
  customerAccountSectionLabel: {color:theme.colors.ink,fontSize:CV.type.secondary,fontWeight:'600',marginBottom:8,marginLeft:4},
  customerAccountProSwitch: { flexDirection: 'row', alignItems: 'center', gap: 13, borderRadius: 23, backgroundColor: theme.colors.tealTint, padding: 17, minHeight: 69, marginBottom: 13 },
  customerAccountSignout: { minHeight: 55, borderRadius: 27, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', ...theme.shadow },
  customerAccountSignoutText: { color: theme.colors.coralText, fontSize: 14, fontWeight: '800' },

  customerInboxPage: { flex: 1, backgroundColor: theme.colors.customerBackground, paddingHorizontal: 23, paddingTop: 27 },
  customerInboxTitle: {fontFamily:theme.font.heading,  fontSize: 30, fontWeight: '800', letterSpacing: -0.8, color: theme.colors.ink },
  customerInboxSubtitle: { fontSize: 14, color: theme.colors.muted, marginTop: 4, marginBottom: 22 },
  customerInboxSearch: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 27, minHeight: 55, paddingHorizontal: 17, backgroundColor: '#FFFFFF', marginBottom: 15, ...theme.shadow },
  customerInboxSearchInput: { flex: 1, minHeight: 52, fontSize: 15, color: theme.colors.ink },
  customerInboxClear: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  customerInboxRow: { flexDirection: 'row', gap: 13, minHeight: 97, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#E9E4DC', paddingVertical: 13 },
  customerInboxAvatar: { width: 52, height: 52, borderRadius: 26 },
  customerInboxInitial: { width: 52, height: 52, borderRadius: 26, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center' },
  customerInboxInitialText: { color: theme.colors.teal, fontWeight: '800', fontSize: 19 },
  customerInboxRowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  customerInboxRowName: { fontSize: 15, fontWeight: '800', color: theme.colors.ink, flexShrink: 1 },
  customerInboxDate: { color: theme.colors.muted, fontSize: 12 },
  customerInboxTrade: { color: theme.colors.teal, fontSize: 12, marginTop: 3, fontWeight: '700' },
  customerInboxSnippet: { color: theme.colors.muted, fontSize: 13, lineHeight: 19, marginTop: 5 },
  customerInboxEmptyCard: { backgroundColor: '#FFFFFF', borderRadius: 28, padding: 25, alignItems: 'center', justifyContent: 'center', marginTop: 2, ...theme.shadow },
  customerInboxEmptyGraphic: { width: 102, height: 102, borderRadius: 51, backgroundColor: theme.colors.darkTeal, alignItems: 'center', justifyContent: 'center', marginTop: 6, marginBottom: 23 },
  customerInboxEmptyTitle: { color: theme.colors.ink, fontSize: 19, fontWeight: '800', textAlign: 'center' },
  customerInboxEmptyText: { color: theme.colors.muted, fontSize: 14, lineHeight: 22, textAlign: 'center', marginTop: 10 },
  customerInboxFindButton: { minHeight: 54, borderRadius: 27, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, backgroundColor: theme.colors.darkTeal, paddingHorizontal: 21, marginTop: 20, width: '100%' },
  customerInboxFindText: { fontSize: 15, color: '#FFFFFF', fontWeight: '800' },
  customerInboxInfo: { flexDirection: 'row', borderRadius: 23, backgroundColor: theme.colors.tealTint, padding: 15, gap: 9, marginTop: 17 },
  customerInboxInfoText: { flex: 1, color: theme.colors.teal, lineHeight: 20, fontSize: 12 },
  customerChatHeader: { flexDirection: 'row', gap: 11, alignItems: 'center', minHeight: 76, backgroundColor: theme.colors.customerBackground, borderBottomWidth: 1, borderBottomColor: '#E9E4DC', paddingHorizontal: 17 },
  customerChatBack: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center', ...theme.shadow },
  customerChatAvatar: { width: 42, height: 42, borderRadius: 21 },
  customerChatInitial: { width: 42, height: 42, borderRadius: 21, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center' },
  customerChatInitialText: { color: theme.colors.teal, fontSize: 16, fontWeight: '800' },
  customerChatName: { fontSize: 16, fontWeight: '800', color: theme.colors.ink },
  customerChatRole: { fontSize: 12, color: theme.colors.muted, marginTop: 3 },
  customerChatBody: { flex: 1, backgroundColor: theme.colors.customerBackground },
  customerChatContent: { paddingHorizontal: 17, paddingTop: 26, paddingBottom: 28, gap: 10 },
  customerChatBubble: { maxWidth: '85%', borderRadius: 21, paddingHorizontal: 16, paddingVertical: 13, ...theme.shadow },
  customerChatBubbleMine: { alignSelf: 'flex-end', backgroundColor: theme.colors.darkTeal, borderBottomRightRadius: 7 },
  customerChatBubbleTheirs: { alignSelf: 'flex-start', backgroundColor: '#FFFFFF', borderBottomLeftRadius: 7 },
  customerChatBubbleText: { color: theme.colors.ink, fontSize: 14, lineHeight: 21 },
  customerChatBubbleTextMine: { color: '#FFFFFF' },
  customerChatWelcome: { alignItems: 'center', marginTop: 90, gap: 10 },
  customerChatComposer: { minHeight: 75, backgroundColor: theme.colors.customerTabBar, flexDirection: 'row', gap: 10, alignItems: 'center', paddingHorizontal: 14, borderTopWidth: 1, borderTopColor: '#E9E4DC' },
  customerChatInput: { flex: 1, minHeight: 48, maxHeight: 120, borderRadius: 25, backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 11, color: theme.colors.ink, fontSize: 14, borderWidth: 1, borderColor: '#EAE6DF' },
  customerChatSend: { width: 48, height: 48, borderRadius: 24, backgroundColor: theme.colors.darkTeal, alignItems: 'center', justifyContent: 'center' },

  customerPublicToolbar:{paddingHorizontal:12,paddingVertical:8,flexDirection:'row',alignItems:'center',gap:4,backgroundColor:'#fff',borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:theme.colors.line},
  customerPublicToolbarButton:{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:theme.colors.soft},
  customerPublicProfile: { flex: 1, backgroundColor: theme.colors.customerBackground },
  customerPublicHero: { backgroundColor: theme.colors.darkTeal, paddingHorizontal: 22, paddingTop: 18, paddingBottom: 29, borderBottomLeftRadius: 34, borderBottomRightRadius: 34 },
  customerPublicTopButtons: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 26 },
  customerPublicIconButton: {width:44,height:44,backgroundColor:'rgba(15,42,48,.90)',borderRadius:22,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'rgba(255,255,255,.36)'},
  customerPublicIdentity: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  customerPublicAvatar: { width: 78, height: 78, borderRadius: 39, borderWidth: 2, borderColor: '#FFFFFF' },
  customerPublicAvatarFallback: { width: 78, height: 78, borderRadius: 39, backgroundColor: theme.colors.coralTint, alignItems: 'center', justifyContent: 'center' },
  customerPublicAvatarInitials: { fontSize: 26, fontWeight: '800', color: theme.colors.coralText },
  customerPublicNameRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  customerPublicName: { color: '#FFFFFF', fontSize: 25, fontWeight: '800', letterSpacing: -0.6, flexShrink: 1 },
  customerPublicDemo: { color: '#C8D7D7', fontSize: 12, fontWeight: '800', letterSpacing: 0.6, backgroundColor: '#36565A', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
  customerPublicRole: { color: '#BDCDCD', fontSize: 14, marginTop: 6 },
  customerPublicBadges: {flexDirection:'row',flexWrap:'wrap',gap:8},
  customerPublicBadge: {borderRadius:12,paddingHorizontal:10,paddingVertical:5,minHeight:32,flexDirection:'row',gap:6,alignItems:'center',backgroundColor:theme.colors.tealTint,borderWidth:1,borderColor:theme.colors.line},
  customerPublicBadgeText: {color:theme.colors.teal,fontSize:12,fontWeight:'600'},
  customerPublicStats: {flexDirection:'row',alignItems:'center',justifyContent:'space-around',backgroundColor:'#FFFFFF',borderRadius:20,borderWidth:1,borderColor:theme.colors.line,marginTop:12,paddingVertical:16,paddingHorizontal:8},
  customerPublicStat: { flex: 1, alignItems: 'center' },
  customerPublicStatNumber: {fontSize:20,fontWeight:'600',color:theme.colors.ink},
  customerPublicStatLabel: { fontSize: 12, color: theme.colors.muted, marginTop: 5 },
  customerPublicStatSeparator: { height: 35, width: 1, backgroundColor: '#EEE8DE' },
  customerPublicAvailability: {marginTop:12,borderRadius:16,padding:16,flexDirection:'row',alignItems:'center',gap:12,backgroundColor:theme.colors.tealTint},
  customerPublicAvailabilityDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: theme.colors.success },
  customerPublicAvailabilityTitle: {fontSize:15,fontWeight:'600',color:theme.colors.ink},
  customerPublicAvailabilityText: {fontSize:13,lineHeight:19,color:theme.colors.muted,marginTop:4},
  customerPublicSectionTitle: {fontSize:20,fontWeight:'700',color:theme.colors.ink,letterSpacing:-.35,marginTop:24,marginBottom:12},
  customerPublicAbout: {fontSize:15,lineHeight:23,color:theme.colors.muted},
  customerPublicServiceChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginHorizontal: 22 },
  customerPublicServiceChip: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 11, backgroundColor: '#FFFFFF', ...theme.shadow },
  customerPublicServiceText: { fontSize: 13, fontWeight: '700', color: theme.colors.ink },
  customerPublicNote: { fontSize: 12, marginHorizontal: 22, marginTop: 9, lineHeight: 18, color: theme.colors.muted },
  customerPublicInformationCard: {backgroundColor:'#fff',borderWidth:1,borderColor:theme.colors.line,borderRadius:16,padding:16,gap:12},
  customerPublicInformationRow: { flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 58, borderBottomWidth: 1, borderBottomColor: '#F0EBE5' },
  customerPublicInformationText: { color: theme.colors.ink, fontSize: 13, fontWeight: '700', flex: 1 },
  customerPublicReviewsCard: {backgroundColor:'#fff',borderWidth:1,borderColor:theme.colors.line,borderRadius:16,padding:16,gap:8},
  customerPublicReviewScore: {fontSize:23,fontWeight:'600',color:theme.colors.ink},
  customerPublicAreaCard: {backgroundColor:'#fff',borderWidth:1,borderColor:theme.colors.line,borderRadius:16,padding:16,flexDirection:'row',alignItems:'center',gap:12},
  customerPublicAreaTitle: {fontSize:15,fontWeight:'600',color:theme.colors.ink},
  customerPublicAreaSub: {fontSize:13,lineHeight:19,color:theme.colors.muted,marginTop:4},
  customerPublicActionBar: { minHeight: 79, flexDirection: 'row', gap: 10, alignItems: 'center', paddingHorizontal: 20, backgroundColor: theme.colors.customerTabBar, borderTopWidth: 1, borderTopColor: '#E9E4DC' },
  customerPublicMessageButton: { minHeight: 53, flex: 1, backgroundColor: '#E8EEED', borderRadius: 27, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 9 },
  customerPublicMessageText: {color:theme.colors.ink,fontWeight:'600',fontSize:CV.type.button},
  customerPublicQuoteButton: { minHeight: 53, flex: 1.45, backgroundColor: theme.colors.darkTeal, borderRadius: 27, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  customerPublicQuoteText: {color:'#fff',fontWeight:'600',fontSize:CV.type.button},
  customerRequestDetailLayout: { backgroundColor: theme.colors.customerBackground, paddingHorizontal: 23, paddingTop: 7 },
  customerRequestTitle: {fontFamily:theme.font.heading,fontSize:CV.type.hero,lineHeight:34,fontWeight:'700',color:theme.colors.ink,letterSpacing:-.6},
  customerRequestTags: { flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' },
  customerRequestTradeTag: { backgroundColor: theme.colors.tealTint, borderRadius: 17, paddingHorizontal: 11, paddingVertical: 7 },
  customerRequestTradeTagText: { fontSize: 12, fontWeight: '800', color: theme.colors.teal },
  customerRequestStateTag: { backgroundColor: theme.colors.coralTint, borderRadius: 17, paddingHorizontal: 11, paddingVertical: 7 },
  customerRequestStateTagText: { fontSize: 12, fontWeight: '800', color: theme.colors.coralText },
  customerRequestTiming: { fontSize: 13, color: theme.colors.muted, marginTop: 10, marginBottom: 18 },
  customerTrackerCard:{backgroundColor:theme.colors.white,padding:19,borderRadius:24,marginTop:18,marginBottom:13,...theme.shadow},
  customerTrackerHeading:{flexDirection:'row',gap:11,alignItems:'center',marginBottom:19},
  customerTrackerBadge:{width:45,height:45,borderRadius:15,backgroundColor:theme.colors.tealTint,alignItems:'center',justifyContent:'center'},
  customerTrackerTitle:{fontSize:18,fontWeight:'800',color:theme.colors.ink},
  customerTrackerSubtitle:{color:theme.colors.muted,fontSize:12,lineHeight:18,marginTop:5},
  customerTrackerStep:{flexDirection:'row',alignItems:'flex-start',gap:13,minHeight:62},
  customerTrackerStepDot:{height:29,width:29,borderRadius:15,alignItems:'center',justifyContent:'center',backgroundColor:'#E9EFEE',marginTop:1},
  customerTrackerStepDotDone:{backgroundColor:theme.colors.teal},
  customerTrackerStepNumber:{fontSize:12,fontWeight:'800',color:theme.colors.muted},
  customerTrackerStepName:{fontSize:13,fontWeight:'700',color:theme.colors.muted},
  customerTrackerStepNameActive:{fontWeight:'800',color:theme.colors.ink},
  customerTrackerStepDetail:{fontSize:11,color:theme.colors.muted,lineHeight:17,marginTop:4},
  customerTrackerDisclaimer:{fontSize:10,color:theme.colors.muted,lineHeight:16,borderTopWidth:1,borderTopColor:theme.colors.line,paddingTop:11},
  customerTrackerStop:{fontSize:12,color:theme.colors.muted,lineHeight:20,marginBottom:10},
  customerTrackerTime:{fontSize:11,color:theme.colors.teal,fontWeight:'700',marginTop:3,marginBottom:12},
  customerRequestTimeline: { backgroundColor: '#FFFFFF', borderRadius: 28, paddingVertical: 18, paddingHorizontal: 8, flexDirection: 'row', ...theme.shadow },
  customerRequestTimelineItem: { flex: 1, alignItems: 'center', gap: 8 },
  customerRequestTimelineCircle: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#DED8CE', alignItems: 'center', justifyContent: 'center' },
  customerRequestTimelineComplete: { backgroundColor: theme.colors.darkTeal, borderColor: theme.colors.darkTeal },
  customerRequestTimelineDigit: { fontSize: 12, fontWeight: '700', color: theme.colors.muted },
  customerRequestTimelineLabel: { fontSize: 10, color: theme.colors.muted, fontWeight: '600', textAlign: 'center' },
  customerRequestTimelineLabelActive: { fontWeight: '800', color: theme.colors.ink },
  customerRequestStatusBox: { marginTop: 12, backgroundColor: '#FFFFFF', borderRadius: 24, padding: 15, minHeight: 75, flexDirection: 'row', alignItems: 'center', gap: 12, ...theme.shadow },
  customerRequestStatusIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: theme.colors.tealTint, justifyContent: 'center', alignItems: 'center' },
  customerRequestStatusTitle: { fontSize: 14, fontWeight: '800', color: theme.colors.ink },
  customerRequestStatusDetail: { fontSize: 13, color: theme.colors.muted, marginTop: 3 },

  customerRequestStepper: { marginTop: 14, paddingVertical: 18, paddingHorizontal: 9, borderRadius: 25, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', ...theme.shadow },
  customerRequestStep: { flex: 1, alignItems: 'center', gap: 8 },
  customerRequestStepDot: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: '#D8D3CB', alignItems: 'center', justifyContent: 'center' },
  customerRequestStepDotReached: { borderColor: theme.colors.darkTeal, backgroundColor: theme.colors.darkTeal },
  customerRequestStepEmpty: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#FFFFFF' },
  customerRequestStepText: { color: theme.colors.muted, fontSize: 11, fontWeight: '600', textAlign: 'center' },
  customerRequestStepTextReached: { color: theme.colors.ink, fontWeight: '800' },

  customerAccountEditorSafe: { flex: 1, backgroundColor: theme.colors.customerBackground },
  customerAccountEditorHeader: { minHeight: 69, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#E5DFD5' },
  customerAccountEditorBack: { height: 44, width: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFFFFF', ...theme.shadow },
  customerAccountEditorTopTitle: { flex:1,textAlign:'center',fontSize: 18, fontWeight: '800', color: theme.colors.ink },
  customerAccountEditorContent: { paddingHorizontal: 16, paddingTop: 17, paddingBottom: 40 },
  customerAccountEditorCard:{backgroundColor:'#FFFFFF',borderRadius:20,borderWidth:1,borderColor:theme.colors.line,padding:16},
  customerAccountEditorInput:{backgroundColor:theme.colors.soft,borderColor:theme.colors.line},
  customerAccountEditorAvatar: { flexDirection:'row',alignItems: 'center', gap:12,marginBottom: 14 },
  customerAccountEditorAvatarCircle: { height: 54, width: 54, borderRadius: 18, backgroundColor: theme.colors.coralTint, alignItems: 'center', justifyContent: 'center' },
  customerAccountEditorAvatarInitial: { color: theme.colors.coralDark, fontWeight: '800', fontSize: 22 },
  customerAccountEditorAvatarCaption: { color: theme.colors.teal, fontSize: 12, fontWeight: '700', marginTop: 9 },
  customerAccountEditorReadOnly: { justifyContent: 'center', backgroundColor: '#EEEAE3' },
  customerAccountEditorEmail: { color: theme.colors.muted, fontSize: 14 },
  customerAccountEditorNote: { color: theme.colors.muted, fontSize: 12, lineHeight: 19, marginTop: 12, marginBottom: 8 },
  customerAccountEditorSection: { fontSize: 11, color: theme.colors.muted, fontWeight: '800', letterSpacing: 1.2, marginTop: 15, marginBottom: 10 },
  customerAccountEditorNotifyCard: { backgroundColor: theme.colors.soft, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 15, flexDirection: 'row', alignItems: 'center', gap: 10 },
  customerAccountEditorNotifyIcon: { width: 43, height: 43, borderRadius: 14, backgroundColor: theme.colors.tealTint, alignItems: 'center', justifyContent: 'center' },
  customerAccountEditorFooter: { paddingHorizontal: 22, paddingTop: 11, paddingBottom: 13, backgroundColor: theme.colors.customerTabBar, borderTopWidth: 1, borderTopColor: '#E5DFD5' },
  customerAccountEditorSave: { minHeight: 56, borderRadius: 28, backgroundColor: theme.colors.darkTeal, alignItems: 'center', justifyContent: 'center' },
  customerAccountEditorSaveText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  customerUSPHeading: { marginBottom: 13, marginTop: 1 },
  customerUSPTitle: { color: theme.colors.ink, fontSize: 19, fontWeight: '800', letterSpacing: -0.5 },
  customerUSPSubtitle: { color: theme.colors.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },

});


function CustomerBudgetChoices({value,onChange,description}:{value:string;onChange:(value:string)=>void;description:string}){
 return <View style={{gap:7}}><Text style={{fontWeight:'800',color:theme.colors.ink}}>Customer's budget · optional</Text><Text style={{fontSize:12,color:theme.colors.muted,lineHeight:17}}>{jobPriceGuide(description)}</Text><View accessibilityLabel="Optional budget range" style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>{JOB_BUDGET_RANGES.map((range:string)=><MotionPressable key={range} accessibilityRole="button" accessibilityState={{selected:value===range}} onPress={()=>onChange(value===range?'':range)} style={{paddingVertical:10,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:value===range?'#20565A':'#DCE7E2',backgroundColor:value===range?'#E4F0ED':'white'}}><Text style={{fontSize:13,fontWeight:'700',color:theme.colors.ink}}>{range}</Text></MotionPressable>)}</View><Text style={{fontSize:12,color:theme.colors.muted}}>Customer's budget, not an agreed price. A final price requires an accepted quote.</Text></View>;
}

