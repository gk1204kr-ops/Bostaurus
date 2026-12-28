# Staff authentication and authorization

Server authority is explicit and deny-by-default. Unknown permission codes deny.
Every protected HTTP route declares a permission; management services reload actor
access inside transactions before writes. Management permissions also require the
SUPER_ADMIN role, so accidental mappings cannot grant Admin privilege management.
UI visibility is convenience only. Server layouts and each page validate access.

## Identity and passwords

Normalized email is trimmed/lowercase at service boundaries, with unique database
index and normalization CHECK constraint. Nullable email, phone and password hash
allow future OTP identities in the same User model. Customer authentication is absent.
Bcryptjs cost 12 avoids native Windows deployment complexity. New passwords require
12 characters, no more than 72 UTF-8 bytes, and rejection of common defaults.
Verification rejects excess bytes rather than silently truncating. Unknown, inactive
and locked identities perform dummy bcrypt work and return generic credentials errors.
A row lock serializes failures: five attempts lock the account for 15 minutes.
Distributed IP-level abuse controls are not implemented in this local foundation.

## Sessions and CSRF

Random 32-byte opaque tokens are returned only through the Bostaurus session cookie;
only SHA-256 hashes are stored. Validation checks expiry, revocation, staff activity,
active known roles, and current permissions. Sessions expire after eight hours.
Cookies are HttpOnly, SameSite=Lax, Path=/ and Secure in production. Logout revokes
server state and clears the cookie, including stale sessions. Role changes and staff
deactivation revoke sessions. Zone changes are effective on the next authorization
load; the client never establishes authoritative scope.

All HTTP mutations, including login/logout, require an Origin equal to the request
URL origin and reject cross-site Fetch Metadata. SameSite is defense in depth.
Production reverse proxies must preserve the externally addressed origin correctly;
no arbitrary forwarded header is accepted as authority. No bearer/mobile auth exists.

## Privilege changes and zones

SUPER_ADMIN has all 15 foundation permissions; ADMIN and LAB_ASSISTANT have only
DASHBOARD:VIEW. Protected system role codes have no rename/delete API. Profile schemas
reject unknown fields including role grants and actor identifiers. Role grants require
explicit STAFF:ASSIGN_ROLE authority, a real staff target and an active system role.
Self role changes and self deactivation are rejected. Privilege mutations serialize
using a transaction-scoped advisory lock, protecting the last active Super Admin.

Super Admin accesses all active zones, subject to action permission. Other staff
access only active assignments to active zones. A selected query/header/body zone is
not evidence of access. Zone management is global Super Admin configuration; future
zone-bound business services must call the server scope policy. No pricing,
serviceability, customer assignment or courier routing semantics are inferred.

## DTOs, audit and errors

Staff and current-user DTOs whitelist safe fields. Password hashes, session hashes,
failed-attempt counters, lockout metadata and credential data are never serialized.
Request bodies are strict Zod schemas capped at 16 KiB. Errors are fixed envelopes
with server-generated request IDs. Request logs use static route templates and never
record credentials, cookies, bodies, URLs or exception stacks.

AuditLog records staff creation/update/activation, role and zone assignment, zone
changes, successful login and meaningful logout. Business writes and audit inserts
are transactional. Audit has read-only API/UI and no application update/delete path.
This is application-level append-only enforcement, not protection against a database
owner. Integration cleanup is a separate test path restricted to records from that run.

## Database and operational boundaries

Credentials live in ignored local .env, never NEXT_PUBLIC variables. Prisma CLI output
is filtered by scripts/prisma-safe.mjs. Readiness executes SELECT 1 and returns a safe
503 on failure; liveness never connects. Runtime connection/query timeouts are bounded.
The driver warns that sslmode=require semantics will change in a future pg major;
the supplied SSL/query parameters are preserved. Reassess TLS settings when upgrading.

No reset/drop-schema/drop-database/truncate operation is used. Forward migration adds
only Phase 2 identity/access tables. Customer OTP, private files, payments and future
business permissions require their own implementation and security verification.
