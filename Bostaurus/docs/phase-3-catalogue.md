# Phase 3 catalogue foundation

The catalogue uses stable commercial identities with versioned definitions. A Test holds
its code, name and category. A TestVersion holds physical sample requirements,
instructions, turnaround and parameters. Draft versions are editable; published versions
cannot be edited through catalogue services. Publishing retires the earlier published
version transactionally, and the database partial unique index permits one published
version per test.

ParameterDefinition is reusable. TestParameter applies a definition to one version with
display order, unit, precision and numeric or textual reference information. TestPrice
and TestPackagePrice are effective-dated Decimal values. Package price is independent;
it is never inferred by adding its test prices. Global prices are the only Phase 3 mode;
the separate price models leave room for a later scoped override model.

No commercial catalogue records are seeded. Test data is created only by integration
tests with random markers and cleaned by exact IDs. Public endpoints expose active
categories/tests/packages, current effective prices and published definitions only.
Drafts, audit records, staff records and internal authentication fields are excluded.

System permissions add CATALOGUE:VIEW/CREATE/UPDATE/PUBLISH, PRICING:VIEW/MANAGE and
PACKAGE:VIEW/MANAGE. Super Admin receives all. Admin and Lab Assistant receive the
three read permissions. `npm run db:seed-phase3-access` is idempotent and only adds
these missing permissions and role links; it never removes or rewrites existing mappings.
