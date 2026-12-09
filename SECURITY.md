# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in TableTurn Frontend, please report it privately to the repository maintainer before opening a public issue.

## Production Security Expectations

- Set `VITE_ENABLE_DEMO_LOGIN=false` in production builds so no evaluation credentials are bundled into static assets.
- Serve over HTTPS with strict security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`).
- Never embed backend secrets inside `VITE_*` build-time variables.
