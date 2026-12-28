# Bostaurus Lab

Bostaurus Lab is a Next.js 16 modular monolith for laboratory operations. It serves the internal staff workspace and the versioned `/api/v1` API consumed by the Flutter customer app.

## Implemented V1

- Staff authentication, RBAC, zone scope, and audit history
- Customer OTP authentication, profiles, addresses, and serviceability
- Versioned catalogue, parameters, packages, and authoritative pricing
- Booking, payment verification, logistics, sample intake, and laboratory workflow
- Structured results, versioned PDF reports, publishing, and protected downloads
- In-app notifications, FCM-ready device delivery, and operational analytics
- Production configuration validation, security headers, rate limits, and request-safe logging

The API contract is in [`contracts/openapi.yaml`](contracts/openapi.yaml). Production operations are documented in [`docs/production-runbook.md`](docs/production-runbook.md).

## Local setup

Use Node.js 24 and npm from this directory.

```text
copy .env.example .env
npm ci
npm run prisma:generate
node scripts/prisma-safe.mjs migrate deploy
npm run db:seed
npm run dev
```

Open `http://localhost:3000/login`. Keep all credentials in `.env`; it is excluded from Git. The bootstrap seed never overwrites an existing Super Admin password.

## Verification

```text
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run format:check
npm run prisma:validate
npm run db:status
npm run build
```

Integration tests require an explicitly authorized `TEST_DATABASE_URL`. They create unique fixtures and delete only their recorded test rows. Never point them at a production database.

## Vercel deployment

The repository is configured for Vercel's Next.js runtime with Node.js 24, `npm ci`, Prisma Client generation, and `next build`. Import the GitHub repository into Vercel with this repository root as the project root.

Set these server-side environment variables in Vercel before the first production build:

- `APP_ENV=production`
- `DATABASE_URL` — pooled PostgreSQL runtime URL with `sslmode=verify-full`
- `DIRECT_URL` — direct PostgreSQL migration URL with `sslmode=verify-full`
- `OTP_HASH_KEY` — at least 32 random characters
- `OTP_PROVIDER=http`, `OTP_HTTP_ENDPOINT` using HTTPS, and `OTP_HTTP_API_KEY`
- `PAYMENT_PROVIDER=razorpay`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`
- `REPORT_STORAGE_PROVIDER=s3`, `REPORT_S3_BUCKET`, and `REPORT_S3_REGION`
- S3 credentials or workload identity required by the selected private S3-compatible store
- `IN_APP_NOTIFICATIONS_ENABLED=true`
- `PUSH_NOTIFICATIONS_ENABLED=false` until Firebase is configured
- `FIREBASE_SERVICE_ACCOUNT_JSON` if push is enabled on Vercel
- `REPORT_LAB_NAME`, `REPORT_LAB_ADDRESS`, and `REPORT_LAB_CONTACT`

Apply forward migrations from a trusted release environment before promoting the deployment:

```text
npx prisma migrate status
npx prisma migrate deploy
npx prisma migrate status
```

Do not run migrations from a request handler or every serverless build. Configure the Razorpay webhook as `https://<production-domain>/api/v1/webhooks/payments/razorpay`. Verify `/api/v1/health/live` and `/api/v1/health/ready` after deployment.

Production startup intentionally fails when required credentials are missing, development OTP bypass is enabled, the test payment provider is selected, or local report storage is selected.

## Staff accounts

Use `npm run db:seed-dev-staff` only for an authorized development or test database. It creates one active account for each staff role and writes generated credentials to the ignored local `.env` file. Create and rotate production staff credentials through the secured admin workflow.

## Security

Never commit `.env`, service-account JSON, database URLs, signing keys, exported customer data, generated reports, or runtime logs. The repository ignore rules cover local environment files, generated clients, build artifacts, output folders, reports, and logs.
