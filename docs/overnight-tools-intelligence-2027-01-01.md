# Tools intelligence sprint — 1 January 2027

## Stage 1 — shared specialist calculations (01:30 UTC)

Research: [Google OR-Tools bin packing model](https://developers.google.com/optimization/pack/bin_packing), [NIST measurement uncertainty](https://www.nist.gov/itl/sed/topic-areas/measurement-uncertainty), [NIST measurement reporting](https://www.nist.gov/system/files/documents/srm/SP260-100.pdf#page=56), [NI Assembly energy units](https://www.niassembly.gov.uk/globalassets/documents/raise/publications/2017-2022/2020/economy/7820.pdf#page=56). These inform deterministic calculations; no external model, costs, or assumed accuracy.

- 130 specialist calculators across 26 trade categories share field-specific validation, nonzero small-value rendering, completion indicators, and an explicit example label when sharing demo results. A measured chart uses its actual scale. Estimates remain dependent on user measurements.
- Fourteen linear stock tools (pipe, cable, timber, sheet strip, edge band, gutter, bead, decking, glass strips, carpet, replacement pipe, machining, metal and multi-trade) use bounded branch-and-bound plus first/best-fit candidates. The optimizer consumes the entered allowance per piece, proves a minimum only if a mathematical bound or completed exhaustive search supports it, and shows purchased quantity, waste/offcut, cutting loss and utilisation. A 25,000-node/30-item exact-search cap keeps the phone responsive. Bigger lists still receive a feasible heuristic plan, not a claim of an optimum. No 2D nesting, material defects, grain, end-trim or edge safety inference.
- Quantity rounding corrects binary representation noise near whole units. A real fractional remainder still rounds up. Avoid false zero for small results; no greater physical measurement accuracy is claimed. Six comparison tools now show spread and below/above reference counts, not pass/fail. Reject fractional identical pipe runs, zero-length cut inputs disguised by trim, impossible daily/annual operating hours, and fractional fitting counts.
- 600 independent small integer fixtures compared to exhaustive enumeration and exact capacity/allocation checks; all proved minimum. Counterexample 6,5,3,2,2,2 on stock 10: prior first-fit 3, new 2. Test all 130 examples, invalid input, visual outputs and export. No physical trade testing or certification.

## Stage 2 — customer planning and prices

Research: [CMA clear pricing guidance](https://www.gov.uk/government/publications/price-transparency-cma209/providing-clear-and-accurate-information-about-prices-summary), [Citizens Advice home improvements](https://www.citizensadvice.org.uk/consumer/getting-home-improvements-done/before-you-get-building-work-done/), [MoneyHelper home improvements](https://www.moneyhelper.org.uk/en/everyday-money/budgeting/pay-for-home-improvements.html). Consumer-facing totals should include known unavoidable charges, quote details matter, and contingencies matter. No automatic VAT rate or market price.

- Price Lens: optional trader-confirmed final payable amount when VAT was excluded, preserved as a backward-compatible optional `confirmed_total` on existing private JSON quote objects. Original quoted amount remains visible. Compare and rank only matching stated scope/exclusions and known payable totals; show ties, individual missing terms and conditional deposit/balance illustration using integer pence. Unknown or legacy VAT still blocks automatic comparison. No proposal writes, quote acceptance or automatic tax assumptions.
- Budget planner: distinguish unpriced open work and blank settled spend from recorded zero, suppress false headroom when data is missing, highlight costs above estimate and show 5%, 10%, 20% rises in known unpaid costs with reserve left/shortfall (not a market prediction). Partial plans can be saved, but exports label missing values as not entered.
- Hire and snag tools: specific next-check guidance for all seven existing steps, priority and missing-location counters for open snags; preserve private notes and completion controls. No credential validation claim or data sent externally.
- Existing customer tests updated for previously shipped Camera Measure shortcut, current Tradar spelling and shared style dependency; exercised actual mocked screens with lost write acknowledgements, concurrent edits, account separation, invalid totals, confirmed totals, cost scenarios, and saving/sharing.

## Stage 3 — customer repair and appointment workflow intelligence

Research: [Citizens Advice written home-work agreement and coordination](https://www.citizensadvice.org.uk/consumer/getting-home-improvements-done/before-you-get-building-work-done/), [Planning Portal stage notices and inspections](https://www.planningportal.co.uk/applications/building-control-applications/building-control/how-to-get-approval/on-site-approval/), [Electrical Safety First](https://www.electricalsafetyfirst.org.uk/safety-advice/home-and-people/house-maintenance/first-aid/). Prompts are observations only, not instructions to test, operate or diagnose unsafe equipment; existing emergency referrals preserved.

- FirstFix: specific issue choices for 18 previously generic trades, with safe observations for all 26 categories. A user-initiated share starter includes only a validated trade/category, never saved description, address, access notes, model or images. Normal private preview/share workflow remains explicit.
- OneJob: check open target dates against London local day, show overdue/today/undated, earliest target and stage-order conflicts as advisory only. Parallel work may be valid; no automatic reschedule, confirmed booking or assumed dependency.
- Grid: date range, UK-local start-time and minimum-duration filters; validate slot start/end and exclude own/invalid slots, show duration and exact overlap advisory against user's accepted Grid enquiries. Label first-100 limit; no claim about complete local availability.
- Rescue: recheck original status and exact same trade/description across user's active normal and urgent requests before handing off a replacement draft; explicit duplicate or unavailable-check warning, no automatic posting. Keep cross-table IDs and private info scoped.

## Stage 4 — Home Passport

Research: [HSE property gas safety record guidance](https://www.hse.gov.uk/GAS/landlords/gassaferecord.htm), [HSE distinguishes service and landlord safety checks](https://www.hse.gov.uk/gas/domestic/faqlandlord.htm). Do not assume an interval or legal compliance based on a record; use the customer's confirmed service/warranty dates.

Home Passport calculates the next date from an explicitly selected interval, clamps leap years/month end and uses London calendar days; rejects invalid or incoherent dates. Separates overdue and upcoming records, flags absent due dates without inventing them, filters category. Owner-scoped reads, stale-read cancellation, exact saved-ID replay checks, single-flight writes and verified deletion prevent duplicate records or unverified success after a lost acknowledgement. Cached partial data is labelled and edits blocked until refreshed; account-change/failure clears old private records. Actual mocked screen fixtures exercise date calculation, failed ACK retry without duplicates, category filtering and exact scoped deletion. No database schema changes, new push delivery or automatic intervals.

## Stage 5 — property reviews, received quote intelligence and job timeline

Research: [CMA price transparency guidance](https://www.gov.uk/government/publications/price-transparency-cma209/providing-clear-and-accurate-information-about-prices-summary), [GOV.UK warranty and proof of purchase guidance](https://www.gov.uk/accepting-returns-and-giving-refunds), and existing server-owned quote decisions and ETA timestamp guards.

- Home Health and Digital Warranty separate service/inspection records from warranty expiry, calculate exact London calendar horizons, identify missing dates, filter by property, label expiry as recorded only and never infer statutory rights or certification.
- Quote Intelligence groups standard and urgent request identifiers independently; unknown prices are not zero. Show missing term questions, recorded validity, illustrative deposit on total, item quantities, VAT and extras. Only rank recorded totals when scope, quantities, units, valid dates and known costs match, and when the proposal snapshot is not incomplete. No automatic quote selection or acceptance.
- Job Timeline identifies type, filters active/past jobs, separates linked visits from urgent requests, computes estimated arrival from the last published ETA and its actual timestamp. Passed/stale estimates are labelled, and arrival display refreshes each minute. No live location or travel prediction.
- Exact mock tests cover customer screens and account switches, collision/isolation, declared warranty horizon, quote mismatch and unknown prices, and time-dependent ETA. Existing trade workflow checks still pass.

## Stage 6 — Money Hub, Smart Day, Autopilot and job profit

Research: [Small Business Commissioner effective invoicing](https://www.smallbusinesscommissioner.gov.uk/help-and-guidance/all-advice/a-guide-for-effective-invoicing/), [HMRC business records](https://www.gov.uk/self-employed-records/what-records-to-keep), [HMRC cash basis](https://www.gov.uk/simpler-income-tax-cash-basis). Recorded invoices and cash are distinct; no assumption of bank receipt or tax treatment.

- Shared exact-pence invoice ledger validation for Money Hub, Smart Day and Autopilot. Duplicate identical payment IDs count once, conflicting/malformed entries and overpayments are isolated in a review queue, not treated as zero or used to suggest payment reminders. Known totals exclude unresolved balances, paid-without-ledger is separate, 1–30/31–60/61–90/91+ overdue ageing, exact civil days.
- Smart Day shows merged booked minutes and possible overlapping appointments, not double-counted time; gaps remain before travel/preparation, and capped diary records block claims. Autopilot uses London calendar dates and never contacts automatically.
- Job Profit adds an editable, non-persisted cost-rise scenario with projected contribution, margin, target price and cost headroom at the selected margin; explicit extra cost, no tax or overhead assumption. No writes to invoice or expenses.
- Shared logic tests for duplicate/conflicting ledger IDs, invalid amounts, overpayment, and ageing; actual job profit screen, customer/trade workflow tests and current syntax/accessibility audit.

## Stage 7 — invoice payment tool

Research: [GOV.UK invoices and payment](https://www.gov.uk/invoicing-and-taking-payment-from-customers) distinguishes an invoice from a receipt. Existing server invoice-payment rules and exact durable receipt confirmation remain authoritative.

- Native invoice tool supports an explicitly entered partial or full received amount, validated in pence, no money collected by the app. Exact owner-scoped invoice and complete ledger preflight when opening and immediately before a first submission; changed balance blocks stale writes. Invalid or incomplete ledger does not become a zero balance or false balance on PDF.
- Stable per-operation identifiers survive lost acknowledgement; recovering a saved operation checks the same record, including already-paid invoices. Partial confirmation does not mark the whole invoice paid; refreshes exact invoice and ledger, with honest success acknowledgement separate from refresh.
- Actual mock modal tests cover partial amount, excess input rejection, changed balance, lost acknowledgement and owner change; existing payment logic and actual native invoice preflight tests pass. No real payment was recorded, no payment taken, no migrations.

## Stage 8 — receipt and supplier invoice reader

Research: [Tesseract recognition quality](https://tesseract-ocr.github.io/tessdoc/ImproveQuality.html) and [HMRC VAT record keeping](https://www.gov.uk/guidance/record-keeping-for-vat-notice-70021). A supplier invoice is not proof of payment or automatic VAT eligibility.

- Stricter money token parsing rejects negative or malformed partial values; recognizes explicit whole-GBP totals and receipt VAT-code suffixes. Preserve page boundaries, separate actual invoice total/amount paid/balance due, identify multiple conflicting dates and references, show exact OCR evidence, net+VAT/paid+outstanding reconciliation, flag credit/refund/pro-forma documents. No automatic VAT inference.
- For invoices, paid date and amount do not default to document date or gross total. Editable actual expense date/amount and explicit original-document/payment confirmation are required. Positive expense saving is blocked for detected credits/refunds/quotes; existing owner-scoped duplicate and same-UUID retry remains.
- Legacy photo fallback scales small input for text readability, limits image dimensions, attempts at most one local contrast/inversion and sparse-text segmentation pass only when the first is weak. Keep original on failure; if two readings disagree on gross total, suppress it and show a warning. No document uploaded to any OCR service; existing version-pinned library/model downloads remain.
- Parser fixtures and actual mocked review screen pass including partial supplier expense, confirmed actual date, changed amount clearing confirmation, lost response retry and credit note block. WebView simulated second-pass improvement and conflict tested. System Tesseract on 12 synthetic receipt images with varied contrast, skew, blur and dark/white backgrounds returned 12/12 exact totals and dates; this is a synthetic parsing benchmark, not real-camera or native iOS/Android accuracy evidence.

## Stage 9 — Materials Planner and Merchant Comparison

Research: [Wickes flooring pack coverage guidance](https://www2.wickes.co.uk/ideas-advice/flooring-project-tips) and [CMA unit pricing notes](https://www.gov.uk/government/publications/unit-pricing-information-for-consumers/unit-pricing-information-for-consumers). Product coverage and allowance must be confirmed for the actual product/job, not assumed.

- Materials Planner supports whole-pack purchase calculation with explicit quantity, pack coverage, waste/extra allowance and optional pack price; requirements vs purchase amount and excess shown before user explicitly transfers pack count to the checklist. Exact rational quantity ceiling avoids extra packs from binary representation noise. Existing JSON fields unchanged; purchase count and pack coverage noted in the line. Strict input/price parsing, integer-pence extensions, unknown/unconfirmed quantity not counted as known cost, supplier group normalization, and unconfirmed quantity labels in share.
- Merchant Comparison calculates lowest recorded multi-supplier basket, with per-merchant allocations, only if every required quantity has a recent (last 7 days) confirmed unit price. Compare to the best recorded complete single supplier; explicit missing/stale observations, no stock, travel, delivery or live-price claims. Share includes the split purchase plan when available.
- Full actual materials flow tested including pack count transfer (10 m² + 10%, 2.4 m²/pack = 5 packs), checklist/revision/retry tests and actual trade workflow. Edge fixtures include exact 0.3/0.1 rounding, half-penny pricing, stale prices and incomplete quantity.

## Stage 10 — quote builder, Quote Studio and invoice editing

Research: [CMA complete consumer pricing](https://www.gov.uk/government/publications/price-transparency-cma209/providing-clear-and-accurate-information-about-prices-summary) and [Small Business Commissioner invoice guidance](https://www.smallbusinesscommissioner.gov.uk/help-and-guidance/all-advice/a-guide-for-effective-invoicing/). Keep material markup, whole-job margin, VAT and payment requests distinct.

- Quote Studio hourly labour calculator uses explicit chargeable hours and selling rate, exact penny extension, explicit apply. Blank labour and materials are labelled scope-only; no guessed market rate. Distinguish material markup from job margin.
- Full quote margin coach suppresses a false zero-cost/100% margin when estimates are blank/invalid, gives projected contribution and exact ceiling to reach the target margin. Optional upgrade gross price shown at the selected VAT rate without including it in the base quote; PDF shows ex/inclusive amounts and exact deposit calculation.
- Quote and invoice editors validate actual decimal quantities and prices (including explicitly zero-priced lines, rejecting blank prices and scientific notation); exact line pence for four-decimal quantities. Invoice discount and deposit use validated pence. London-local dates and leap-day-safe arithmetic; impossible dates/earlier due dates rejected. Existing legacy PDF rendering retained.
- Actual Quote Studio hourly apply, existing quote builder, delivery and invoice screen mock tests, PDF regression tests, fractional prices/date/margin fixtures. No new invoice/quote was created in production.

## Stage 11 — professional documents and timesheets

Research: [HSE risk assessment steps](https://www.hse.gov.uk/simple-health-safety/risk/steps-needed-to-manage-risk.htm) and [HSE assessment templates](https://www.hse.gov.uk/simple-health-safety/risk/risk-assessment-template-and-examples.htm). The guidance is about documenting real site-specific observations and controls, not certifying work.

- All 35 professional document templates receive context-specific group/field prompts rather than generic instructions. Structured procurement and certificate follow-up entries; more precise cross-field chronology for receipts, completion, service, warranty/inspection registers, approval and risk review. No automatic safety certification or legal approval.
- Site timesheet supports calculated dated shifts, 24-hour time entry, explicit overnight, break minutes, actual task, exact net minutes, period checks, overlap detection and explicit total transfer. Manual text remains supported and is excluded from an automatically claimed full total. UK clock-change days require manually confirmed actual elapsed time rather than silently miscounting. No payroll or employment compliance claim.
- Tests: document fixtures, guides, actual screen interactions, HTML. Real Chromium printing could not be run because the installed launcher has no Chromium binary; screen-only fixture and generated HTML checks passed. Actual timesheet component, exact minutes, date boundaries and legacy free-text checks.

## Stage 12 — Voice, Business Memory, Search and Accounting

Research: [HMRC cash basis and record dates](https://www.gov.uk/simpler-income-tax-cash-basis/income-and-expenses-under-cash-basis), [OWASP spreadsheet formula injection](https://community.owasp.org/attacks/CSV_Injection). Use recorded facts, never a guessed selling price or tax outcome.

- Voice recognizes explicit category, quantity, unit and unit rate (e.g. labour 2 hours at £45, materials 3 packs at £10). Unpaired per-unit prices are not turned into fixed job charges; warning on declared total mismatch, refunds/negative values remain blocked. Review shows exact line extension/subtotal, removable extracted lines and warning acknowledgement before editable invoice transfer. No recording or sending audio.
- Business Memory distinguishes invoice and quote identities and avoids double counting converted quotes; strict amounts, latest date, small sample and price range alongside historical median; reusable bundle totals exact pence. Historical records are not market prices or completed jobs.
- Private Search supports exact quote/invoice reference aliases including numeric quote numbers, phone digits independent of formatting, additional dates and stronger reference-match ranking. Owner scoping and no automatic sharing retained.
- Accounting validates exact stored invoice net/discount/VAT/gross and ledger amounts, isolates invalid/conflicting duplicate IDs instead of treating them as zero, provides monthly billed/received/expenses and recorded net (not taxable profit). Unreconciled records block accountant exports. Correct net-after-discount CSV, explicit review column, safe escaping for common/fullwidth formula prefixes; not a guarantee against every spreadsheet parser. Existing cash vs billed separation retained.
- Actual mock voice rate/removal/editor transfer, accounting/export and scoped search workflows, historical record and malicious-format fixtures.

## Stage 13 — private Diary and Working Hours

Research: [UK clock changes](https://www.gov.uk/when-do-the-clocks-change) and [HSE planning safe journeys and allowing travel time](https://www.hse.gov.uk/roadsafety/employer/plan-manage-journeys.htm). Calendar gaps are not road-time predictions or automatic bookings.

- Diary time finder performs a fresh owner-scoped selected-day query of actual saved weekly hours, scheduled visits and active/published Grid slots, fails closed on incomplete/malformed data, offers whole-hour starts for the chosen reservation duration and user-selected buffer. Manual time selection only; existing collision checks and booking confirmation retained. No assumed on/off hours, no auto publication.
- Working Hours uses preflight three-way day-level reconciliation between initial/draft/current schedule; unrelated concurrent changes are preserved by writing only intentionally changed days, detected same-day conflicts block overwrite, lost acknowledgement matches exact written subset. Existing upsert server remains authoritative; simultaneous edits to the very same day after preflight are not transactionally locked. No migration. Weekly capacity estimator uses explicit visit duration and between-visit buffer, labels theoretical slots before actual bookings/travel.
- Actual mocked diary day query and slot/buffer exclusions, working-hours concurrent unrelated Friday/same-day conflict, prior write-retry and booking fixtures. Corrected stale Working Hours test harness shared style import. No actual diary/schedule was written.

## Stage 14 — Smart Diary, published Grid and road journeys

Research: [HSE safe journey planning](https://www.hse.gov.uk/roadsafety/employer/plan-manage-journeys.htm) and [OR-Tools routing with time windows](https://developers.google.com/optimization/routing/vrptw). Confirmed times must remain constraints, not be moved by estimates.

- Smart Diary rejects malformed/duplicate working days or active time records rather than silently ignoring them, shows 14-day matching openings and next available window before unrecorded travel/breaks. Existing review-only Grid handoff unchanged.
- Tradesperson Grid now reloads owner-only slots/requests on foreground/revision and mounted foreground polling, distinguishes incomplete/failed records from empty, active/past filter and explicit refresh. Pause/reopen/close and pending request decision use current-status preflight and compare-and-set, lost-reply exact readback, account guard, and reopening checks latest appointment conflict. No automatic accept, publish or external outreach.
- Road route preview retains confirmed visit order and existing traffic-aware response. Adds stale-estimate flag, entered spare-time threshold to identify tight/late legs without encouraging rushing, vehicle-specific estimated litres and fuel cost, optional driving-time value and signed comparison cost change. Not live fuel prices, measured costs or guaranteed savings; no road API call in tests.
- Pure schedule/road estimates and actual mock Grid status/receipt, route planner and business suite regression checks. Existing app route provider unchanged.
