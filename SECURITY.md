# Security policy

## Reporting a vulnerability

Please do not open a public issue for a security problem. Use GitHub's private "Report a vulnerability" feature on the repository (Security tab). If that is unavailable, contact the maintainer at **[MAINTAINER CONTACT - owner to fill in before publishing]**. Expect an acknowledgement within a few working days.

## Scope and design guarantees

- No backend, no stored tokens: the app only calls the viewer's own connectors through the Claude runtime.
- Apart from the user's own settings document, the only external write is `slack_send_message`, after an explicit second click, after a fresh duplicate check.
- Config is stored per user under a private db path and contains no identity or report text.

Details and known limits: [docs/privacy-and-security.md](docs/privacy-and-security.md).

## Please never include

Real Slack IDs, emails, Jira sites, tokens or report text in issues, pull requests or fixtures. Use synthetic values.
