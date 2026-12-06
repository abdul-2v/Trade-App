# Tradarr release test plan

**Environment:** staging/test accounts only; do not send real customers to demo profiles.
**Tester:** one customer, one real tradesperson, two physical phones, Supabase dashboard for records and GitHub Actions / Expo for build status.

## Quick cross-platform smoke check

Use the normal GitHub auto-update for the iPhone development session and the current website deployment. Record both commit IDs before comparing results. No separate Expo account connection is needed for this development check.

1. In the ordinary customer Activity screen, check a quote awaiting a decision, a booked visit, and a paid or completed request. The labelled examples **Hallway pendant replacement** (£165 quote) and **Service composite front door** (paid) cover the first and last. Open the quote from the correct job, then check Visit, Documents, and the review preview under More on the appropriate examples.
2. In a booked example, open Message and raise the phone keyboard. Check that the composer and the left and right edges of Inbox stay on-screen; repeat for the tradesperson role. Check a narrow phone and increased text size. These labelled fixtures are for layout and interaction checks, not evidence that ordinary test edits currently sync.
3. For actual sync acceptance, use separate designated test participants in a controlled test environment. Accept one exact offer on the website and verify the same job reference on the phone after foregrounding and after reload. Reply from the phone and verify the website shows that exact reply once, including after reload. No real customers, payments, or notifications should be involved.

Record each result as automated simulation, browser, or physical-device evidence. A successful build or seeded example never counts as a signed-in delivery, payment, or cross-device workflow test.

## A. Build and authentication
- [ ] Latest GitHub Actions TypeScript check completed successfully
- [ ] Expo native compatibility is clean, and latest OTA update is visible on phone
- [ ] New customer can register, verify email, sign in, sign out and sign back in
- [ ] New tradesperson can register, select trade, verify email, and publish business profile
- [ ] Correct role is restored after force-closing / restarting the app
- [ ] With the same account signed in on phone and website, normal phone sign-out removes only that phone’s session and phone alerts; the website stays signed in after refresh. Repeat with website sign-out.
- [ ] Forgot password email request works with a registered test account
- [ ] Latest recovery link or six-digit code is accepted and new password works after sign-out
- [ ] Old password is rejected after reset; expired/used links show clear errors
- [ ] Account deletion service exists but its full device confirmation flow remains unverified; native deep links still need physical-device testing

## B. Customer discovers a real tradesperson
- [ ] With no real map presence, customer sees honest empty state, not fictional available professionals
- [ ] Preview demo requires deliberate opt-in and is clearly labelled
- [ ] With real map presence, customer sees the genuine profile with correct trade
- [ ] Available/offline states reflect the Supabase availability records
- [ ] Denying GPS labels fallback distances correctly and never claims they are from device
- [ ] Search, map pins, filters and List view work
- [ ] Save a genuine professional, reopen their profile, un-save it
- [ ] Account > Saved tradespeople shows the persisted list after re-login
- [ ] Demo profiles cannot be saved or phoned

## C. Normal job journey
- [ ] Customer can send a genuine booking request from a real profile
- [ ] An offer appears in only the intended tradesperson's Jobs screen
- [ ] Tradesperson accepts or declines; customer sees correct status
- [ ] Two attempted accepts cannot assign a job to two tradespeople
- [ ] Both sides can message each other and see their own message history
- [ ] Disconnect and reconnect the network during a send and during a reschedule decision. Confirm the app does not add duplicate messages or claim a failed booking was approved.
- [ ] Database role can INSERT genuine messages but cannot UPDATE a sent message's author or text
- [ ] Job moves through accepted, en_route, arrived and completed
- [ ] Only assigned tradesperson can change job status
- [ ] Customer can cancel subject to the correct current status
- [ ] A completed real job can receive one authentic review
- [ ] After app restart, all statuses and reviews remain consistent

## D. Urgent job journey
- [ ] Customer can submit an issue; default is blank rather than an invented leak
- [ ] With a genuine online trade, request is sent and acceptance works
- [ ] When there are no real available trades, show unavailable state; do not create a fake match
- [ ] Failed network lookup is distinct from no available trades
- [ ] Customer can retry, browse or post flexible request
- [ ] Tradesperson location tracking is authorised and limited to active matching jobs
- [ ] Cancelling a live request stops further offers / progress
- [ ] Delay the accepted trader’s profile response while the customer cancels. The cancelled request must not reopen when the profile response arrives.
- [ ] Before any fresh authorized fix, and after tracking stops or expires, the urgent map shows location unavailable and never draws a fallback marker for that trader.

