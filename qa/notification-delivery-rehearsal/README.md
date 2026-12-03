# Notification delivery rehearsal

From the repository root run `node qa/notification-delivery-rehearsal/edge-notifications-contract.mjs` (Node 24, no dependencies). Tests execute the actual worker handlers with deterministic fake Supabase, Expo and Resend clients. The fake fetch never contacts a provider, and test recipients use the reserved .test domain.

- Push: only a successful response with a usable ticket ID counts as Expo acceptance. Settlement uses the existing increasing claim attempt to fence stale workers. A missed or failed settlement is counted and reported as 503 rather than counted as sent. Invalid device updates are scoped to the claimed account. The final bounded receipt check records whether delivery remains unresolved even if Expo is unavailable, rather than implying delivery.
- Email: even an HTTP success with missing, blank or unusable provider ID remains ambiguous/retryable; the existing outbox ID still controls the Resend idempotency key, and the current claim token controls settlement. Signed webhook content is not forwarded except for allowlisted receipt fields.
- Mixed push batch outcomes are intentionally not resent wholesale when another device already has a valid ticket; the existing row-level protocol cannot guarantee per-device exactly-once delivery. This change does not add provider-side deduplication, change policy/auth configuration or enable sending.

This is a synthetic contract check, not proof of device or inbox delivery. A staged build, test-only provider credentials, destinations, registration and receipts still need to be verified before enabling dispatch. Check branch-local dispatcher origins so staging jobs cannot accidentally target production.

Sources: [Expo push tickets and receipts](https://docs.expo.dev/push-notifications/sending-notifications/), [Resend idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys), [Resend webhook verification](https://resend.com/docs/dashboard/webhooks/verify-webhooks-requests).
