# Bostaurus Lab V1 production runbook

This runbook covers the Next.js API/admin application and the Flutter customer app. Store all credentials in the deployment platform's secret manager. Never place real values in source, build arguments committed to source control, logs, or support tickets.

## Required backend environment

- `APP_ENV=production`
- `DATABASE_URL`: Neon pooled PostgreSQL runtime URL.
- `DIRECT_URL`: Neon direct PostgreSQL URL used only for forward migrations.
- `OTP_HASH_KEY`: random value of at least 32 characters.
- `OTP_PROVIDER=http`, `OTP_HTTP_ENDPOINT`: HTTPS OTP gateway adapter, and `OTP_HTTP_API_KEY`.
- `PAYMENT_PROVIDER=razorpay`, `RAZORPAY_KEY_ID`, and `RAZORPAY_KEY_SECRET`.
- `REPORT_STORAGE_PROVIDER=s3`, `REPORT_S3_BUCKET`, and `REPORT_S3_REGION`. Optional endpoint and access-key variables support an S3-compatible provider; prefer workload/IAM credentials where available.
- `REPORT_LAB_ADDRESS` and `REPORT_LAB_CONTACT` for report identity.
- `IN_APP_NOTIFICATIONS_ENABLED=true`. Set `PUSH_NOTIFICATIONS_ENABLED=true` only after Firebase credentials are installed.
- `GOOGLE_APPLICATION_CREDENTIALS` pointing to a mounted service account file, or `FIREBASE_SERVICE_ACCOUNT_JSON` where mounted files are unavailable.

Production startup validates this set and rejects OTP bypass, the test payment provider, local report storage, non-HTTPS OTP delivery, and enabled push without Firebase credentials. `OTP_DEV_CODE`, `OTP_DEV_BYPASS`, and `PAYMENT_TEST_SECRET` are development/test settings.

## Database and migrations

Use `DATABASE_URL` for application traffic and `DIRECT_URL` for Prisma migrations. Use `sslmode=verify-full` in both production URLs so certificate and hostname verification remain explicit across PostgreSQL driver upgrades. Take or confirm a Neon restore point before deployment. From the exact release artifact, run:

```text
npx prisma migrate status
npx prisma migrate deploy
npx prisma migrate status
```

Do not use `prisma migrate reset`, `db push`, drop, or truncate in production. After deployment, run the schema drift check used by CI. Database retention, point-in-time recovery, restore testing, and access review remain the operator's responsibility.

Bootstrap the first Super Admin once with `SEED_SUPER_ADMIN_EMAIL` and `SEED_SUPER_ADMIN_PASSWORD`, then run `npm run db:seed`. The seed refuses to overwrite or silently promote an existing identity. Remove bootstrap credentials after successful use. Create routine staff accounts through the authenticated admin workspace.

## Payments

Configure matching Razorpay API keys for the target environment. Checkout requires only `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`; the backend verifies the checkout signature and fetches the payment from Razorpay before confirming the booking. Verify a real Razorpay TEST checkout before switching to live keys. The internal TEST provider is only for automated and controlled test workflows.

Webhooks are optional. To enable background payment notifications, configure a separate `RAZORPAY_WEBHOOK_SECRET` matching the Razorpay dashboard and use `/api/v1/webhooks/payments/razorpay` on the public HTTPS origin. Without that optional secret, the webhook endpoint returns service unavailable and never processes unsigned notifications. Payments interrupted before the app submits checkout verification will need reconciliation.

## Reports and storage

Use a private S3 bucket with public access blocked, encryption enabled, lifecycle/retention rules reviewed, and least-privilege read/write/delete permission for the backend identity. Report downloads always pass through authenticated application endpoints and checksum verification. Do not expose bucket object URLs.

## Firebase and notifications

Create Android and iOS apps in the Firebase project using the final package/bundle identifiers. Grant the backend service account only the permissions needed to send FCM messages. Enable backend push only after credentials are present. Invalid FCM registrations are automatically deactivated; authenticated logout revokes the current app registration.

Build Flutter with production values supplied as protected CI variables:

```text
flutter build apk --release --dart-define=APP_ENV=production --dart-define=API_BASE_URL=https://api.example.com --dart-define=FCM_ENABLED=true --dart-define=FIREBASE_API_KEY=... --dart-define=FIREBASE_APP_ID=... --dart-define=FIREBASE_MESSAGING_SENDER_ID=... --dart-define=FIREBASE_PROJECT_ID=...
```

Firebase client identifiers are app configuration, but should still be controlled by CI. API secrets and Firebase service-account credentials never belong in Flutter.

## Backend deployment

Run `npm ci`, Prisma generation, lint, typecheck, unit/API tests, integration tests against an isolated authorized database, format check, and `npm run build`. Deploy the immutable output behind HTTPS. Preserve the proxy's original request address headers only from trusted infrastructure. Confirm `/api/v1/health/live` and `/api/v1/health/ready`; neither response exposes credentials.

Security headers, same-origin checks for staff cookie mutations, customer bearer authentication, and database-backed sensitive-endpoint rate limits are application controls. Keep platform request-size, connection, WAF, and volumetric limits enabled as an additional boundary.

## Android release

The package ID is `com.bostaurus.bostaurus_mobile`. Debug builds alone allow local cleartext traffic; the main/release manifest rejects it. Android 13+ notification permission is declared and requested at runtime. Configure a protected upload keystore in CI before Play Store submission. A release-mode APK built with the repository's fallback debug signing is not a store-signed production artifact.

## iOS release

The bundle ID is `com.bostaurus.bostaurusMobile`, deployment target is iOS 13, and remote-notification background mode and APNs entitlement are configured. Supply the production APNs/Firebase configuration and signing profile in Xcode. Build, test push delivery, deep links, and archive on macOS/Xcode; Windows cannot validate an iOS build.

## Rollback and recovery

Application rollback means redeploying the prior immutable application artifact. Forward database migrations are not automatically reversed. If a release fails after a compatible additive migration, roll back the application and leave the additive schema in place. For an incompatible or data-corrupting incident, stop writes and use the reviewed restore procedure from a verified Neon backup. Preserve audit and payment webhook evidence during incident response.
