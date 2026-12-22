# Boston Picks Staff Website and Shared API

This repository contains the Boston Picks public/staff website and the existing shared API service. The customer portal is maintained independently in `Boston-customer`. Both frontends use this API and its PostgreSQL database; the customer repository does not create a backend or database.

## Local development

Requirements: Node.js 22.13+ and access to the existing shared PostgreSQL database.

```powershell
npm install
Copy-Item .env.example .env
```

Set `DATABASE_URL` in `.env` to the existing database connection string and configure a unique `ADMIN_USERNAME` and `ADMIN_PASSWORD` (at least 14 characters). The API will not start without PostgreSQL. SMTP is required only for invitation and email delivery. Keep `.env` private.

Run the staff website and API together:

```powershell
npm run dev
```

The staff site runs on Vite (normally port 5173) and proxies `/api` to the API on port 3001. If `DATABASE_URL` is not available yet, run only the frontend:

```powershell
npm run dev:web
```

In frontend-only mode, pages load but API-backed features (sign-in, enquiries, customer/staff data) remain unavailable until the existing API and PostgreSQL are configured. The combined `npm run dev` now leaves Vite running if the API exits, instead of terminating both processes. Vite chooses another port when 5173 is occupied; stop only a development server you started if you need that port.

In a second terminal, run the customer site from the sibling repository:

```powershell
Set-Location ..\Boston-customer
npm install
Copy-Item .env.example .env
npm run dev
```

The customer site uses its Vite `/api` proxy; with both sites running, Vite normally selects port 5174. Add both local origins to `FRONTEND_ORIGINS` in the staff `.env` as shown in `.env.example`.

## Shared platform behavior

- The API initializes PostgreSQL tables for leads, admin/staff/customer accounts and sessions, projects, milestones, updates, tasks, tickets and ticket messages.
- Admins create and invite staff and customer accounts. Activation links expire after 24 hours; public self-registration is disabled.
- Admins create customer projects, milestones and updates. Staff project, milestone and ticket actions require the corresponding role permission on the API. Staff task reads and updates are scoped to the signed-in staff member.
- Customer sessions are scoped to that customer record: portal queries filter projects, updates, tickets and ticket conversations by the authenticated customer ID.
- Passwords use salted scrypt hashes. Session tokens are random, HttpOnly cookies; only token hashes are persisted.
- Credentialed CORS accepts only configured exact origins. The two GitHub Pages apps share the origin `https://maheshreddy2103.github.io`.

## Deployment

The staff site deploys to `https://maheshreddy2103.github.io/boston-picks/` from `website/preview-workflow`. Do not deploy staff changes from `main`. The customer site deploys independently to `https://maheshreddy2103.github.io/Boston-customer/` from its `main` branch.

Set the GitHub Actions repository variable `VITE_API_BASE_URL` in **both** repositories to the verified HTTPS base URL of the existing Render API, without a trailing slash. The URL is not stored in this repository because no verified deployed service URL is available in the checked-in configuration.

The Render service definition in `render.yaml` uses the external existing PostgreSQL connection (`DATABASE_URL`), and configures the two invitation destinations. Configure `DATABASE_URL`, strong administrator credentials, SMTP settings, `FRONTEND_ORIGINS`, and `CONTACT_TO` in Render. Never commit secrets. Use the existing managed database and backup/restore policy; do not create a duplicate production database.

Build both applications independently:

```powershell
npm run build
Set-Location ..\Boston-customer
npm run build
```

## Known external dependencies

Live sign-in, invitation delivery, project persistence and support-ticket round trips depend on the existing Render API, its PostgreSQL `DATABASE_URL`, SMTP configuration and the GitHub Actions `VITE_API_BASE_URL` variable. These cannot be confirmed from a local checkout without those services and credentials.
