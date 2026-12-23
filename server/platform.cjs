const crypto = require("node:crypto");
const express = require("express");
const nodemailer = require("nodemailer");
const { rateLimit } = require("express-rate-limit");
const { z } = require("zod");

const hashToken = (v) => crypto.createHash("sha256").update(v).digest("hex");
const passwordDigest = (p, s) => crypto.scryptSync(p, s, 64).toString("hex");
const readCookie = (req, name) => {
  const entry = (req.headers.cookie || "")
    .split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith(name + "="));
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : "";
};

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);
const MAX_DOCUMENT_BYTES = 2 * 1024 * 1024; // 2 MB

function sanitizeFilename(name) {
  return String(name || "document")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 140) || "document";
}

function createMailTransport() {
  const required = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "CONTACT_FROM"];
  if (required.some((k) => !process.env[k])) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: Number(process.env.SMTP_PORT) === 465,
    requireTLS: Number(process.env.SMTP_PORT) !== 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

async function withTx(pool, fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    try { await client.query("ROLLBACK"); } catch { /* ignore */ }
    throw err;
  } finally {
    client.release();
  }
}

async function logActivity(pool, actor, action, entityType, entityId = "", details = "") {
  try {
    await pool.query(
      `INSERT INTO activity_logs (actor_type, actor_id, actor_name, action, entity_type, entity_id, details, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        actor?.accountType || "system",
        actor?.id ? String(actor.id) : "",
        actor?.name || "System",
        action,
        entityType,
        String(entityId || ""),
        String(details || "").slice(0, 500),
        new Date().toISOString(),
      ],
    );
  } catch (err) {
    console.error("Activity log write failed:", err.message);
  }
}

async function addNotification(pool, recipientType, recipientId, title, message, link = "") {
  try {
    await pool.query(
      `INSERT INTO notifications (recipient_type, recipient_id, title, message, link, created_at)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [recipientType, recipientId == null ? null : Number(recipientId), title, message, link, new Date().toISOString()],
    );
  } catch (err) {
    console.error("Notification write failed:", err.message);
  }
}

async function initializePlatformSchema(pool) {
  await pool.query(`
    -- Additive columns on existing tables (safe, idempotent)
    ALTER TABLE leads ADD COLUMN IF NOT EXISTS assigned_staff_id BIGINT REFERENCES staff_members(id) ON DELETE SET NULL;
    ALTER TABLE leads ADD COLUMN IF NOT EXISTS follow_up_date TEXT;
    ALTER TABLE leads ADD COLUMN IF NOT EXISTS internal_notes TEXT NOT NULL DEFAULT '';
    ALTER TABLE leads ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'website';
    ALTER TABLE leads ADD COLUMN IF NOT EXISTS converted_customer_id BIGINT REFERENCES customers(id) ON DELETE SET NULL;

    ALTER TABLE customer_projects ADD COLUMN IF NOT EXISTS service_category TEXT NOT NULL DEFAULT '';
    ALTER TABLE customer_projects ADD COLUMN IF NOT EXISTS start_date TEXT;
    ALTER TABLE customer_projects ADD COLUMN IF NOT EXISTS target_end_date TEXT;
    ALTER TABLE customer_projects ADD COLUMN IF NOT EXISTS internal_notes TEXT NOT NULL DEFAULT '';

    ALTER TABLE staff_tasks ADD COLUMN IF NOT EXISTS project_id BIGINT REFERENCES customer_projects(id) ON DELETE SET NULL;
    ALTER TABLE staff_tasks ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'medium';
    ALTER TABLE staff_tasks ADD COLUMN IF NOT EXISTS submission_note TEXT NOT NULL DEFAULT '';
    ALTER TABLE staff_tasks ADD COLUMN IF NOT EXISTS review_status TEXT NOT NULL DEFAULT 'pending';
    ALTER TABLE staff_tasks ADD COLUMN IF NOT EXISTS review_note TEXT NOT NULL DEFAULT '';

    ALTER TABLE customers ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';
    ALTER TABLE customers ADD COLUMN IF NOT EXISTS address TEXT NOT NULL DEFAULT '';
    ALTER TABLE customers ADD COLUMN IF NOT EXISTS email_notifications BOOLEAN NOT NULL DEFAULT true;

    ALTER TABLE customer_project_milestones ADD COLUMN IF NOT EXISTS customer_approval_status TEXT NOT NULL DEFAULT 'pending';
    ALTER TABLE customer_project_milestones ADD COLUMN IF NOT EXISTS customer_approval_note TEXT NOT NULL DEFAULT '';
    ALTER TABLE customer_project_milestones ADD COLUMN IF NOT EXISTS customer_approved_at TEXT;

    -- Project employee assignments
    CREATE TABLE IF NOT EXISTS project_assignments (
      id BIGSERIAL PRIMARY KEY,
      project_id BIGINT NOT NULL REFERENCES customer_projects(id) ON DELETE CASCADE,
      staff_id BIGINT NOT NULL REFERENCES staff_members(id) ON DELETE CASCADE,
      assigned_at TEXT NOT NULL,
      UNIQUE(project_id, staff_id)
    );
    CREATE INDEX IF NOT EXISTS project_assignments_staff_idx ON project_assignments(staff_id);

    -- Shared & internal documents (DB-backed for Render ephemeral disk safety)
    CREATE TABLE IF NOT EXISTS documents (
      id BIGSERIAL PRIMARY KEY,
      customer_id BIGINT REFERENCES customers(id) ON DELETE CASCADE,
      project_id BIGINT REFERENCES customer_projects(id) ON DELETE SET NULL,
      uploaded_by_type TEXT NOT NULL CHECK(uploaded_by_type IN ('staff','customer')),
      uploaded_by_name TEXT NOT NULL,
      title TEXT NOT NULL,
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL CHECK(file_size > 0),
      content_base64 TEXT NOT NULL,
      visibility TEXT NOT NULL DEFAULT 'customer' CHECK(visibility IN ('customer','internal')),
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS documents_customer_idx ON documents(customer_id, visibility);
    CREATE INDEX IF NOT EXISTS documents_project_idx ON documents(project_id);

    -- Finance & billing
    CREATE TABLE IF NOT EXISTS invoices (
      id BIGSERIAL PRIMARY KEY,
      invoice_number TEXT NOT NULL UNIQUE,
      customer_id BIGINT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      project_id BIGINT REFERENCES customer_projects(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      amount_cents BIGINT NOT NULL CHECK(amount_cents >= 0),
      currency TEXT NOT NULL DEFAULT 'USD',
      status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','issued','partial','paid','overdue','void')),
      due_date TEXT,
      notes TEXT NOT NULL DEFAULT '',
      issued_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS invoices_customer_idx ON invoices(customer_id, status);

    CREATE TABLE IF NOT EXISTS payments (
      id BIGSERIAL PRIMARY KEY,
      invoice_id BIGINT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      amount_cents BIGINT NOT NULL CHECK(amount_cents > 0),
      payment_method TEXT NOT NULL DEFAULT 'bank_transfer',
      reference TEXT NOT NULL DEFAULT '',
      paid_at TEXT NOT NULL,
      recorded_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS payments_invoice_idx ON payments(invoice_id);

    CREATE TABLE IF NOT EXISTS expenses (
      id BIGSERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'operations',
      amount_cents BIGINT NOT NULL CHECK(amount_cents > 0),
      currency TEXT NOT NULL DEFAULT 'USD',
      expense_date TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      recorded_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS expenses_date_idx ON expenses(expense_date DESC);

    -- Catalog: services, products, industries, portfolio
    CREATE TABLE IF NOT EXISTS catalog_items (
      id BIGSERIAL PRIMARY KEY,
      item_type TEXT NOT NULL CHECK(item_type IN ('service','product','industry','portfolio')),
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      is_published BOOLEAN NOT NULL DEFAULT true,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS catalog_type_pub_idx ON catalog_items(item_type, is_published);

    -- Website content & company settings
    CREATE TABLE IF NOT EXISTS site_content (
      key TEXT PRIMARY KEY,
      section TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_by TEXT NOT NULL DEFAULT 'system',
      updated_at TEXT NOT NULL
    );

    -- Notifications & activity logs
    CREATE TABLE IF NOT EXISTS notifications (
      id BIGSERIAL PRIMARY KEY,
      recipient_type TEXT NOT NULL CHECK(recipient_type IN ('admin','staff','customer')),
      recipient_id BIGINT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link TEXT NOT NULL DEFAULT '',
      is_read BOOLEAN NOT NULL DEFAULT false,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS notifications_recipient_idx ON notifications(recipient_type, recipient_id, is_read, created_at DESC);

    CREATE TABLE IF NOT EXISTS activity_logs (
      id BIGSERIAL PRIMARY KEY,
      actor_type TEXT NOT NULL,
      actor_id TEXT NOT NULL DEFAULT '',
      actor_name TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL DEFAULT '',
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS activity_logs_created_idx ON activity_logs(created_at DESC);

    -- Password reset tokens (hashed single-use, 1h expiry)
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      token_hash TEXT PRIMARY KEY,
      account_type TEXT NOT NULL CHECK(account_type IN ('admin','staff','customer')),
      account_id BIGINT NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );
  `);
  console.log("Platform schema extensions initialized.");
}

