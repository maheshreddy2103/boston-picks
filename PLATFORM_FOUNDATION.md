# Boston Picks platform foundation

## Current preview foundation

- Public website enquiry forms save leads to SQLite.
- The administrator account is provisioned on first server start from `ADMIN_USERNAME` and `ADMIN_PASSWORD` environment variables.
- The password is stored as a scrypt-derived hash with a per-account random salt.
- Sign-in creates a random opaque session token; only its SHA-256 hash is stored.
- Session cookies are HttpOnly, SameSite=Strict, and Secure in production.
- Admin lead endpoints require a valid, unexpired session. Basic Authentication has been removed.
- Staff directory records, invitation-only staff account activation, staff sign-in, hashed sessions, and role-based workspace module filtering are implemented in the preview branch.
- Client accounts, client invitations, project workflows, and CMS publishing are not yet implemented.
- Staff invitation delivery requires SMTP settings and PUBLIC_APP_URL in the deployment environment.

## Required preview environment variables

Set `ADMIN_USERNAME` and a unique `ADMIN_PASSWORD` with at least 14 characters in the Render service environment. The first start creates the administrator account if it does not already exist. Changing the environment password does not reset an existing account.

## Storage limitation

The preview currently uses SQLite at `/tmp/leads.sqlite`. Render's free filesystem is ephemeral. This is acceptable only for a disposable preview and must not be used for real customer or employee records.

Before production, provision managed PostgreSQL and migrate leads, accounts, sessions, projects, tasks, CMS content, and audit records to it. Also configure automated backups, retention, access controls, and a tested restore process. Do not collect sensitive business records on the free preview service.

## Next implementation milestones

1. Persistent PostgreSQL adapter and migration.
2. Staff permission enforcement on each operational API and a full staff dashboard.
3. Client invitations, account activation and organisation-scoped access.
4. CRM ownership, follow-ups, pipeline and reporting.
5. Project/task/milestone and client collaboration modules.
6. CMS with draft/review/publish controls and media storage.
