# Boston Picks platform foundation

## Application boundaries

- `boston-picks` is the independent staff/admin website and shared Node API.
- `Boston-customer` is the independent customer-facing website.
- Both frontends call the same API. `server/db.cjs` connects to the configured existing PostgreSQL database through `DATABASE_URL`; no second backend or customer database is provisioned.

## Implemented API workflows

- PostgreSQL schema initialization for leads, admin accounts/sessions, staff directory/accounts/sessions/tasks, customers/accounts/sessions, projects, milestones, customer-visible project updates, support tickets and ticket messages.
- Salted scrypt password hashes, random opaque session tokens stored as SHA-256 hashes, eight-hour HttpOnly sessions, invitation tokens stored as hashes and expiring after 24 hours.
- Admin-protected staff/customer management, invitation sending, project creation, milestone management, project updates, support-ticket management and staff task assignment.
- Staff API permissions are resolved server-side from the activated staff role. Project operations and ticket actions require relevant permissions; task updates are limited to the authenticated staff member's own tasks.
- Customer endpoints filter all project, milestone, update, ticket and ticket-message data by the authenticated customer ID.
- Credentialed CORS accepts exact origins from `FRONTEND_ORIGINS`; production session cookies are `Secure; SameSite=None` for the separate GitHub Pages frontends.

## Required configuration

The shared Render service needs the existing `DATABASE_URL`, a strong `ADMIN_USERNAME` and `ADMIN_PASSWORD`, SMTP settings, `CONTACT_TO`, and exact allowed frontend origins. It also needs `STAFF_APP_URL` and `CUSTOMER_APP_URL` so staff and customer invitations go to the right independent apps.

Each GitHub Pages repository needs the Actions variable `VITE_API_BASE_URL` set to the verified existing Render API base URL. That URL is intentionally not guessed or checked in.

## Limitations and verification status

- Schema creation is idempotent on startup, but this branch does not include a versioned migration framework.
- Database backups, retention policy validation, service health, invitation email delivery, live authentication and cross-browser cookie behavior require access to the actual hosted database, Render service and SMTP provider.
- Ticket replies are available in the customer portal history. Notifications are email-based only where configured; no separate in-app notification delivery service is present.
- The content-management tab is explicitly a planned placeholder and does not claim to save or publish content.
- Production readiness depends on external service configuration and successful deployment checks; local builds alone do not verify those services.
