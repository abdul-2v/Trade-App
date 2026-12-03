# Synthetic route-provider rehearsal

From the repository root, run:

```sh
node qa/road-route-rehearsal/edge-route-contract.mjs
npm run test:road-schedule
```

The new contract test needs Node 24 and no dependencies, network, API credentials, real addresses or real provider accounts. It loads the actual Deno Edge handler by stripping type-only syntax, replaces only the Supabase client import and runtime/provider boundaries, and exercises full HTTP response handling. The provider mock fails unknown or unexpected calls. Residual: managed Edge runtime, live Supabase permissions, Google API project/billing, traffic, certificates and real-device UX still require an isolated staging itinerary.

This review fixes a stale estimate if the active plan's inputs or accepted offers change while calls are in-flight. It also re-checks the shared request budget after an asynchronous quota read to avoid an unnecessary external provider call when that read exhausts the budget. A quota token reserved during a slow read stays conservatively consumed. The comparison remains a fixed schedule estimate: no optimiser, no real price, and unavailable optional comparisons return null rather than made-up savings.

The route response mock follows [Google Compute Routes v2](https://developers.google.com/maps/documentation/routes/reference/rest/v2/TopLevel/computeRoutes) and [fallback status](https://developers.google.com/maps/documentation/routes/reference/rest/v2/FallbackInfo). No real Google calls were made.
