## 2026-01-25 - [Mongoose Schema Password Leakage Prevention]
**Vulnerability:** Password hashes were returned by default in Mongoose queries for User, Admin, Vendor, and Customer models because `select: false` was missing from the password field definition.
**Learning:** Mongoose schemas usually return all fields unless excluded. Using `select: false` forces explicit inclusion (e.g. `.select('+password')`) which is safer. Authentication logic in this codebase (`lib/user-model-utils.ts`) was already correctly using `.select('+password')`, so adding `select: false` is safe and prevents accidental leaks in other queries.
**Prevention:** Always set `select: false` for sensitive fields (password, tokens, etc.) in Mongoose schemas.
