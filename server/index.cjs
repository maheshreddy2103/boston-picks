
const path = require("node:path");
const crypto = require("node:crypto");
require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const nodemailer = require("nodemailer");
const { z } = require("zod");
const { pool, initializeDatabase } = require("./db.cjs");
const { initializeCustomerTables, registerCustomerRoutes } = require("./customer.cjs");
const { initializePlatformSchema, registerPlatformRoutes } = require("./platform.cjs");

const app = express();
const port = Number(process.env.PORT || 3001);
const production = process.env.NODE_ENV === "production";
const retentionDays = Number(process.env.LEAD_RETENTION_DAYS || 180);

if (!Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 3650) {
  throw new Error("LEAD_RETENTION_DAYS must be a whole number between 1 and 3650.");
}

const sessionCookieName = "bp_admin_session";
const staffSessionCookieName = "bp_staff_session";
const sessionDurationMs = 8 * 60 * 60 * 1000;

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const passwordDigest = (password, salt) =>
  crypto.scryptSync(password, salt, 64).toString("hex");

const cookieOptions = [
  "Path=/",
  "HttpOnly",
  production ? "SameSite=None" : "SameSite=Lax",
  "Max-Age=28800",
  ...(production ? ["Secure"] : []),
].join("; ");

function readCookie(req, name) {
  const header = req.headers.cookie || "";
  const entry = header.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(name + "="));
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : "";
}

function createStaffSessionCookie(token) {
  return `${staffSessionCookieName}=${encodeURIComponent(token)}; ${cookieOptions}`;
}

function clearCookie(name) {
  return `${name}=; Path=/; HttpOnly; ${production ? "SameSite=None; Secure" : "SameSite=Lax"}; Max-Age=0`;
}

function secureStringEqual(left, right) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  const size = Math.max(a.length, b.length, 1);
  const pa = Buffer.alloc(size);
  const pb = Buffer.alloc(size);
  a.copy(pa);
  b.copy(pb);
  return crypto.timingSafeEqual(pa, pb) && a.length === b.length;
}

function createMailTransport() {
  const required = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "CONTACT_FROM"];
  if (required.some((key) => !process.env[key])) return null;

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: Number(process.env.SMTP_PORT) === 465,
    requireTLS: Number(process.env.SMTP_PORT) !== 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

