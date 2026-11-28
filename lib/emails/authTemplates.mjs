// Supabase owns all tokens, links, expiry, and security event triggers.
const flows={
 confirmation:['Confirm your email address','Confirm your email to complete your account setup.','Confirm my email','link'],
 invite:['You have been invited','Accept your invitation to create an account.','Accept invitation','link'],
 magic_link:['Your secure sign-in link','Use the link to sign in. It can only be used once.','Sign in','link'],
 recovery:['Reset your password','Use the secure link to choose a new password.','Reset password','link'],
 email_change:['Confirm your new email address','A change to your account email was requested. Confirm only if you requested it.','Confirm email change','link'],
 reauthentication:['Your verification code','Use this code in the app or website to verify your identity before a sensitive action.','','code']
};
const alerts={
 password_changed:['Your password was changed','The password for your account was changed.'],
 email_changed:['Your email address was changed','Your account email address was changed.'],
 phone_changed:['Your phone number was changed','The phone number on your account was changed.'],
 mfa_factor_enrolled:['A verification method was added','A sign-in verification method was added to your account.'],
 mfa_factor_unenrolled:['A verification method was removed','A sign-in verification method was removed from your account.'],
 identity_linked:['A sign-in method was linked','A sign-in method was linked to your account.'],
 identity_unlinked:['A sign-in method was removed','A sign-in method was removed from your account.']
};
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function authTemplateConfig(brand='Tradarr'){
 // Exclude braces to avoid injecting Supabase template expressions from the brand setting.
 if(typeof brand!=='string'||brand.trim()!==brand||!brand||brand.length>60||/[\x00-\x1f\x7f{}]/.test(brand))throw Error('Invalid brand name');
 const b=esc(brand),config={};
 const layout=(title,body,action,kind)=>'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#F0F4F2;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#102C30"><div style="max-width:580px;margin:auto;background:white;border:1px solid #DFE8E4;border-radius:20px;padding:28px"><h2 style="font-size:28px;margin:0">'+b+'<span style="color:#D97955">.</span></h2><p style="color:#28605D;letter-spacing:1px;font-size:12px;margin-top:30px">ACCOUNT SECURITY</p><h1 style="font-size:25px">'+esc(title)+'</h1><p style="font-size:16px;line-height:1.6;color:#50636A">'+esc(body)+'</p>'+action+'<p style="font-size:13px;line-height:1.5;color:#50636A">'+(kind==='alert'?'If you did not make this change, open the official app or website directly to secure your account and contact support.':'If you did not request this action, ignore this email. Never share verification links, codes or passwords.')+'</p></div></body></html>';
 for(const [key,[subject,body,cta,kind]] of Object.entries(flows)){
  const action=kind==='code'?'<p style="font-size:28px;font-weight:bold;letter-spacing:5px">{{ .Token }}</p>':'<a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:15px 24px;border-radius:24px;background:#102C30;color:white;text-decoration:none;font-weight:bold">'+esc(cta)+'</a>';
  config['mailer_subjects_'+key]=brand+' · '+subject;config['mailer_templates_'+key+'_content']=layout(subject,body,action,kind);
 }
 for(const [key,[subject,body]] of Object.entries(alerts)){
  config['mailer_subjects_'+key+'_notification']=brand+' · '+subject;
  config['mailer_templates_'+key+'_notification_content']=layout(subject,body,'','alert');
  config['mailer_notifications_'+key+'_enabled']=true;
 }
 return config;
}
