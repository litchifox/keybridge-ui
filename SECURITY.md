# Security Policy

## Security Architecture Highlights

- **OIDC PKCE (`S256`)**: `keybridge-ui` only uses Authorization Code Flow with PKCE for public SPA clients. Implicit flow is never supported.
- **Token Storage**: Access and ID tokens default to **in-memory storage** (`InMemoryWebStorage`). `localStorage` is intentionally unsupported to minimize token persistence under XSS.
- **Open Redirect Protection**: All login return paths and logout redirects are validated with `isSafeRelativePath` and `isSafeReturnPath` (rejecting protocol-relative URLs, backslashes, encoded separators, and control characters).
- **CAS-BFF CSRF & Loop Guard**: Non-idempotent requests in `cas-bff` mode require a backend-issued CSRF token, and repeated `401` redirects within 60 seconds halt cleanly with a `LOGIN_LOOP` error.

## Reporting a Vulnerability

Please do not open public issues for security vulnerabilities. Report them privately to the repository maintainers with reproduction steps and impact details.