const staffRolePermissions = {
  super_admin: ["*"],
  admin: ["dashboard.read", "leads.read", "leads.manage", "leads.assign", "clients.read", "clients.manage", "projects.read", "projects.manage", "projects.assign", "milestones.manage", "tasks.read", "tasks.assign", "tasks.manage", "staff.read", "staff.manage", "roles.manage", "documents.read", "documents.manage", "content.manage", "portfolio.manage", "finance.overview", "invoices.manage", "expenses.manage", "reports.read", "tickets.manage", "support.manage", "settings.manage", "logs.read"],
  department_head: ["dashboard.read", "leads.read", "leads.assign", "clients.read", "projects.read", "projects.manage", "projects.assign", "milestones.manage", "tasks.read", "tasks.assign", "staff.read", "documents.read", "documents.manage", "reports.read", "tickets.manage", "support.manage"],
  team_lead: ["dashboard.read", "clients.read", "projects.read", "projects.manage", "milestones.manage", "tasks.read", "tasks.assign", "tasks.manage", "staff.read", "documents.read", "documents.manage", "tickets.manage"],
  employee: ["dashboard.read", "projects.read", "documents.read", "tickets.manage"],
  hr: ["dashboard.read", "staff.read", "staff.manage", "tasks.read", "tasks.assign", "reports.read"],
  finance: ["dashboard.read", "clients.read", "finance.overview", "invoices.manage", "expenses.manage", "reports.read", "documents.read"],
  director: ["company.overview", "departments.overview", "reports.read", "approvals.manage"],
  operations_manager: ["projects.read", "projects.assign", "staff.read", "workflows.manage", "reports.read"],
  project_manager: ["projects.read", "projects.manage", "tasks.assign", "clients.read", "milestones.manage"],
  hr_manager: ["staff.read", "staff.manage", "attendance.manage", "leave.manage", "hiring.manage"],
  hr_executive: ["staff.read", "attendance.manage", "leave.review", "hiring.coordinate"],
  tech_lead: ["projects.read", "architecture.manage", "code.review", "tasks.assign"],
  business_analyst: ["requirements.manage", "documentation.manage", "clients.coordinate"],
  ui_ux_designer: ["design.manage", "prototypes.manage", "assets.manage"],
  frontend_developer: ["frontend.tasks", "code.read", "code.submit", "build.preview"],
  backend_developer: ["backend.tasks", "api.manage", "database.dev"],
  full_stack_developer: ["frontend.tasks", "backend.tasks", "code.submit"],
  mobile_developer: ["mobile.tasks", "code.submit"],
  qa_engineer: ["testcases.manage", "bugs.manage", "releases.verify"],
  devops_engineer: ["ci.manage", "deploy.staging", "monitoring.read"],
  support_engineer: ["tickets.manage", "monitoring.read", "incidents.coordinate"],
  marketing_director: ["marketing.overview", "campaigns.approve", "budgets.approve", "reports.read"],
  marketing_manager: ["campaigns.manage", "tasks.assign", "channels.manage", "reports.read"],
  marketing_strategist: ["strategy.manage", "audiences.manage", "campaigns.plan"],
  seo_specialist: ["seo.audit", "keywords.manage", "content.optimize", "search_console.read"],
  sem_specialist: ["ads.manage", "keywords.manage", "budgets.read", "campaigns.optimize"],
  social_media_manager: ["social.calendar.manage", "publishing.manage", "community.manage"],
  content_writer: ["content.create", "content.edit", "content.submit"],
  email_marketer: ["email.campaigns", "automation.manage", "segments.manage"],
  marketing_analyst: ["analytics.read", "dashboards.manage", "reports.create"],
  cro_specialist: ["experiments.manage", "funnels.analyze", "recommendations.create"],
  creative_director: ["creative.overview", "creative.approve", "brand.manage"],
  graphic_designer: ["design.assets", "brand.assets.read"],
  video_editor: ["video.edit", "media.manage", "render.submit"],
  motion_designer: ["motion.design", "render.submit"],
  photographer: ["media.upload", "production.tasks"],
  content_producer: ["production.plan", "scripts.manage", "media.coordinate"],
  ai_lead: ["ai.projects.manage", "models.approve", "data.governance"],
  ai_engineer: ["models.develop", "evaluations.run", "ai.tasks"],
  automation_developer: ["workflows.develop", "integrations.manage"],
  data_analyst: ["data.read", "dashboards.create", "reports.create"],
  data_engineer: ["pipelines.manage", "data.platform.dev"],
  sales_manager: ["leads.read", "leads.assign", "proposals.approve", "sales.reports"],
  business_development: ["leads.manage", "prospects.manage", "meetings.schedule"],
  account_manager: ["accounts.manage", "clients.coordinate", "renewals.manage"],
  customer_success: ["client.projects.read", "support.manage", "feedback.collect"],
  support_agent: ["tickets.manage", "client.profile.limited"],
  finance_manager: ["finance.overview", "invoices.manage", "expenses.approve", "finance.reports"],
  accountant: ["invoices.create", "payments.record", "expenses.process"],
  admin_executive: ["office.admin", "vendor.records", "assets.records"],
};

const staffDepartments = {
  leadership: {
    name: "Leadership & Operations",
    roles: ["admin", "department_head", "team_lead", "employee", "hr", "finance", "director", "operations_manager", "project_manager", "hr_manager", "hr_executive"],
  },
  web_software: {
    name: "Web & Software Development",
    roles: ["tech_lead", "business_analyst", "ui_ux_designer", "frontend_developer", "backend_developer", "full_stack_developer", "mobile_developer", "qa_engineer", "devops_engineer", "support_engineer"],
  },
  digital_marketing: {
    name: "Digital Marketing & Growth",
    roles: ["marketing_director", "marketing_manager", "marketing_strategist", "seo_specialist", "sem_specialist", "social_media_manager", "content_writer", "email_marketer", "marketing_analyst", "cro_specialist"],
  },
  creative: {
    name: "Creative, Design & Production",
    roles: ["creative_director", "graphic_designer", "video_editor", "motion_designer", "photographer", "content_producer"],
  },
  ai_data: {
    name: "AI, Automation & Data",
    roles: ["ai_lead", "ai_engineer", "automation_developer", "data_analyst", "data_engineer"],
  },
  sales_accounts: {
    name: "Sales, Accounts & Customer Success",
    roles: ["sales_manager", "business_development", "account_manager", "customer_success", "support_agent"],
  },
  finance_admin: {
    name: "Finance & Administration",
    roles: ["finance_manager", "accountant", "admin_executive"],
  },
};

