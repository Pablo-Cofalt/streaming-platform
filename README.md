# Mirá

Streaming platform for movies, series and live TV channels, with apps for phones, tablets and TVs.

> Status: planning. Development has not started yet.

## Planned stack

| Area                 | Technology                                        |
| -------------------- | ------------------------------------------------- |
| Backend API          | NestJS (TypeScript), PostgreSQL, Redis            |
| Mobile and TV apps   | React Native (Android, iOS, Android TV, Apple TV) |
| Web and Smart TV app | React (browser, Samsung Tizen, LG webOS)          |
| Admin panel          | React + Tailwind + shadcn/ui                      |
| Video                | HLS/DASH, multi-DRM, CDN                          |
| Infrastructure       | Terraform                                         |

## Repository layout

```
apps/
  api/        NestJS API
  workers/    background jobs
  native/     React Native app
  web/        web and Smart TV app
  admin/      admin panel
packages/     shared code (API client, domain types, UI tokens, player logic)
docs/         design system, spike results and other docs
spikes/       throwaway experiments, outside the workspace
infra/        Terraform
```

## Development

Requires Node 24 (`nvm use`) and pnpm.

```bash
pnpm install
pnpm test        # unit tests (Vitest)
pnpm lint        # ESLint
pnpm typecheck   # TypeScript
pnpm format      # Prettier
```

Tasks run through Turborepo, which caches results per package.

### API

```bash
docker compose up -d postgres        # PostgreSQL on localhost:5433
cp apps/api/.env.example apps/api/.env
pnpm --filter @streaming/api db:migrate
pnpm --filter @streaming/api dev     # http://localhost:3000, docs at /docs
```

Sample catalog for development (public-domain classics, refuses to run in production) and admin rights for the catalog endpoints:

```bash
pnpm --filter @streaming/api db:seed
pnpm --filter @streaming/api admin:grant <email>     # admin:revoke to undo
```

The seed downloads the sample posters once to `apps/api/.sample-images/` and the dev API serves them at `/sample-images/`, because Wikimedia rate-limits apps that load many images at once.

API tests use their own database, `mira_test`, created automatically (override with `TEST_DATABASE_URL`).

After changing endpoints, run `pnpm --filter @streaming/api openapi` and `pnpm --filter @streaming/api-client generate`, and commit both outputs; CI checks they are up to date. API tests need the database running. Security model: [docs/security.md](docs/security.md).

### Apps (phone, tablet and TV)

`apps/native` is one Expo app that builds for phones/tablets and, with `EXPO_TV=1`, for Android TV. Testing on a device against the local API (needs the Android SDK and JDK 17):

```bash
pnpm --filter @streaming/native apk:tv      # or apk:phone; release build, app id com.streaming.mira
adb install -r apps/native/android/app/build/outputs/apk/release/app-release.apk
adb reverse tcp:3000 tcp:3000               # the device reaches the API at 127.0.0.1:3000
```

These local builds allow plain HTTP to reach this computer; real builds require HTTPS.

Design tokens and rules: [docs/design.md](docs/design.md).
