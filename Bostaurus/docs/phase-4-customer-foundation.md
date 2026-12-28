# Phase 4 customer foundation

Customers share the authoritative User table with staff and are marked by
accountType CUSTOMER. Staff login, cookies, roles and zones remain separate.
Customer endpoints require a short-lived opaque bearer access token, while
refresh tokens are stored only as hashes and rotate on use. Logout revokes the
current customer session.

The OTP provider is an interface. Phase 4 has a development implementation
only, enabled with OTP_DEV_BYPASS=true outside production. The configured
six-digit development code remains in the ignored local .env; APIs never
return or log it. Production refuses the bypass and requires a real provider
before customer OTP can be enabled there. Challenge verifiers use HMAC-SHA256
with a local secret and per-challenge nonce. Challenges expire after five
minutes, allow at most five attempts, have a one-minute request cooldown per
phone, and are consumed once. All challenge state is in PostgreSQL.

Customer profiles and addresses derive ownership from the bearer session.
Address mutations serialize per customer, and the database permits only one
active default address. Service areas map unique six-digit postal codes to
operational Zones without exposing staff assignments. Super Admin can manage
them; Admin and Lab Assistant can view them. The existing audit log records
service-area changes without authentication secrets.

The migration 20260923120000_phase_4_customer_auth_profile_serviceability
adds only Phase 4 structures. No booking, payment, sample, shipment, lab
workflow, report, notification or Flutter feature is part of this phase.
