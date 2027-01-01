# Camera Measure: long-range validation

The photo tool uses approximate camera geometry, not a replacement for a calibrated tape or laser. A single photo without a known reference or actual range cannot determine metric size. The lens-assisted option requires a flat reference with known dimensions and matching camera field of view. It does not measure depth automatically.

## Reproducible tests

Run `node scripts/test-camera-long-range.mjs` from the app repository.

- **Synthetic A4**: 400 planar projection trials (100 each at 1, 2, 3 and 4 m), a 920 mm target, small mark placement variation, comparing the standard projective fit with the lens-constrained pose. Only compare paired accepted estimates; ambiguous poses are rejected.
- **Robustness**: 960 synthetic scenarios with lens focal mismatch and radial distortion. Neither model wins every case.
- **Held-out camera images**: numeric checkerboard corners from public OnePlus camera calibration photos, split by capture. This verifies near-range calibration, not 1–4 m accuracy.
- **Real stereo geometry**: `scripts/fixtures/camera-stereo-plane-cases.json` contains only derived geometric measurements from the [Middlebury 2014 stereo datasets](https://vision.middlebury.edu/stereo/data/scenes2014/) (Piano, Vintage and Playroom, perfect calibration, `disp0.pfm` and `calib.txt`). Disparity depth = focal length × baseline / (disparity + disparity offset), all in calibrated units. The fixture contains 45 local patches per range bin (within 350 mm of 2, 3 or 4 m). A planar patch was selected using local disparity-plane residual checks; orthogonal in-plane virtual rectangle corners and a longer target were projected into the calibrated image. Local measured disparity around each mark verified the plane and the metric target span. The app is not given the stereo camera's off-centre principal point. These are not photos of physically measured tape targets, and the fixture contains no source images or disparity maps.

The real-geometry regression applies five deterministic simulated mark placements per patch, with up to ±0.75 display pixels per axis, and reports every accepted/rejected estimate. Median absolute error for accepted lens-assisted readings: 1.70% at ~2 m (193/225 accepted), 2.63% at ~3 m (222/225), 2.34% at ~4 m (225/225). The standard model accepted only five of the 225 intentionally small-reference cases at ~4 m; therefore the five paired readings are not a representative comparison. P90 lens errors: 3.52%, 6.26%, 5.21%, respectively.

These data validate numerical geometry under the described conditions, not end-to-end phone camera accuracy. Real-world results depend on camera crop, lens, scene depth, reference size and flatness, camera angle and marking, and live tracking. A sensitivity range is a set of selected input scenarios, not a confidence interval or an accuracy warranty. Always physically verify critical dimensions, especially before ordering, cutting, or fitting materials.
