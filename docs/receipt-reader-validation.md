# Receipt and invoice reader engineering validation — 1 January 2027

## Research and design

- [HMRC VAT Notice 700](https://www.gov.uk/guidance/vat-guide-notice-700): invoice line description, quantity, rate, net value, and restrictions on using pro forma as evidence. Printed VAT does not establish recoverability or payment.
- [Tesseract image quality](https://tesseract-ocr.github.io/tessdoc/ImproveQuality.html): uneven illumination, line segmentation, scaling, skew, and table layout matter. Keep the original candidate and compare a bounded local enhancement rather than replacing the source.
- [Tesseract.js API](https://github.com/naptha/tesseract.js/blob/master/docs/api.md): the JS reader defaults to single-block PSM 6; sparse PSM 11 is a separate retry. Group detected segments by visual baseline for financial field comparison.
- [ML Kit image quality](https://developers.google.com/ml-kit/vision/text-recognition/v2/android): characters need enough pixels and good focus. [Apple Vision](https://developer.apple.com/documentation/vision/recognizing-text-in-images): accurate recognition and language correction.

## Extraction regression

300 synthetically generated printed invoice line fixtures: exact quantity, unit price, net, VAT, gross and names, plus 300 corrupted line arithmetic fixtures flagged. 500 existing multi-rate VAT tables and 500 deliberately contradictory versions, 200 partial-invoice fixtures, and real screen interaction regressions continue to pass. These are parsing and workflow tests, not OCR tests.

## OCR engineering benchmark

48 **synthetic document images** with six conditions (clean, diagonal shadow, footer shadow, faint thermal-style text, small tilted image, moderate noise/shadow). Actual Tesseract CLI 5.5.0 recognized each original raster in PSM 6, global-contrast retry in PSM 11, and new uneven-illumination/global retry in PSM 11. Identical decoded images, current shared parser and old vs new bridge selection policy. Candidate bounding boxes retained for row grouping. These are controlled OCR tests, not real phone or native Vision/ML Kit validation; the image rescaling and JS/WASM model in actual app may differ. The previous comparator did not propagate the new financial-mismatch flag. No personal or production documents were used.

| Field | Earlier policy exact / wrong / withheld | New policy exact / wrong / withheld |
| --- | ---: | ---: |
| Gross total | 28 / 0 / 20 | 47 / 0 / 1 |
| VAT | 27 / 3 / 18 | 41 / 0 / 7 |
| Subtotal | 20 / 4 / 24 | 38 / 0 / 10 |
| Document date | 32 / 0 / 16 | 46 / 0 / 2 |

The new local image preprocessing and geometry-aware comparison recovered more correct fields, and deliberately withholds inconsistencies instead of inventing decimal points. The retry count was 26 versus 29 of 48, a tradeoff for better accuracy. Exactness is not guaranteed for real receipts. To reproduce with Python Pillow/NumPy, installed Tesseract CLI and app dependencies:

```sh
python scripts/benchmark-receipt-ocr.py /tmp/tradar-receipt-bench
node scripts/benchmark-receipt-ocr.mjs /tmp/tradar-receipt-bench
node scripts/benchmark-receipt-ocr-selection.mjs /tmp/tradar-receipt-bench
```

The selection script needs the original Git revision `d8692c16737fd95af32bd8c7fee5a6b58842f7e8` available in local history. The benchmark is optional, not an app runtime dependency.

## PDF fallback (older/Expo Go build)

Use direct local PDF text extraction where the page contains usable text; render and OCR scanned/mostly raster pages. The PDF.js 5.6.205 legacy main and worker downloads are pinned to SHA-256 hashes, verified against the CDN bytes; no PDF data is used in any network request. Text bounds preserve page numbers, reject rotated/unusable fragments and ensure no apparent amount is borrowed from a different page. Five pages and 15 MB maximum, 1,000 observations maximum. Native Vision/ML Kit remains preferred when installed; the new WebView fallback runs without the native scanner.

Actual headless Chromium 158 exercised the complete HTML bridge using SHA-verified PDF.js and pinned Tesseract.js assets, with network calls intercepted to the same downloaded bytes. A two-page native-text synthetic invoice and a raster-only synthetic invoice both read exact £48.00 gross, £8.00 VAT, £40.00 net, reference INV-203, date and item quantity/price; the two-page browser result retained page indices 0 and 1. Six-page and encrypted PDFs were rejected. Requests were GETs to the fixed engine assets only (no document upload); the test did not run a physical iPhone or Android WebView. A browser denied the standard Playwright binary download, so the test used an npm-distributed Chromium headless binary. Real-device compatibility remains to be checked.

## Private document archive and customer access

Customer Tools → Documents & home → Receipt & invoice reader uses the same reader but cannot create business expenses or mark jobs paid. Tradesperson reader retains separate explicit actual payment confirmation and duplicate checks. Both roles can save an original photo/PDF and reviewed details, search by supplier/reference/date, reopen the file, edit extracted data, share reviewed details or remove the local copy. Unpaid invoices and credit notes may be archived without recording a positive expense. The original stays in the app's private device-local folder; the archive is account/role scoped, not cloud-synced, and can be lost if the app is removed. No image/PDF upload or new database table.

Local adapter tests used actual synthetic file bytes with a mocked native file API: signature checking, copied original hash/length, cache eviction, role/account isolation, reopening, updating metadata while original bytes remain unchanged, and exact deletion. Pure transaction and real rendered-screen tests cover duplicate/lost acknowledgement, rollback, customer save/edit and switching roles without any expense write. Expo Go/physical device file preview and camera are not verified here.

## Real public document benchmark: semantic totals and rounding

The [ICDAR 2019 SROIE evaluation dataset](https://arxiv.org/abs/2103.10213) provides document images, annotated text boxes and printed total labels ([public dataset distribution](https://huggingface.co/datasets/jsdnrs/ICDAR2019-SROIE)). A 150-document sample of English-language Malaysian receipts/invoices was examined at offsets 0, 100, 200 (30 each), 47, 157, 275, 347, 76 and 311 (10 each). This is a **development sample**, not an untouched holdout: failures guided changes. Two negative/refund totals are excluded from positive-gross accuracy and withheld under both versions. No source documents, personal information, or raw extracted text are included in the repository.

The previous parser (archive-stage revision) and the revised parser received the same annotated text plus bounding boxes, so this measures semantic extraction independently of OCR. Of 148 positive-gross records, exact printed gross improved from **61/148 to 133/148**; wrong nonempty totals fell from 9 to 0, while 15 remain unfilled. Tax-category subtotals are no longer confused with overall totals; a separately printed payable is accepted as gross only when independently corroborated by the printed tax-rate groups or exact rounding evidence, not merely because it is an amount due. Explicit cash rounding, non-GBP identifiers and separated invoice/PO numbers are supported. A naked dollar sign is ambiguous; cash tender exceeding the gross is not auto-filled as paid. Negative payable and credit documents are excluded from positive expense recording.

An additional actual OCR run used the first 30 original receipt images with Tesseract CLI 5.5.0, PSM 6 original and PSM 11 locally corrected retry (same two candidates for both policies). Exact totals improved from **12/30 to 19/30**, wrong nonempty totals fell from 3 to 2, and withheld values fell from 15 to 9. This is a small, non-UK real-image engineering benchmark, not device verification or an accuracy guarantee. The lower real OCR result shows why review of original evidence is still necessary.

## Cross-engine recovery and original inspection

If native OCR fails, omits the total, or produces contradictory amounts, the mobile reader now attempts an independent bounded local WebView read (original JPEG/PDF or a temporary JPEG conversion). Verified values are taken from one complete reading; disagreement between the native and secondary candidate leaves that field for review, and a credit-document indicator in either prevents recording a paid expense. The original remains unchanged. Cancellation/account switching invalidate the in-flight result. A successful native scan does not incur a second read.

The original image can now be opened full-screen, scrolled both ways, magnified up to 400%, and optionally marked with the selected OCR text boxes. Saved images can be opened in the same viewer. This keeps financial corrections tied to the actual document. The rendered component test exercises weak native read → local fallback, no fallback for a sufficient native result, conflicting totals withheld, zoom/highlight/close, and account replacement.

A bounded alternative PSM 4 layout pass and additional sharpening were tested on 50 scaled public receipt images using Tesseract CLI. Neither was adopted because it did not consistently improve exact totals and occasionally introduced an error. Instead, only limited, visible punctuation/spacing normalization was adopted (decorative leading OCR punctuation, exact compact payable labels, and whitespace after an already printed decimal point). Source evidence retains the original text. On the same 50 images and two original/locally corrected OCR candidates, the preceding parser/selection policy was 34 exact, 1 wrong and 15 withheld; this revision was 35 exact, 1 wrong and 14 withheld. No missing digits were inferred. Device OCR and zoom still require real-device verification.

## Precision unit rates, searchable line codes and accounting export

Trade materials and fuel can use fractional quantities and unit prices with three/four decimal places. The line reader now preserves those printed digits, and uses bounded integer arithmetic to round the extension to currency pence. Explicit SKU and unit-of-measure columns are carried into the item/archived record. Integer unit prices are accepted only in an explicit price position, and ambiguous extensions are not invented. 400 high-precision quantity/rate fixtures and 400 deliberately incorrect extensions passed, in addition to the earlier 300 line-item cases. Archived documents can be found using an item name or SKU.

Both account types can export the currently matching private archive entries as a CSV register. The user selects the destination in the OS share sheet; exporting does not send an email, upload an original, or create a cost. The export distinguishes printed payment values and outstanding amounts from separately recorded expenses, excludes raw OCR text/source paths, rejects another account's records and escapes potential spreadsheet formulas. Synthetic filesystem tests verify content readback and cancellation/account isolation; actual customer screen interaction verifies the export is reachable.

A separate headless Chromium test ran the *actual version-pinned JS/WASM photo-reader pipeline* on 20 public receipt images sampled from the earlier 50 image corpus. The original sprint-start code and the cross-engine/original-viewer revision produced 6/20 and 12/20 exact totals respectively; wrong nonempty values were 1 and 3, withheld 13 and 5. All 40 bridge calls completed and only the locally served fixed engine assets were requested. This is a small engineering test, not a guarantee of phone accuracy. The increase in wrong values is why uncertain OCR should still be checked against the original.

The three erroneous nonempty totals in that browser run were individually investigated. In each, a separately printed payable/net/tax or tender value contradicted the selected gross. The additional conservative cross-checks now withhold all three when rerun through the real browser bridge, while the 150 annotated-document development sample remains at 133 exact positive totals, 15 withheld and no incorrect positives. A true native-text sample from the [Microsoft Document Intelligence example corpus](https://github.com/Azure-Samples/document-intelligence-code-samples/tree/main/Data/invoice) was also exercised through the browser PDF reader: $110 document total, $100 subtotal, $10 tax, $610 total due with previous balance, invoice INV-100, date 2019-11-15; payment remains unconfirmed. The single printed line has inconsistent unit-price arithmetic and is flagged rather than corrected by guesswork; the previous balance is not a line item.

The complete 20-image JS/WASM browser comparison was repeated after the strict printed-total checks: sprint-start had 6 exact, 1 wrong, 13 withheld; final extraction had **12 exact, 0 wrong, 8 withheld**. This is a tuned development sample, and does not establish the same performance on another device or document population. The exact stage-7 candidate also produced both iOS and Android JavaScript bundles from a clean repository snapshot (Expo export, non-minified JS, no Hermes bytecode), plus the complete GitHub CI suite. This is bundling, not a signed phone build or App Store release.

The review screen now displays a small actionable checklist before the fields: which core fields are present, whether printed net/tax or item extensions reconcile, and whether payment is unestablished or needs checking. It explicitly does not present field count as OCR accuracy. PDFs can be opened from the current scan for comparison before saving, as well as from the archive. Device-level preview still needs testing.

## Independent browser evaluation and repeatability

A separate 20-document sample (SROIE test offsets 33–42 and 184–193) was not used to tune the rules. Both full pinned JS/WASM pipelines received the same original public images. Sprint-start reached 9 exact totals, 4 wrong, 7 withheld; final extraction reached **11 exact, 3 wrong, 6 withheld**. Combining the development and independent sets gives 15/40 → 23/40 exact, with nonempty mistakes 5 → 3 and withheld 20 → 14. The independent result is a reminder that OCR can still misread numbers and must be checked. The annotated text experiment isolates extraction from reading pixels and therefore is not a scanning accuracy claim. Across the annotation sample, exact normalized supplier-name matches were 85/150 before and after; an alternative corporate-suffix heuristic added too many incorrect substitutions and was rejected. All 132 directly comparable day-first numeric date annotations matched in both versions; nonnumeric formats were excluded from that particular comparison.

The optional `scripts/benchmark-receipt-public-annotations.mjs` accepts dataset-server JSON responses (metadata, no need to download images). Fetch the seven development groups plus the two additional groups at the offsets documented above, then pass the local JSON files as arguments. It outputs aggregate metrics only. No data is bundled with the app or committed. The final checklist candidate also completed iOS and Android non-minified JS exports from an exact candidate source snapshot.

Two additional UK-format **raster invoice images** from the Microsoft example corpus were tested late in the sprint. Both contained dense tables and small, spatially separated summaries. The photo-reader correctly did not manufacture a gross total, but it also failed to populate the printed amounts. This limitation remains: use the original inspection view and manually correct the fields, or use a native-text PDF when available. The public native-text example succeeded, but dense table photographs still need further layout-specific OCR improvements. No claim of guaranteed UK invoice accuracy is made.
