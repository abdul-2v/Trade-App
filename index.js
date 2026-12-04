import {registerRootComponent} from 'expo';

// Build-time selection. The fictional workspace never mounts the live App.
const Root=process.env.EXPO_PUBLIC_TRADARR_JOB_PREVIEW==='1'
 ?require('./NativeJobJourneyDemo').default
 :require('./App').default;
registerRootComponent(Root);
