# keybridge-ui

An open-source **React multi-app monorepo skeleton** designed for gradually migrating legacy server-rendered admin systems (JSP / Thymeleaf / EasyUI + **CAS**) to modern decoupled frontends powered by **standard OIDC (Authorization Code + PKCE + JWT)** — with zero IdP vendor lock-in.

## Why Keybridge?

Migrating a large suite of legacy enterprise web apps rarely happens overnight. `keybridge-ui` bridges the gap cleanly:

- **Pluggable Auth Adapters (`@keybridge/auth-client`)**:
  - **`oidc`** (target architecture): Standard OIDC Authorization Code + PKCE via `oidc-client-ts`, **in-memory** token storage by default (never `localStorage`), single-flight silent token renewal on `401`, and RP-Initiated Logout.
  - **`cas-bff`** (gradual migration): HttpOnly Session Cookie + CSRF header enforcement + open-redirect path validation + login-loop guard for backends still on CAS 3.0.
  - **`mock`** (zero-backend demo): Instant local startup with live RBAC persona switching and expiration simulation.
- **Runtime Configuration (`config.json`)**: Build once, deploy anywhere. Switch an app from `cas-bff` to `oidc` by editing its mounted `config.json` — without modifying business pages or rebuilding.
- **Multi-App Monorepo (`apps/*` + `packages/*`)**: Each backend service maps to an independently built and deployable SPA, sharing build-time packages (`@keybridge/auth-client`, `@keybridge/app-shell`, `@keybridge/config`) with no runtime micro-frontend complexity.
- **Coexistence First**: Menus natively support mixing internal React Router links and legacy full-page links, enabling feature-by-feature rollout and instant rollback.
- **Multi-Level Permission-Filtered Menus (`@keybridge/app-shell`)**: Recursive N-level sidebar navigation (`MenuItemContract.children`) with automatic parent/grandparent submenu expansion, collapsible sider, and code-defined static menu filtering via `filterMenuTreeByPermissions` (auto-pruning empty directories).
- **Multi-Tab Keep-Alive Workspace (`@keybridge/app-shell`)**: Open multiple menu pages simultaneously with `useWorkspaceTabsController`, `WorkspaceTabs`, and `WorkspaceTabPanes`. Each kept-alive tab runs inside an isolated React Router `LocationContext` so `useSearchParams()` filters, pagination, and unsaved local component state never cross-talk across tabs; includes close-current / close-others / close-right / close-all / per-tab refresh actions.

## Architecture Overview

```mermaid
flowchart LR
    B["Browser"] --> NG["Same-Origin Reverse Proxy"]
    NG -->|"/<app>/ static assets"| SPA["React Apps (apps/*)"]
    NG -->|"/api/<app>/**"| API["Backend API (JWT + optional CAS Session)"]
    NG -->|"Legacy routes"| LEG["Legacy Server-Rendered Pages (CAS)"]
    API -->|"JWKS / OIDC"| IDP["Any Standard OIDC IdP (Keycloak / CAS OIDC / Authentik)"]
    LEG -->|"CAS 3.0"| IDP
```

## Quick Start

### 1. Run in Mock Mode (30 seconds, zero backend)

Requires Node.js `>= 22` (recommended `24`, see `.nvmrc`) and `pnpm`:

```sh
pnpm install
pnpm dev
```

Open `http://localhost:5173/demo/` to try 3-level permission-filtered menus, multi-tab Keep-Alive workspace (with isolated per-tab URL filters and an interactive state-preservation playground), RBAC persona switching (`Admin` vs `Viewer`), backend `422 fieldErrors` form validation, CSV Blob export, and session expiration recovery.

### 2. Run with Real OIDC (Keycloak via Docker Compose)

```sh
docker compose -f deploy/docker-compose.oidc.yml up -d
cp apps/demo/public/config.oidc.example.json apps/demo/public/config.json
pnpm dev
```

Demo accounts preloaded in the `keybridge` realm: `alice` / `alice123` and `bob` / `bob123`.

### 3. Scaffold a New App

```sh
pnpm create-app billing --base /billing/ --api /api/billing --auth oidc
pnpm install
pnpm --filter @keybridge/billing dev
```

## Repository Layout

```text
keybridge-ui/
├── apps/
│   └── demo/                    # Reference app (Mock / OIDC / CAS-BFF ready)
├── packages/
│   ├── auth-client/             # AuthAdapter (oidc | cas-bff | mock), HTTP client, React hooks
│   ├── app-shell/               # Ant Design 6 layout, multi-level menus, keep-alive tabs, OIDC callback
│   └── config/                  # Shared tsconfig & Vite config factory with vendor chunking
├── tools/
│   └── create-app/              # CLI generator for new apps
├── deploy/
│   ├── docker-compose.oidc.yml  # Local Keycloak with prebuilt PKCE realm
│   └── nginx/app.nginx.template # Production same-origin Nginx template
├── docs/
│   └── guides/cas-migration.md  # Step-by-step CAS -> OIDC/JWT backend & frontend guide
└── e2e/                         # Playwright regression tests
```

## Scripts

```sh
pnpm typecheck     # TypeScript strict check across all apps
pnpm lint          # ESLint (react-hooks + no-console + no-explicit-any)
pnpm format:check  # Prettier formatting check
pnpm test          # Vitest unit tests (auth-client security & OIDC/CAS flows)
pnpm build         # Production build for all apps
pnpm test:e2e      # Playwright E2E suite against preview build
pnpm generate:demo # Regenerate OpenAPI types for apps/demo
```

## Documentation

- [Gradual Migration Guide: CAS to OIDC / JWT](docs/guides/cas-migration.md)
- [Security Policy](SECURITY.md)
- [Contributing Guide](CONTRIBUTING.md)

## License

[MIT](LICENSE)
