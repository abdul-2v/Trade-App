# Tradarr backend launch QA (staging proposal, not deployed)
 
## Files and local contract
Run commands below from `qa/preferred-booking-rehearsal/` after checking out this branch.
- `supabase/migrations/20261203071727_tradarr_atomic_preferred_booking.sql` is additive. It leaves existing RPCs, permissions and UI unchanged. Non-production review only.
- `npm ci && npm test` creates two independent disposable PGlite PostgreSQL engines with synthetic data and no network/database credentials. It exercises the exact proposal alongside the repository invitation guard and UK slot function; a second engine exercises the current appointment-reminder generator.
- The tests do not replace staging tests with real PostgREST auth sessions, locks across independent PostgreSQL connections, complete RLS/trigger stack, or real deliveries.
 
## RPC contract
Call as authenticated: `tradarr_request_preferred_booking(p_request_id uuid, p_tradesperson_id uuid, p_issue text, p_location_source text, p_postcode text, p_latitude double precision, p_longitude double precision, p_requested_start timestamptz, p_requested_end timestamptz)`. Returns the request UUID as job ID. This creates an invitation with a **requested** time. It is not an accepted booking, and it never inserts a diary appointment; existing acceptance and conflict checks remain responsible for committing reservations.
 
Client should produce a random UUID per submit intent, keep the normalized form, resolved coordinates, and date/time values immutable during retries, and reuse that UUID + payload after timeouts or an unknown response. Ask the server to confirm a committed result, never cancel a possibly successful follow-up, and never silently use a new UUID after a timeout. A user-edited intent requires a separate UUID. A private append-only receipt stores a digest, not a duplicate of job content or location; anonymous callers have no execute rights and original job/offer/location RLS and triggers remain in effect.
 
## Staging verification gate
1. Create a data-less Supabase stage or use an isolated local Supabase stack. Both production client builds are guarded to the shared production project; use a specifically approved staging-only build configuration for app and site. Do not relax the production guard. Only seed synthetic customer, tradesperson, and unrelated test accounts.
2. Before any staged writes that enqueue delivery, audit the legacy SQL email/push dispatchers: repository versions contain a hard-coded production Edge Function origin. Disable them in staging until configured to the branch-local test worker and confirming they cannot use a production token. Do not copy production Vault contents. Use test-only provider credentials and controlled addresses/devices.
3. Apply the SQL proposal in staging only and check advisors, JWT A/B/outside access, safe area/paused/blocked checks, exact UK scheduling and adjacent/conflicting windows, one confirmation after an ambiguous network response, and exactly one invite after concurrent retries. On acceptance, check the existing diary conflict transaction by competing accepted requests; expect one actual appointment, and the losing transaction must remain unconfirmed.
4. Verify 24h/1h in-app reminders, duplicate suppression, resend/failure reporting, and Expo push handoff plus observation on the actual test phones. Expo receipt success is provider acceptance, not device delivery; test in a fresh signed development/preview build, not Expo Go. For email, verify staging dispatcher key pairing, recipient/verified domain, delivery receipt and privacy before enabling production separately.
5. Verify real road estimates with a staged confirmed itinerary and test Google Routes quota, denied request, long itinerary fallback, geocoding accuracy and stale-route rejection. Without a configured provider or valid itinerary, Maps directions remain the fallback; do not claim live optimisation.
 
[Supabase branching](https://supabase.com/docs/guides/deployment/branching) · [Expo push setup](https://docs.expo.dev/push-notifications/push-notifications-setup/) · [Expo handoff receipts](https://docs.expo.dev/push-notifications/sending-notifications/)

### Optional real PostgreSQL concurrency check
On Linux x64, run `cd tests/concurrency && npm ci && bash run-local.sh`. This launches an isolated, passworded, loopback-only PostgreSQL 17.11 process and drops all temporary data when done. Uses two independent SQL connections to confirm the duplicate request wait/return and the overlapping confirmation wait/reject. If local port 34371 is occupied, set `TEST_PG_PORT`. It uses the repository appointment trigger, synthetic users and fixtures, not a copy of production data.