## E. Flexible / Street Run
- [ ] A flexible request is stored in jobs and is visible to eligible tradespeople
- [ ] When no candidate exists, request remains honestly posted rather than pretending to be booked
- [ ] No invented prices, guaranteed savings, detours, grouped homes or time slots appear
- [ ] Tradesperson acceptance creates a valid real job; final price is agreed between parties
- [ ] Road route previews remain labelled estimates until the private Google Routes key is configured and real route responses verified; no monetary savings are invented

## F. Merchant and location map
- [ ] Tradesperson GPS location pin and work-area pin display separately
- [ ] "Centre on me" returns to the right position
- [ ] Closest merchants sort by straight-line miles and directions work
- [ ] Plumbing and electrical suppliers are filtered correctly; shared shops appear for both
- [ ] Leicester fallback works when Overpass fails
- [ ] Other cities show meaningful unavailable/retry states and results when the data source works
- [ ] Precise live coordinates cannot be queried publicly when trade is offline or stale
- [ ] Exact job address is visible only to authorised job participants

## G. Support and account
- [ ] Contact support validates category, subject and message
- [ ] Submitted request appears in Supabase support_requests for the owner
- [ ] Another logged-in user cannot read the request
- [ ] Support queue is checked by an operator before inviting real users
- [ ] Notification preferences are not mistaken for functioning native push
- [ ] Unexpected errors have understandable next actions rather than an indefinite spinner

## H. Security and launch gate
- [ ] Supabase security and performance advisors reviewed
- [ ] Enable leaked-password protection and verify
- [ ] Audit RLS across jobs, offers, conversations, messages and exact location tables using distinct test accounts
- [ ] Check the app doesn't expose service_role secrets
- [ ] Verify authenticated writes on profiles, availability and message tables through the actual mobile client
- [ ] Verify tradespeople cannot directly edit is_verified, is_insured, rating or review_count
- [ ] Add privacy policy, terms, report/block and emergency escalation process
- [ ] Test on smaller iPhone and Android, with poor internet and app force-close
- [ ] Only launch after successful real end-to-end booking and user acceptance tests

**Go/no-go:** Do not mark as launch-ready merely because all UI screens render or Expo publishes an OTA update. Confirm the live customer-to-tradesperson loop and safety controls first.

## New bookings, messaging and journey acceptance criteria (not yet device-tested)

- [ ] Provider publishes weekday working hours; customer sees free suggestions excluding a scheduled private diary booking.
- [ ] A date with no provider hours remains a **preferred request**, not a guaranteed available slot.
- [ ] Customer chooses a real future time/duration and professional acceptance creates exactly one linked diary booking.
- [ ] Conflicting acceptances and overlapping Grid requests fail without double-booking.
- [ ] Customer proposes an alternative time; professional accepts; both see the same saved UK time. Proposer cannot self-approve.
- [ ] Cancelling an accepted job cancels its linked appointment; direct deletion of linked bookings is disallowed.
- [ ] Both sides send a text, a photo-only message and a text-with-photo message; message read receipts and unread badges update.
- [ ] Retry a failed send without duplicate content, load older messages without being forced to the bottom, test offline/online reconnection.
- [ ] Unauthorized third account cannot view private chat attachments or read nonparticipant messages.
- [ ] A professional publishes an On My Way or Street Run window anchored to an existing diary event. Incorrect trade and cancelled anchors are rejected.
- [ ] Customer posts a matching flexible request; professional accepts without a fake confirmed appointment, ETA or price.
- [ ] Proposed route visit fits the published window and 15-minute inter-job buffer, then appears on the journey board.
- [ ] On My Way opens directions through extra visit to the saved original appointment; Street Run opens scheduled time-ordered multi-stop directions.
- [ ] Never claim route directions are an optimised travel plan or that any savings are guaranteed.

All above are separate from CI syntax, TypeScript and unit checks. See [architecture notes](docs/TRADARR_BOOKING_MESSAGING_ROUTING.md).


## I. 19 November 2026 integration verification (not yet device-tested)

**Build status:** The code commits for map clustering, quoted work, ETA updates, and auth recovery passed GitHub Actions TypeScript/Expo/logic checks. This is a build check, not proof that the workflows succeeded with two authenticated phones.

### Customer device + tradesperson device