const enquirySchema = z.object({
  name: z.string().trim().min(2).max(120),
  organisation: z.string().trim().min(2).max(160),
  designation: z.string().trim().max(120).optional().default(""),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(7).max(30),
  industry: z.enum([
    "Government / Public sector",
    "Municipality / Smart City",
    "Industrial organisation",
    "Healthcare",
    "Education",
    "Retail / E-commerce",
    "Startup / Small business",
    "Research / Academia",
    "Other",
  ]),
  solution: z.enum([
    "Web & software development",
    "Digital marketing",
    "Creative & design",
    "AI & automation",
    "Scrapify.ai",
    "Technology partnership",
    "Other",
  ]),
  projectLocation: z.string().trim().max(160).optional().default(""),
  category: z.enum([
    "Government project",
    "Product demonstration",
    "Request a proposal",
    "Schedule a consultation",
    "Corporate partnership",
    "Research collaboration",
    "General enquiry",
    "Careers",
  ]),
  message: z.string().trim().min(10).max(4000),
  website: z.string().max(500).optional().default(""),
});

const staffSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  departmentId: z.string().min(2).max(50),
  roleId: z.string().min(2).max(60),
  jobTitle: z.string().trim().min(2).max(120),
});

const adminStatusSchema = z.object({
  status: z.enum(["new", "contacted", "qualified", "closed"]),
});

const enquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many enquiries from this connection. Please try again later." },
});

const adminAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many unsuccessful sign-in attempts. Try again later." },
});

app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(helmet({
  contentSecurityPolicy: production
    ? {
        directives: {
          "default-src": ["'self'"],
          "script-src": ["'self'", "https://www.googletagmanager.com", "https://www.google-analytics.com"],
          "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          "font-src": ["'self'", "https://fonts.gstatic.com"],
          "img-src": ["'self'", "data:", "https://images.unsplash.com", "https://*.google-analytics.com"],
          "connect-src": ["'self'", "https://www.google-analytics.com", "https://region1.google-analytics.com", "https://www.googletagmanager.com", "https://analytics.google.com"],
          "frame-src": ["https://www.googletagmanager.com"],
        },
      }
    : false,
}));

const allowedOrigins = new Set(
  (process.env.FRONTEND_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean),
);

// Credentialed CORS is restricted to the exact GitHub Pages origins configured in Render.
// Origin validation also protects state-changing requests from cross-site request forgery.
app.use((req, res, next) => {
  const origin = (req.headers.origin || "").replace(/\/$/, "");
  if (origin) {
    if (!allowedOrigins.has(origin)) {
      return res.status(403).json({ message: "This website is not authorised to access the Boston Picks API." });
    }
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === "OPTIONS") return res.sendStatus(204);
  }
  if (["POST", "PATCH", "PUT", "DELETE"].includes(req.method) && req.headers.origin && !allowedOrigins.has(origin)) {
    return res.status(403).json({ message: "Request origin is not authorised." });
  }
  return next();
});

app.use((req, res, next) => {
  if (req.method === "POST" && (req.path === "/api/workspace/documents" || req.path === "/api/client/documents")) {
    return next();
  }
  return express.json({ limit: "20kb" })(req, res, next);
});

async function requireAdmin(req, res, next) {
  try {
    const token = readCookie(req, sessionCookieName);
    if (!token) return res.status(401).json({ message: "Sign in required." });

    const result = await pool.query(
      "SELECT user_id FROM admin_sessions WHERE token_hash = $1 AND expires_at > $2",
      [hashToken(token), new Date().toISOString()],
    );

    if (!result.rows[0]) {
      return res.status(401).json({ message: "Your session has expired. Please sign in again." });
    }

    req.adminUserId = result.rows[0].user_id;
    return next();
  } catch (error) {
    return next(error);
  }
}

async function requireStaff(req, res, next) {
  try {
    const token = readCookie(req, staffSessionCookieName);
    if (!token) return res.status(401).json({ message: "Staff sign-in required." });

    const result = await pool.query(`
      SELECT m.id,m.name,m.email,
        m.department_id AS "departmentId",
        m.role_id AS "roleId",
        m.job_title AS "jobTitle"
      FROM staff_sessions s
      JOIN staff_members m ON m.id = s.staff_id
      JOIN staff_accounts a ON a.staff_id = m.id
      WHERE s.token_hash = $1
        AND s.expires_at > $2
        AND m.status = 'active'
        AND a.activated_at IS NOT NULL
    `, [hashToken(token), new Date().toISOString()]);

    const record = result.rows[0];
    if (!record) {
      return res.status(401).json({ message: "Your staff session has expired or been disabled." });
    }

    req.staff = record;
    req.staffPermissions = staffRolePermissions[record.roleId] || [];
    return next();
  } catch (error) {
    return next(error);
  }
}

function requireStaffPermission(permission) {
  return (req, res, next) => {
    const permissions = req.staffPermissions || [];
    if (!permissions.includes("*") && !permissions.includes(permission)) {
      return res.status(403).json({ message: "Your role does not have permission to access this resource." });
    }
    return next();
  };
}

