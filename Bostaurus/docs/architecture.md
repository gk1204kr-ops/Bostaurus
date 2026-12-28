# Architecture and locked decisions

## Application boundaries

One centralized Next.js backend/API serves the internal web UI and the future Flutter
customer app. This is a modular monolith, not microservices. Admin, Lab Assistant, and
Super Admin use the responsive web application. Customers use one Flutter codebase for
Android/iOS, eventually at `A:\Bostaurus Lab\Bostaurus-Mobile`. No staff mobile app,
customer web portal, separate Express/Nest backend, or deployment belongs to Phase 1.

Routes are thin transport adapters over server services. Use feature-local validation
schemas, eventually `src/server/modules/<module>/schemas.ts`. UI features belong in
`src/features` when implemented. Avoid empty future-module scaffolds.

## Separate domain concepts (not implemented)

Customer, Booking, BookingItem, Sample, SampleShipment, LabTest,
LabTestSampleContext/LabTestSampleSnapshot, LabResult, LabResultParameter, Payment,
Report, and ReportVersion are distinct concepts. Booking is not Sample; Sample is not
LabTest; LabResult is not Report. A booking can contain multiple selections and samples.

## Exactly two primary V1 logistics arrangements

CUSTOMER_ARRANGED courier: customer arranges shipment and supplies courier provider,
AWB/tracking number, dispatch date, and optional notes.

`AWAITING_DISPATCH → IN_TRANSIT → DELIVERED → RECEIVED_AT_LAB`

BOSTAURUS_ARRANGED pickup/courier: Admin reviews a request and arranges courier pickup.

`PICKUP_REQUESTED → PICKUP_PROCESSING → PICKUP_BOOKED → PICKED_UP → IN_TRANSIT → DELIVERED → RECEIVED_AT_LAB`

Both arrangements converge into one common SampleShipment model with an arrangement
type. Do not implement two independent logistics systems. A shipment must not be
unnecessarily restricted to one sample. Courier delivery is distinct from lab receipt.
Personal/self hand-delivery is not currently a required V1 path. There is no dedicated
collection-agent app. These decisions supersede earlier three-mode audit suggestions.

## Physical specimen and historical test context

Sample is the canonical mutable physical specimen/logistics record: identifiers,
booking, type, customer information, quantity, receipt/condition, verification, and
rejection history. LabTest represents test work for a BookingItem and references the
physical Sample and applicable test definition/version.

Each LabTest must also have a dedicated future LabTestSampleContext or
LabTestSampleSnapshot. Final name/schema is deferred. It preserves the exact relevant
sample information at testing: identifiers/type/version, relevant quantity/unit,
received condition/time, collection/dispatch information, customer metadata,
lab-observed context, test-specific agricultural attributes, and metadata schema version.

Later edits to Sample must not silently rewrite historical context for performed or
verified work. Core identifiers, ownership, foreign keys, workflow, relationships, and
structurally important quantities/units remain relational. Only genuinely variable
attributes (field, crop, soil depth, irrigation, moisture, source, etc.) may use validated,
schema-versioned metadata. No domain schema is implemented in Phase 1.

## Security and persistence

Authorization is explicit, deny-by-default, and resource-aware. Unknown actions
deny. Client visibility and submitted scope are never authorization. Policies resolve
actual record ownership and zone scope; customer identity comes from authentication.
Never expose raw Prisma user/authentication records: use response DTO field allowlists.

Prisma 7 uses the PostgreSQL adapter and controlled generated output. Client construction
is lazy and development-hot-reload safe. Runtime uses the pooled connection; forward
migrations use the direct connection. Integration tests use an explicitly authorized
test connection and clean up only their own records. Phase 2 adds the identity/access
migration and idempotent foundational seed.

## Foundation conventions

API envelopes are success/data/optional meta or success:false/error. Errors use fixed
safe messages and optional validation fields. Server-generated UUIDs ignore incoming IDs;
the same ID appears in response headers, errors, and logs. Logs use route templates,
never URLs with query strings, bodies, headers, or arbitrary errors. Request logging
is not a business audit trail. Phase 2 access mutations record separate durable audit events.

`/admin` requires an active staff session and dashboard permission. Staff, Zones and
Audit links and pages require Super Admin permissions. Liveness is public and independent
of the database; readiness executes a real query. The transport wrapper handles safe
responses; protectedRoute and service policies enforce explicit permissions.

## Phase 2 identity/access implementation

Implemented tables are User, Role, Permission, RolePermission, UserRole, Zone, UserZone,
AuthSession and AuditLog. User supports future nullable phone/password identities;
no customer profile or OTP flow exists. The modular monolith now has staff sessions,
explicit server policies, global Super Admin configuration, assigned active zone
scope helpers and transactionally recorded audit. See security.md for the role matrix
and invariants. No future sample/logistics/laboratory tables have been introduced.