- [ ] On separate signed-in devices, create a normal job for a genuine tradesperson. Accept exactly once; another trade must not be able to accept or change status.
- [ ] Send a quote from the linked job, then confirm the customer can review the immutable quote snapshot. Decline and request changes in separate test quotes; neither may convert to an invoice.
- [ ] On an accepted quote, convert to an invoice using the transactional RPC. Check `trade_invoices.quote_id`, `app_job_id` / `urgent_request_id`, `source`, owner, totals and `trade_quotes.invoice_id`. Tap Convert twice: exactly one invoice must exist.
- [ ] Agree a booking on both devices. Route job must refuse Start Journey until the appointment is confirmed. Confirm that simultaneous booking attempts do not overlap.
- [ ] With a confirmed On My Way or Street Run visit, select an ETA on tradesperson device and confirm customer sees approximately the same minutes and receives an in-app status alert. Update ETA, arrive, and complete; the old ETA must disappear.
- [ ] Start a Street Run with multiple matched offers. Verify capacity and time windows, exact job addresses remain private, route stop ordering follows confirmed appointments, and map directions are described as approximate rather than guaranteed.
- [ ] Zoom into clusters and back out; a single person must render as an avatar, groups should split before zoom 17 and not change grouping simply by panning.
- [ ] Disable location permission, search a postcode, and check that the map shows the searched area without claiming it is live GPS. Give permission, revisit map, and check recent/high-accuracy position fallback.
- [ ] Disable the internet after activity is loaded, return to Activity and verify a connection warning appears while last-loaded bookings remain visible; reconnect and verify updated statuses.
- [ ] Restart both apps: account type, appointments, quotes, invoice links, and messages must remain correct. Signing out on one phone must not show cached data belonging to another account.
- [ ] Inspect RLS using each signed-in role: nonowners cannot change `jobs.customer_id`, `accepted_tradesperson_id`, appointment fields, protected quote snapshots, rating/verified fields, or invoice source/quote/job links.
- [ ] Test expired Auth session, resending verification after cooldown, offline sign-in/restore, password reset, and retrying the connection. No role may default to Customer merely because its account lookup fails.

**Security configuration still required:** Enable Supabase Auth leaked-password protection in the dashboard. Existing public `SECURITY DEFINER` RPCs require a separate permission review. `tradarr_push_outbox` intentionally has RLS enabled with no client policies (service-only); don't add a public read/write policy just to suppress the linter.

**Real-device status as of this change:** unverified. No customer-to-tradesperson end-to-end journey or authenticated conversion has been performed on two phones. Apple remote push remains unavailable until native APNs credentials and a development build are available.


## J. Issued invoices, completed-job reviews and business onboarding (19 Nov 2026)

**Automated:** GitHub Actions passed typecheck, syntax, Expo dependency validation and existing logic tests for this implementation. Supabase confirmed RLS policies and invoice/review triggers exist. **End-to-end tests below still require separate signed-in devices.**

- [ ] Create a real standard booking and a separate urgent job on two accounts. Complete both, then submit a review from the customer account. Confirm each job allows exactly one review and both ratings update the tradesperson profile average/count.
- [ ] Attempt a review before completion and a review from an unrelated customer. Neither must be accepted. Two concurrent reviews for the same job must not create duplicates.
- [ ] Trader creates an invoice for the real assigned job. Before marking it sent, the customer must see no new invoice. When marked sent, it appears in **Activity > Invoices**, with correct business, job, item prices, VAT, total and due date.
- [ ] Trader marks the invoice paid; customer sees the updated status and an Inbox Activity alert. Do not claim Tradarr processed the payment; the status is self-reported by the trader.
- [ ] Customer exports the invoice PDF and checks long descriptions, special characters, multiline notes, amount calculations, branding, and small-screen layout.
- [ ] An unrelated signed-in customer must not read or guess a different customer's invoice ID, and an external/private invoice must not appear in the customer records.
- [ ] Once an invoice is issued or linked to an accepted quote, attempts to change amounts, recipient, line items or link fields must fail at the database layer. Draft external invoices may still be prepared; valid status transitions remain available.
- [ ] Tradesperson uploads a JPEG, PNG and, if available, WebP avatar within 2 MB. Check the photo appears on their public map marker, customer profile and tradesperson profile after restarting the app.
- [ ] Non-owner account cannot upload an avatar into another tradesperson's folder. File size, MIME and filename restrictions are enforced. Profile photos are public assets: check that no sensitive personal details are visible.
- [ ] Setup checklist updates as name, primary trade, photo, bio, work area and genuine working hours are completed; working-hours shortcut opens the correct editor.
- [ ] Reconnect after a temporary network failure; invoices, profile photos and customer notifications refresh without duplicate records.
- [ ] Confirm that business verification and insurance remain **admin-controlled** and cannot be self-awarded through the profile editor.

**Unfinished release prerequisites:** Two-phone customer/tradesperson tests; activation of Supabase Auth leaked-password protection; review of flagged public privileged RPCs; reliable support operations; account deletion and push credentials/development build. Don't mark the beta ready solely because GitHub checks are green.

## K. Admin moderation, analytics and safety — 19 Nov 2026

