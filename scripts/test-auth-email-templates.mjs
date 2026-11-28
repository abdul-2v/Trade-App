import assert from 'node:assert/strict';
import {authTemplateConfig} from '../lib/emails/authTemplates.mjs';
const config=authTemplateConfig('Example & Co');
assert.equal(Object.keys(config).length,33);
for(const key of ['confirmation','invite','magic_link','recovery','email_change'])assert.ok(config['mailer_templates_'+key+'_content'].includes('href="{{ .ConfirmationURL }}"'));
assert.ok(config.mailer_templates_reauthentication_content.includes('{{ .Token }}'));
assert.ok(!config.mailer_subjects_reauthentication.includes('{{ .Token }}'));
for(const [k,v] of Object.entries(config)){
 if(k.startsWith('mailer_notifications'))assert.equal(v,true);
 if(k.startsWith('mailer_templates')){assert.ok(v.includes('Example &amp; Co'));assert.ok(!v.includes('<script'));if(k.includes('_notification_'))assert.ok(!v.includes('{{ .ConfirmationURL }}')&&!v.includes('{{ .Token }}'));}
}
assert.throws(()=>authTemplateConfig('bad\nheader'));assert.throws(()=>authTemplateConfig('{{ .Token }}'));
console.log('13 auth/security templates, provider-owned token placeholders and brand validation passed');
