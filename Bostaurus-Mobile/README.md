# Bostaurus Lab customer app

One Flutter app for Android and iOS. It covers customer OTP sign-in, catalogue discovery, serviceability, profile, owned addresses, booking selection/review/history, Phase 7 payment checkout/status, and Phase 8 courier logistics and customer-safe sample status. Laboratory results and reports are deferred.

## Run locally

Use Flutter 3.41.7 / Dart 3.11.5 or a compatible stable SDK.

The default development API URL is http://10.0.2.2:3000 on an Android emulator and http://localhost:3000 on an iOS simulator. Start the Bostaurus backend separately with `npm run dev` and check `/api/v1/health/ready` before using the app. For a physical device, pass APP_ENV=development and API_BASE_URL as dart-defines with a reachable LAN or HTTPS URL.

Production builds must pass APP_ENV=production and an HTTPS API_BASE_URL. The URL is the server root; the client appends /api/v1. Do not put OTP codes or credentials in compile-time defines. Customer access and rotating refresh tokens use platform secure storage. Development cleartext networking is allowed only by Android's debug manifest; iOS allows local networking for simulator development.

Run flutter analyze, flutter test, and flutter build apk --debug for checks. The iOS project can be checked here, but building it requires macOS and Xcode.

The basket estimate is display only. Review refreshes catalogue details and checks the selected address's serviceability; the server determines and snapshots the final booking price. An idempotency key prevents a retry or double tap from creating a second booking. No payment is taken in Phase 6.

For an awaiting-payment booking, Pay Now requests a server-priced Razorpay order and opens the official checkout plugin. The app sends checkout references to the backend for signature and captured-status verification; the callback alone never confirms the booking. Failed or cancelled checkout can be retried, while an unresolved payment shows a pending state. The app receives a public Razorpay key only. Configure Razorpay credentials on the backend, never in Flutter. Real Razorpay test checkout is pending credentials.

After the backend confirms payment, Booking Detail offers the service area's supported courier paths: submit a customer-arranged courier provider/AWB and dispatch time, or request a Bostaurus-arranged pickup. The app displays shipment, tracking/reference, and expected/received/accepted/rejected sample status. Receipt condition, barcode, staff notes, and custody actors remain internal. No walk-in flow is available.
