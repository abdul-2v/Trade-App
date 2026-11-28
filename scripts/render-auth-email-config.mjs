// Prints JSON for manual inspection; never changes live authentication settings.
import {authTemplateConfig} from '../lib/emails/authTemplates.mjs';
const brand=process.argv[2]||process.env.TRADARR_BRAND_NAME||'Tradarr';
console.log(JSON.stringify(authTemplateConfig(brand),null,2));
