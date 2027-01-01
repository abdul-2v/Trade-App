// Only normalize printed label separators or whitespace around a visible
// decimal point. Never replace a character with a guessed digit or insert
// a missing decimal. Keep the original line separately for review evidence.
export function normalizeReceiptFinancialText(value){
 let text=String(value||'').trim().replace(/\s+/g,' ');
 const labels=/^(?:[|‘’“”'":*#]+\s*)?(?:grand\s*total|gross\s*(?:total|amount)|invoice\s*total|final\s*total|sub\s*total|net[t]?\s*total|total|amount\s*(?:paid|due|payable|to be paid)|amt\s*(?:due|payable)|balance\s*(?:due|payable|outstanding)|vat|tax|gst|sales\s+tax|rounding|round\s+adj|rnd\s+adj)\b/i;
 if(!labels.test(text)&&!/^total(?:amt|amount)(?:payable|due|incl)\b/i.test(text))return text;
 text=text.replace(/^[|‘’“”'":*#]+\s*/,'');
 text=text.replace(/^totalamtpayable\b/i,'Total amount payable').replace(/^totalamountpayable\b/i,'Total amount payable').replace(/^totalamtdue\b/i,'Total amount due').replace(/^totalamountdue\b/i,'Total amount due');
 text=text.replace(/(\d)\.\s+(\d{2})(?=\s*(?:[A-Z]{2,3})?$)/i,'$1.$2');
 return text;
}
