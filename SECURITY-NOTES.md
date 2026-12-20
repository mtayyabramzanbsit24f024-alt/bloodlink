# BloodLink — security notes

## Done in this version
- Strong password rule on register (8–72 chars, letter + number); login brute-force limit (10 failed tries / 15 min / IP); register limit (10 / hour / IP); chat message limit.
- Login takes the same time for unknown and known accounts (no user enumeration by timing).
- All input validated and length-limited (blood group, phone, e-mail, dates, units 1–10, text fields). Profile update can no longer write invalid values.
- Database / server errors are logged on the server only; the browser gets a generic message. A failing query can no longer crash the server.
- Donor directory and donor profile now require login. Masked phone shows only the first 4 and last 2 digits.
- JWT pinned to HS256; token read only from `Authorization: Bearer`.
- Security headers (CSP, X-Frame-Options, nosniff, Referrer-Policy, HSTS in production), `Cache-Control: no-store` on every API response, CORS limited to same-origin / localhost / `CORS_ORIGINS`.
- Admin: cannot deactivate own account; finished requests (fulfilled / cancelled / expired) cannot be re-opened.
- Audit "Verify Chain" now also detects edited action / entity / data columns, not only the hash.
- Request body limit 100 KB.

## Please do on your side
1. **Change every secret in `backend/.env`** before going live (it was inside the zip you shared): `DB_PASS`, `JWT_SECRET` (48+ random chars), `ADMIN_PASSWORD`. Never share `.env` again. A template is in `.env.example`; `.gitignore` already excludes `.env`.
2. The seed script gives all seeded donors the same password (`DEFAULT_DONOR_PASSWORD`). Use a long random value or ask donors to change it.
3. In production set `NODE_ENV=production`, serve over HTTPS, set `CORS_ORIGINS` and (behind nginx) `TRUST_PROXY=1`.
4. Use a MySQL user that has rights only on the `bloodlink` database (not `root`).