function requireStaffAnyPermission(permissions) {
  return (req, res, next) => {
    const granted = req.staffPermissions || [];
    if (!granted.includes("*") && !permissions.some((permission) => granted.includes(permission))) {
      return res.status(403).json({ message: "Your role does not have permission to access this resource." });
    }
    return next();
  };
}

async function bootstrapAdmin() {
  const username = (process.env.ADMIN_USERNAME || "").trim();
  const password = process.env.ADMIN_PASSWORD || "";

  if (!username && !password) return;

  if (!username || password.length < 14) {
    throw new Error("Admin bootstrap requires ADMIN_USERNAME and an ADMIN_PASSWORD of at least 14 characters.");
  }

  const existing = await pool.query(
    "SELECT id FROM admin_users WHERE username = $1",
    [username],
  );

  if (existing.rows.length) return;

  const salt = crypto.randomBytes(16).toString("hex");
  const now = new Date().toISOString();

  await pool.query(`
    INSERT INTO admin_users (username,password_hash,password_salt,created_at,updated_at)
    VALUES ($1,$2,$3,$4,$5)
  `, [username, passwordDigest(password, salt), salt, now, now]);

  console.log("Initial administrator account created.");
}

async function pruneExpiredLeads() {
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000).toISOString();
  await pool.query("DELETE FROM leads WHERE created_at < $1", [cutoff]);
}

// Health check
app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    return res.json({ status: "ok", database: "connected" });
  } catch (error) {
    console.error("Health check database error:", error);
    return res.status(503).json({ status: "error", database: "disconnected" });
  }
});

