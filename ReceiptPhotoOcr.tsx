import React,{useEffect,useRef} from 'react';
import {View} from 'react-native';
import {WebView} from 'react-native-webview';
import {PHOTO_OCR_BASE,PHOTO_OCR_HTML,photoOcrInjection,readPhotoOcrMessage} from './lib/receiptPhotoOcr.mjs';
import {PDF_OCR_HTML,pdfOcrInjection} from './lib/receiptPdfOcr.mjs';
import type {ReceiptObservation} from './lib/receiptScanner.mjs';

type Props={base64:string;kind?:'image'|'pdf';onResult:(lines:ReceiptObservation[])=>void;onError:(message:string)=>void;onProgress:(progress:number)=>void};
const photoPage={html:PHOTO_OCR_HTML,baseUrl:PHOTO_OCR_BASE};
const pdfPage={html:PDF_OCR_HTML,baseUrl:PHOTO_OCR_BASE};
// Use the already-installed WebView; this does not require a new Expo binary.
export default function ReceiptPhotoOcr({base64,kind='image',onResult,onError,onProgress}:Props){
 const web=useRef<WebView<Record<never,never>>>(null),started=useRef(false),finished=useRef(false);
 const callbacks=useRef({onResult,onError,onProgress});
 callbacks.current={onResult,onError,onProgress};
 const fail=(message:string)=>{if(finished.current)return;finished.current=true;callbacks.current.onError(message);};
 useEffect(()=>{
  const timeout=setTimeout(()=>fail(kind==='pdf'?'The PDF reader took too long. Your document is still available for manual entry.':'The photo reader took too long. Your photo is still available for manual entry.'),kind==='pdf'?180000:90000);
  return()=>clearTimeout(timeout);
 },[]);
 return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{position:'absolute',width:1,height:1,opacity:0.01,left:0,top:0}}>
  <WebView<Record<never,never>> ref={web} source={kind==='pdf'?pdfPage:photoPage} originWhitelist={['*']} javaScriptEnabled domStorageEnabled={false}
   incognito mixedContentMode="never" allowFileAccess={false} allowUniversalAccessFromFileURLs={false}
   javaScriptCanOpenWindowsAutomatically={false} setSupportMultipleWindows={false}
   onShouldStartLoadWithRequest={request=>request.url==='about:blank'||request.url===PHOTO_OCR_BASE||request.url.startsWith('data:text/html')}
   onError={()=>fail('The photo reader could not start. Your photo has been kept.')}
   onContentProcessDidTerminate={()=>fail('The photo reader stopped. Your photo has been kept.')}
   onMessage={event=>{
    if(finished.current)return;
    const data=readPhotoOcrMessage(event.nativeEvent.data);
    if(!data){fail('The reader returned an unreadable result. Your document has been kept.');return;}
    if(data.type==='ready'){
     if(started.current)return;started.current=true;
     try{if(!web.current)throw Error('The photo reader is not ready.');web.current.injectJavaScript(kind==='pdf'?pdfOcrInjection(base64):photoOcrInjection(base64));}catch(e){fail(e instanceof Error?e.message:'Could not read this image.');}
    }else if(data.type==='progress'){callbacks.current.onProgress(data.progress);}
    else if(data.type==='error'){fail(data.message);}
    else{finished.current=true;callbacks.current.onResult(data.lines);}
   }}/>
 </View>;
}