function buildWorkspaceModules(permissions) {
  const has = (req) => {
    if (permissions.includes("*")) return true;
    const list = Array.isArray(req) ? req : [req];
    return list.some((p) => permissions.includes(p));
  };
  return [
    { id: "overview", label: "Dashboard", allow: true },
    { id: "leads", label: "Leads & enquiries", allow: has(["leads.read", "leads.manage", "leads.assign"]) },
    { id: "customers", label: "Customers", allow: has(["clients.read", "clients.manage", "accounts.manage"]) },
    { id: "projects", label: "Projects", allow: has(["projects.read", "projects.manage", "projects.assign", "client.projects.read", "milestones.manage"]) },
    { id: "tasks", label: "Tasks", allow: true },
    { id: "tickets", label: "Support tickets", allow: has(["tickets.manage", "support.manage"]) },
    { id: "documents", label: "Documents", allow: has(["documents.read", "documents.manage", "projects.read", "projects.manage"]) },
    { id: "people", label: "Employees", allow: has(["staff.read", "staff.manage"]) },
    { id: "roles", label: "Roles & permissions", allow: has(["roles.manage", "staff.manage"]) },
    { id: "catalog", label: "Services & portfolio", allow: has(["portfolio.manage", "content.manage"]) },
    { id: "finance", label: "Finance & billing", allow: has(["finance.overview", "invoices.manage", "expenses.manage", "invoices.create"]) },
    { id: "content", label: "Website content", allow: has(["content.manage", "content.edit"]) },
    { id: "analytics", label: "Reports & analytics", allow: has(["reports.read", "analytics.read", "sales.reports", "finance.reports"]) },
    { id: "settings", label: "Settings & logs", allow: true },
  ].filter((m) => m.allow).map(({ id, label }) => ({ id, label }));
}

