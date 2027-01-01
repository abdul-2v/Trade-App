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
