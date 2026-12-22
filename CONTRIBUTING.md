# Contributing to keybridge-ui

Thank you for your interest in contributing to `keybridge-ui`!

## Development Setup

```sh
pnpm install
pnpm test
pnpm lint
pnpm build
```

## Coding Standards

- **TypeScript strict mode** is mandatory; avoid `any` (use `unknown` and narrow types).
- **No `localStorage` for tokens or secrets** anywhere in `packages/` or `apps/`.
- **Keep shared packages lean**: `packages/*` must never depend on `apps/*` or contain domain-specific logic.
- **OpenAPI first**: generate DTO types from `openapi/*.json` into `src/generated/` instead of hand-writing duplicate contracts.
- **Verify before PR**: ensure `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, and `pnpm build` all pass.

## Commit Convention

Use Conventional Commits: `feat(auth-client): ...`, `fix(app-shell): ...`, `docs: ...`, `chore: ...`.