function registerPlatformRoutes(app, pool, { staffRolePermissions, staffDepartments }) {
  const docJson = express.json({ limit: "3mb" });
  const resetLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 6,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Too many reset requests. Please try again later." },
  });

  async function requireWorkspaceUser(req, res, next) {
    try {
      const adminTok = readCookie(req, "bp_admin_session");
      if (adminTok) {
        const r = await pool.query(
          `SELECT u.id, u.username FROM admin_sessions s JOIN admin_users u ON u.id = s.user_id WHERE s.token_hash=$1 AND s.expires_at>$2`,
          [hashToken(adminTok), new Date().toISOString()],
        );
        if (r.rows[0]) {
          req.workspaceUser = {
            accountType: "admin",
            id: Number(r.rows[0].id),
            name: r.rows[0].username,
            email: r.rows[0].username,
            roleId: "super_admin",
            jobTitle: "Super Administrator",
            departmentId: "leadership",
            permissions: ["*"],
          };
          return next();
        }
      }
      const staffTok = readCookie(req, "bp_staff_session");
      if (staffTok) {
        const r = await pool.query(
          `SELECT m.id, m.name, m.email, m.department_id AS "departmentId", m.role_id AS "roleId", m.job_title AS "jobTitle"
           FROM staff_sessions s
           JOIN staff_members m ON m.id = s.staff_id
           JOIN staff_accounts a ON a.staff_id = m.id
           WHERE s.token_hash=$1 AND s.expires_at>$2 AND m.status='active' AND a.activated_at IS NOT NULL`,
          [hashToken(staffTok), new Date().toISOString()],
        );
        if (r.rows[0]) {
          const roleId = r.rows[0].roleId;
          req.workspaceUser = {
            accountType: "staff",
            id: Number(r.rows[0].id),
            name: r.rows[0].name,
            email: r.rows[0].email,
            roleId,
            jobTitle: r.rows[0].jobTitle,
            departmentId: r.rows[0].departmentId,
            permissions: staffRolePermissions[roleId] || [],
          };
          return next();
        }
      }
      return res.status(401).json({ message: "Sign in required." });
    } catch (err) {
      return next(err);
    }
  }

  function requirePerm(needed) {
    const list = Array.isArray(needed) ? needed : [needed];
    return (req, res, next) => {
      const perms = req.workspaceUser?.permissions || [];
      if (perms.includes("*") || list.some((p) => perms.includes(p))) return next();
      return res.status(403).json({ message: "Your role does not have permission to perform this action." });
    };
  }

  async function requireCustomer(req, res, next) {
    try {
      const tok = readCookie(req, "bp_client_session");
      if (!tok) return res.status(401).json({ message: "Customer sign-in required." });
      const r = await pool.query(
        `SELECT c.id, c.name, c.organisation, c.email FROM customer_sessions s JOIN customers c ON c.id=s.customer_id WHERE s.token_hash=$1 AND s.expires_at>$2 AND c.status='active'`,
        [hashToken(tok), new Date().toISOString()],
      );
      if (!r.rows[0]) return res.status(401).json({ message: "Your session has expired. Please sign in again." });
      req.customer = { ...r.rows[0], id: Number(r.rows[0].id) };
      return next();
    } catch (err) {
      return next(err);
    }
  }

  // --- Unified Workspace Session ---
  app.get("/api/workspace/me", requireWorkspaceUser, (req, res) => {
    res.json({
      user: req.workspaceUser,
      modules: buildWorkspaceModules(req.workspaceUser.permissions),
    });
  });

  // --- Dashboard Overview ---
  app.get("/api/workspace/overview", requireWorkspaceUser, async (req, res, next) => {
    try {
      const perms = req.workspaceUser.permissions;
      const can = (list) => perms.includes("*") || list.some((p) => perms.includes(p));
      const [
        leadsR, custR, projR, taskR, invR, payR, actR, notifR,
      ] = await Promise.all([
        can(["leads.read", "leads.manage", "leads.assign"])
          ? pool.query("SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='new')::int AS new_count FROM leads")
          : Promise.resolve({ rows: [{ total: 0, new_count: 0 }] }),
        can(["clients.read", "clients.manage", "accounts.manage"])
          ? pool.query("SELECT COUNT(*)::int AS active FROM customers WHERE status='active'")
          : Promise.resolve({ rows: [{ active: 0 }] }),
        can(["projects.read", "projects.manage", "projects.assign", "client.projects.read"])
          ? pool.query("SELECT COUNT(*) FILTER (WHERE status<>'completed')::int AS active, COUNT(*) FILTER (WHERE status='completed')::int AS completed FROM customer_projects")
          : Promise.resolve({ rows: [{ active: 0, completed: 0 }] }),
        req.workspaceUser.accountType === "staff" && !can(["tasks.assign", "tasks.manage"])
          ? pool.query("SELECT COUNT(*) FILTER (WHERE status<>'done')::int AS pending FROM staff_tasks WHERE staff_id=$1", [req.workspaceUser.id])
          : pool.query("SELECT COUNT(*) FILTER (WHERE status<>'done')::int AS pending FROM staff_tasks"),
        can(["finance.overview", "invoices.manage", "invoices.create"])
          ? pool.query("SELECT COALESCE(SUM(amount_cents) FILTER (WHERE status IN ('issued','partial','overdue')),0)::bigint AS billed, COALESCE(SUM(amount_cents) FILTER (WHERE status='paid'),0)::bigint AS paid_total FROM invoices")
          : Promise.resolve({ rows: [{ billed: 0, paid_total: 0 }] }),
        can(["finance.overview", "invoices.manage", "invoices.create"])
          ? pool.query("SELECT COALESCE(SUM(amount_cents),0)::bigint AS collected FROM payments")
          : Promise.resolve({ rows: [{ collected: 0 }] }),
        can(["logs.read"])
          ? pool.query("SELECT id, actor_name AS \"actorName\", action, entity_type AS \"entityType\", details, created_at AS \"createdAt\" FROM activity_logs ORDER BY created_at DESC LIMIT 12")
          : Promise.resolve({ rows: [] }),
        pool.query(
          `SELECT id, title, message, link, is_read AS "isRead", created_at AS "createdAt"
           FROM notifications
           WHERE (recipient_type=$1 AND (recipient_id=$2 OR recipient_id IS NULL))
           ORDER BY created_at DESC LIMIT 12`,
          [req.workspaceUser.accountType, req.workspaceUser.id],
        ),
      ]);
      const totalCollected = Number(payR.rows[0].collected || 0);
      const totalBilledOpen = Number(invR.rows[0].billed || 0);
      res.json({
        kpis: {
          totalLeads: leadsR.rows[0].total,
          newLeads: leadsR.rows[0].new_count,
          activeCustomers: custR.rows[0].active,
          activeProjects: projR.rows[0].active,
          completedProjects: projR.rows[0].completed,
          pendingTasks: taskR.rows[0].pending,
          revenueCollectedCents: totalCollected,
          outstandingCents: Math.max(0, totalBilledOpen),
        },
        recentActivity: actR.rows,
        notifications: notifR.rows,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/workspace/notifications", requireWorkspaceUser, async (req, res, next) => {
    try {
      const r = await pool.query(
        `SELECT id, title, message, link, is_read AS "isRead", created_at AS "createdAt"
         FROM notifications
         WHERE recipient_type=$1 AND (recipient_id=$2 OR recipient_id IS NULL)
         ORDER BY created_at DESC LIMIT 30`,
        [req.workspaceUser.accountType, req.workspaceUser.id],
      );
      res.json({ notifications: r.rows });
    } catch (err) {
      next(err);
    }
  });

  app.patch("/api/workspace/notifications/:id/read", requireWorkspaceUser, async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ message: "Invalid notification." });
      await pool.query(
        `UPDATE notifications SET is_read=true WHERE id=$1 AND recipient_type=$2 AND (recipient_id=$3 OR recipient_id IS NULL)`,
        [id, req.workspaceUser.accountType, req.workspaceUser.id],
      );
      res.json({ message: "Marked as read." });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/workspace/activity-logs", requireWorkspaceUser, requirePerm("logs.read"), async (_req, res, next) => {
    try {
      const r = await pool.query(
        `SELECT id, actor_type AS "actorType", actor_name AS "actorName", action, entity_type AS "entityType", entity_id AS "entityId", details, created_at AS "createdAt"
         FROM activity_logs ORDER BY created_at DESC LIMIT 100`,
      );
      res.json({ logs: r.rows });
    } catch (err) {
      next(err);
    }
  });

  // --- Lead Management Upgrades ---
  app.get("/api/workspace/leads", requireWorkspaceUser, requirePerm(["leads.read", "leads.manage", "leads.assign"]), async (_req, res, next) => {
    try {
      const r = await pool.query(
        `SELECT l.id, l.name, l.organisation, l.designation, l.email, l.phone, l.industry, l.solution,
                l.project_location AS "projectLocation", l.category, l.message, l.status,
                l.notification_status AS "notificationStatus", l.source,
                l.assigned_staff_id AS "assignedStaffId", m.name AS "assignedStaffName",
                l.follow_up_date AS "followUpDate", l.internal_notes AS "internalNotes",
                l.converted_customer_id AS "convertedCustomerId", l.created_at AS "createdAt"
         FROM leads l LEFT JOIN staff_members m ON m.id = l.assigned_staff_id
         ORDER BY l.created_at DESC LIMIT 150`,
      );
      res.json({ leads: r.rows });
    } catch (err) {
      next(err);
    }
  });

  app.patch("/api/workspace/leads/:id", requireWorkspaceUser, requirePerm(["leads.manage", "leads.assign"]), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const p = z.object({
        status: z.enum(["new", "contacted", "qualified", "closed"]).optional(),
        assignedStaffId: z.number().int().positive().nullable().optional(),
        followUpDate: z.string().max(30).nullable().optional(),
        internalNotes: z.string().max(4000).optional(),
        source: z.string().max(60).optional(),
      }).safeParse(req.body);
      if (!Number.isSafeInteger(id) || id < 1 || !p.success) return res.status(400).json({ message: "Invalid lead update." });
      const sets = [];
      const vals = [];
      let i = 1;
      if (p.data.status !== undefined) { sets.push(`status=$${i++}`); vals.push(p.data.status); }
      if (p.data.assignedStaffId !== undefined) { sets.push(`assigned_staff_id=$${i++}`); vals.push(p.data.assignedStaffId); }
      if (p.data.followUpDate !== undefined) { sets.push(`follow_up_date=NULLIF($${i++},'')`); vals.push(p.data.followUpDate || ""); }
      if (p.data.internalNotes !== undefined) { sets.push(`internal_notes=$${i++}`); vals.push(p.data.internalNotes); }
      if (p.data.source !== undefined) { sets.push(`source=$${i++}`); vals.push(p.data.source); }
      if (!sets.length) return res.status(400).json({ message: "No fields provided to update." });
      vals.push(id);
      const r = await pool.query(`UPDATE leads SET ${sets.join(",")} WHERE id=$${i} RETURNING id`, vals);
      if (!r.rowCount) return res.status(404).json({ message: "Lead not found." });
      await logActivity(pool, req.workspaceUser, "lead.updated", "lead", id, `Updated fields: ${sets.length}`);
      res.json({ message: "Enquiry updated." });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/workspace/leads/:id/convert", requireWorkspaceUser, requirePerm(["clients.manage"]), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ message: "Invalid lead ID." });
      const customerId = await withTx(pool, async (client) => {
        const lr = await client.query("SELECT * FROM leads WHERE id=$1", [id]);
        const lead = lr.rows[0];
        if (!lead) throw Object.assign(new Error("Enquiry not found."), { status: 404 });
        if (lead.converted_customer_id) return Number(lead.converted_customer_id);
        const existing = await client.query("SELECT id FROM customers WHERE LOWER(email)=LOWER($1)", [lead.email]);
        let cid;
        const now = new Date().toISOString();
        if (existing.rows[0]) {
          cid = Number(existing.rows[0].id);
        } else {
          const ins = await client.query(
            `INSERT INTO customers (name, organisation, email, status, created_at, updated_at) VALUES ($1,$2,$3,'active',$4,$4) RETURNING id`,
            [lead.name, lead.organisation, lead.email, now],
          );
          cid = Number(ins.rows[0].id);
          await client.query(`INSERT INTO customer_accounts (customer_id, created_at, updated_at) VALUES ($1,$2,$2)`, [cid, now]);
        }
        await client.query("UPDATE leads SET converted_customer_id=$1, status='qualified' WHERE id=$2", [cid, id]);
        return cid;
      });
      await logActivity(pool, req.workspaceUser, "lead.converted", "customer", customerId, `Converted from lead #${id}`);
      await addNotification(pool, "admin", null, "Lead converted", `Enquiry #${id} converted to customer #${customerId}.`, "customers");
      res.status(201).json({ customerId, message: "Enquiry converted to customer account. Send an invitation from Customers to activate portal access." });
    } catch (err) {
      if (err.status) return res.status(err.status).json({ message: err.message });
      next(err);
    }
  });

  // --- Customer Edit & History ---
  app.patch("/api/workspace/customers/:id", requireWorkspaceUser, requirePerm("clients.manage"), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const p = z.object({
        name: z.string().trim().min(2).max(120),
        organisation: z.string().trim().min(2).max(160),
        email: z.string().trim().email().max(254),
      }).safeParse(req.body);
      if (!Number.isSafeInteger(id) || id < 1 || !p.success) return res.status(400).json({ message: "Provide valid customer details." });
      const r = await pool.query(
        `UPDATE customers SET name=$1, organisation=$2, email=$3, updated_at=$4 WHERE id=$5 RETURNING id`,
        [p.data.name, p.data.organisation, p.data.email, new Date().toISOString(), id],
      );
      if (!r.rowCount) return res.status(404).json({ message: "Customer not found." });
      await logActivity(pool, req.workspaceUser, "customer.updated", "customer", id, p.data.organisation);
      res.json({ message: "Customer updated." });
    } catch (err) {
      if (err.code === "23505") return res.status(409).json({ message: "Email already in use by another customer." });
      next(err);
    }
  });

  app.get("/api/workspace/customers/:id/history", requireWorkspaceUser, requirePerm(["clients.read", "clients.manage"]), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ message: "Invalid customer ID." });
      const [projects, tickets, invoices, docs] = await Promise.all([
        pool.query(`SELECT id, name, status, progress, updated_at AS "updatedAt" FROM customer_projects WHERE customer_id=$1 ORDER BY updated_at DESC`, [id]),
        pool.query(`SELECT id, subject, status, created_at AS "createdAt" FROM customer_tickets WHERE customer_id=$1 ORDER BY created_at DESC`, [id]),
        pool.query(`SELECT id, invoice_number AS "invoiceNumber", title, amount_cents AS "amountCents", currency, status, due_date AS "dueDate" FROM invoices WHERE customer_id=$1 ORDER BY created_at DESC`, [id]),
        pool.query(`SELECT id, title, file_name AS "fileName", visibility, uploaded_by_name AS "uploadedByName", created_at AS "createdAt" FROM documents WHERE customer_id=$1 ORDER BY created_at DESC`, [id]),
      ]);
      res.json({ projects: projects.rows, tickets: tickets.rows, invoices: invoices.rows, documents: docs.rows });
    } catch (err) {
      next(err);
    }
  });

  // --- Project Scope & Employee Assignments ---
  app.patch("/api/workspace/projects/:id/meta", requireWorkspaceUser, requirePerm(["projects.manage", "projects.assign"]), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const p = z.object({
        serviceCategory: z.string().max(120).optional().default(""),
        startDate: z.string().max(30).optional().default(""),
        targetEndDate: z.string().max(30).optional().default(""),
        internalNotes: z.string().max(4000).optional().default(""),
      }).safeParse(req.body);
      if (!Number.isSafeInteger(id) || id < 1 || !p.success) return res.status(400).json({ message: "Invalid project metadata." });
      const r = await pool.query(
        `UPDATE customer_projects SET service_category=$1, start_date=NULLIF($2,''), target_end_date=NULLIF($3,''), internal_notes=$4, updated_at=$5 WHERE id=$6 RETURNING id`,
        [p.data.serviceCategory, p.data.startDate, p.data.targetEndDate, p.data.internalNotes, new Date().toISOString(), id],
      );
      if (!r.rowCount) return res.status(404).json({ message: "Project not found." });
      await logActivity(pool, req.workspaceUser, "project.meta_updated", "project", id, p.data.serviceCategory);
      res.json({ message: "Project details updated." });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/workspace/projects/:id/assignments", requireWorkspaceUser, requirePerm(["projects.read", "projects.manage", "projects.assign"]), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const r = await pool.query(
        `SELECT a.staff_id AS "staffId", m.name, m.email, m.job_title AS "jobTitle", m.role_id AS "roleId", a.assigned_at AS "assignedAt"
         FROM project_assignments a JOIN staff_members m ON m.id=a.staff_id WHERE a.project_id=$1 ORDER BY m.name`,
        [id],
      );
      res.json({ assignments: r.rows });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/workspace/projects/:id/assignments", requireWorkspaceUser, requirePerm(["projects.assign", "projects.manage"]), async (req, res, next) => {
    try {
      const projectId = Number(req.params.id);
      const p = z.object({ staffId: z.number().int().positive() }).safeParse(req.body);
      if (!Number.isSafeInteger(projectId) || projectId < 1 || !p.success) return res.status(400).json({ message: "Invalid assignment." });
      await pool.query(
        `INSERT INTO project_assignments (project_id, staff_id, assigned_at) VALUES ($1,$2,$3) ON CONFLICT (project_id, staff_id) DO NOTHING`,
        [projectId, p.data.staffId, new Date().toISOString()],
      );
      await addNotification(pool, "staff", p.data.staffId, "Assigned to project", `You were assigned to project #${projectId}.`, "projects");
      await logActivity(pool, req.workspaceUser, "project.assigned", "project", projectId, `staff #${p.data.staffId}`);
      res.status(201).json({ message: "Employee assigned to project." });
    } catch (err) {
      next(err);
    }
  });

  app.delete("/api/workspace/projects/:id/assignments/:staffId", requireWorkspaceUser, requirePerm(["projects.assign", "projects.manage"]), async (req, res, next) => {
    try {
      await pool.query("DELETE FROM project_assignments WHERE project_id=$1 AND staff_id=$2", [Number(req.params.id), Number(req.params.staffId)]);
      res.json({ message: "Employee unassigned." });
    } catch (err) {
      next(err);
    }
  });

  // --- Task Management Upgrades (priority, project link, submit & review) ---
  app.get("/api/workspace/tasks", requireWorkspaceUser, async (req, res, next) => {
    try {
      const perms = req.workspaceUser.permissions;
      const canSeeAll = perms.includes("*") || perms.some((p) => ["tasks.assign", "tasks.manage", "tasks.read"].includes(p));
      const query = canSeeAll
        ? `SELECT t.id, t.staff_id AS "staffId", m.name AS "staffName", t.project_id AS "projectId", p.name AS "projectName",
                  t.title, t.description, t.status, t.priority, t.due_date AS "dueDate",
                  t.submission_note AS "submissionNote", t.review_status AS "reviewStatus", t.review_note AS "reviewNote", t.created_at AS "createdAt"
           FROM staff_tasks t JOIN staff_members m ON m.id=t.staff_id LEFT JOIN customer_projects p ON p.id=t.project_id
           ORDER BY t.created_at DESC`
        : `SELECT t.id, t.staff_id AS "staffId", m.name AS "staffName", t.project_id AS "projectId", p.name AS "projectName",
                  t.title, t.description, t.status, t.priority, t.due_date AS "dueDate",
                  t.submission_note AS "submissionNote", t.review_status AS "reviewStatus", t.review_note AS "reviewNote", t.created_at AS "createdAt"
           FROM staff_tasks t JOIN staff_members m ON m.id=t.staff_id LEFT JOIN customer_projects p ON p.id=t.project_id
           WHERE t.staff_id=$1 ORDER BY t.created_at DESC`;
      const r = canSeeAll ? await pool.query(query) : await pool.query(query, [req.workspaceUser.id]);
      res.json({ tasks: r.rows, canManage: canSeeAll });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/workspace/tasks", requireWorkspaceUser, requirePerm(["tasks.assign", "tasks.manage"]), async (req, res, next) => {
    try {
      const p = z.object({
        staffId: z.number().int().positive(),
        projectId: z.number().int().positive().nullable().optional(),
        title: z.string().trim().min(3).max(160),
        description: z.string().max(2000).optional().default(""),
        priority: z.enum(["low", "medium", "high", "urgent"]).optional().default("medium"),
        dueDate: z.string().max(30).optional().default(""),
      }).safeParse(req.body);
      if (!p.success) return res.status(400).json({ message: "Check the task details." });
      const now = new Date().toISOString();
      const r = await pool.query(
        `INSERT INTO staff_tasks (staff_id, project_id, title, description, priority, due_date, created_at, updated_at)
         SELECT id, $2, $3, $4, $5, NULLIF($6,''), $7, $7 FROM staff_members WHERE id=$1 AND status='active' RETURNING id`,
        [p.data.staffId, p.data.projectId || null, p.data.title, p.data.description, p.data.priority, p.data.dueDate, now],
      );
      if (!r.rowCount) return res.status(404).json({ message: "Active employee not found." });
      await addNotification(pool, "staff", p.data.staffId, "New task assigned", p.data.title, "tasks");
      await logActivity(pool, req.workspaceUser, "task.created", "task", r.rows[0].id, p.data.title);
      res.status(201).json({ id: Number(r.rows[0].id), message: "Task created and assigned." });
    } catch (err) {
      next(err);
    }
  });

  app.patch("/api/workspace/tasks/:id/submit", requireWorkspaceUser, async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const p = z.object({
        status: z.enum(["todo", "in_progress", "done"]),
        submissionNote: z.string().max(2000).optional().default(""),
      }).safeParse(req.body);
      if (!Number.isSafeInteger(id) || id < 1 || !p.success) return res.status(400).json({ message: "Invalid task submission." });
      const isPrivileged = req.workspaceUser.permissions.includes("*") || req.workspaceUser.permissions.includes("tasks.manage");
      const r = isPrivileged
        ? await pool.query(
            `UPDATE staff_tasks SET status=$1, submission_note=$2, review_status=CASE WHEN $1='done' THEN 'pending' ELSE review_status END, updated_at=$3 WHERE id=$4 RETURNING id`,
            [p.data.status, p.data.submissionNote, new Date().toISOString(), id],
          )
        : await pool.query(
            `UPDATE staff_tasks SET status=$1, submission_note=$2, review_status=CASE WHEN $1='done' THEN 'pending' ELSE review_status END, updated_at=$3 WHERE id=$4 AND staff_id=$5 RETURNING id`,
            [p.data.status, p.data.submissionNote, new Date().toISOString(), id, req.workspaceUser.id],
          );
      if (!r.rowCount) return res.status(404).json({ message: "Task not found." });
      res.json({ message: "Task updated." });
    } catch (err) {
      next(err);
    }
  });

  app.patch("/api/workspace/tasks/:id/review", requireWorkspaceUser, requirePerm(["tasks.assign", "tasks.manage"]), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const p = z.object({
        reviewStatus: z.enum(["approved", "revision_requested"]),
        reviewNote: z.string().max(2000).optional().default(""),
      }).safeParse(req.body);
      if (!Number.isSafeInteger(id) || id < 1 || !p.success) return res.status(400).json({ message: "Invalid review." });
      const nextStatus = p.data.reviewStatus === "revision_requested" ? "in_progress" : "done";
      const r = await pool.query(
        `UPDATE staff_tasks SET review_status=$1, review_note=$2, status=$3, updated_at=$4 WHERE id=$5 RETURNING staff_id AS "staffId", title`,
        [p.data.reviewStatus, p.data.reviewNote, nextStatus, new Date().toISOString(), id],
      );
      if (!r.rowCount) return res.status(404).json({ message: "Task not found." });
      await addNotification(pool, "staff", r.rows[0].staffId, `Task ${p.data.reviewStatus.replace("_", " ")}`, r.rows[0].title, "tasks");
      await logActivity(pool, req.workspaceUser, `task.${p.data.reviewStatus}`, "task", id, p.data.reviewNote);
      res.json({ message: "Task review saved." });
    } catch (err) {
      next(err);
    }
  });

  // --- Employee Edit & Roles Matrix ---
  app.patch("/api/workspace/staff/:id", requireWorkspaceUser, requirePerm("staff.manage"), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const p = z.object({
        name: z.string().trim().min(2).max(120),
        departmentId: z.string().min(2).max(50),
        roleId: z.string().min(2).max(60),
        jobTitle: z.string().trim().min(2).max(120),
      }).safeParse(req.body);
      if (!Number.isSafeInteger(id) || id < 1 || !p.success) return res.status(400).json({ message: "Check employee details." });
      const dept = staffDepartments[p.data.departmentId];
      if (!dept || !dept.roles.includes(p.data.roleId)) {
        return res.status(400).json({ message: "Role does not belong to the selected department." });
      }
      const r = await pool.query(
        `UPDATE staff_members SET name=$1, department_id=$2, role_id=$3, job_title=$4, updated_at=$5 WHERE id=$6 RETURNING id`,
        [p.data.name, p.data.departmentId, p.data.roleId, p.data.jobTitle, new Date().toISOString(), id],
      );
      if (!r.rowCount) return res.status(404).json({ message: "Employee not found." });
      await logActivity(pool, req.workspaceUser, "staff.updated", "staff", id, `${p.data.name} (${p.data.roleId})`);
      res.json({ message: "Employee record updated." });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/workspace/roles", requireWorkspaceUser, requirePerm(["roles.manage", "staff.manage", "staff.read"]), (_req, res) => {
    const coreRoleIds = ["super_admin", "admin", "department_head", "team_lead", "employee", "hr", "finance"];
    res.json({
      coreRoles: coreRoleIds.map((id) => ({ id, permissions: staffRolePermissions[id] || [] })),
      allRoles: Object.entries(staffRolePermissions).map(([id, permissions]) => ({ id, permissions })),
      departments: staffDepartments,
    });
  });

  // --- Documents (Workspace + Customer strictly scoped) ---
  app.get("/api/workspace/documents", requireWorkspaceUser, requirePerm(["documents.read", "documents.manage", "projects.read", "projects.manage"]), async (_req, res, next) => {
    try {
      const r = await pool.query(
        `SELECT d.id, d.customer_id AS "customerId", c.name AS "customerName", d.project_id AS "projectId", p.name AS "projectName",
                d.uploaded_by_type AS "uploadedByType", d.uploaded_by_name AS "uploadedByName",
                d.title, d.file_name AS "fileName", d.mime_type AS "mimeType", d.file_size AS "fileSize", d.visibility, d.created_at AS "createdAt"
         FROM documents d
         LEFT JOIN customers c ON c.id = d.customer_id
         LEFT JOIN customer_projects p ON p.id = d.project_id
         ORDER BY d.created_at DESC LIMIT 100`,
      );
      res.json({ documents: r.rows });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/workspace/documents", docJson, requireWorkspaceUser, requirePerm(["documents.manage", "projects.manage"]), async (req, res, next) => {
    try {
      const p = z.object({
        customerId: z.number().int().positive(),
        projectId: z.number().int().positive().nullable().optional(),
        title: z.string().trim().min(2).max(160),
        fileName: z.string().trim().min(1).max(160),
        mimeType: z.string().trim(),
        contentBase64: z.string().min(1),
        visibility: z.enum(["customer", "internal"]).optional().default("customer"),
      }).safeParse(req.body);
      if (!p.success) return res.status(400).json({ message: "Provide valid document fields." });
      if (!ALLOWED_MIME_TYPES.has(p.data.mimeType)) {
        return res.status(400).json({ message: "Unsupported file type. Allowed: PDF, PNG, JPEG, WEBP, TXT, CSV, DOCX, XLSX." });
      }
      const cleanB64 = p.data.contentBase64.replace(/^data:[^;]+;base64,/, "");
      const buf = Buffer.from(cleanB64, "base64");
      if (buf.length === 0 || buf.length > MAX_DOCUMENT_BYTES) {
        return res.status(400).json({ message: "Document must be between 1 byte and 2 MB." });
      }
      const safeName = sanitizeFilename(p.data.fileName);
      const r = await pool.query(
        `INSERT INTO documents (customer_id, project_id, uploaded_by_type, uploaded_by_name, title, file_name, mime_type, file_size, content_base64, visibility, created_at)
         VALUES ($1,$2,'staff',$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
        [p.data.customerId, p.data.projectId || null, req.workspaceUser.name, p.data.title, safeName, p.data.mimeType, buf.length, cleanB64, p.data.visibility, new Date().toISOString()],
      );
      if (p.data.visibility === "customer") {
        await addNotification(pool, "customer", p.data.customerId, "New document shared", p.data.title, "documents");
      }
      await logActivity(pool, req.workspaceUser, "document.uploaded", "document", r.rows[0].id, `${p.data.title} (${p.data.visibility})`);
      res.status(201).json({ id: Number(r.rows[0].id), message: "Document uploaded." });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/workspace/documents/:id/download", requireWorkspaceUser, requirePerm(["documents.read", "documents.manage", "projects.read", "projects.manage"]), async (req, res, next) => {
    try {
      const r = await pool.query("SELECT file_name, mime_type, content_base64 FROM documents WHERE id=$1", [Number(req.params.id)]);
      if (!r.rows[0]) return res.status(404).json({ message: "Document not found." });
      const buf = Buffer.from(r.rows[0].content_base64, "base64");
      res.setHeader("Content-Type", r.rows[0].mime_type);
      res.setHeader("Content-Disposition", `attachment; filename="${sanitizeFilename(r.rows[0].file_name)}"`);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.send(buf);
    } catch (err) {
      next(err);
    }
  });

  app.delete("/api/workspace/documents/:id", requireWorkspaceUser, requirePerm(["documents.manage"]), async (req, res, next) => {
    try {
      const r = await pool.query("DELETE FROM documents WHERE id=$1 RETURNING id", [Number(req.params.id)]);
      if (!r.rowCount) return res.status(404).json({ message: "Document not found." });
      await logActivity(pool, req.workspaceUser, "document.deleted", "document", req.params.id);
      res.json({ message: "Document deleted." });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/client/documents", requireCustomer, async (req, res, next) => {
    try {
      const r = await pool.query(
        `SELECT d.id, d.project_id AS "projectId", p.name AS "projectName", d.title, d.file_name AS "fileName",
                d.mime_type AS "mimeType", d.file_size AS "fileSize", d.uploaded_by_type AS "uploadedByType",
                d.uploaded_by_name AS "uploadedByName", d.created_at AS "createdAt"
         FROM documents d LEFT JOIN customer_projects p ON p.id=d.project_id
         WHERE d.customer_id=$1 AND d.visibility='customer'
         ORDER BY d.created_at DESC`,
        [req.customer.id],
      );
      res.json({ documents: r.rows });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/client/documents", docJson, requireCustomer, async (req, res, next) => {
    try {
      const p = z.object({
        projectId: z.number().int().positive().nullable().optional(),
        title: z.string().trim().min(2).max(160),
        fileName: z.string().trim().min(1).max(160),
        mimeType: z.string().trim(),
        contentBase64: z.string().min(1),
      }).safeParse(req.body);
      if (!p.success) return res.status(400).json({ message: "Provide valid file details." });
      if (!ALLOWED_MIME_TYPES.has(p.data.mimeType)) {
        return res.status(400).json({ message: "Unsupported file type. Allowed: PDF, PNG, JPEG, WEBP, TXT, CSV, DOCX, XLSX." });
      }
      if (p.data.projectId) {
        const own = await pool.query("SELECT id FROM customer_projects WHERE id=$1 AND customer_id=$2", [p.data.projectId, req.customer.id]);
        if (!own.rowCount) return res.status(403).json({ message: "Project not found in your account." });
      }
      const cleanB64 = p.data.contentBase64.replace(/^data:[^;]+;base64,/, "");
      const buf = Buffer.from(cleanB64, "base64");
      if (buf.length === 0 || buf.length > MAX_DOCUMENT_BYTES) {
        return res.status(400).json({ message: "File must be between 1 byte and 2 MB." });
      }
      const r = await pool.query(
        `INSERT INTO documents (customer_id, project_id, uploaded_by_type, uploaded_by_name, title, file_name, mime_type, file_size, content_base64, visibility, created_at)
         VALUES ($1,$2,'customer',$3,$4,$5,$6,$7,$8,'customer',$9) RETURNING id`,
        [req.customer.id, p.data.projectId || null, req.customer.name, p.data.title, sanitizeFilename(p.data.fileName), p.data.mimeType, buf.length, cleanB64, new Date().toISOString()],
      );
      await addNotification(pool, "admin", null, "Customer uploaded file", `${req.customer.name}: ${p.data.title}`, "documents");
      res.status(201).json({ id: Number(r.rows[0].id), message: "File uploaded." });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/client/documents/:id/download", requireCustomer, async (req, res, next) => {
    try {
      const r = await pool.query(
        "SELECT file_name, mime_type, content_base64 FROM documents WHERE id=$1 AND customer_id=$2 AND visibility='customer'",
        [Number(req.params.id), req.customer.id],
      );
      if (!r.rows[0]) return res.status(404).json({ message: "Document not found." });
      const buf = Buffer.from(r.rows[0].content_base64, "base64");
      res.setHeader("Content-Type", r.rows[0].mime_type);
      res.setHeader("Content-Disposition", `attachment; filename="${sanitizeFilename(r.rows[0].file_name)}"`);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.send(buf);
    } catch (err) {
      next(err);
    }
  });

  // --- Finance & Billing ---
  app.get("/api/workspace/invoices", requireWorkspaceUser, requirePerm(["finance.overview", "invoices.manage", "invoices.create"]), async (_req, res, next) => {
    try {
      const [invs, pays] = await Promise.all([
        pool.query(
          `SELECT i.id, i.invoice_number AS "invoiceNumber", i.customer_id AS "customerId", c.name AS "customerName", c.organisation,
                  i.project_id AS "projectId", p.name AS "projectName", i.title, i.amount_cents AS "amountCents", i.currency,
                  i.status, i.due_date AS "dueDate", i.notes, i.issued_at AS "issuedAt", i.created_at AS "createdAt"
           FROM invoices i JOIN customers c ON c.id=i.customer_id LEFT JOIN customer_projects p ON p.id=i.project_id
           ORDER BY i.created_at DESC`,
        ),
        pool.query(
          `SELECT id, invoice_id AS "invoiceId", amount_cents AS "amountCents", payment_method AS "paymentMethod",
                  reference, paid_at AS "paidAt", recorded_by AS "recordedBy"
           FROM payments ORDER BY paid_at DESC`,
        ),
      ]);
      res.json({ invoices: invs.rows, payments: pays.rows });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/workspace/invoices", requireWorkspaceUser, requirePerm(["invoices.manage", "invoices.create"]), async (req, res, next) => {
    try {
      const p = z.object({
        customerId: z.number().int().positive(),
        projectId: z.number().int().positive().nullable().optional(),
        title: z.string().trim().min(2).max(160),
        amountCents: z.number().int().min(100),
        currency: z.string().trim().min(3).max(6).optional().default("USD"),
        dueDate: z.string().max(30).optional().default(""),
        status: z.enum(["draft", "issued"]).optional().default("draft"),
        notes: z.string().max(2000).optional().default(""),
      }).safeParse(req.body);
      if (!p.success) return res.status(400).json({ message: "Check the invoice fields." });
      const now = new Date().toISOString();
      const invNo = `BP-${new Date().getUTCFullYear()}-${String(Date.now()).slice(-6)}`;
      const r = await pool.query(
        `INSERT INTO invoices (invoice_number, customer_id, project_id, title, amount_cents, currency, status, due_date, notes, issued_at, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,NULLIF($8,''),$9,$10,$11,$11) RETURNING id, invoice_number AS "invoiceNumber"`,
        [invNo, p.data.customerId, p.data.projectId || null, p.data.title, p.data.amountCents, p.data.currency.toUpperCase(), p.data.status, p.data.dueDate, p.data.notes, p.data.status === "issued" ? now : null, now],
      );
      if (p.data.status === "issued") {
        await addNotification(pool, "customer", p.data.customerId, "New invoice issued", `${invNo}: ${p.data.title}`, "invoices");
      }
      await logActivity(pool, req.workspaceUser, "invoice.created", "invoice", r.rows[0].id, invNo);
      res.status(201).json({ id: Number(r.rows[0].id), invoiceNumber: r.rows[0].invoiceNumber, message: "Invoice created." });
    } catch (err) {
      next(err);
    }
  });

  app.patch("/api/workspace/invoices/:id/status", requireWorkspaceUser, requirePerm(["invoices.manage"]), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const p = z.object({ status: z.enum(["draft", "issued", "partial", "paid", "overdue", "void"]) }).safeParse(req.body);
      if (!Number.isSafeInteger(id) || id < 1 || !p.success) return res.status(400).json({ message: "Invalid invoice status." });
      const now = new Date().toISOString();
      const r = await pool.query(
        `UPDATE invoices SET status=$1, issued_at=COALESCE(issued_at, CASE WHEN $1='issued' THEN $2 ELSE NULL END), updated_at=$2 WHERE id=$3 RETURNING customer_id AS "customerId", invoice_number AS "invoiceNumber"`,
        [p.data.status, now, id],
      );
      if (!r.rowCount) return res.status(404).json({ message: "Invoice not found." });
      if (p.data.status === "issued") {
        await addNotification(pool, "customer", r.rows[0].customerId, "Invoice issued", r.rows[0].invoiceNumber, "invoices");
      }
      res.json({ message: "Invoice status updated." });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/workspace/invoices/:id/payments", requireWorkspaceUser, requirePerm(["invoices.manage", "payments.record"]), async (req, res, next) => {
    try {
      const invoiceId = Number(req.params.id);
      const p = z.object({
        amountCents: z.number().int().positive(),
        paymentMethod: z.string().trim().min(2).max(50).optional().default("bank_transfer"),
        reference: z.string().max(120).optional().default(""),
        paidAt: z.string().max(40).optional().default(""),
      }).safeParse(req.body);
      if (!Number.isSafeInteger(invoiceId) || invoiceId < 1 || !p.success) return res.status(400).json({ message: "Invalid payment details." });
      const now = new Date().toISOString();
      const status = await withTx(pool, async (client) => {
        const ir = await client.query("SELECT id, amount_cents, customer_id, invoice_number FROM invoices WHERE id=$1", [invoiceId]);
        if (!ir.rows[0]) throw Object.assign(new Error("Invoice not found."), { status: 404 });
        await client.query(
          `INSERT INTO payments (invoice_id, amount_cents, payment_method, reference, paid_at, recorded_by, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [invoiceId, p.data.amountCents, p.data.paymentMethod, p.data.reference, p.data.paidAt || now, req.workspaceUser.name, now],
        );
        const sumR = await client.query("SELECT COALESCE(SUM(amount_cents),0)::bigint AS paid FROM payments WHERE invoice_id=$1", [invoiceId]);
        const nextSt = Number(sumR.rows[0].paid) >= Number(ir.rows[0].amount_cents) ? "paid" : "partial";
        await client.query("UPDATE invoices SET status=$1, updated_at=$2 WHERE id=$3", [nextSt, now, invoiceId]);
        await addNotification(pool, "customer", ir.rows[0].customer_id, "Payment recorded", `${ir.rows[0].invoice_number} is now ${nextSt}.`, "invoices");
        return nextSt;
      });
      await logActivity(pool, req.workspaceUser, "payment.recorded", "invoice", invoiceId, `status=${status}`);
      res.status(201).json({ status, message: "Payment recorded." });
    } catch (err) {
      if (err.status) return res.status(err.status).json({ message: err.message });
      next(err);
    }
  });

  app.get("/api/workspace/expenses", requireWorkspaceUser, requirePerm(["finance.overview", "expenses.manage", "expenses.approve"]), async (_req, res, next) => {
    try {
      const r = await pool.query(
        `SELECT id, title, category, amount_cents AS "amountCents", currency, expense_date AS "expenseDate", notes, recorded_by AS "recordedBy", created_at AS "createdAt"
         FROM expenses ORDER BY expense_date DESC LIMIT 100`,
      );
      res.json({ expenses: r.rows });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/workspace/expenses", requireWorkspaceUser, requirePerm(["expenses.manage", "expenses.approve", "expenses.process"]), async (req, res, next) => {
    try {
      const p = z.object({
        title: z.string().trim().min(2).max(160),
        category: z.string().trim().min(2).max(60).optional().default("operations"),
        amountCents: z.number().int().positive(),
        currency: z.string().trim().min(3).max(6).optional().default("USD"),
        expenseDate: z.string().min(4).max(30),
        notes: z.string().max(1000).optional().default(""),
      }).safeParse(req.body);
      if (!p.success) return res.status(400).json({ message: "Check expense details." });
      const r = await pool.query(
        `INSERT INTO expenses (title, category, amount_cents, currency, expense_date, notes, recorded_by, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        [p.data.title, p.data.category, p.data.amountCents, p.data.currency.toUpperCase(), p.data.expenseDate, p.data.notes, req.workspaceUser.name, new Date().toISOString()],
      );
      await logActivity(pool, req.workspaceUser, "expense.recorded", "expense", r.rows[0].id, p.data.title);
      res.status(201).json({ id: Number(r.rows[0].id), message: "Expense recorded." });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/workspace/finance/summary", requireWorkspaceUser, requirePerm(["finance.overview", "finance.reports", "invoices.manage"]), async (_req, res, next) => {
    try {
      const [inv, pay, exp] = await Promise.all([
        pool.query("SELECT COALESCE(SUM(amount_cents) FILTER (WHERE status<>'void' AND status<>'draft'),0)::bigint AS invoiced, COALESCE(SUM(amount_cents) FILTER (WHERE status IN ('issued','partial','overdue')),0)::bigint AS outstanding FROM invoices"),
        pool.query("SELECT COALESCE(SUM(amount_cents),0)::bigint AS collected FROM payments"),
        pool.query("SELECT COALESCE(SUM(amount_cents),0)::bigint AS total_expenses FROM expenses"),
      ]);
      const collected = Number(pay.rows[0].collected);
      const totalExpenses = Number(exp.rows[0].total_expenses);
      res.json({
        invoicedCents: Number(inv.rows[0].invoiced),
        collectedCents: collected,
        outstandingCents: Number(inv.rows[0].outstanding),
        expensesCents: totalExpenses,
        netCents: collected - totalExpenses,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/client/invoices", requireCustomer, async (req, res, next) => {
    try {
      const [invs, pays] = await Promise.all([
        pool.query(
          `SELECT i.id, i.invoice_number AS "invoiceNumber", i.project_id AS "projectId", p.name AS "projectName",
                  i.title, i.amount_cents AS "amountCents", i.currency, i.status, i.due_date AS "dueDate",
                  i.notes, i.issued_at AS "issuedAt", i.created_at AS "createdAt"
           FROM invoices i LEFT JOIN customer_projects p ON p.id=i.project_id
           WHERE i.customer_id=$1 AND i.status<>'draft'
           ORDER BY i.created_at DESC`,
          [req.customer.id],
        ),
        pool.query(
          `SELECT py.id, py.invoice_id AS "invoiceId", py.amount_cents AS "amountCents", py.payment_method AS "paymentMethod",
                  py.reference, py.paid_at AS "paidAt"
           FROM payments py JOIN invoices i ON i.id=py.invoice_id
           WHERE i.customer_id=$1 AND i.status<>'draft'
           ORDER BY py.paid_at DESC`,
          [req.customer.id],
        ),
      ]);
      res.json({ invoices: invs.rows, payments: pays.rows });
    } catch (err) {
      next(err);
    }
  });

  // --- Catalog: Services, Products, Industries & Portfolio ---
  app.get("/api/public/catalog", async (req, res, next) => {
    try {
      const type = req.query.type ? String(req.query.type) : null;
      const r = type && ["service", "product", "industry", "portfolio"].includes(type)
        ? await pool.query(`SELECT id, item_type AS "itemType", slug, title, category, summary, description, image_url AS "imageUrl" FROM catalog_items WHERE is_published=true AND item_type=$1 ORDER BY sort_order, title`, [type])
        : await pool.query(`SELECT id, item_type AS "itemType", slug, title, category, summary, description, image_url AS "imageUrl" FROM catalog_items WHERE is_published=true ORDER BY item_type, sort_order, title`);
      res.json({ items: r.rows });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/workspace/catalog", requireWorkspaceUser, requirePerm(["portfolio.manage", "content.manage"]), async (_req, res, next) => {
    try {
      const r = await pool.query(
        `SELECT id, item_type AS "itemType", slug, title, category, summary, description, image_url AS "imageUrl", is_published AS "isPublished", sort_order AS "sortOrder", updated_at AS "updatedAt"
         FROM catalog_items ORDER BY item_type, sort_order, title`,
      );
      res.json({ items: r.rows });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/workspace/catalog", requireWorkspaceUser, requirePerm(["portfolio.manage", "content.manage"]), async (req, res, next) => {
    try {
      const p = z.object({
        itemType: z.enum(["service", "product", "industry", "portfolio"]),
        slug: z.string().trim().min(2).max(100).regex(/^[a-z0-9-]+$/),
        title: z.string().trim().min(2).max(160),
        category: z.string().max(80).optional().default(""),
        summary: z.string().max(400).optional().default(""),
        description: z.string().max(4000).optional().default(""),
        imageUrl: z.string().max(500).optional().default(""),
        isPublished: z.boolean().optional().default(true),
        sortOrder: z.number().int().min(0).max(999).optional().default(0),
      }).safeParse(req.body);
      if (!p.success) return res.status(400).json({ message: "Check catalog item details (slug must be lowercase letters, numbers, hyphens)." });
      const now = new Date().toISOString();
      const r = await pool.query(
        `INSERT INTO catalog_items (item_type, slug, title, category, summary, description, image_url, is_published, sort_order, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10) RETURNING id`,
        [p.data.itemType, p.data.slug, p.data.title, p.data.category, p.data.summary, p.data.description, p.data.imageUrl, p.data.isPublished, p.data.sortOrder, now],
      );
      await logActivity(pool, req.workspaceUser, "catalog.created", p.data.itemType, r.rows[0].id, p.data.title);
      res.status(201).json({ id: Number(r.rows[0].id), message: "Catalog item saved." });
    } catch (err) {
      if (err.code === "23505") return res.status(409).json({ message: "Slug already exists." });
      next(err);
    }
  });

  app.patch("/api/workspace/catalog/:id", requireWorkspaceUser, requirePerm(["portfolio.manage", "content.manage"]), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const p = z.object({
        title: z.string().trim().min(2).max(160),
        category: z.string().max(80).optional().default(""),
        summary: z.string().max(400).optional().default(""),
        description: z.string().max(4000).optional().default(""),
        imageUrl: z.string().max(500).optional().default(""),
        isPublished: z.boolean(),
      }).safeParse(req.body);
      if (!Number.isSafeInteger(id) || id < 1 || !p.success) return res.status(400).json({ message: "Invalid catalog update." });
      const r = await pool.query(
        `UPDATE catalog_items SET title=$1, category=$2, summary=$3, description=$4, image_url=$5, is_published=$6, updated_at=$7 WHERE id=$8 RETURNING id`,
        [p.data.title, p.data.category, p.data.summary, p.data.description, p.data.imageUrl, p.data.isPublished, new Date().toISOString(), id],
      );
      if (!r.rowCount) return res.status(404).json({ message: "Item not found." });
      res.json({ message: "Catalog item updated." });
    } catch (err) {
      next(err);
    }
  });

  app.delete("/api/workspace/catalog/:id", requireWorkspaceUser, requirePerm(["portfolio.manage", "content.manage"]), async (req, res, next) => {
    try {
      await pool.query("DELETE FROM catalog_items WHERE id=$1", [Number(req.params.id)]);
      res.json({ message: "Item removed." });
    } catch (err) {
      next(err);
    }
  });

  // --- Website Content & Settings ---
  app.get("/api/public/content", async (_req, res, next) => {
    try {
      const r = await pool.query("SELECT key, section, title, body, metadata FROM site_content WHERE section <> 'settings' ORDER BY key");
      res.json({ entries: r.rows });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/workspace/content", requireWorkspaceUser, requirePerm(["content.manage", "content.edit", "settings.manage"]), async (_req, res, next) => {
    try {
      const r = await pool.query(`SELECT key, section, title, body, metadata, updated_by AS "updatedBy", updated_at AS "updatedAt" FROM site_content ORDER BY section, key`);
      res.json({ entries: r.rows });
    } catch (err) {
      next(err);
    }
  });

  app.put("/api/workspace/content/:key", requireWorkspaceUser, requirePerm(["content.manage", "settings.manage"]), async (req, res, next) => {
    try {
      const key = String(req.params.key || "").trim().toLowerCase().replace(/[^a-z0-9_.-]/g, "");
      const p = z.object({
        section: z.string().trim().min(2).max(40),
        title: z.string().trim().min(1).max(160),
        body: z.string().max(8000).optional().default(""),
        metadata: z.record(z.string(), z.unknown()).optional().default({}),
      }).safeParse(req.body);
      if (!key || !p.success) return res.status(400).json({ message: "Invalid content entry." });
      await pool.query(
        `INSERT INTO site_content (key, section, title, body, metadata, updated_by, updated_at)
         VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7)
         ON CONFLICT (key) DO UPDATE SET section=EXCLUDED.section, title=EXCLUDED.title, body=EXCLUDED.body, metadata=EXCLUDED.metadata, updated_by=EXCLUDED.updated_by, updated_at=EXCLUDED.updated_at`,
        [key, p.data.section, p.data.title, p.data.body, JSON.stringify(p.data.metadata), req.workspaceUser.name, new Date().toISOString()],
      );
      await logActivity(pool, req.workspaceUser, "content.updated", "site_content", key, p.data.title);
      res.json({ message: "Saved successfully." });
    } catch (err) {
      next(err);
    }
  });

  // --- Reports & Analytics ---
  app.get("/api/workspace/reports", requireWorkspaceUser, requirePerm(["reports.read", "analytics.read", "sales.reports", "finance.reports"]), async (_req, res, next) => {
    try {
      const [leadsByStatus, leadsBySolution, projByStatus, empTasks, fin] = await Promise.all([
        pool.query("SELECT status, COUNT(*)::int AS count FROM leads GROUP BY status ORDER BY count DESC"),
        pool.query("SELECT solution, COUNT(*)::int AS count FROM leads GROUP BY solution ORDER BY count DESC"),
        pool.query("SELECT status, COUNT(*)::int AS count FROM customer_projects GROUP BY status ORDER BY count DESC"),
        pool.query("SELECT m.name, m.role_id AS \"roleId\", COUNT(t.id)::int AS total, COUNT(t.id) FILTER (WHERE t.status='done')::int AS done FROM staff_members m LEFT JOIN staff_tasks t ON t.staff_id=m.id GROUP BY m.id, m.name, m.role_id ORDER BY done DESC, total DESC"),
        pool.query("SELECT COALESCE((SELECT SUM(amount_cents) FROM payments),0)::bigint AS collected, COALESCE((SELECT SUM(amount_cents) FROM expenses),0)::bigint AS expenses, COALESCE((SELECT SUM(amount_cents) FROM invoices WHERE status IN ('issued','partial','overdue')),0)::bigint AS outstanding"),
      ]);
      res.json({
        leadsByStatus: leadsByStatus.rows,
        leadsBySolution: leadsBySolution.rows,
        projectsByStatus: projByStatus.rows,
        employeePerformance: empTasks.rows,
        finance: {
          collectedCents: Number(fin.rows[0].collected),
          expensesCents: Number(fin.rows[0].expenses),
          outstandingCents: Number(fin.rows[0].outstanding),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // --- Customer Profile Update & Notifications ---
  app.patch("/api/client/profile", requireCustomer, async (req, res, next) => {
    try {
      const p = z.object({
        name: z.string().trim().min(2).max(120),
        organisation: z.string().trim().min(2).max(160),
        phone: z.string().trim().max(30).optional(),
        address: z.string().trim().max(300).optional(),
        emailNotifications: z.boolean().optional(),
      }).safeParse(req.body);
      if (!p.success) return res.status(400).json({ message: "Enter a valid name and organisation." });
      const r = await pool.query(
        `UPDATE customers
         SET name=$1, organisation=$2,
             phone=COALESCE($3, phone),
             address=COALESCE($4, address),
             email_notifications=COALESCE($5, email_notifications),
             updated_at=$6
         WHERE id=$7
         RETURNING id, name, organisation, email, phone, address, email_notifications AS "emailNotifications"`,
        [p.data.name, p.data.organisation, p.data.phone ?? null, p.data.address ?? null, p.data.emailNotifications ?? null, new Date().toISOString(), req.customer.id],
      );
      res.json({ customer: r.rows[0], message: "Profile updated." });
    } catch (err) {
      next(err);
    }
  });

  // --- Customer Two-Way Ticket Reply ---
  app.post("/api/client/tickets/:id/reply", requireCustomer, async (req, res, next) => {
    try {
      const ticketId = Number(req.params.id);
      const p = z.object({ message: z.string().trim().min(2).max(4000) }).safeParse(req.body);
      if (!Number.isSafeInteger(ticketId) || ticketId < 1 || !p.success) {
        return res.status(400).json({ message: "Enter a reply message (at least 2 characters)." });
      }
      const now = new Date().toISOString();
      const ok = await withTx(pool, async (client) => {
        const own = await client.query("SELECT id, subject, status FROM customer_tickets WHERE id=$1 AND customer_id=$2", [ticketId, req.customer.id]);
        if (!own.rows[0]) return false;
        await client.query(
          `INSERT INTO customer_ticket_messages (ticket_id, author_type, author_name, message, created_at) VALUES ($1,'customer',$2,$3,$4)`,
          [ticketId, req.customer.name, p.data.message, now],
        );
        const nextStatus = own.rows[0].status === "resolved" ? "open" : own.rows[0].status;
        await client.query("UPDATE customer_tickets SET status=$1, updated_at=$2 WHERE id=$3", [nextStatus, now, ticketId]);
        await addNotification(pool, "admin", null, "Customer replied to ticket", `${req.customer.name}: ${own.rows[0].subject}`, "tickets");
        return true;
      });
      if (!ok) return res.status(404).json({ message: "Support ticket not found." });
      res.status(201).json({ message: "Reply sent." });
    } catch (err) {
      next(err);
    }
  });

  // --- Customer Milestone / Deliverable Approval ---
  app.post("/api/client/milestones/:id/approval", requireCustomer, async (req, res, next) => {
    try {
      const milestoneId = Number(req.params.id);
      const p = z.object({
        status: z.enum(["approved", "changes_requested"]),
        note: z.string().trim().max(1000).optional().default(""),
      }).safeParse(req.body);
      if (!Number.isSafeInteger(milestoneId) || milestoneId < 1 || !p.success) {
        return res.status(400).json({ message: "Choose approved or changes requested." });
      }
      const now = new Date().toISOString();
      const r = await pool.query(
        `UPDATE customer_project_milestones m
         SET customer_approval_status=$1, customer_approval_note=$2, customer_approved_at=$3, updated_at=$3
         FROM customer_projects p
         WHERE m.project_id=p.id AND m.id=$4 AND p.customer_id=$5
         RETURNING m.id, m.title, p.name AS "projectName"`,
        [p.data.status, p.data.note, now, milestoneId, req.customer.id],
      );
      if (!r.rowCount) return res.status(404).json({ message: "Milestone not found." });
      const label = p.data.status === "approved" ? "approved" : "requested changes on";
      await addNotification(pool, "admin", null, "Milestone approval update", `${req.customer.name} ${label} "${r.rows[0].title}" (${r.rows[0].projectName}).`, "projects");
      res.json({ message: p.data.status === "approved" ? "Milestone approved." : "Change request sent to Boston Picks." });
    } catch (err) {
      next(err);
    }
  });

  // --- Customer Active Sessions & Revoke Others ---
  app.get("/api/client/sessions", requireCustomer, async (req, res, next) => {
    try {
      const currentHash = hashToken(readCookie(req, "bp_client_session"));
      const r = await pool.query(
        `SELECT token_hash, created_at AS "createdAt", expires_at AS "expiresAt"
         FROM customer_sessions
         WHERE customer_id=$1 AND expires_at>$2
         ORDER BY created_at DESC`,
        [req.customer.id, new Date().toISOString()],
      );
      res.json({
        sessions: r.rows.map((row, idx) => ({
          id: idx + 1,
          createdAt: row.createdAt,
          expiresAt: row.expiresAt,
          isCurrent: row.token_hash === currentHash,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/client/sessions/revoke-others", requireCustomer, async (req, res, next) => {
    try {
      const currentHash = hashToken(readCookie(req, "bp_client_session"));
      const r = await pool.query(
        "DELETE FROM customer_sessions WHERE customer_id=$1 AND token_hash<>$2",
        [req.customer.id, currentHash],
      );
      res.json({ revoked: r.rowCount || 0, message: `Signed out ${r.rowCount || 0} other active session(s).` });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/client/notifications", requireCustomer, async (req, res, next) => {
    try {
      const r = await pool.query(
        `SELECT id, title, message, link, is_read AS "isRead", created_at AS "createdAt"
         FROM notifications WHERE recipient_type='customer' AND recipient_id=$1 ORDER BY created_at DESC LIMIT 25`,
        [req.customer.id],
      );
      res.json({ notifications: r.rows });
    } catch (err) {
      next(err);
    }
  });

  app.patch("/api/client/notifications/:id/read", requireCustomer, async (req, res, next) => {
    try {
      await pool.query(
        "UPDATE notifications SET is_read=true WHERE id=$1 AND recipient_type='customer' AND recipient_id=$2",
        [Number(req.params.id), req.customer.id],
      );
      res.json({ message: "Marked as read." });
    } catch (err) {
      next(err);
    }
  });

  // --- Secure Password Reset (Staff/Admin & Customer) ---
  app.post("/api/auth/forgot-password", resetLimiter, async (req, res, next) => {
    try {
      const p = z.object({ email: z.string().trim().email().max(254) }).safeParse(req.body);
      if (!p.success) return res.status(400).json({ message: "Enter a valid email address." });
      const mail = createMailTransport();
      const base = (process.env.STAFF_APP_URL || "").replace(/\/$/, "");
      const staffRes = await pool.query(
        `SELECT m.id, m.name, m.email FROM staff_members m JOIN staff_accounts a ON a.staff_id=m.id WHERE LOWER(m.email)=LOWER($1) AND m.status='active' AND a.activated_at IS NOT NULL`,
        [p.data.email],
      );
      if (staffRes.rows[0] && mail && base) {
        const tok = crypto.randomBytes(32).toString("base64url");
        const now = new Date();
        await pool.query(
          `INSERT INTO password_reset_tokens (token_hash, account_type, account_id, expires_at, created_at) VALUES ($1,'staff',$2,$3,$4)`,
          [hashToken(tok), staffRes.rows[0].id, new Date(now.getTime() + 3600000).toISOString(), now.toISOString()],
        );
        const url = `${base}/staff/activate?reset=1&token=${encodeURIComponent(tok)}`;
        await mail.sendMail({
          from: process.env.CONTACT_FROM,
          to: staffRes.rows[0].email,
          subject: "Boston Picks password reset",
          text: `Hello ${staffRes.rows[0].name},\n\nReset your Boston Picks password within 1 hour:\n\n${url}\n\nIf you did not request this, ignore this email.`,
        }).catch((e) => console.error("Staff reset email failed:", e.message));
      }
      return res.json({ message: "If an active account matches that email, a password reset link has been sent." });
    } catch (err) {
      return next(err);
    }
  });

  app.post("/api/auth/reset-password", resetLimiter, async (req, res, next) => {
    try {
      const p = z.object({ token: z.string().min(20).max(200), newPassword: z.string().min(14).max(200) }).safeParse(req.body);
      if (!p.success) return res.status(400).json({ message: "Provide a valid reset token and password of at least 14 characters." });
      const now = new Date().toISOString();
      const updated = await withTx(pool, async (client) => {
        const r = await client.query(
          `SELECT token_hash, account_type, account_id FROM password_reset_tokens WHERE token_hash=$1 AND expires_at>$2 AND used_at IS NULL`,
          [hashToken(p.data.token), now],
        );
        const row = r.rows[0];
        if (!row || row.account_type !== "staff") return false;
        const salt = crypto.randomBytes(16).toString("hex");
        await client.query("UPDATE staff_accounts SET password_hash=$1, password_salt=$2, updated_at=$3 WHERE staff_id=$4", [passwordDigest(p.data.newPassword, salt), salt, now, row.account_id]);
        await client.query("DELETE FROM staff_sessions WHERE staff_id=$1", [row.account_id]);
        await client.query("UPDATE password_reset_tokens SET used_at=$1 WHERE token_hash=$2", [now, row.token_hash]);
        return true;
      });
      if (!updated) return res.status(400).json({ message: "This reset link is invalid or expired." });
      res.json({ message: "Password updated. Please sign in with your new password." });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/client/auth/forgot-password", resetLimiter, async (req, res, next) => {
    try {
      const p = z.object({ email: z.string().trim().email().max(254) }).safeParse(req.body);
      if (!p.success) return res.status(400).json({ message: "Enter a valid email address." });
      const mail = createMailTransport();
      const base = (process.env.CUSTOMER_APP_URL || "").replace(/\/$/, "");
      const custRes = await pool.query(
        `SELECT c.id, c.name, c.email FROM customers c JOIN customer_accounts a ON a.customer_id=c.id WHERE LOWER(c.email)=LOWER($1) AND c.status='active' AND a.activated_at IS NOT NULL`,
        [p.data.email],
      );
      if (custRes.rows[0] && mail && base) {
        const tok = crypto.randomBytes(32).toString("base64url");
        const now = new Date();
        await pool.query(
          `INSERT INTO password_reset_tokens (token_hash, account_type, account_id, expires_at, created_at) VALUES ($1,'customer',$2,$3,$4)`,
          [hashToken(tok), custRes.rows[0].id, new Date(now.getTime() + 3600000).toISOString(), now.toISOString()],
        );
        const url = `${base}/?reset=1&token=${encodeURIComponent(tok)}`;
        await mail.sendMail({
          from: process.env.CONTACT_FROM,
          to: custRes.rows[0].email,
          subject: "Boston Picks customer portal password reset",
          text: `Hello ${custRes.rows[0].name},\n\nReset your customer portal password within 1 hour:\n\n${url}\n\nIf you did not request this, ignore this email.`,
        }).catch((e) => console.error("Customer reset email failed:", e.message));
      }
      return res.json({ message: "If an active account matches that email, a password reset link has been sent." });
    } catch (err) {
      return next(err);
    }
  });

  app.post("/api/client/auth/reset-password", resetLimiter, async (req, res, next) => {
    try {
      const p = z.object({ token: z.string().min(20).max(200), newPassword: z.string().min(14).max(200) }).safeParse(req.body);
      if (!p.success) return res.status(400).json({ message: "Provide a valid reset token and password of at least 14 characters." });
      const now = new Date().toISOString();
      const updated = await withTx(pool, async (client) => {
        const r = await client.query(
          `SELECT token_hash, account_type, account_id FROM password_reset_tokens WHERE token_hash=$1 AND expires_at>$2 AND used_at IS NULL`,
          [hashToken(p.data.token), now],
        );
        const row = r.rows[0];
        if (!row || row.account_type !== "customer") return false;
        const salt = crypto.randomBytes(16).toString("hex");
        await client.query("UPDATE customer_accounts SET password_hash=$1, password_salt=$2, updated_at=$3 WHERE customer_id=$4", [passwordDigest(p.data.newPassword, salt), salt, now, row.account_id]);
        await client.query("DELETE FROM customer_sessions WHERE customer_id=$1", [row.account_id]);
        await client.query("UPDATE password_reset_tokens SET used_at=$1 WHERE token_hash=$2", [now, row.token_hash]);
        return true;
      });
      if (!updated) return res.status(400).json({ message: "This reset link is invalid or expired." });
      res.json({ message: "Password updated. Please sign in with your new password." });
    } catch (err) {
      next(err);
    }
  });
}

module.exports = { initializePlatformSchema, registerPlatformRoutes };