- [x] DB transaction: AAL2 staff + matching active session accepted; AAL1, missing session and mismatched identities rejected
- [x] DB rollback: account suspension prevents normal marketplace activity while retaining an appeal route
- [x] DB rollback: bilateral member blocks prevent new messages and new conversations
- [x] DB rollback: hide/restore review recalculates published rating and writes distinct audit actions
- [x] DB rollback: deletion preflight blocks erasure of an account with trade or contractual records
- [x] Admin analytics: generated 30 daily buckets and kept platform revenue unconnected (not falsely equal to trader invoices)
- [ ] Admin Gateway iOS real-device walkthrough: browse, charts, inspect user, suspend/reinstate test profile, review appeal, reply to case, verify MFA on app resume
- [ ] Test safety reports and customer confirmation on two genuinely separate accounts; verify a third account cannot read the report
- [ ] Test case deletion through its service endpoint only on disposable, eligible accounts and inspect audit/recovery outcome
- [ ] Set Supabase leaked password protection in Dashboard (Pro+), then test reset flow
- [ ] Confirm all production beta policies and legal/privacy notices before any actual launch

**Caution:** Existing real accounts and their data were not modified by the SQL rollback tests. Account deletion has a gated finaliser but no real-account deletion has been tested.

## I. Pro subscriptions and notifications (added 20 November 2026)
- [ ] Confirm the planned Free job-response allowance, paid trader benefits, boosts, and public prices before activation.
- [ ] Apple App Store / Google Play products exist, real receipts are verified server-side, and sandbox renewals/cancellations/refunds are tested.
- [ ] `checkout_live` and `enforcement_live` remain false until all purchase flows, restore purchases, and server-side job-action restrictions are working.
- [ ] A customer profile stays free, and a tradesperson cannot unlock Pro by modifying their own Supabase data.
- [ ] Admin and tester accounts can switch Customer ↔ Tradesperson without being assigned a paid entitlement.
- [ ] iPhone notification permission and native Expo push registration work in a native build.
- [ ] Send test messages and job offers, examine both Expo tickets **and delayed receipts**, and confirm failed devices are deactivated.
- [ ] Activity > Load older works; unread count remains accurate beyond 100 stored notifications.

### Native phone fit
- On a signed preview, check a 320-point iPhone layout (where supported by the installed OS), a modern notched iPhone, a 360dp Android phone, and a 480dp Android phone. Check both roles with gesture navigation, plus Android three-button navigation. Repeat with large system text/display size, keyboard opening/closing, and an Android split-window where supported.
- Verify all six tabs are available with the keyboard dismissed, no controls sit under a cutout or navigation bar, signup/recovery and chat input remain usable with the keyboard up, attachments stay inside the bubble, and every step/CTA in post-a-job can be reached. Tools and Jobs should stay still when everything fits and scroll only when necessary.
- Portrait remains the app's declared orientation. The automated matrix also uses a short wide window to exercise the layout fallback, not to claim landscape support. The automated checks are not a replacement for a signed preview on physical phones.
- Under largest supported text size, open draft and saved invoice/quote plus the professional-document preview. Add long quote feedback, then verify the PDF and every action can still be reached independently. Open an input in all three editors and confirm the keyboard leaves the field or the scrollable form usable. On the trader map, select a merchant with a long name and address and check Close, Get directions and Call shop remain reachable. Open a booking proposal from each role and verify that long labels wrap while accepting, declining, withdrawing or proposing remain reachable.

### Native motion preferences
- Cold-launch with iOS Reduce Motion or Android transition/animator animations disabled. Open Inbox, Jobs, Tools and Explore. Keep the original Inbox illustration and all controls visible; decorative motion must stay off. Change the OS setting and return to Tradarr without killing it. Verify decorative loops stop or resume and maps do not reload or change the selected filter.
- On customer Explore and trader merchant maps, test cluster, individual pin, postcode/area and recenter with Reduce Motion on and off. Reduced mode must update the same camera target without a flight. With ordinary motion, selecting a nearby merchant from the list should make one smooth move to the selected shop, keeping the directions panel, correct pin and distance guide in sync.
- Cross-check customer and trader quote/invoice line amounts with 1.5 hours at £19.95: each should show £29.93 and match the PDF. Open the issued invoice from the customer's documents, tap Preview invoice, confirm the billed customer and VAT, then use Back or Save or share PDF. Existing server totals must remain authoritative.
- In a dedicated staging customer account, open Quote Centre, interrupt the connection, then restore it and retry. For a staging quotation, rapidly tap Accept and confirm once; simulate a response lost after a committed write. The verified response should appear once and a slow refresh must not return it to Awaiting your response. Also cancel a Decline prompt and verify it makes no change.
- On a staging invoice, rapidly tap Record payment, then simulate completed ledger insert with a lost response and temporary loss of read access. Check from the visible modal and again after re-opening it; verify the same payment ID is used, only one ledger row exists, and the invoice shows its server status. Confirm it never tries to collect a card/bank payment, and verify a distinct same-amount entry uses another ID.
