import type {ReceiptObservation} from './receiptScanner.mjs';
export const PHOTO_OCR_BASE:string;
export const PHOTO_OCR_MAX_BASE64:number;
export const PHOTO_OCR_HTML:string;
export function photoOcrInjection(base64:string):string;
export function readPhotoOcrMessage(raw:string):{type:'ready'}|{type:'progress';progress:number}|{type:'error';message:string}|{type:'result';lines:ReceiptObservation[]}|null;

export function stretchReceiptContrast(pixels:Uint8ClampedArray):boolean;

export function normalizeReceiptLighting(pixels:Uint8ClampedArray,width:number,height:number):boolean;

export function candidateQuality(data:unknown):any;
export function candidateWarnings(first:any,second?:any):string[];
