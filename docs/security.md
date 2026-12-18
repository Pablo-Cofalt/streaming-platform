# Security

Security is a requirement for every feature. Each PR lists its measures and tests the abuse cases, not only the happy path.

## Accounts and sessions (API)

- **Passwords:** argon2id (19 MiB, 2 iterations), 8–128 characters, not equal to the e-mail. Never logged or returned.
- **Login errors:** one answer (`INVALID_CREDENTIALS`) and the same timing whether the e-mail exists or not.
- **Access token:** JWT (HS256, 15 min), checked together with its session, so sign-out and device removal take effect immediately.
- **Refresh token:** `<sessionId>.<256-bit secret>`, only its SHA-256 stored, rotated on every use. Replaying a used token revokes the session.
- **Devices:** one session per signed-in device, at most 10 per account; users can list and sign out devices.
- **Rate limits:** login and sign-up 10/min per IP and 10/15 min per e-mail; refresh 30/min; everything else 120/min. Answers 429 with `Retry-After`.
- **Authorization:** every route needs a session unless marked `@Public()`. Queries are scoped by account, so other accounts' ids answer 404.
- **Input:** zod validation with length limits, unknown fields dropped, 100 KB body limit.
- **HTTP:** helmet headers (HSTS, nosniff, CSP in production), CORS only for `CORS_ORIGINS`.
- **Roles:** `viewer` or `admin`. Admin is granted only with the `admin:grant` script (database access), never through the API, and is read from the database on every request, so revoking it takes effect immediately. Admin routes (`/admin/*`, `@AdminOnly()`) answer 403 to everyone else, and every admin change is logged with the account id.
- **Catalog:** viewers only get published titles within their profile's age ratings (kids profiles: ATP only); a draft or a title above the rating answers 404 like a missing one. Image links must be `https://` (no `http:`, `data:` or `javascript:`). Catalog answers are `Cache-Control: private`, never stored by shared caches. The only exception to `https://` images is the dev sample catalog, whose public-domain posters the dev API serves from `/sample-images/` over local HTTP; that route doesn't exist in production.
- **Search:** the text is reduced to plain lowercase letters and digits before it reaches a query, and always travels as a parameter, so query syntax (`%`, `&`, quotes) is plain text. 2–100 characters; results follow the same publishing and age-rating rules as the rest of the catalog.
- **Config:** the API won't start with a missing or short `JWT_SECRET`, or the example one in production.

**Trade-off:** sign-up answers `EMAIL_TAKEN`, which reveals that an e-mail has an account. That keeps sign-up clear for users; the per-IP and per-e-mail limits make bulk checking slow. With e-mail verification, sign-up can answer the same in both cases.

## For app developers

`@streaming/api-client` keeps the access token in memory only, renews it before it expires, runs one renewal at a time (two parallel renewals look like a replay and sign the device out) and clears everything when the server ends the session. Apps only provide its `TokenStore`:

- Native apps (`apps/native`): `expo-secure-store` (Keychain / Android Keystore), device-only and excluded from backups; Android backup is off.
- Release builds refuse a non-HTTPS API URL. Local test builds (`EXPO_PUBLIC_LOCAL_HTTP=1`, README) are the only exception and are never published.
- Web: to be decided in the web app; avoid `localStorage`, which any injected script can read.

## Planned

- E-mail verification, password change and reset (needs an e-mail provider).
- Optional PIN on adult profiles, so kids can't switch to them.
- Rate limit storage in Redis once the API runs on several instances (#11).
- Signed playback URLs and DRM licenses (#24, #25).
