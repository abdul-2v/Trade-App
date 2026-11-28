// Only fixed service copy: never render user-supplied notification bodies or private data.
const events=Object.freeze({
 job_offer:['New Tradarr job opportunity','A new job invitation is available. Sign in to review the request.'],
 job_accepted:['Your Tradarr job was accepted','A job request has been accepted. Open your workspace for the next steps.'],
 job_status:['Your Tradarr job has an update','The status of a job has changed. Sign in to review its latest progress.'],
 appointment:['Your Tradarr booking is confirmed','Your appointment has been confirmed. Sign in for the agreed details.'],
 appointment_change:['Your Tradarr booking has changed','There is a booking proposal or update. Check the latest information in Tradarr.'],
 appointment_reminder:['Your Tradarr appointment is coming up','A confirmed appointment is approaching. Check the latest booking details before travelling.'],
 quote_update:['Your Tradarr quote has an update','A quotation has been received or updated. Sign in to view the proposal and its status.'],
 invoice_update:['Your Tradarr invoice has an update','An invoice is available or has been updated. Sign in to view the document securely.'],
 message:['You have an unread Tradarr message','You have a conversation update. Sign in to read your messages privately.'],
 route_match:['A Tradarr journey opportunity is available','A route-related opportunity is available for your review.'],
 verification_update:['Your Tradarr verification has an update','There is an update to your account verification or credentials. Sign in to review it securely.'],
 support_update:['Your Tradarr support case has an update','There is an update to your support case. Sign in to read confidential details.'],
 admin_notice:['An important Tradarr account notice','There is an account-related notice waiting in your workspace.'],
 crew_update:['Your Tradarr Crew request has an update','There is an update to a Crew request or application. Sign in for details.'],
 welcome:["Welcome to Tradarr","Your email address is confirmed. Open your account to complete your profile and get started."],
 support_ack:["We received your Tradarr support request","Your case has been received. You can track its progress securely in your account."],
 deletion_requested:["Your account deletion request was received","We have received your request. Your account has not yet been deleted."],
 deletion_review:["Your account deletion request is under review","We are reviewing your request and any records that must be retained."],
 deletion_ready:["Your account deletion request has progressed","Your request is ready for further processing. Your account has not yet been confirmed deleted."],
 deletion_declined:["Your account deletion request has an update","A decision has been recorded. Sign in for details."],
 scope_change:["A job scope change has an update","Review the proposed change or decision in your workspace."],
 handover:["A job handover has an update","Review the completion record or follow-up in your workspace."],
 invoice_paid:["Your invoice was marked paid","Your tradesperson marked an invoice as paid. Check your account."],
 payment_recorded:["A payment was recorded on an invoice","A payment entry was recorded by the tradesperson. This is not an independent bank or card-payment confirmation."],
 invoice_overdue:["An invoice may be overdue","Our records show an issued invoice with an outstanding balance past its due date. If already paid or disputed, contact your tradesperson."],
 subscription_started:["Your Tradarr subscription is active","Your store-backed membership has been verified and activated. Review your subscription details."],
 subscription_renewed:["Your Tradarr subscription was renewed","Your verified membership period has been extended. Check your subscription and store receipts."],
 subscription_cancelled:["Your Tradarr subscription was cancelled","Cancellation has been recorded. Access may continue until your current period ends."],
 subscription_expired:["Your Tradarr subscription has ended","Your membership is no longer active. Check your account and store subscription."],
 subscription_reminder:["Your Tradarr membership period is ending soon","The currently recorded period ends in around three days. Check your store for renewal or cancellation details."]
});
export const emailKinds=Object.freeze(Object.keys(events));
const escapeHtml=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function renderEmail(kind,origin,branding={}){
 const brand=branding.name??'Tradarr';
 if(typeof brand!=='string'||brand.trim()!==brand||brand.length<1||brand.length>60||/[\x00-\x1f\x7f]/.test(brand))throw new Error('Invalid brand name');
 const brandHtml=escapeHtml(brand);
 const replaceBrand=s=>s.replace(/Tradarr/g,()=>brand);
 if(!Object.hasOwn(events,kind))throw new Error('Unsupported event');
 if(typeof origin!=='string'||!/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}\/?$/i.test(origin))throw new Error('Verified HTTPS origin required');
 const url=origin.replace(/\/$/,'')+'/app';
 const [subject,body]=events[kind].map(replaceBrand);
 const text=[subject,'',body,'','Open '+brand+': '+url,'','This is a service notification, not a promotional email. Never send passwords or payment details by email.'].join('\n');
 const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;padding:24px 12px;background:#F0F4F2;color:#102C30;font-family:Arial,Helvetica,sans-serif"><div style="max-width:580px;margin:0 auto;border:1px solid #DFE8E4;border-radius:20px;background:#fff;overflow:hidden"><div style="padding:24px 28px;font-weight:800;font-size:28px;border-bottom:1px solid #DFE8E4">'+brandHtml+'<span style="color:#D97955">.</span></div><div style="padding:28px"><p style="font-size:12px;color:#28605D;font-weight:bold;letter-spacing:1px">ACCOUNT UPDATE</p><h1 style="font-size:25px;line-height:1.25;margin:12px 0">'+escapeHtml(subject)+'</h1><p style="font-size:16px;line-height:1.6;color:#50636A">'+escapeHtml(body)+'</p><a href="'+escapeHtml(url)+'" style="display:inline-block;background:#102C30;color:#fff;padding:15px 25px;border-radius:24px;text-decoration:none;font-weight:bold">Open '+brandHtml+'</a><p style="color:#50636A;font-size:12px;line-height:1.5;margin-top:25px">Never share your password, payment details or recovery codes by email.</p></div><div style="padding:16px 28px;background:#F0F4F2;font-size:12px;color:#50636A">'+brandHtml+' · Account service notification</div></div></body></html>';
 return {subject,text,html};
}
export function retryableStatus(status,code){return status===408||status===429||status>=500||(status===409&&code==='concurrent_idempotent_requests');}
