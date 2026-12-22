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

  CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS admin_sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS admin_sessions_expiry_idx ON admin_sessions(expires_at);
  CREATE TABLE IF NOT EXISTS staff_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    department_id TEXT NOT NULL,
    role_id TEXT NOT NULL,
    job_title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS staff_department_idx ON staff_members(department_id,status);
  CREATE TABLE IF NOT EXISTS staff_accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    staff_id INTEGER NOT NULL UNIQUE REFERENCES staff_members(id) ON DELETE CASCADE,
    password_hash TEXT,
    password_salt TEXT,
    invite_token_hash TEXT,
    invite_expires_at TEXT,
    activated_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS staff_sessions (
    token_hash TEXT PRIMARY KEY,
    staff_id INTEGER NOT NULL REFERENCES staff_members(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS staff_sessions_expiry_idx ON staff_sessions(expires_at);
`);



const staffRolePermissions = {
  super_admin:["*"],director:["company.overview","departments.overview","reports.read","approvals.manage"],
  operations_manager:["projects.read","projects.assign","staff.read","workflows.manage","reports.read"],
  project_manager:["projects.read","projects.manage","tasks.assign","clients.read","milestones.manage"],
  hr_manager:["staff.read","staff.manage","attendance.manage","leave.manage","hiring.manage"],hr_executive:["staff.read","attendance.manage","leave.review","hiring.coordinate"],
  tech_lead:["projects.read","architecture.manage","code.review","tasks.assign"],business_analyst:["requirements.manage","documentation.manage","clients.coordinate"],
  ui_ux_designer:["design.manage","prototypes.manage","assets.manage"],frontend_developer:["frontend.tasks","code.read","code.submit","build.preview"],
  backend_developer:["backend.tasks","api.manage","database.dev"],full_stack_developer:["frontend.tasks","backend.tasks","code.submit"],
  mobile_developer:["mobile.tasks","code.submit"],qa_engineer:["testcases.manage","bugs.manage","releases.verify"],devops_engineer:["ci.manage","deploy.staging","monitoring.read"],
  support_engineer:["tickets.manage","monitoring.read","incidents.coordinate"],marketing_director:["marketing.overview","campaigns.approve","budgets.approve","reports.read"],
  marketing_manager:["campaigns.manage","tasks.assign","channels.manage","reports.read"],marketing_strategist:["strategy.manage","audiences.manage","campaigns.plan"],
  seo_specialist:["seo.audit","keywords.manage","content.optimize","search_console.read"],sem_specialist:["ads.manage","keywords.manage","budgets.read","campaigns.optimize"],
  social_media_manager:["social.calendar.manage","publishing.manage","community.manage"],content_writer:["content.create","content.edit","content.submit"],
  email_marketer:["email.campaigns","automation.manage","segments.manage"],marketing_analyst:["analytics.read","dashboards.manage","reports.create"],
  cro_specialist:["experiments.manage","funnels.analyze","recommendations.create"],creative_director:["creative.overview","creative.approve","brand.manage"],
  graphic_designer:["design.assets","brand.assets.read"],video_editor:["video.edit","media.manage","render.submit"],motion_designer:["motion.design","render.submit"],
  photographer:["media.upload","production.tasks"],content_producer:["production.plan","scripts.manage","media.coordinate"],
  ai_lead:["ai.projects.manage","models.approve","data.governance"],ai_engineer:["models.develop","evaluations.run","ai.tasks"],
  automation_developer:["workflows.develop","integrations.manage"],data_analyst:["data.read","dashboards.create","reports.create"],
  data_engineer:["pipelines.manage","data.platform.dev"],sales_manager:["leads.read","leads.assign","proposals.approve","sales.reports"],
  business_development:["leads.manage","prospects.manage","meetings.schedule"],account_manager:["accounts.manage","clients.coordinate","renewals.manage"],
  customer_success:["client.projects.read","support.manage","feedback.collect"],support_agent:["tickets.manage","client.profile.limited"],
  finance_manager:["finance.overview","invoices.manage","expenses.approve","finance.reports"],accountant:["invoices.create","payments.record","expenses.process"],
  admin_executive:["office.admin","vendor.records","assets.records"],
};
const staffSessionCookieName="bp_staff_session";
function requireStaff(req,res,next) {
  const token=readCookie(req,staffSessionCookieName);
  if(!token) return res.status(401).json({message:"Staff sign-in required."});
  const record=database.prepare(`SELECT m.id,m.name,m.email,m.department_id AS departmentId,m.role_id AS roleId,m.job_title AS jobTitle
    FROM staff_sessions s JOIN staff_members m ON m.id=s.staff_id JOIN staff_accounts a ON a.staff_id=m.id
    WHERE s.token_hash=? AND s.expires_at>? AND m.status='active' AND a.activated_at IS NOT NULL`)
    .get(hashToken(token),new Date().toISOString());
  if(!record) return res.status(401).json({message:"Your staff session has expired or been disabled."});
  req.staff=record;req.staffPermissions=staffRolePermissions[record.roleId]||[];
  return next();
}
function requireStaffPermission(permission) {
  return (req,res,next)=>{
    const permissions=req.staffPermissions||[];
    if(!permissions.includes("*")&&!permissions.includes(permission)) return res.status(403).json({message:"Your role does not have permission to access this resource."});
    return next();
  };
}
function createMailTransport() {
  const required=["SMTP_HOST","SMTP_PORT","SMTP_USER","SMTP_PASS","CONTACT_FROM"];
  if(required.some((key)=>!process.env[key])) return null;
  return nodemailer.createTransport({host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT),secure:Number(process.env.SMTP_PORT)===465,requireTLS:Number(process.env.SMTP_PORT)!==465,auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}});
}

const sessionCookieName = "bp_admin_session";
const sessionDurationMs = 8 *  60 * 60 * 1000;
const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");
const passwordDigest = (password, salt) => crypto.scryptSync(password, salt, 64).toString("hex");
const cookieOptions = [
  "Path=/", "HttpOnly", "SameSite=Strict", "Max-Age=28800",
  ...(production ? ["Secure"] : []),
].join("; ");

function readCookie(req, name) {
  const header = req.headers.cookie || "";
  const entry = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(name + "="));
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : "";
}

function bootstrapAdmin() {
  const username = (process.env.ADMIN_USERNAME || "").trim();
  const password = process.env.ADMIN_PASSWORD || "";
  if (!username && !password) return;
  if (!username || password.length < 14) {
    throw new Error("Admin bootstrap requires ADMIN_USERNAME and an ADMIN_PASSWORD of at least 14 characters.");
  }
  const existing = database.prepare("SELECT id FROM admin_users WHERE username = ?").get(username);
  if (existing) return;
  const salt = crypto.randomBytes(16).toString("hex");
  database.prepare("INSERT INTO admin_users (username,password_hash,password_salt,created_at,updated_at) VALUES (?,?,?,?,?)")
    .run(username, passwordDigest(password, salt), salt, new Date().toISOString(), new Date().toISOString());
}
bootstrapAdmin();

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

app.post("/api/auth/login", adminAuthLimiter, (req, res) => {
  const parsed = z.object({ username: z.string().trim().min(1).max(120), password: z.string().min(1).max(200) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Enter your username and password." });
  const user = database.prepare("SELECT id,password_hash,password_salt FROM admin_users WHERE username = ?").get(parsed.data.username);
  if (!user) return res.status(401).json({ message: "Invalid username or password." });
  const supplied = Buffer.from(passwordDigest(parsed.data.password, user.password_salt), "hex");
  const expected = Buffer.from(user.password_hash, "hex");
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
    return res.status(401).json({ message: "Invalid username or password." });
  }
  const token = crypto.randomBytes(32).toString("base64url");
  const now = new Date();
  const expires = new Date(now.getTime() + sessionDurationMs);
  database.prepare("INSERT INTO admin_sessions (token_hash,user_id,expires_at,created_at) VALUES (?,?,?,?)")
    .run(hashToken(token), user.id, expires.toISOString(), now.toISOString());
  res.setHeader("Set-Cookie", `${sessionCookieName}=${encodeURIComponent(token)}; ${cookieOptions}`);
  return res.json({ user: { username: parsed.data.username }, expiresAt: expires.toISOString() });
});

app.post("/api/auth/logout", (req, res) => {
  const token = readCookie(req, sessionCookieName);
  if (token) database.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").run(hashToken(token));
  res.setHeader("Set-Cookie", `${sessionCookieName}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${production ? "; Secure" : ""}`);
  return res.json({ message: "Signed out." });
});

app.get("/api/auth/me", (req, res) => {
  const token = readCookie(req, sessionCookieName);
  if (!token) return res.status(401).json({ message: "Sign in required." });
  const session = database.prepare(`
    SELECT u.username, s.expires_at AS expiresAt
    FROM admin_sessions s JOIN admin_users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `).get(hashToken(token), new Date().toISOString());
  if (!session) return res.status(401).json({ message: "Your session has expired. Please sign in again." });
  return res.json({ user: { username: session.username }, expiresAt: session.expiresAt });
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
  const token = readCookie(req, sessionCookieName);
  if (!token) return res.status(401).json({ message: "Sign in required." });
  const session = database.prepare("SELECT user_id FROM admin_sessions WHERE token_hash = ? AND expires_at > ?")
    .get(hashToken(token), new Date().toISOString());
  if (!session) return res.status(401).json({ message: "Your session has expired. Please sign in again." });
  req.adminUserId = session.user_id;
  return next();
}


const staffDepartments = {
  leadership: { name: "Leadership & Operations", roles: ["director","operations_manager","project_manager","hr_manager","hr_executive"] },
  web_software: { name: "Web & Software Development", roles: ["tech_lead","business_analyst","ui_ux_designer","frontend_developer","backend_developer","full_stack_developer","mobile_developer","qa_engineer","devops_engineer","support_engineer"] },
  digital_marketing: { name: "Digital Marketing & Growth", roles: ["marketing_director","marketing_manager","marketing_strategist","seo_specialist","sem_specialist","social_media_manager","content_writer","email_marketer","marketing_analyst","cro_specialist"] },
  creative: { name: "Creative, Design & Production", roles: ["creative_director","graphic_designer","video_editor","motion_designer","photographer","content_producer"] },
  ai_data: { name: "AI, Automation & Data", roles: ["ai_lead","ai_engineer","automation_developer","data_analyst","data_engineer"] },
  sales_accounts: { name: "Sales, Accounts & Customer Success", roles: ["sales_manager","business_development","account_manager","customer_success","support_agent"] },
  finance_admin: { name: "Finance & Administration", roles: ["finance_manager","accountant","admin_executive"] },
};
const staffSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  departmentId: z.string().min(2).max(50),
  roleId: z.string().min(2).max(60),
  jobTitle: z.string().trim().min(2).max(120),
});

app.post("/api/admin/staff/:id/invite",requireAdmin,async(req,res)=>{
  const id=Number(req.params.id);
  if(!Number.isSafeInteger(id)||id<1) return res.status(400).json({message:"Invalid staff record."});
  const member=database.prepare("SELECT id,name,email,status FROM staff_members WHERE id=?").get(id);
  if(!member) return res.status(404).json({message:"Staff record not found."});
  if(member.status!=="active") return res.status(409).json({message:"Reactivate this staff record before sending an invitation."});
  const transport=createMailTransport();
  if(!transport) return res.status(503).json({message:"Staff invitations require SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and CONTACT_FROM to be configured."});
  const token=crypto.randomBytes(32).toString("base64url");
  const expires=new Date(Date.now()+24*60*60*1000).toISOString();
  const now=new Date().toISOString();
  database.prepare(`INSERT INTO staff_accounts(staff_id,invite_token_hash,invite_expires_at,created_at,updated_at)
    VALUES(?,?,?,?,?) ON CONFLICT(staff_id) DO UPDATE SET invite_token_hash=excluded.invite_token_hash,invite_expires_at=excluded.invite_expires_at,updated_at=excluded.updated_at`)
    .run(id,hashToken(token),expires,now,now);
  const base=(process.env.PUBLIC_APP_URL||"").replace(/\/$/,"");
  if(!base) return res.status(503).json({message:"Set PUBLIC_APP_URL to the deployed website URL before sending staff invitations."});
  const inviteUrl=`${base}/staff/activate?token=${encodeURIComponent(token)}`;
  try {
    await transport.sendMail({from:process.env.CONTACT_FROM,to:member.email,subject:"Your Boston Picks staff portal invitation",text:`Hello ${member.name},\n\nYou have been invited to the Boston Picks staff portal. Use this secure link within 24 hours to activate your account:\n\n${inviteUrl}\n\nIf you were not expecting this invitation, contact your administrator.`});
  } catch(error) {
    database.prepare("UPDATE staff_accounts SET invite_token_hash=NULL,invite_expires_at=NULL,updated_at=? WHERE staff_id=?").run(new Date().toISOString(),id);
    console.error("Staff invitation email failed.",error);
    return res.status(502).json({message:"The invitation email could not be sent. Check SMTP settings and try again."});
  }
  return res.json({message:`Invitation sent to ${member.email}. The link expires in 24 hours.`});
});
app.post("/api/staff/auth/activate",(req,res)=>{
  const parsed=z.object({token:z.string().min(20).max(200),password:z.string().min(14).max(200)}).safeParse(req.body);
  if(!parsed.success) return res.status(400).json({message:"Use a valid invitation link and a password of at least 14 characters."});
  const account=database.prepare(`SELECT a.staff_id AS staffId FROM staff_accounts a JOIN staff_members m ON m.id=a.staff_id
    WHERE a.invite_token_hash=? AND a.invite_expires_at>? AND m.status='active'`).get(hashToken(parsed.data.token),new Date().toISOString());
  if(!account) return res.status(400).json({message:"This invitation is invalid, expired or already used. Ask your administrator for a new invitation."});
  const salt=crypto.randomBytes(16).toString("hex");
  database.prepare(`UPDATE staff_accounts SET password_hash=?,password_salt=?,invite_token_hash=NULL,invite_expires_at=NULL,activated_at=?,updated_at=? WHERE staff_id=?`)
    .run(passwordDigest(parsed.data.password,salt),salt,new Date().toISOString(),new Date().toISOString(),account.staffId);
  return res.json({message:"Account activated. You can now sign in to the staff portal."});
});
app.post("/api/staff/auth/login",adminAuthLimiter,(req,res)=>{
  const parsed=z.object({email:z.string().trim().email().max(254),password:z.string().min(1).max(200)}).safeParse(req.body);
  if(!parsed.success) return res.status(400).json({message:"Enter your work email and password."});
  const account=database.prepare(`SELECT a.staff_id AS staffId,a.password_hash AS passwordHash,a.password_salt AS passwordSalt,
    m.status,m.name,m.email,m.department_id AS departmentId,m.role_id AS roleId,m.job_title AS jobTitle
    FROM staff_accounts a JOIN staff_members m ON m.id=a.staff_id WHERE m.email=? COLLATE NOCASE AND a.activated_at IS NOT NULL`).get(parsed.data.email);
  if(!account||account.status!=="active") return res.status(401).json({message:"Invalid credentials or inactive account."});
  const supplied=Buffer.from(passwordDigest(parsed.data.password,account.passwordSalt),"hex");
  const expected=Buffer.from(account.passwordHash,"hex");
  if(supplied.length!==expected.length||!crypto.timingSafeEqual(supplied,expected)) return res.status(401).json({message:"Invalid credentials or inactive account."});
  const token=crypto.randomBytes(32).toString("base64url"),now=new Date(),expires=new Date(now.getTime()+sessionDurationMs);
  database.prepare("INSERT INTO staff_sessions(token_hash,staff_id,expires_at,created_at) VALUES(?,?,?,?)").run(hashToken(token),account.staffId,expires.toISOString(),now.toISOString());
  res.setHeader("Set-Cookie",createStaffSessionCookie(token));
  return res.json({staff:{name:account.name,email:account.email,departmentId:account.departmentId,roleId:account.roleId,jobTitle:account.jobTitle,permissions:staffRolePermissions[account.roleId]||[]},expiresAt:expires.toISOString()});
});
app.get("/api/staff/workspace",requireStaff,(req,res)=>res.json({
  staff:req.staff,
  permissions:req.staffPermissions,
  availableModules:[
    {id:"overview",label:"My workspace",permission:null},
    {id:"projects",label:"Projects",permission:"projects.read"},
    {id:"tasks",label:"Assigned tasks",permission:"tasks.assign"},
    {id:"staff",label:"People directory",permission:"staff.read"},
    {id:"analytics",label:"Reports & analytics",permission:"reports.read"},
    {id:"content",label:"Content workspace",permission:"content.edit"},
    {id:"creative",label:"Creative workspace",permission:"creative.overview"},
    {id:"finance",label:"Finance",permission:"finance.overview"},
  ].filter((module)=>!module.permission||req.staffPermissions.includes("*")||req.staffPermissions.includes(module.permission)),
}));
app.get("/api/staff/auth/me",requireStaff,(req,res)=>res.json({staff:{...req.staff,permissions:req.staffPermissions}}));
app.post("/api/staff/auth/logout",(req,res)=>{
  const token=readCookie(req,staffSessionCookieName);
  if(token) database.prepare("DELETE FROM staff_sessions WHERE token_hash=?").run(hashToken(token));
  res.setHeader("Set-Cookie",`${staffSessionCookieName}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${production?"; Secure":""}`);
  return res.json({message:"Signed out."});
});

app.get("/api/admin/staff", requireAdmin, (_req, res) => {
  const members = database.prepare(`
    SELECT id,name,email,department_id AS departmentId,role_id AS roleId,
      job_title AS jobTitle,status,created_at AS createdAt
    FROM staff_members ORDER BY department_id,name
  `).all();
  return res.json({ staff: members, departments: Object.entries(staffDepartments).map(([id,value]) => ({ id, name:value.name })) });
});
app.post("/api/admin/staff", requireAdmin, (req, res) => {
  const parsed = staffSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Check the staff details and try again." });
  const department = staffDepartments[parsed.data.departmentId];
  if (!department || !department.roles.includes(parsed.data.roleId)) return res.status(400).json({ message: "That role does not belong to the selected department." });
  const now = new Date().toISOString();
  try {
    const result = database.prepare(`
      INSERT INTO staff_members (name,email,department_id,role_id,job_title,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?)
    `).run(parsed.data.name,parsed.data.email,parsed.data.departmentId,parsed.data.roleId,parsed.data.jobTitle,now,now);
    return res.status(201).json({ id:Number(result.lastInsertRowid), message:"Staff record created. Portal login will be enabled after invitation and account activation are implemented." });
  } catch (error) {
    if (String(error.message).includes("UNIQUE")) return res.status(409).json({ message:"A staff record with this email already exists." });
    throw error;
  }
});
app.patch("/api/admin/staff/:id/status", requireAdmin, (req,res) => {
  const id=Number(req.params.id);
  const parsed=z.object({status:z.enum(["active","inactive"])}).safeParse(req.body);
  if (!Number.isSafeInteger(id)||id<1||!parsed.success) return res.status(400).json({message:"Provide a valid staff record and status."});
  const result=database.prepare("UPDATE staff_members SET status=?,updated_at=? WHERE id=?").run(parsed.data.status,new Date().toISOString(),id);
  if (!result.changes) return res.status(404).json({message:"Staff record not found."});
  return res.json({message:"Staff status updated."});
});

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
