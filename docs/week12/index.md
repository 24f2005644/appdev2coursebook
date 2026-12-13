# Week 12: Privacy and Security

This week introduces privacy and security responsibilities across the frontend, backend, dependency supply chain, network, deployment, authentication, and monitoring layers.

!!! info "Why this week matters"
    Every app you ship handles someone's data. This week covers what you're responsible for, on the frontend and on the backend.

- **Builds on:** [Week 11: Performance and Scaling](../week11/index.md)

## How the topics fit together

```mermaid
flowchart TD
    A[Privacy vs security, PII, GDPR] --> B[Frontend: cookies, XSS, CSRF, CORS, CSP]
    A --> C[Backend: dependencies, TLS, DoS, secrets, passwords]
    B --> D[Secure Vue + Flask app]
    C --> D
```

## Topics

Read them in order. Each page starts with what you'll learn and ends with questions to check yourself.

| # | Topic | Reading time |
|---|---|---|
| 1 | [Privacy versus security](01_fundamentals_privacy_vs_security.md) | ~10 min |
| 2 | [Frontend security](02_frontend_security.md) | ~13 min |
| 3 | [Backend security](03_backend_security.md) | ~15 min |

**Total: about 38 minutes** of core reading, plus time to try the examples.


## Revision sheet

All of this week's key takeaways on one page, useful before a quiz. To print it, press ++ctrl+p++.

### 1. Privacy versus security

- **Security** = protecting data from unauthorised access. **Privacy** = using personal data only in ways the person expects and agreed to.
- You can be secure but not private (well-protected data that is misused), and you can't be private without being secure.
- PII includes names, emails, phone numbers and IDs. Combinations of "harmless" data (location + time + device) can identify people too.
- Data minimisation: don't collect what you don't need. Data you never stored can't leak.
- GDPR gives users rights such as access, correction, deletion and portability, and requires a lawful basis for processing.

### 2. Frontend security

- Never trust the client: anything in the browser can be read or changed.
- **XSS**: attacker script runs in your page. Vue's `{{ }}` escapes HTML, so avoid `v-html` on user content, and add a CSP.
- **CSRF**: another site makes the victim's browser send a request with their cookies. Defend with `SameSite` cookies and CSRF tokens. Bearer tokens in headers aren't sent automatically, so they aren't affected.
- Cookies: `HttpOnly` (JavaScript can't read it), `Secure` (HTTPS only), `SameSite=Lax/Strict`.
- CORS *relaxes* the same-origin policy for chosen origins. It's not a protection for your API.

### 3. Backend security

- Pin versions (`requirements.txt`) and audit them (`pip-audit`, Dependabot). Upgrade on purpose, not by accident.
- Log4Shell and the faker.js sabotage showed that one dependency can compromise everything that uses it.
- Secrets go in environment variables or a secrets manager, never in Git. Rotate any secret that leaks.
- Hash passwords with bcrypt or argon2 (salted and slow). Follow NIST: favour long passphrases and breach checks over forced complexity rules.
- Use parameterised queries or the ORM to prevent SQL injection, and give the app's database user only the permissions it needs.
