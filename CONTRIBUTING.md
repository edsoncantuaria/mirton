# Contributing

I keep changes small and verified. Before opening a pull request I run:

```bash
npm ci
npm run check
npm test
npm run test:e2e
```

Rules I follow here: no native dialogs, selects, calendars or file buttons (owned components only); visual entities carry a photo; interface copy in first person in pt-BR, English and Spanish; payment and e-mail providers only through environment variables, never simulated; deterministic tests that do not depend on the real clock.
