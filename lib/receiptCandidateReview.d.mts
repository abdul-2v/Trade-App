import type {ReceiptObservation} from './receiptScanner.mjs';
export function needsSecondReceiptReading(lines:ReceiptObservation[]|null|undefined):boolean;
export function compareReceiptReadings(primary:ReceiptObservation[]|null|undefined,alternate:ReceiptObservation[]|null|undefined):ReceiptObservation[];
