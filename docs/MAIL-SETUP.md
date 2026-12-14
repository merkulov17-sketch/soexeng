# Direct PrivateEmail RFQ delivery (soexeng.com)

Both website RFQ forms (`/#contact` and `/steel-fire-protection#package-enquiry`, EN & ZH) POST JSON to `/api/rfq`, a Cloudflare Pages Function. It connects over TLS on port `465` to `mail.privateemail.com`, authenticates as `info@soexeng.com`, sends the enquiry to `info@soexeng.com` with the validated buyer email as `Reply-To`, and returns a unique `reference` ID only after SMTP `250` acceptance. No FormSubmit dependency remains.

## Required Cloudflare runtime secret

1. Open **Cloudflare Dashboard → Workers & Pages → your `soexeng` Pages project → Settings → Variables and Secrets**.
2. Add a Production **Secret** named `MAIL_APP_PASSWORD`.
3. Set its value to a Namecheap PrivateEmail **App Password** for the primary mailbox **`info@soexeng.com`** (do not use an alias as the login; never commit the password to Git).
4. Redeploy `main` so the Pages Function runtime receives the secret.

Until `MAIL_APP_PASSWORD` is configured, `/api/rfq` returns HTTP `503` while preserving the buyer's text in the browser and offering `info@soexeng.com` / `projects@soexeng.com` directly.

## Security & controls
- Origin allowlist (`https://soexeng.com`, `https://www.soexeng.com`)
- JSON content-type & 64 KB body limit
- Required field & strict ASCII email header validation (prevents CR/LF header injection)
- Honeypot (`_honey`), per-instance rate limit (5 requests/min per IP), and 20s SMTP timeout
- Zero logging of credentials or enquiry contents; no separate database storage
