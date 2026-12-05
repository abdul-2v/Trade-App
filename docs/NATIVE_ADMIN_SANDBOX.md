# Test jobs and messages on a native admin account

Sign in with an account that already has the server-managed Tradarr staff grant. Open **Jobs** (Activity for a customer) or **Inbox → Messages**, then tap **Admin sandbox**. The protected Admin Gateway overview also contains the shortcut. Complete the same authenticator check used by the Admin Gateway. A normal account does not get the entry; a staff session below AAL2 opens the challenge, not the sandbox. Access is checked against the current verified account again when returning from the background.

The workspace has 13 different test jobs and 13 linked conversations, one for each stage. The Customer and Tradesperson switch keeps the current job or conversation selected and flips which bubbles are yours. Open a job, its conversation, and return using **View test job**. Try changing status as the corresponding role and switch back: the new stage appears in both views and a local status note is added. Try a test reply on an open job or aftercare; cancelled and expired threads are read-only. The **Reset sandbox** control restores the original examples. Leaving discards changes for that visit. Use made-up text, not real customer data.

The sandbox does not create, look up, or mutate real jobs, addresses, quotes, invoices, inbox threads, notifications, or payment records. Only the sign-in and administrator assurance checks use the real authentication service. No emails, messages, external routes or payments are processed by sandbox actions. No database migration or permission grant is required.

## Verification

Run `node scripts/test-admin-sandbox.cjs` (included in `npm run test:native-tools`). It mounts the actual Inbox and sandbox, exercises the Jobs entry, mocks the real staff/MFA service, denies AAL1/ordinary and mismatched identities, confirms 13 jobs and linked messages, switches sender and recipient, verifies exact job links and stage transition guards, exercises read-only closure and reset, and fails if a sandbox interaction calls a real data API.

A repository branch, local test, or bundle is not a signed build. The current EAS controlled preview workflow is launched manually; it fingerprints native code then finds/builds an internal iOS preview or publishes an OTA to its existing compatible preview runtime. This change does not dispatch that workflow or publish an update.
