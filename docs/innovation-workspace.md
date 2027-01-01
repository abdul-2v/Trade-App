# Tradar Smart workspace – initial release

Available in the existing customer Discover and tradesperson Tools categories, with individual search entries and a Smart workspace hub for saved/shared records. The two clients use the same calculation and repository modules and the same authenticated Supabase schema.

## Included workflows

- **Trade Relay:** link a regular or urgent job, prepare a limited handover, confirm customer permission on the tradesperson side, find public specialists by outward postcode, invite an exact public profile or share a revocable one-time code, receive and review responses. No job reassignment or quote acceptance is automatic.
- **StockLock:** choose a saved merchant, exact SKU and quantity; record actual confirmation reference, collection-ready time and expiry, open the official merchant page and create a draft materials list. Not a live stock API or automatic purchase.
- **Assist Circle:** one-record invitation with explicit view-only or coordination scope, response, expiry and revocation. No payment/legal authority or account-wide access.
- **LiveFix:** consultation brief, linked job, proposed time, direct public-profile invitation and existing HTTPS meeting link, response/next steps. No hosted video infrastructure or charge automation.
- **Surplus Local:** publish safe unused material categories with approximate area, condition, quantity, price and expiry; browse/filter, match exact product names to a trade user's private kit needs, request collection, seller review and automatic unpublish on accepted enquiry. No payment, exact-address publication or hazardous goods.
- **PartLens:** local OCR of a selected label with user-confirmed exact model/reference, manufacturer source and optional materials draft.
- **BeforeCover:** private photo and permanent measured reference, later comparison photo with adjustable scale/shift/opacity. Only historical evidence; no concealed-service detection or drilling clearance.
- **RoomBuild:** manual rectangular or irregular measured outline, import saved camera measurement values, area/perimeter/deductions/waste/pack estimates, visual plan and optional materials draft. Full native room reconstruction remains future work.
- **RouteFit:** measured clearance and bounded sampled 2D upright rectangle path around a right-angle corridor, visual path when found. Not a guaranteed move or lifting/safety approval.
- **SupplierCheck:** exact SKU three-way order/delivery/invoice reconciliation, editable explicit OCR-derived rows, price and undelivered-value discrepancies. No ledger write/payment.
- **VanReady:** local camera-photo QR decoding for equipment IDs, manual check-in and required-versus-packed comparison. Not GPS or a tool safety certification.
- **Recall Radar:** GOV.UK public alert search with brand+model only, links to official notices, explicit opt-in workspace-open checks cached for 24 hours. No background push or automatic safety conclusion.
- **WeatherWindow:** imported/pasted forecast CSV with timezone, source, temperature and precipitation probability; contiguous candidate windows using stated product thresholds. Licensed real-time weather feed not configured.
- **InstrumentLens:** real user-imported CSV or local OCR, reviewed timestamp/value/unit, summary statistics and private original photo. No generated readings or certification.
- **Finish Preview:** selected photo with adjustable illustrative colour or reference texture region; save product specification. Not a photorealistic material model or precise colour match.

## Privacy and reliability

All records are account-owned by default. Shared invitation access is limited to the single chosen record; privileged mutations use private-schema functions behind authenticated security-invoker API wrappers. Public surplus offers contain only deliberate listing information. No new code reads exact home addresses, uploads photos to an external AI service, contacts merchants or pays bills. Photos are JPEG-resized on-device/browser before explicit save. Revisions and confirmed write IDs prevent stale edits and duplicate creation. Reopening records across devices uses the same database; the older Camera Measure history remains device/browser-local.

Migrations are tracked in the native repository, which is the shared Supabase migration source. No changes to existing job/payment records are needed. Commercial supplier, live video, background recall alerts, real-time weather and full native AR/3D integrations require separate provider/device verification and are not claimed as complete.

Regression checks: `node scripts/test-innovation.mjs` and `node scripts/test-innovation-repo.mjs`. Native menu fixture tests exercise all direct destinations across five viewports. No physical device measurement, real merchant booking, actual remote video, payment or live customer record was used for automated testing.