// Admin authentication
app.post("/api/auth/login", adminAuthLimiter, async (req, res, next) => {
  try {
    const parsed = z.object({
      username: z.string().trim().min(1).max(120),
      password: z.string().min(1).max(200),
    }).safeParse(req.body);

    if (!parsed.success) return res.status(400).json({ message: "Enter your username and password." });

    const result = await pool.query(
      "SELECT id,password_hash,password_salt FROM admin_users WHERE username = $1",
      [parsed.data.username],
    );

    const user = result.rows[0];
    if (!user) return res.status(401).json({ message: "Invalid username or password." });

    const supplied = Buffer.from(passwordDigest(parsed.data.password, user.password_salt), "hex");
    const expected = Buffer.from(user.password_hash, "hex");

    if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
      return res.status(401).json({ message: "Invalid username or password." });
    }

    const token = crypto.randomBytes(32).toString("base64url");
    const now = new Date();
    const expires = new Date(now.getTime() + sessionDurationMs);

    await pool.query(`
      INSERT INTO admin_sessions (token_hash,user_id,expires_at,created_at)
      VALUES ($1,$2,$3,$4)
    `, [hashToken(token), user.id, expires.toISOString(), now.toISOString()]);

    res.setHeader("Set-Cookie", `${sessionCookieName}=${encodeURIComponent(token)}; ${cookieOptions}`);
    return res.json({ user: { username: parsed.data.username }, expiresAt: expires.toISOString() });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/auth/logout", async (req, res, next) => {
  try {
    const token = readCookie(req, sessionCookieName);
    if (token) {
      await pool.query("DELETE FROM admin_sessions WHERE token_hash = $1", [hashToken(token)]);
    }
    res.setHeader("Set-Cookie", clearCookie(sessionCookieName));
    return res.json({ message: "Signed out." });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/auth/me", async (req, res, next) => {
  try {
    const token = readCookie(req, sessionCookieName);
    if (!token) return res.status(401).json({ message: "Sign in required." });

    const result = await pool.query(`
      SELECT u.username, s.expires_at AS "expiresAt"
      FROM admin_sessions s
      JOIN admin_users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > $2
    `, [hashToken(token), new Date().toISOString()]);

    const session = result.rows[0];
    if (!session) return res.status(401).json({ message: "Your session has expired. Please sign in again." });

    return res.json({ user: { username: session.username }, expiresAt: session.expiresAt });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/auth/password", requireAdmin, async (req, res, next) => {
  try {
    const parsed = z.object({
      currentPassword: z.string().min(1).max(200),
      newPassword: z.string().min(14).max(200),
    }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Enter your current password and a new password of at least 14 characters." });
    }

    const result = await pool.query(
      "SELECT password_hash,password_salt FROM admin_users WHERE id=$1",
      [req.adminUserId],
    );
    const user = result.rows[0];
    if (!user) return res.status(401).json({ message: "Administrator account not found." });

    const supplied = Buffer.from(passwordDigest(parsed.data.currentPassword, user.password_salt), "hex");
    const expected = Buffer.from(user.password_hash, "hex");
    if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
      return res.status(401).json({ message: "Current password is incorrect." });
    }

    const salt = crypto.randomBytes(16).toString("hex");
    const now = new Date().toISOString();
    const token = readCookie(req, sessionCookieName);
    await pool.query(
      "UPDATE admin_users SET password_hash=$1,password_salt=$2,updated_at=$3 WHERE id=$4",
      [passwordDigest(parsed.data.newPassword, salt), salt, now, req.adminUserId],
    );
    await pool.query(
      "DELETE FROM admin_sessions WHERE user_id=$1 AND token_hash<>$2",
      [req.adminUserId, hashToken(token)],
    );
    return res.json({ message: "Password updated. Other active sessions have been signed out." });
  } catch (error) {
    return next(error);
  }
});

// Staff invitations and authentication
app.post("/api/admin/staff/:id/invite", requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({ message: "Invalid staff record." });
    }

    const result = await pool.query(
      "SELECT id,name,email,status FROM staff_members WHERE id = $1",
      [id],
    );
    const member = result.rows[0];

    if (!member) return res.status(404).json({ message: "Staff record not found." });
    if (member.status !== "active") {
      return res.status(409).json({ message: "Reactivate this staff record before sending an invitation." });
    }

    const transport = createMailTransport();
    if (!transport) {
      return res.status(503).json({ message: "Staff invitations require SMTP settings to be configured." });
    }

    const base = (process.env.STAFF_APP_URL || "").replace(/\/$/, "");
    if (!base) {
      return res.status(503).json({ message: "Set STAFF_APP_URL to the deployed staff website URL before sending staff invitations." });
    }

    const token = crypto.randomBytes(32).toString("base64url");
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const now = new Date().toISOString();

    await pool.query(`
      INSERT INTO staff_accounts
        (staff_id,invite_token_hash,invite_expires_at,created_at,updated_at)
      VALUES ($1,$2,$3,$4,$4)
      ON CONFLICT (staff_id) DO UPDATE SET
        invite_token_hash = EXCLUDED.invite_token_hash,
        invite_expires_at = EXCLUDED.invite_expires_at,
        updated_at = EXCLUDED.updated_at
    `, [id, hashToken(token), expires, now]);

    const inviteUrl = `${base}/staff/activate?token=${encodeURIComponent(token)}`;

    try {
      await transport.sendMail({
        from: process.env.CONTACT_FROM,
        to: member.email,
        subject: "Your Boston Picks staff portal invitation",
        text: `Hello ${member.name},\n\nYou have been invited to the Boston Picks staff portal. Use this secure link within 24 hours to activate your account:\n\n${inviteUrl}\n\nIf you were not expecting this invitation, contact your administrator.`,
      });
    } catch (error) {
      await pool.query(`
        UPDATE staff_accounts
        SET invite_token_hash = NULL, invite_expires_at = NULL, updated_at = $1
        WHERE staff_id = $2
      `, [new Date().toISOString(), id]);

      console.error("Staff invitation email failed.", error);
      return res.status(502).json({ message: "The invitation email could not be sent. Check SMTP settings and try again." });
    }

    return res.json({ message: `Invitation sent to ${member.email}. The link expires in 24 hours.` });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/staff/auth/activate", async (req, res, next) => {
  try {
    const parsed = z.object({
      token: z.string().min(20).max(200),
      password: z.string().min(14).max(200),
    }).safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({ message: "Use a valid invitation link and a password of at least 14 characters." });
    }

    const result = await pool.query(`
      SELECT a.staff_id AS "staffId"
      FROM staff_accounts a
      JOIN staff_members m ON m.id = a.staff_id
      WHERE a.invite_token_hash = $1
        AND a.invite_expires_at > $2
        AND m.status = 'active'
    `, [hashToken(parsed.data.token), new Date().toISOString()]);

    const account = result.rows[0];
    if (!account) {
      return res.status(400).json({ message: "This invitation is invalid, expired or already used. Ask your administrator for a new invitation." });
    }

    const salt = crypto.randomBytes(16).toString("hex");
    const now = new Date().toISOString();

    await pool.query(`
      UPDATE staff_accounts
      SET password_hash = $1, password_salt = $2,
          invite_token_hash = NULL, invite_expires_at = NULL,
          activated_at = $3, updated_at = $3
      WHERE staff_id = $4
    `, [passwordDigest(parsed.data.password, salt), salt, now, account.staffId]);

    return res.json({ message: "Account activated. You can now sign in to the staff portal." });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/staff/auth/login", adminAuthLimiter, async (req, res, next) => {
  try {
    const parsed = z.object({
      email: z.string().trim().email().max(254),
      password: z.string().min(1).max(200),
    }).safeParse(req.body);

    if (!parsed.success) return res.status(400).json({ message: "Enter your work email and password." });

    const result = await pool.query(`
      SELECT a.staff_id AS "staffId",
        a.password_hash AS "passwordHash",
        a.password_salt AS "passwordSalt",
        m.status,m.name,m.email,
        m.department_id AS "departmentId",
        m.role_id AS "roleId",
        m.job_title AS "jobTitle"
      FROM staff_accounts a
      JOIN staff_members m ON m.id = a.staff_id
      WHERE LOWER(m.email) = LOWER($1) AND a.activated_at IS NOT NULL
    `, [parsed.data.email]);

    const account = result.rows[0];
    if (!account || account.status !== "active") {
      return res.status(401).json({ message: "Invalid credentials or inactive account." });
    }

    const supplied = Buffer.from(passwordDigest(parsed.data.password, account.passwordSalt), "hex");
    const expected = Buffer.from(account.passwordHash, "hex");

    if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
      return res.status(401).json({ message: "Invalid credentials or inactive account." });
    }

    const token = crypto.randomBytes(32).toString("base64url");
    const now = new Date();
    const expires = new Date(now.getTime() + sessionDurationMs);

    await pool.query(`
      INSERT INTO staff_sessions (token_hash,staff_id,expires_at,created_at)
      VALUES ($1,$2,$3,$4)
    `, [hashToken(token), account.staffId, expires.toISOString(), now.toISOString()]);

    res.setHeader("Set-Cookie", createStaffSessionCookie(token));

    return res.json({
      staff: {
        name: account.name,
        email: account.email,
        departmentId: account.departmentId,
        roleId: account.roleId,
        jobTitle: account.jobTitle,
        permissions: staffRolePermissions[account.roleId] || [],
      },
      expiresAt: expires.toISOString(),
    });
  } catch (error) {
    return next(error);
  }
});

