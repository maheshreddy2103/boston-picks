# Boston Picks website

Responsive React, TypeScript, Vite and Tailwind website for Boston Picks.

## Run locally

```sh
npm install
npm run dev
```

The Vite site runs on port 5173 and proxies `/api` requests to the contact service on port 3001.

## Enquiry storage and dashboard

Copy `.env.example` to `.env`. Set a unique `ADMIN_USERNAME` and `ADMIN_PASSWORD` (at least 5 characters) to enable the private dashboard at `/admin/leads`. Longer passwords are strongly recommended, especially in production. Enquiries are stored in SQLite at `data/leads.sqlite` by default, even if SMTP is not configured. Leads older than `LEAD_RETENTION_DAYS` (180 by default) are automatically deleted.

The contact endpoint validates fields, rate-limits submissions and uses a honeypot. Optional SMTP configuration (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `CONTACT_FROM`, `CONTACT_TO`) emails new leads as a notification; a mail failure does not discard the saved enquiry.

The dashboard uses HTTP Basic authentication and must only be used over HTTPS in production. Deploy the SQLite database directory on persistent private storage and back it up securely. The data directory is excluded from Git.

## Production

Run `npm run build`, then set `NODE_ENV=production` and start with `npm start`. The Node service serves the built site, stores leads and handles the private dashboard APIs.

Before launch:

- Replace `scrapifyecotech.com` in `public/robots.txt` and `public/sitemap.xml` with the verified production domain.
- Add the relevant analytics or Search Console IDs to the environment only after configuring the required privacy notice and consent practices.
- Confirm product specifications, demonstration availability and any deployment evidence with Boston Picks. Project, news and careers content intentionally does not invent customers, results or vacancies.
