# Boston Picks platform foundation

## Current preview foundation

- Public website enquiry forms save leads to SQLite.
- The administrator account is provisioned on first server start from `ADMIN_USERNAME` and `ADMIN_PASSWORD` environment variables.
- The password is stored as a scrypt-derived hash with a per-account random salt.
- Sign-in creates a random opaque session token; only its SHA-256 hash is stored.
- Session cookies are HttpOnly, SameSite=Strict, and Secure in production.
- Admin lead endpoints require a valid, unexpired session. Basic Authentication has been removed.
- Staff and client accounts, department permissions, project workflows, and CMS publishing are not yet implemented.

## Required preview environment variables

Set `ADMIN_USERNAME` and a unique `ADMIN_PASSWORD` with at least 14 characters in the Render service environment. The first start creates the administrator account if it does not already exist. Changing the environment password does not reset an existing account.

## Storage limitation

The preview currently uses SQLite at `/tmp/leads.sqlite`. Render's free filesystem is ephemeral. This is acceptable only for a disposable preview and must not be used for real customer or employee records.

Before production, provision managed PostgreSQL and migrate leads, accounts, sessions, projects, tasks, CMS content, and audit records to it. Also configure automated backups, retention, access controls, and a tested restore process. Do not collect sensitive business records on the free preview service.

## Next implementation milestones

1. Persistent PostgreSQL adapter and migration.
2. Super Admin account management and role/permission enforcement.
3. Staff and client invitations with separate portal access.
4. CRM ownership, follow-ups, pipeline and reporting.
5. Project/task/milestone and client collaboration modules.
6. CMS with draft/review/publish controls and media storage.
