# Native Tools review, 4 December 2026

This is a review branch, not an App Store, Play Store or production update. All interaction tests use fictional local records or mocked services.

## What to try

- **Tradesperson → Tools:** Quick start opens the real invoice, booking and quote composers. Browse the five categories, or search for a job action. Searching for “RAMS” opens a choice of Risk assessment and Method statement. Job playbooks link to the actual tools for pricing, getting ready for site and closing out work. Back to Tools remembers the current category, playbook or search; the Tools tab starts from the top.
- **Quote Studio → Quotes:** Save a reusable scope with inclusions, exclusions, labour and materials, then use it in an editable quote. A quote is not sent when it is handed over.
- **Job Command Centre / Repeat Customer Engine:** Run a staged checklist for an accepted job; review due and future reminders separately. Drafting a follow-up never sends it automatically.
- **Diary / Working Hours / Smart Diary:** Review private and accepted bookings on a UK week. Copy recurring opening times, then explicitly publish. Smart Diary excludes visits and published slots inside working hours and opens a Grid draft for review. Publishing is explicit.
- **Documents / Vault:** Pick a job-specific template, enter structured work information, correct section errors, and review the named PDF. Vault stores private files; an unconfirmed upload does not silently delete the original file or create duplicate metadata.
- **Materials / Merchant comparison / Profit:** Start with real jobs or quote materials, share outstanding items without sharing the site address, and compare only confirmed matching supplier prices. Profit distinguishes invoiced figures from recorded expenses.
- **Customer book / Money Hub:** Use contact-specific history, open a linked saved invoice and return to the contact. The collections view uses confirmed ledger entries, including part-payments, and distinguishes older “paid” labels from recorded cash.
- **Customer → Discover:** OneJob has editable, dated project stages; FirstFix produces a structured private repair brief and opens trade browsing without sharing it. Budget separates actual costs and remaining estimates. Snag lists can share open items without including private notes.

## Engineering checks

```sh
npm ci --no-audit --no-fund
npm run typecheck
npm run check:syntax
npm run check:ux
npm run test:logic
npm run test:native-tools
TRADARR_TEST_PLATFORM=android node scripts/test-native-tool-entrypoints.cjs
TRADARR_QA_MATERIAL_CREATE=1 node scripts/test-materials-checklist-retry.mjs
TRADARR_QA_VAULT_STORAGE_ACK=1 TRADARR_QA_VAULT_VALIDATE=1 TRADARR_QA_VAULT_RETRY=1 TRADARR_QA_VAULT_DELETE=1 node scripts/test-document-vault-ack.mjs
# Use a real local Chrome/Chromium and pdftotext for A4 layout checks.
CHROME_BIN=chromium node scripts/test-native-document-screen.mjs
```

The Tools menu is tested by exercising the actual JSX callbacks for 32 trader tools and 15 customer tools across five size/text profiles. A React Native Web rendering fixture also checked the same Tools hub at 320, 360, 390, 430 and 768 px. This confirms the measured layout in those fixtures, not performance or visual accuracy on a physical phone.

## Still required to call this released

Use a signed preview on a physical iPhone and Android phone, including OS PDF sharing, keyboard dictation, high text scaling and a screen-reader pass. Test authenticated two-role actions with isolated fixtures before publishing. Do not use live marketplace jobs or send live notifications to prove test paths.

### OneJob save and route retry
The OneJob test simulates a project save that commits before the acknowledgement is lost, then withholds the receipt too. A retry reuses the same project ID. A separate editing case verifies a lost update acknowledgement, and a conflicting revision keeps the user's unsaved work. The Route Planner gives an explicit same-draft retry instruction when a publication is uncertain.

FirstFix now reuses the same private repair-brief ID after an uncertain save, and does not delete a photo on an ambiguous attachment timeout. Its screen fixture verifies both the positive receipt and the case where a write could still commit after the read.

### Visual pass
Invoices and Quotes now have distinct workspaces, one clear primary action and a separate payment or decisions summary. Summary cards wrap rather than squeezing at narrow widths. Materials and OneJob show progress from the real checklist/stage counts and expose that progress to assistive technology.
