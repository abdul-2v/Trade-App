import React,{useEffect,useRef} from 'react';
import {View} from 'react-native';
import {WebView} from 'react-native-webview';
import {QR_READER_SOURCE} from './lib/innovationQrSource.mjs';
const HTML='<!doctype html><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; script-src \'unsafe-inline\';"><script>'+QR_READER_SOURCE+'</script><script>window.readTag=function(b64){var image=new Image();image.onload=function(){try{var c=document.createElement("canvas");c.width=image.naturalWidth;c.height=image.naturalHeight;var ctx=c.getContext("2d",{willReadFrequently:true});ctx.drawImage(image,0,0);var pixels=ctx.getImageData(0,0,c.width,c.height);var result=jsQR(pixels.data,c.width,c.height,{inversionAttempts:"attemptBoth"});window.ReactNativeWebView.postMessage(JSON.stringify({value:result?result.data:null}));}catch(e){window.ReactNativeWebView.postMessage(JSON.stringify({value:null}));}};image.onerror=function(){window.ReactNativeWebView.postMessage(JSON.stringify({value:null}));};image.src="data:image/jpeg;base64,"+b64;};</script>';
export default function InnovationQrReader({base64,onResult}:{base64:string;onResult:(value:string|null)=>void}){
 const ref=useRef<WebView>(null),done=useRef(false),latest=useRef(onResult);latest.current=onResult;
 const finish=(x:string|null)=>{if(!done.current){done.current=true;latest.current(x);}};
 useEffect(()=>{const t=setTimeout(()=>finish(null),12000);return()=>clearTimeout(t)},[]);
 return <View pointerEvents="none" style={{position:'absolute',left:0,top:0,width:1,height:1,opacity:.01}}><WebView ref={ref} source={{html:HTML}} originWhitelist={['*']} incognito javaScriptEnabled domStorageEnabled={false} mixedContentMode="never" allowFileAccess={false} allowUniversalAccessFromFileURLs={false} onShouldStartLoadWithRequest={r=>r.url==='about:blank'||r.url.startsWith('data:text/html')} onLoadEnd={()=>ref.current?.injectJavaScript('window.readTag('+JSON.stringify(base64)+');true;')} onError={()=>finish(null)} onMessage={e=>{try{const v=JSON.parse(e.nativeEvent.data).value;finish(typeof v==='string'?v:null);}catch{finish(null);}}}/></View>;
}
