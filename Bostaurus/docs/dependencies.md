# Phase 1 dependency decisions

All requested direct baseline versions are retained, including ESLint 10.9.1 and Prisma 7.10.0.

- `@eslint/compat` 2.1.1 wraps the Next.js lint configuration using ESLint's official
  compatibility utilities. The bundled React rule used removed context methods under
  ESLint 10. No React/Hooks/accessibility rules are globally disabled. ESLint 9.39.5 was
  evaluated but npm marked it unsupported, so it is not the final dependency.
- The older upstream React/import/accessibility plugins still declare ESLint peer ranges
  ending at 9. npm can emit peer warnings; the adapter supports their rule APIs on 10.
  Revisit this adapter when upstream plugins declare native ESLint 10 compatibility.
- `deepmerge-ts` is overridden to 8.0.2 and `mysql2` to 3.24.4 to remove advisories in
  Prisma CLI transitive tooling. No MySQL integration is implemented. Overrides must be
  rechecked when Prisma changes. Prisma client generation, schema validation, and the
  production build are the Phase 1 compatibility checks; future migration commands
  require their own isolated validation before use.
- `@types/node` tracks Node 24, matching the runtime rather than a newer Node API surface.

No payment, OTP, Firebase, storage, PDF, queue, authentication framework, or large UI
dependency is included. Lockfile pins the full resolution. No forced audit fix was run.

Phase 2 adds bcryptjs 3.0.3 for pure-JavaScript bcrypt cost 12 and tsx 4.23.13 as the
local TypeScript seed runner. Existing Phase 1 framework versions remain unchanged.
The pg SSL compatibility warning is documented in security.md; URLs were not rewritten.
