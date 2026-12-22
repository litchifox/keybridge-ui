# Gradual Migration Guide: CAS 3.0 to OIDC / JWT

This guide explains how to migrate legacy Spring Boot + CAS applications to React + OIDC/JWT incrementally without a big-bang rewrite.

## Three-Phase Rollout

| Phase                  | Frontend `auth.mode`                        | Backend `/api/**` Chain                                      | Legacy Pages     | IdP Requirement                                                                             |
| ---------------------- | ------------------------------------------- | ------------------------------------------------------------ | ---------------- | ------------------------------------------------------------------------------------------- |
| **Phase 0: Coexist**   | `cas-bff`                                   | CAS Session + CSRF + `401/403` JSON                          | Existing CAS 3.0 | Existing CAS server                                                                         |
| **Phase 1: Hybrid**    | `oidc` (new apps) / `cas-bff` (legacy apps) | Accept Bearer JWT (stateless) **or** fallback to CAS Session | Existing CAS 3.0 | IdP speaking both OIDC & CAS (e.g., Keycloak + CAS plugin, or Apereo CAS with OIDC enabled) |
| **Phase 2: Pure OIDC** | `oidc`                                      | Stateless OAuth2 Resource Server (JWT only)                  | Retired          | Any standard OIDC Provider                                                                  |

## Backend API Contract

Every migrated backend exposes a consistent contract under `/api/<app>/**`:

1. **`GET /api/<app>/me`**
   - Returns `{ username, displayName, menus, permissions, csrf? }` (`csrf` is only needed in `cas-bff` mode).
   - Fine-grained menus and button permissions stay on the server; keep JWT claims lean (`sub`, `preferred_username`, coarse roles).
2. **Error Responses (`400` / `401` / `403` / `404` / `422` / `5xx`)**
   - Always return JSON `{ code, message, traceId, fieldErrors? }` — never redirect `/api/**` to an HTML login page.
3. **Hybrid Spring Security Chain (Phase 1 Reference)**
   - Register an `@Order(1)` `SecurityFilterChain` matching `/api/**`:
     - When `Authorization: Bearer ...` is present, validate the JWT via `oauth2ResourceServer().jwt()` and bypass CSRF.
     - Otherwise, allow an existing authenticated CAS `HttpSession` with CSRF validation enabled.
     - Configure `authenticationEntryPoint` to return `401 JSON` and `accessDeniedHandler` to return `403 JSON`.
   - Keep the `@Order(2)` CAS `SecurityFilterChain` unchanged for legacy JSP/Thymeleaf routes.
   - Normalize user principal lookup in your security utility so business code and permission interceptors work identically for both `JwtAuthenticationToken` and `CasAuthenticationToken`.

## Switching a Deployed App from CAS to OIDC

Because `keybridge-ui` reads `config.json` at runtime:

1. Deploy the backend with Hybrid (or Pure OIDC) support enabled.
2. Register the SPA client (`<appBase>auth/callback`) with PKCE `S256` in your OIDC IdP.
3. Update the mounted `/<app>/config.json` from `"mode": "cas-bff"` to `"mode": "oidc"` and populate `auth.oidc`.
4. Reload Nginx / static config — no frontend rebuild required. To roll back, restore the previous `config.json`.