app.get("/api/staff/workspace", requireStaff, (req, res) => {
  return res.json({
    staff: req.staff,
    permissions: req.staffPermissions,
    availableModules: [
      { id: "overview", label: "My workspace", permission: null },
      { id: "projects", label: "Projects", permission: ["projects.read", "projects.manage", "projects.assign", "client.projects.read", "milestones.manage"] },
      { id: "tasks", label: "Assigned tasks", permission: null },
      { id: "support", label: "Customer support", permission: ["tickets.manage", "support.manage"] },
      { id: "staff", label: "People directory", permission: "staff.read" },
      { id: "analytics", label: "Reports & analytics", permission: "reports.read" },
      { id: "content", label: "Content workspace", permission: "content.edit" },
      { id: "creative", label: "Creative workspace", permission: "creative.overview" },
      { id: "finance", label: "Finance", permission: "finance.overview" },
      { id: "account", label: "Account & security", permission: null },
    ].filter((module) => {
      if (!module.permission || req.staffPermissions.includes("*")) return true;
      const required = Array.isArray(module.permission) ? module.permission : [module.permission];
      return required.some((permission) => req.staffPermissions.includes(permission));
    }),
  });
});

app.get("/api/staff/auth/me", requireStaff, (req, res) => {
  return res.json({ staff: { ...req.staff, permissions: req.staffPermissions } });
});

app.post("/api/staff/auth/logout", async (req, res, next) => {
  try {
    const token = readCookie(req, staffSessionCookieName);
    if (token) {
      await pool.query("DELETE FROM staff_sessions WHERE token_hash = $1", [hashToken(token)]);
    }
    res.setHeader("Set-Cookie", clearCookie(staffSessionCookieName));
    return res.json({ message: "Signed out." });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/staff/auth/password", requireStaff, async (req, res, next) => {
  try {
    const parsed = z.object({
      currentPassword: z.string().min(1).max(200),
      newPassword: z.string().min(14).max(200),
    }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Enter your current password and a new password of at least 14 characters." });
    }

    const result = await pool.query(
      "SELECT password_hash,password_salt FROM staff_accounts WHERE staff_id=$1",
      [req.staff.id],
    );
    const account = result.rows[0];
    if (!account?.password_hash || !account.password_salt) {
      return res.status(401).json({ message: "Staff account is not activated." });
    }

    const supplied = Buffer.from(passwordDigest(parsed.data.currentPassword, account.password_salt), "hex");
    const expected = Buffer.from(account.password_hash, "hex");
    if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
      return res.status(401).json({ message: "Current password is incorrect." });
    }

    const salt = crypto.randomBytes(16).toString("hex");
    const now = new Date().toISOString();
    const token = readCookie(req, staffSessionCookieName);
    await pool.query(
      "UPDATE staff_accounts SET password_hash=$1,password_salt=$2,updated_at=$3 WHERE staff_id=$4",
      [passwordDigest(parsed.data.newPassword, salt), salt, now, req.staff.id],
    );
    await pool.query(
      "DELETE FROM staff_sessions WHERE staff_id=$1 AND token_hash<>$2",
      [req.staff.id, hashToken(token)],
    );
    return res.json({ message: "Password updated. Other active sessions have been signed out." });
  } catch (error) {
    return next(error);
  }
});

