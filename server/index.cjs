const path = require("node:path");
const fs = require("node:fs");
const crypto = require("node:crypto");
require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const nodemailer = require("nodemailer");
const { z } = require("zod");
const { DatabaseSync } = require("node:sqlite");

const app = express();
const port = Number(process.env.PORT || 3001);
const production = process.env.NODE_ENV === "production";
const databasePath = path.resolve(process.env.LEADS_DB_PATH || path.join(__dirname, "..", "data", "leads.sqlite"));
const retentionDays = Number(process.env.LEAD_RETENTION_DAYS || 180);

if (!Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 3650) {
  throw new Error("LEAD_RETENTION_DAYS must be a whole number between 1 and 3650.");
}

fs.mkdirSync(path.dirname(databasePath), { recursive: true });
const database = new DatabaseSync(databasePath);
database.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    organisation TEXT NOT NULL,
    designation TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    industry TEXT NOT NULL,
    solution TEXT NOT NULL,
    project_location TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'qualified', 'closed')),
    notification_status TEXT NOT NULL DEFAULT 'not_configured' CHECK (notification_status IN ('not_configured', 'sent', 'failed')),
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS leads_created_at_idx ON leads(created_at DESC);
`);

const deleteExpiredLeads = database.prepare("DELETE FROM leads WHERE created_at < ?");
function pruneExpiredLeads() {
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000).toISOString();
  deleteExpiredLeads.run(cutoff);
}
pruneExpiredLeads();
const retentionTimer = setInterval(pruneExpiredLeads, 24 * 60 * 60 * 1000);
retentionTimer.unref();

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(
  helmet({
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
  }),
);
app.use(express.json({ limit: "20kb" }));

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
  message: { message: "Too many unsuccessful dashboard sign-in attempts. Try again later." },
});

const adminStatusSchema = z.object({
  status: z.enum(["new", "contacted", "qualified", "closed"]),
});

function secureStringEqual(left, right) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  const size = Math.max(leftBuffer.length, rightBuffer.length, 1);
  const paddedLeft = Buffer.alloc(size);
  const paddedRight = Buffer.alloc(size);
  leftBuffer.copy(paddedLeft);
  rightBuffer.copy(paddedRight);
  return crypto.timingSafeEqual(paddedLeft, paddedRight) && leftBuffer.length === rightBuffer.length;
}

function requireAdmin(req, res, next) {
  const expectedUser = process.env.ADMIN_USERNAME;
  const expectedPassword = process.env.ADMIN_PASSWORD;
  if (!expectedUser || !expectedPassword || expectedPassword.length < 5) {
    return res.status(503).json({ message: "Lead dashboard credentials are not configured. Set ADMIN_USERNAME and an ADMIN_PASSWORD with at least 5 characters." });
  }

  const authorization = req.get("authorization") || "";
  const match = authorization.match(/^Basic\s+([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    return res.status(401).json({ message: "Enter the lead dashboard username and password." });
  }

  let decoded;
  try {
    decoded = Buffer.from(match[1], "base64").toString("utf8");
  } catch {
    return res.status(401).json({ message: "Invalid dashboard credentials." });
  }

  const separator = decoded.indexOf(":");
  if (separator < 0) {
    return res.status(401).json({ message: "Invalid dashboard credentials." });
  }

  const username = decoded.slice(0, separator);
  const password = decoded.slice(separator + 1);
  if (!secureStringEqual(username, expectedUser) || !secureStringEqual(password, expectedPassword)) {
    return res.status(401).json({ message: "Invalid dashboard credentials." });
  }
  return next();
}

app.post("/api/contact", enquiryLimiter, async (req, res) => {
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
    const result = database.prepare(`
      INSERT INTO leads (
        name, organisation, designation, email, phone, industry, solution,
        project_location, category, message, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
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
    );
    leadId = Number(result.lastInsertRowid);
  } catch (error) {
    console.error("Could not save website enquiry.", error);
    return res.status(503).json({ message: "We couldn't save your enquiry right now. Please try again shortly." });
  }

  const requiredConfig = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "CONTACT_FROM", "CONTACT_TO"];
  const missing = requiredConfig.filter((key) => !process.env[key]);
  let notificationStatus = "not_configured";
  if (missing.length === 0) {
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
      console.error("Could not email website enquiry; it remains available in the lead dashboard.", error);
    }
  }

  database.prepare("UPDATE leads SET notification_status = ? WHERE id = ?").run(notificationStatus, leadId);
  pruneExpiredLeads();
  return res.status(201).json({
    message: `Thank you. Your enquiry has been received and will be automatically deleted after ${retentionDays} days.`,
  });
});

app.get("/api/admin/leads", adminAuthLimiter, requireAdmin, (req, res) => {
  const parsedLimit = Number(req.query.limit || 50);
  const parsedOffset = Number(req.query.offset || 0);
  if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100 ||
      !Number.isInteger(parsedOffset) || parsedOffset < 0) {
    return res.status(400).json({ message: "Use a limit from 1 to 100 and a non-negative offset." });
  }

  pruneExpiredLeads();
  const leads = database.prepare(`
    SELECT id, name, organisation, designation, email, phone, industry, solution,
           project_location AS projectLocation, category, message, status,
           notification_status AS notificationStatus, created_at AS createdAt
    FROM leads ORDER BY created_at DESC LIMIT ? OFFSET ?
  `).all(parsedLimit, parsedOffset);
  const total = database.prepare("SELECT COUNT(*) AS count FROM leads").get().count;
  return res.json({ leads, total, retentionDays });
});

app.patch("/api/admin/leads/:id", adminAuthLimiter, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const parsed = adminStatusSchema.safeParse(req.body);
  if (!Number.isSafeInteger(id) || id < 1 || !parsed.success) {
    return res.status(400).json({ message: "Provide a valid lead ID and status." });
  }
  const result = database.prepare("UPDATE leads SET status = ? WHERE id = ?").run(parsed.data.status, id);
  if (result.changes === 0) {
    return res.status(404).json({ message: "Lead not found." });
  }
  return res.json({ message: "Lead status updated." });
});

app.use((error, _req, res, next) => {
  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Please submit a valid enquiry form." });
  }
  if (error?.type === "entity.too.large") {
    return res.status(413).json({ message: "The submitted enquiry is too large." });
  }
  return next(error);
});

if (production) {
  const dist = path.resolve(__dirname, "..", "dist");
  app.use("/assets", express.static(path.join(dist, "assets"), { maxAge: "1y", immutable: true }));
  app.use(express.static(dist, { index: false, maxAge: "1h" }));
  app.get("/{*path}", (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

app.listen(port, () => {
  console.log(`Scrapify contact service listening on port ${port}`);
});
