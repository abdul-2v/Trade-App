# Native job journeys: review-only

From the review checkout, install the lockfile dependencies, then run `npm run start:job-preview`. Open the Metro QR in Expo Go on the same network, or use the iOS/Android emulator from Expo. In **Job journeys**, choose a sample stage; **Customer** and **Tradesperson** switch perspectives without changing the job. Open a suggested tool, then use Back to return to the same stage. The two stopped paths (cancelled, expired) are separate from paid work.

The review entry is explicit: `EXPO_PUBLIC_TRADARR_JOB_PREVIEW=1`. Ordinary start/build without it selects the regular application. Do not put the variable in a shared EAS profile or publish it to a regular update channel. The preview imports neither the regular app nor its Supabase client. Its links open read-only, local examples, not the live document or payment screens; no marketplace rows, credentials, notifications, GPS, messages, calls, invoices, payments or customer records are created. The sample appointment is Tuesday 15 December, 10:00–11:30 GMT. A suggested time is displayed separately from the confirmed booking. The £227.88 total reconciles to a £50 deposit and £177.88 final balance.

Separate normal-app handoffs on real job details:
- Customers can open FirstFix with the current job title/trade, quotes scoped to this job, a local private snag list scoped to job/account, or issued invoices/receipts scoped to this job. Existing appointment and on-the-way controls remain in the job detail.
- Tradespeople can prepare a job-titled quote, open the booking week in Diary, use the arrival estimate already in Job Details, start the Materials planner and relevant job paperwork with the job title, and open/create invoices scoped to the accepted job. Quote sending still requires selecting the accepted recipient and confirming. Creating a materials list or drafting paperwork never publishes anything to the customer.
- Back from a customer tool returns to the selected request; returning from a trade tool restores its original job detail once loaded, provided the job is still available to that tradesperson.

Quick checks:
```sh
npm run typecheck
npm run test:job-preview
node scripts/test-mobile-screen-layout.cjs
CI=1 EXPO_PUBLIC_TRADARR_JOB_PREVIEW=1 npx expo export --platform ios --max-workers 1 --no-bytecode
```

The native preview does not by itself verify installed phone behaviour, production data access, payments or delivery. No database migrations are required for this branch.
