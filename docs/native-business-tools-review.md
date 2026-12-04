# Native business tools review

The tools continue to use the existing owner-scoped tables and native screens. No migrations, public links, outreach, or live writes are required to review these changes.

## Checks before a signed release
- **Quote Workbench → Quotes:** Try an older saved scope with previously itemised labour/materials/markup; make a new scope with exclusions and an assumption, reopen the draft without a connection, and compare its estimate with the editable quote's figures.
- **Job Command Centre:** Open an accepted standard job and urgent callout. Add missing starter tasks alongside old plain-text tasks; complete a task and check the To do/Done views, including after an intentionally dropped response.
- **Repeat Customer Engine:** Find a saved customer, try an impossible date, save a real future reminder, move it into Completed and reopen it. Open a manual message and confirm private notes are absent.
- **Smart Diary → Grid:** Try enabled and closed working days, existing appointments, travel buffers and already published openings. Confirm review does not publish. Add a conflicting staging appointment before submission and check the live client recheck blocks it. Test UK summer and autumn hours with the phone set to a non-UK zone. The most recent schedule is rechecked in the client; this is not an atomic reservation across two devices.
- **Document Vault:** Try an impossible expiry before upload. Simulate loss of the storage acknowledgement and then loss of the metadata acknowledgement; retry the same file/details and verify one private object and one record. Open via signed URL. Delete a dedicated staging file and verify the metadata is removed before the binary.
- **Money Hub, Assistant and Insights:** Record a staging part payment and review the real remainder; compare a historical paid status without a matching ledger entry. Check 30/90-day quote results against known sent, accepted, and declined fixtures.
- **Crew Operations:** Confirm only accepted workers on your postings can be used. Enter decimal shift time and an optional rate. Check seven-day totals, missing-rate treatment and failure on a future date or lost account connection.
- **Business Booking Profile:** Preview the exact private text card, opt in or out of public phone, and ensure there is no generated booking URL or change to the public profile.
- **Opportunity Radar:** Compare true zero-distance and unmeasured offers, set distance and value filters, and confirm expired/closed work cannot surface as an active match.
- **Growth Toolkit:** Reopen a saved plain template and create a reusable tokenised message. Personalise one message, confirm contact permission, open the native share sheet, and cancel without sending. Invalid or unfilled fields must block the action. A recipient entered in the preview must not be saved in the template.

Automated local checks use synthetic authenticated owners and mocked network/storage/share ports. They exercise the native component controls, not actual signing, physical keyboards, share sheets, production data or live Supabase permissions. No real contact outreach is part of this review.