// Staff directory
app.get("/api/admin/staff", requireAdmin, async (_req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT id,name,email,
        department_id AS "departmentId",
        role_id AS "roleId",
        job_title AS "jobTitle",
        status,created_at AS "createdAt"
      FROM staff_members
      ORDER BY department_id,name
    `);

    return res.json({
      staff: result.rows,
      departments: Object.entries(staffDepartments).map(([id, value]) => ({
        id,
        name: value.name,
      })),
    });
  } catch (error) {
    return next(error);
  }
});

app.post("/api/admin/staff", requireAdmin, async (req, res, next) => {
  try {
    const parsed = staffSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Check the staff details and try again." });
    }

    const department = staffDepartments[parsed.data.departmentId];
    if (!department || !department.roles.includes(parsed.data.roleId)) {
      return res.status(400).json({ message: "That role does not belong to the selected department." });
    }

    const now = new Date().toISOString();

    const result = await pool.query(`
      INSERT INTO staff_members
        (name,email,department_id,role_id,job_title,created_at,updated_at)
      VALUES ($1,$2,$3,$4,$5,$6,$6)
      RETURNING id
    `, [
      parsed.data.name,
      parsed.data.email,
      parsed.data.departmentId,
      parsed.data.roleId,
      parsed.data.jobTitle,
      now,
    ]);

    return res.status(201).json({
      id: Number(result.rows[0].id),
      message: "Staff record created. Send an invitation to enable portal login.",
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ message: "A staff record with this email already exists." });
    }
    return next(error);
  }
});

app.patch("/api/admin/staff/:id/status", requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const parsed = z.object({ status: z.enum(["active", "inactive"]) }).safeParse(req.body);

    if (!Number.isSafeInteger(id) || id < 1 || !parsed.success) {
      return res.status(400).json({ message: "Provide a valid staff record and status." });
    }

    const result = await pool.query(`
      UPDATE staff_members SET status = $1, updated_at = $2
      WHERE id = $3 RETURNING id
    `, [parsed.data.status, new Date().toISOString(), id]);

    if (!result.rows.length) return res.status(404).json({ message: "Staff record not found." });

    if (parsed.data.status === "inactive") {
      await pool.query("DELETE FROM staff_sessions WHERE staff_id=$1", [id]);
    }

    return res.json({ message: "Staff status updated." });
  } catch (error) {
    return next(error);
  }
});

// Public contact form
app.post("/api/contact", enquiryLimiter, async (req, res, next) => {
  try {
    const parsed = enquirySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Please check the form fields and try again." });
    }

    const { website, ...enquiry } = parsed.data;

    if (website) {
      return res.status(200).json({ message: "Thank you. Your enquiry has been received." });
    }

    let leadId;

    try {
      const result = await pool.query(`
        INSERT INTO leads (
          name,organisation,designation,email,phone,industry,solution,
          project_location,category,message,created_at
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        RETURNING id
      `, [
        enquiry.name,
        enquiry.organisation,
        enquiry.designation,
        enquiry.email,
        enquiry.phone,
        enquiry.industry,
        enquiry.solution,
        enquiry.projectLocation,
        enquiry.category,
        enquiry.message,
        new Date().toISOString(),
      ]);

      leadId = result.rows[0].id;
    } catch (error) {
      console.error("Could not save website enquiry.", error);
      return res.status(503).json({ message: "We couldn't save your enquiry right now. Please try again shortly." });
    }

    const requiredConfig = [
      "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "CONTACT_FROM", "CONTACT_TO",
    ];
    const missing = requiredConfig.filter((key) => !process.env[key]);
    let notificationStatus = "not_configured";

    if (!missing.length) {
      try {
        const transport = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT),
          secure: Number(process.env.SMTP_PORT) === 465,
          requireTLS: Number(process.env.SMTP_PORT) !== 465,
          auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        });

        await transport.sendMail({
          from: process.env.CONTACT_FROM,
          to: process.env.CONTACT_TO,
          replyTo: enquiry.email,
          subject: `Website enquiry: ${enquiry.category}`,
          text: [
            `Name: ${enquiry.name}`,
            `Organisation: ${enquiry.organisation}`,
            `Designation: ${enquiry.designation || "Not provided"}`,
            `Email: ${enquiry.email}`,
            `Phone: ${enquiry.phone}`,
            `Industry: ${enquiry.industry}`,
            `Interested in: ${enquiry.solution}`,
            `Project location: ${enquiry.projectLocation || "Not provided"}`,
            `Enquiry type: ${enquiry.category}`,
            "",
            "Message:",
            enquiry.message,
          ].join("\n"),
        });

        notificationStatus = "sent";
      } catch (error) {
        notificationStatus = "failed";
        console.error("Could not email website enquiry.", error);
      }
    }

    await pool.query(
      "UPDATE leads SET notification_status = $1 WHERE id = $2",
      [notificationStatus, leadId],
    );

    await pruneExpiredLeads();

    return res.status(201).json({
      message: `Thank you. Your enquiry has been received and will be automatically deleted after ${retentionDays} days.`,
    });
  } catch (error) {
    return next(error);
  }
});

// Admin lead dashboard
app.get("/api/admin/leads", adminAuthLimiter, requireAdmin, async (req, res, next) => {
  try {
    const parsedLimit = Number(req.query.limit || 50);
    const parsedOffset = Number(req.query.offset || 0);

    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100 ||
        !Number.isInteger(parsedOffset) || parsedOffset < 0) {
      return res.status(400).json({ message: "Use a limit from 1 to 100 and a non-negative offset." });
    }

    await pruneExpiredLeads();

    const result = await pool.query(`
      SELECT id,name,organisation,designation,email,phone,industry,solution,
        project_location AS "projectLocation",
        category,message,status,
        notification_status AS "notificationStatus",
        created_at AS "createdAt"
      FROM leads
      ORDER BY created_at DESC
      LIMIT $1 OFFSET $2
    `, [parsedLimit, parsedOffset]);

    const countResult = await pool.query("SELECT COUNT(*) AS count FROM leads");

    return res.json({
      leads: result.rows,
      total: Number(countResult.rows[0].count),
      retentionDays,
    });
  } catch (error) {
    return next(error);
  }
});

app.patch("/api/admin/leads/:id", adminAuthLimiter, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const parsed = adminStatusSchema.safeParse(req.body);

    if (!Number.isSafeInteger(id) || id < 1 || !parsed.success) {
      return res.status(400).json({ message: "Provide a valid lead ID and status." });
    }

    const result = await pool.query(
      "UPDATE leads SET status = $1 WHERE id = $2 RETURNING id",
      [parsed.data.status, id],
    );

    if (!result.rows.length) return res.status(404).json({ message: "Lead not found." });

    return res.json({ message: "Lead status updated." });
  } catch (error) {
    return next(error);
  }
});

// Customer account, invitation and project portal routes
registerCustomerRoutes(app, pool, { requireStaff, requireStaffAnyPermission });

// Unified platform workspace, documents, finance, catalog, content, reports & reset routes
registerPlatformRoutes(app, pool, { staffRolePermissions, staffDepartments });

// Error handling
app.use((error, _req, res, _next) => {
  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Please submit a valid enquiry form." });
  }

  if (error?.type === "entity.too.large") {
    return res.status(413).json({ message: "The submitted enquiry is too large." });
  }

  console.error("Server error:", error);
  return res.status(500).json({ message: "An unexpected server error occurred." });
});

// Frontend hosting
if (production) {
  const dist = path.resolve(__dirname, "..", "dist");
  app.use("/assets", express.static(path.join(dist, "assets"), {
    maxAge: "1y",
    immutable: true,
  }));
  app.use(express.static(dist, { index: false, maxAge: "1h" }));
  app.get("/{*path}", (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

// Start only after PostgreSQL and administrator bootstrap are ready
async function startServer() {
  try {
    await initializeDatabase();
    await initializeCustomerTables(pool);
    await initializePlatformSchema(pool);
    await bootstrapAdmin();
    await pruneExpiredLeads();

    const retentionTimer = setInterval(() => {
      pruneExpiredLeads().catch((error) => {
        console.error("Lead retention cleanup failed.", error);
      });
    }, 24 * 60 * 60 * 1000);

    retentionTimer.unref();

    app.listen(port, () => {
      console.log(`Boston Picks server listening on port ${port}`);
      console.log("PostgreSQL connection ready.");
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
}

startServer();