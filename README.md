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

- Set the verified production domain and generate a sitemap for that domain. The old `scrapifyecotech.com` sitemap reference has been removed so search engines are not sent to an unrelated or unverified domain.
- Add analytics or Search Console IDs only after configuring the required privacy notice and consent practices.
- Review every item marked DEMO CONCEPT, PRODUCT CONCEPT, SAMPLE ARTICLE or CAPABILITY OVERVIEW in `src/data.ts`. Replace it with approved content or remove it before representing it as completed work or published editorial content.
- Confirm product specifications, demonstration availability and any deployment evidence with Boston Picks. Do not publish invented customers, testimonials, employee profiles, performance results, vacancies or office addresses.

## Website content editing

The replaceable portfolio examples, insight drafts and industry capability cards are centrally maintained in `src/data.ts` (`portfolioItems`, `insightItems` and `industryItems`). Each item links to a detail page generated from the same data, so the title, summary, category and image can be updated in one place.

## Preview deployment

The `website/preview-workflow` branch is connected to the Render preview service through `render.yaml`. Push reviewed changes to this branch to trigger a preview deployment. Merge into `main` only after the preview is checked.

The current free preview uses temporary SQLite storage at `/tmp/leads.sqlite`. Data on this filesystem can be lost when the service restarts or redeploys. Do not use it for real customer enquiries. Before production, move lead storage to a persistent database or supported persistent disk and configure SMTP credentials and strong admin credentials.
