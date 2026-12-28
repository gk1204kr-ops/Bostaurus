# Integration tests

Run `npm run test:integration` only against the user-authorized TEST_DATABASE_URL.
Apply the forward migration and seed first. Tests use random prefixes and record
exact created IDs; cleanup deletes only those IDs and their own audit records.
System roles, permissions and bootstrap identity remain intact. No reset, schema drop,
or broad truncate is allowed. Runtime getPrisma refuses test environment; tests inject
an explicit Prisma client, including in route-level checks. Do not run against production.
