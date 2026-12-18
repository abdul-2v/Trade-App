# Camera Measure

- Tradesperson: **Tools → Materials & suppliers → Camera Measure** (also searchable).
- Customer: **Discover → Plan & price work → Camera Measure**.
- **Live measure:** On a compatible native build, open the camera, wait for tracking, then tap two points on a flat surface. To use the crosshair instead, aim and press the orange **+**. Add more pairs, switch cm/in, or undo the last point. **Done** opens the review sheet, where you can share the estimates or return to measuring. Sharing does not attach anything to a job. Only raycasts inside a detected plane are accepted; no estimate survives tracking loss or backgrounding.
- **Photo Estimate:** Photograph the target and a ruler on the same flat surface, straight on. Mark both ends of the known reference, mark the target points and enter the known length. Undo, retake or reuse the reference without trusting stale marks from a different photo.

Live AR uses ARKit or ARCore through the Expo development/preview/production build. The first build including the config plugin must be compiled natively; a JavaScript refresh does not add native modules to Expo Go or an older client. AR is optional on Android. Browsers, unsupported phones and builds without the AR module retain the photo option. The tool does not upload camera or photo data to Tradar. AR provider and telemetry are disabled.

## Physical device release checks

On both an ARKit-capable iPhone and an ARCore-supported Android phone, verify the build opens the real camera, prompts only when used, and keeps the crosshair and measured points aligned at the top, centre and bottom of the view. Measure a known 30 cm and 1 m span on a tabletop and a wall, then rotate/reposition, interrupt tracking, lock/unlock or background the app. No obsolete value should reappear. Verify denied permission, missing/outdated AR services, another app using the camera and photo fallback, including a portrait and landscape image. Check results against a tape. This is an estimate, not an instrument for cutting, ordering or fitting.
