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

Design tokens and rules: [docs/design.md](docs/design.md).
