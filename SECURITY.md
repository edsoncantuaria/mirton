# Security

I report vulnerabilities privately to the repository owner instead of opening a public issue.

Sessions are random tokens stored hashed, sent as `httpOnly` cookies. Passwords are hashed with scrypt. Password recovery sends a single-use, one-hour link by SMTP and invalidates existing sessions. Stripe and Mercado Pago webhooks are verified by signature and processed idempotently. Secrets come only from environment variables and are never committed.
