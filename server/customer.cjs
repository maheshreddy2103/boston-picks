const crypto = require("node:crypto");
const nodemailer = require("nodemailer");
const {rateLimit}=require("express-rate-limit");
const { z } = require("zod");
const hash = (v) => crypto.createHash("sha256").update(v).digest("hex");
const digest = (p,s) => crypto.scryptSync(p,s,64).toString("hex");
const cookieName = "bp_client_session";
const readCookie = (req,name) => { const p=(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"=")); return p?decodeURIComponent(p.slice(name.length+1)):""; };
async function transaction(pool,operation) {
  const client=await pool.connect();
  try {
    await client.query("BEGIN");
    const result=await operation(client);
    await client.query("COMMIT");
    return result;
  } catch(error) {
    try { await client.query("ROLLBACK"); }
    catch(rollbackError) { console.error("Could not roll back customer portal transaction.",rollbackError); }
    throw error;
  } finally { client.release(); }
}
const transport = () => {
  const keys=["SMTP_HOST","SMTP_PORT","SMTP_USER","SMTP_PASS","CONTACT_FROM"];
  if(keys.some(k=>!process.env[k])) return null;
  return nodemailer.createTransport({host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT),secure:Number(process.env.SMTP_PORT)===465,requireTLS:Number(process.env.SMTP_PORT)!==465,auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}});
};
async function initializeCustomerTables(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS customers(id BIGSERIAL PRIMARY KEY,name TEXT NOT NULL,organisation TEXT NOT NULL,email TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
    CREATE UNIQUE INDEX IF NOT EXISTS customers_email_lower_idx ON customers(LOWER(email));
    CREATE TABLE IF NOT EXISTS customer_accounts(id BIGSERIAL PRIMARY KEY,customer_id BIGINT NOT NULL UNIQUE REFERENCES customers(id) ON DELETE CASCADE,password_hash TEXT,password_salt TEXT,invite_token_hash TEXT,invite_expires_at TEXT,activated_at TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS customer_sessions(token_hash TEXT PRIMARY KEY,customer_id BIGINT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,expires_at TEXT NOT NULL,created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS customer_projects(id BIGSERIAL PRIMARY KEY,customer_id BIGINT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,name TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',status TEXT NOT NULL DEFAULT 'planning' CHECK(status IN ('planning','in_progress','review','completed','on_hold')),progress INTEGER NOT NULL DEFAULT 0 CHECK(progress BETWEEN 0 AND 100),next_milestone TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS customer_project_milestones(id BIGSERIAL PRIMARY KEY,project_id BIGINT NOT NULL REFERENCES customer_projects(id) ON DELETE CASCADE,title TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',due_date TEXT,status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','in_progress','completed','blocked')),created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS customer_project_updates(id BIGSERIAL PRIMARY KEY,project_id BIGINT NOT NULL REFERENCES customer_projects(id) ON DELETE CASCADE,message TEXT NOT NULL,created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS customer_tickets(id BIGSERIAL PRIMARY KEY,customer_id BIGINT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,subject TEXT NOT NULL,message TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','resolved')),created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS customer_ticket_messages(id BIGSERIAL PRIMARY KEY,ticket_id BIGINT NOT NULL REFERENCES customer_tickets(id) ON DELETE CASCADE,author_type TEXT NOT NULL CHECK(author_type IN ('customer','staff')),author_name TEXT NOT NULL,message TEXT NOT NULL,created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS staff_tasks(id BIGSERIAL PRIMARY KEY,staff_id BIGINT NOT NULL REFERENCES staff_members(id) ON DELETE CASCADE,title TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',status TEXT NOT NULL DEFAULT 'todo' CHECK(status IN ('todo','in_progress','done')),due_date TEXT,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
  `);
}
function registerCustomerRoutes(app,pool,{requireStaff,requireStaffAnyPermission}) {
  const production=process.env.NODE_ENV==="production";
  const setCookie=(token)=>cookieName+"="+encodeURIComponent(token)+"; Path=/; HttpOnly; SameSite="+(production?"None; Secure":"Lax")+"; Max-Age=28800";
  const clearCookie=()=>cookieName+"=; Path=/; HttpOnly; SameSite="+(production?"None; Secure":"Lax")+"; Max-Age=0";
  const clientAuthLimiter=rateLimit({windowMs:15*60*1000,limit:10,skipSuccessfulRequests:true,standardHeaders:"draft-8",legacyHeaders:false,message:{message:"Too many sign-in attempts. Try again later."}});
  const ticketLimiter=rateLimit({windowMs:15*60*1000,limit:10,standardHeaders:"draft-8",legacyHeaders:false,message:{message:"Too many support requests. Try again later."}});
  async function requireAdmin(req,res,next) {
    try { const t=readCookie(req,"bp_admin_session"); if(!t)return res.status(401).json({message:"Administrator sign-in required."});
      const r=await pool.query("SELECT 1 FROM admin_sessions s JOIN admin_users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>$2",[hash(t),new Date().toISOString()]);
      if(!r.rowCount)return res.status(401).json({message:"Administrator session expired."}); next();
    } catch(e){next(e);}
  }
  async function requireClient(req,res,next) {
    try { const t=readCookie(req,cookieName); if(!t)return res.status(401).json({message:"Customer sign-in required."});
      const r=await pool.query("SELECT c.id,c.name,c.organisation,c.email,c.phone,c.address,c.email_notifications AS \"emailNotifications\" FROM customer_sessions s JOIN customers c ON c.id=s.customer_id WHERE s.token_hash=$1 AND s.expires_at>$2 AND c.status='active'",[hash(t),new Date().toISOString()]);
      if(!r.rows[0])return res.status(401).json({message:"Your session has expired. Please sign in again."}); req.customer=r.rows[0]; next();
    } catch(e){next(e);}
  }
  app.get("/api/admin/customers",requireAdmin,async(_req,res,next)=>{try{
    const r=await pool.query("SELECT c.id,c.name,c.organisation,c.email,c.status,c.created_at AS \"createdAt\",(a.activated_at IS NOT NULL) AS activated,(a.invite_expires_at>$1) AS \"invitePending\" FROM customers c LEFT JOIN customer_accounts a ON a.customer_id=c.id ORDER BY c.created_at DESC",[new Date().toISOString()]);
    res.json({customers:r.rows});
  }catch(e){next(e);}});
  app.patch("/api/admin/customers/:id/status",requireAdmin,async(req,res,next)=>{try{
    const id=Number(req.params.id),p=z.object({status:z.enum(["active","inactive"])}).safeParse(req.body);
    if(!Number.isSafeInteger(id)||id<1||!p.success)return res.status(400).json({message:"Provide a valid customer record and status."});
    const r=await pool.query("UPDATE customers SET status=$1,updated_at=$2 WHERE id=$3 RETURNING id",[p.data.status,new Date().toISOString(),id]);
    if(!r.rowCount)return res.status(404).json({message:"Customer not found."});
    if(p.data.status==="inactive")await pool.query("DELETE FROM customer_sessions WHERE customer_id=$1",[id]);
    res.json({message:"Customer status updated."});
  }catch(e){next(e);}});
  app.post("/api/admin/customers",requireAdmin,async(req,res,next)=>{try{
    const p=z.object({name:z.string().trim().min(2).max(120),organisation:z.string().trim().min(2).max(160),email:z.string().trim().email().max(254)}).safeParse(req.body);
    if(!p.success)return res.status(400).json({message:"Enter a valid customer name, organisation and email."});
    const now=new Date().toISOString(),id=await transaction(pool,async(client)=>{
      const r=await client.query("INSERT INTO customers(name,organisation,email,created_at,updated_at) VALUES($1,$2,$3,$4,$4) RETURNING id",[p.data.name,p.data.organisation,p.data.email,now]);
      await client.query("INSERT INTO customer_accounts(customer_id,created_at,updated_at) VALUES($1,$2,$2)",[r.rows[0].id,now]);
      return Number(r.rows[0].id);
    });
    res.status(201).json({id,message:"Customer account created. Send an invitation to enable portal access."});
  }catch(e){if(e.code==="23505")return res.status(409).json({message:"A customer with this email already exists."});next(e);}});
  app.post("/api/admin/customers/:id/invite",requireAdmin,async(req,res,next)=>{try{
    const id=Number(req.params.id); const r=await pool.query("SELECT id,name,email,status FROM customers WHERE id=$1",[id]); const c=r.rows[0];
    if(!c)return res.status(404).json({message:"Customer not found."}); if(c.status!=="active")return res.status(409).json({message:"Reactivate this customer before inviting them."});
    const mail=transport(),base=(process.env.CUSTOMER_APP_URL||process.env.PUBLIC_APP_URL||"").replace(/\/$/,""); if(!mail||!base)return res.status(503).json({message:"Configure SMTP settings and CUSTOMER_APP_URL in Render before sending invitations."});
    const token=crypto.randomBytes(32).toString("base64url"),expires=new Date(Date.now()+86400000).toISOString(),now=new Date().toISOString();
    await pool.query("UPDATE customer_accounts SET invite_token_hash=$1,invite_expires_at=$2,updated_at=$3 WHERE customer_id=$4",[hash(token),expires,now,id]);
    const url=base+"/?activate=1&token="+encodeURIComponent(token);
    try{await mail.sendMail({from:process.env.CONTACT_FROM,to:c.email,subject:"Your Boston Picks customer portal invitation",text:"Hello "+c.name+",\n\nActivate your Boston Picks customer portal within 24 hours:\n\n"+url+"\n\nIf you were not expecting this invitation, contact Boston Picks."});}
    catch(e){await pool.query("UPDATE customer_accounts SET invite_token_hash=NULL,invite_expires_at=NULL,updated_at=$1 WHERE customer_id=$2",[new Date().toISOString(),id]);return res.status(502).json({message:"Invitation email could not be sent. Check SMTP settings."});}
    res.json({message:"Invitation sent to "+c.email+". The link expires in 24 hours."});
  }catch(e){next(e);}});
  app.post("/api/client/auth/activate",clientAuthLimiter,async(req,res,next)=>{try{
    const p=z.object({token:z.string().min(20).max(200),password:z.string().min(14).max(200)}).safeParse(req.body);
    if(!p.success)return res.status(400).json({message:"Use a valid invitation and a password of at least 14 characters."});
    const r=await pool.query("SELECT a.customer_id AS id FROM customer_accounts a JOIN customers c ON c.id=a.customer_id WHERE a.invite_token_hash=$1 AND a.invite_expires_at>$2 AND c.status='active'",[hash(p.data.token),new Date().toISOString()]);
    if(!r.rows[0])return res.status(400).json({message:"This invitation is invalid, expired or already used. Ask Boston Picks for a new invitation."});
    const salt=crypto.randomBytes(16).toString("hex"),now=new Date().toISOString();
    await pool.query("UPDATE customer_accounts SET password_hash=$1,password_salt=$2,invite_token_hash=NULL,invite_expires_at=NULL,activated_at=$3,updated_at=$3 WHERE customer_id=$4",[digest(p.data.password,salt),salt,now,r.rows[0].id]);
    res.json({message:"Your customer account is active. You can now sign in."});
  }catch(e){next(e);}});
  app.post("/api/client/auth/login",clientAuthLimiter,async(req,res,next)=>{try{
    const p=z.object({email:z.string().trim().email().max(254),password:z.string().min(1).max(200)}).safeParse(req.body);
    if(!p.success)return res.status(400).json({message:"Enter your email and password."});
    const r=await pool.query("SELECT c.id,c.name,c.organisation,c.email,c.status,a.password_hash,a.password_salt FROM customers c JOIN customer_accounts a ON a.customer_id=c.id WHERE LOWER(c.email)=LOWER($1) AND a.activated_at IS NOT NULL",[p.data.email]);
    const c=r.rows[0]; if(!c||c.status!=="active")return res.status(401).json({message:"Invalid credentials or inactive account."});
    const supplied=Buffer.from(digest(p.data.password,c.password_salt),"hex"),expected=Buffer.from(c.password_hash,"hex");
    if(supplied.length!==expected.length||!crypto.timingSafeEqual(supplied,expected))return res.status(401).json({message:"Invalid credentials."});
    const token=crypto.randomBytes(32).toString("base64url"),now=new Date(),expires=new Date(now.getTime()+8*60*60*1000);
    await pool.query("INSERT INTO customer_sessions(token_hash,customer_id,expires_at,created_at) VALUES($1,$2,$3,$4)",[hash(token),c.id,expires.toISOString(),now.toISOString()]);
    res.setHeader("Set-Cookie",setCookie(token));res.json({customer:{id:Number(c.id),name:c.name,organisation:c.organisation,email:c.email}});
  }catch(e){next(e);}});
  app.get("/api/client/auth/me",requireClient,(req,res)=>res.json({customer:req.customer}));
  app.post("/api/client/auth/logout",async(req,res,next)=>{try{const t=readCookie(req,cookieName);if(t)await pool.query("DELETE FROM customer_sessions WHERE token_hash=$1",[hash(t)]);res.setHeader("Set-Cookie",clearCookie());res.json({message:"Signed out."});}catch(e){next(e);}});
  app.get("/api/client/portal",requireClient,async(req,res,next)=>{try{
    const [p,m,u,t,tm]=await Promise.all([
      pool.query("SELECT id,name,description,status,progress,next_milestone AS \"nextMilestone\",updated_at AS \"updatedAt\" FROM customer_projects WHERE customer_id=$1 ORDER BY updated_at DESC",[req.customer.id]),
      pool.query("SELECT m.id,m.project_id AS \"projectId\",m.title,m.description,m.due_date AS \"dueDate\",m.status,m.customer_approval_status AS \"approvalStatus\",m.customer_approval_note AS \"approvalNote\",m.customer_approved_at AS \"approvedAt\",m.updated_at AS \"updatedAt\" FROM customer_project_milestones m JOIN customer_projects p ON p.id=m.project_id WHERE p.customer_id=$1 ORDER BY m.due_date NULLS LAST,m.id",[req.customer.id]),
      pool.query("SELECT u.id,u.project_id AS \"projectId\",p.name AS \"projectName\",u.message,u.created_at AS \"createdAt\" FROM customer_project_updates u JOIN customer_projects p ON p.id=u.project_id WHERE p.customer_id=$1 ORDER BY u.created_at DESC LIMIT 30",[req.customer.id]),
      pool.query("SELECT id,subject,message,status,created_at AS \"createdAt\",updated_at AS \"updatedAt\" FROM customer_tickets WHERE customer_id=$1 ORDER BY created_at DESC LIMIT 30",[req.customer.id]),
      pool.query("SELECT m.id,m.ticket_id AS \"ticketId\",m.author_type AS \"authorType\",m.author_name AS \"authorName\",m.message,m.created_at AS \"createdAt\" FROM customer_ticket_messages m JOIN customer_tickets t ON t.id=m.ticket_id WHERE t.customer_id=$1 ORDER BY m.created_at",[req.customer.id])
    ]);res.json({customer:req.customer,projects:p.rows,milestones:m.rows,updates:u.rows,tickets:t.rows,ticketMessages:tm.rows});
  }catch(e){next(e);}});
  app.post("/api/client/tickets",requireClient,ticketLimiter,async(req,res,next)=>{try{
    const p=z.object({subject:z.string().trim().min(3).max(160),message:z.string().trim().min(10).max(4000)}).safeParse(req.body);
    if(!p.success)return res.status(400).json({message:"Enter a subject and a message of at least 10 characters."});
    const now=new Date().toISOString(),id=await transaction(pool,async(client)=>{
      const r=await client.query("INSERT INTO customer_tickets(customer_id,subject,message,created_at,updated_at) VALUES($1,$2,$3,$4,$4) RETURNING id",[req.customer.id,p.data.subject,p.data.message,now]);
      await client.query("INSERT INTO customer_ticket_messages(ticket_id,author_type,author_name,message,created_at) VALUES($1,'customer',$2,$3,$4)",[r.rows[0].id,req.customer.name,p.data.message,now]);
      return Number(r.rows[0].id);
    });
    res.status(201).json({id,message:"Your support request has been submitted."});
  }catch(e){next(e);}});
  app.post("/api/admin/customers/:id/projects",requireAdmin,async(req,res,next)=>{try{
    const p=z.object({name:z.string().trim().min(2).max(160),description:z.string().max(2000).optional().default(""),progress:z.number().int().min(0).max(100).optional().default(0),nextMilestone:z.string().max(200).optional().default("")}).safeParse(req.body),id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<1||!p.success)return res.status(400).json({message:"Check the customer and project details."});
    const now=new Date().toISOString(),r=await pool.query("INSERT INTO customer_projects(customer_id,name,description,progress,next_milestone,created_at,updated_at) SELECT id,$2,$3,$4,$5,$6,$6 FROM customers WHERE id=$1 RETURNING id",[id,p.data.name,p.data.description,p.data.progress,p.data.nextMilestone,now]);
    if(!r.rowCount)return res.status(404).json({message:"Customer not found."});res.status(201).json({id:Number(r.rows[0].id),message:"Project created."});
  }catch(e){next(e);}});
  app.post("/api/admin/projects/:id/updates",requireAdmin,async(req,res,next)=>{try{
    const p=z.object({message:z.string().trim().min(5).max(2000)}).safeParse(req.body),id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<1||!p.success)return res.status(400).json({message:"Enter a valid project update."});
    const now=new Date().toISOString(),r=await pool.query("INSERT INTO customer_project_updates(project_id,message,created_at) SELECT id,$2,$3 FROM customer_projects WHERE id=$1 RETURNING id",[id,p.data.message,now]);
    if(!r.rowCount)return res.status(404).json({message:"Project not found."});await pool.query("UPDATE customer_projects SET updated_at=$1 WHERE id=$2",[now,id]);res.status(201).json({message:"Customer-visible project update published."});
  }catch(e){next(e);}});

  app.patch("/api/admin/projects/:id",requireAdmin,async(req,res,next)=>{try{
    const p=z.object({status:z.enum(["planning","in_progress","review","completed","on_hold"]),progress:z.number().int().min(0).max(100),nextMilestone:z.string().max(200).optional().default("")}).safeParse(req.body),id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<1||!p.success)return res.status(400).json({message:"Check project status, progress and milestone."});
    const now=new Date().toISOString();
    const r=await pool.query("UPDATE customer_projects SET status=$1,progress=$2,next_milestone=$3,updated_at=$4 WHERE id=$5 RETURNING id",[p.data.status,p.data.progress,p.data.nextMilestone,now,id]);
    if(!r.rowCount)return res.status(404).json({message:"Project not found."});
    res.json({message:"Project progress updated and visible to the customer."});
  }catch(e){next(e);}});

  app.get("/api/admin/projects",requireAdmin,async(_req,res,next)=>{try{
    const r=await pool.query("SELECT p.id,p.customer_id AS \"customerId\",c.name AS \"customerName\",c.organisation,p.name,p.description,p.status,p.progress,p.next_milestone AS \"nextMilestone\",p.updated_at AS \"updatedAt\" FROM customer_projects p JOIN customers c ON c.id=p.customer_id ORDER BY p.updated_at DESC");
    res.json({projects:r.rows});
  }catch(e){next(e);}});

  app.post("/api/admin/projects/:id/milestones",requireAdmin,async(req,res,next)=>{try{
    const p=z.object({title:z.string().trim().min(2).max(160),description:z.string().trim().max(2000).optional().default(""),dueDate:z.string().max(30).optional().default("")}).safeParse(req.body),id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<1||!p.success)return res.status(400).json({message:"Check the milestone details."});
    const now=new Date().toISOString(),r=await pool.query("INSERT INTO customer_project_milestones(project_id,title,description,due_date,created_at,updated_at) SELECT id,$2,$3,NULLIF($4,''),$5,$5 FROM customer_projects WHERE id=$1 RETURNING id",[id,p.data.title,p.data.description,p.data.dueDate,now]);
    if(!r.rowCount)return res.status(404).json({message:"Project not found."});
    await pool.query("UPDATE customer_projects SET updated_at=$1 WHERE id=$2",[now,id]);
    res.status(201).json({id:Number(r.rows[0].id),message:"Milestone added to the customer project."});
  }catch(e){next(e);}});

  app.patch("/api/admin/milestones/:id",requireAdmin,async(req,res,next)=>{try{
    const p=z.object({status:z.enum(["pending","in_progress","completed","blocked"]),dueDate:z.string().max(30).optional().default("")}).safeParse(req.body),id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<1||!p.success)return res.status(400).json({message:"Check the milestone status and due date."});
    const now=new Date().toISOString(),r=await pool.query("UPDATE customer_project_milestones SET status=$1,due_date=NULLIF($2,''),updated_at=$3 WHERE id=$4 RETURNING project_id AS \"projectId\"",[p.data.status,p.data.dueDate,now,id]);
    if(!r.rowCount)return res.status(404).json({message:"Milestone not found."});
    await pool.query("UPDATE customer_projects SET updated_at=$1 WHERE id=$2",[now,r.rows[0].projectId]);
    res.json({message:"Milestone updated."});
  }catch(e){next(e);}});

  app.get("/api/admin/milestones",requireAdmin,async(_req,res,next)=>{try{
    const r=await pool.query("SELECT m.id,m.project_id AS \"projectId\",p.name AS \"projectName\",m.title,m.description,m.due_date AS \"dueDate\",m.status,m.updated_at AS \"updatedAt\" FROM customer_project_milestones m JOIN customer_projects p ON p.id=m.project_id ORDER BY m.due_date NULLS LAST,m.id");
    res.json({milestones:r.rows});
  }catch(e){next(e);}});

  app.get("/api/admin/tickets",requireAdmin,async(_req,res,next)=>{try{
    const r=await pool.query("SELECT t.id,t.customer_id AS \"customerId\",c.name AS \"customerName\",c.organisation,t.subject,t.message,t.status,t.created_at AS \"createdAt\",t.updated_at AS \"updatedAt\" FROM customer_tickets t JOIN customers c ON c.id=t.customer_id ORDER BY t.updated_at DESC");
    const messages=await pool.query("SELECT m.id,m.ticket_id AS \"ticketId\",m.author_type AS \"authorType\",m.author_name AS \"authorName\",m.message,m.created_at AS \"createdAt\" FROM customer_ticket_messages m JOIN customer_tickets t ON t.id=m.ticket_id ORDER BY m.created_at");
    res.json({tickets:r.rows,messages:messages.rows});
  }catch(e){next(e);}});

  app.patch("/api/admin/tickets/:id",requireAdmin,async(req,res,next)=>{try{
    const p=z.object({status:z.enum(["open","in_progress","resolved"]),message:z.string().trim().max(4000).optional().default("")}).safeParse(req.body),id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<1||!p.success)return res.status(400).json({message:"Check the ticket status and response."});
    const now=new Date().toISOString(),updated=await transaction(pool,async(client)=>{
      const r=await client.query("UPDATE customer_tickets SET status=$1,updated_at=$2 WHERE id=$3 RETURNING id",[p.data.status,now,id]);
      if(!r.rowCount)return false;
      if(p.data.message)await client.query("INSERT INTO customer_ticket_messages(ticket_id,author_type,author_name,message,created_at) VALUES($1,'staff','Boston Picks',$2,$3)",[id,p.data.message,now]);
      return true;
    });
    if(!updated)return res.status(404).json({message:"Support ticket not found."});
    res.json({message:p.data.message?"Ticket status updated and response sent.":"Ticket status updated."});
  }catch(e){next(e);}});

  app.get("/api/staff/projects",requireStaff,requireStaffAnyPermission(["projects.read","projects.manage","projects.assign","client.projects.read","milestones.manage"]),async(_req,res,next)=>{try{
    const r=await pool.query("SELECT p.id,p.customer_id AS \"customerId\",c.name AS \"customerName\",c.organisation,p.name,p.description,p.status,p.progress,p.next_milestone AS \"nextMilestone\",p.updated_at AS \"updatedAt\" FROM customer_projects p JOIN customers c ON c.id=p.customer_id ORDER BY p.updated_at DESC");
    res.json({projects:r.rows});
  }catch(e){next(e);}});

  app.get("/api/staff/milestones",requireStaff,requireStaffAnyPermission(["projects.read","projects.manage","projects.assign","client.projects.read","milestones.manage"]),async(_req,res,next)=>{try{
    const r=await pool.query("SELECT m.id,m.project_id AS \"projectId\",p.name AS \"projectName\",m.title,m.description,m.due_date AS \"dueDate\",m.status,m.updated_at AS \"updatedAt\" FROM customer_project_milestones m JOIN customer_projects p ON p.id=m.project_id ORDER BY m.due_date NULLS LAST,m.id");
    res.json({milestones:r.rows});
  }catch(e){next(e);}});

  app.patch("/api/staff/projects/:id",requireStaff,requireStaffAnyPermission(["projects.manage","projects.assign","milestones.manage"]),async(req,res,next)=>{try{
    const p=z.object({status:z.enum(["planning","in_progress","review","completed","on_hold"]),progress:z.number().int().min(0).max(100),nextMilestone:z.string().max(200).optional().default("")}).safeParse(req.body),id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<1||!p.success)return res.status(400).json({message:"Check project status, progress and milestone."});
    const r=await pool.query("UPDATE customer_projects SET status=$1,progress=$2,next_milestone=$3,updated_at=$4 WHERE id=$5 RETURNING id",[p.data.status,p.data.progress,p.data.nextMilestone,new Date().toISOString(),id]);
    if(!r.rowCount)return res.status(404).json({message:"Project not found."});
    res.json({message:"Project progress updated."});
  }catch(e){next(e);}});

  app.post("/api/staff/projects/:id/updates",requireStaff,requireStaffAnyPermission(["projects.manage","projects.assign","milestones.manage"]),async(req,res,next)=>{try{
    const p=z.object({message:z.string().trim().min(5).max(2000)}).safeParse(req.body),id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<1||!p.success)return res.status(400).json({message:"Enter a valid project update."});
    const now=new Date().toISOString(),r=await pool.query("INSERT INTO customer_project_updates(project_id,message,created_at) SELECT id,$2,$3 FROM customer_projects WHERE id=$1 RETURNING id",[id,p.data.message,now]);
    if(!r.rowCount)return res.status(404).json({message:"Project not found."});
    await pool.query("UPDATE customer_projects SET updated_at=$1 WHERE id=$2",[now,id]);
    res.status(201).json({message:"Customer-visible project update published."});
  }catch(e){next(e);}});

  app.post("/api/staff/projects/:id/milestones",requireStaff,requireStaffAnyPermission(["milestones.manage","projects.manage"]),async(req,res,next)=>{try{
    const p=z.object({title:z.string().trim().min(2).max(160),description:z.string().trim().max(2000).optional().default(""),dueDate:z.string().max(30).optional().default("")}).safeParse(req.body),id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<1||!p.success)return res.status(400).json({message:"Check the milestone details."});
    const now=new Date().toISOString(),r=await pool.query("INSERT INTO customer_project_milestones(project_id,title,description,due_date,created_at,updated_at) SELECT id,$2,$3,NULLIF($4,''),$5,$5 FROM customer_projects WHERE id=$1 RETURNING id",[id,p.data.title,p.data.description,p.data.dueDate,now]);
    if(!r.rowCount)return res.status(404).json({message:"Project not found."});
    await pool.query("UPDATE customer_projects SET updated_at=$1 WHERE id=$2",[now,id]);
    res.status(201).json({id:Number(r.rows[0].id),message:"Milestone added."});
  }catch(e){next(e);}});

  app.patch("/api/staff/milestones/:id",requireStaff,requireStaffAnyPermission(["milestones.manage","projects.manage"]),async(req,res,next)=>{try{
    const p=z.object({status:z.enum(["pending","in_progress","completed","blocked"]),dueDate:z.string().max(30).optional().default("")}).safeParse(req.body),id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<1||!p.success)return res.status(400).json({message:"Check the milestone status and due date."});
    const now=new Date().toISOString(),r=await pool.query("UPDATE customer_project_milestones SET status=$1,due_date=NULLIF($2,''),updated_at=$3 WHERE id=$4 RETURNING project_id AS \"projectId\"",[p.data.status,p.data.dueDate,now,id]);
    if(!r.rowCount)return res.status(404).json({message:"Milestone not found."});
    await pool.query("UPDATE customer_projects SET updated_at=$1 WHERE id=$2",[now,r.rows[0].projectId]);
    res.json({message:"Milestone updated."});
  }catch(e){next(e);}});

  app.get("/api/staff/tickets",requireStaff,requireStaffAnyPermission(["tickets.manage","support.manage"]),async(_req,res,next)=>{try{
    const r=await pool.query("SELECT t.id,t.customer_id AS \"customerId\",c.name AS \"customerName\",c.organisation,t.subject,t.message,t.status,t.created_at AS \"createdAt\",t.updated_at AS \"updatedAt\" FROM customer_tickets t JOIN customers c ON c.id=t.customer_id ORDER BY t.updated_at DESC");
    const messages=await pool.query("SELECT m.id,m.ticket_id AS \"ticketId\",m.author_type AS \"authorType\",m.author_name AS \"authorName\",m.message,m.created_at AS \"createdAt\" FROM customer_ticket_messages m JOIN customer_tickets t ON t.id=m.ticket_id ORDER BY m.created_at");
    res.json({tickets:r.rows,messages:messages.rows});
  }catch(e){next(e);}});

  app.patch("/api/staff/tickets/:id",requireStaff,requireStaffAnyPermission(["tickets.manage","support.manage"]),async(req,res,next)=>{try{
    const p=z.object({status:z.enum(["open","in_progress","resolved"]),message:z.string().trim().max(4000).optional().default("")}).safeParse(req.body),id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<1||!p.success)return res.status(400).json({message:"Check the ticket status and response."});
    const now=new Date().toISOString(),updated=await transaction(pool,async(client)=>{
      const r=await client.query("UPDATE customer_tickets SET status=$1,updated_at=$2 WHERE id=$3 RETURNING id",[p.data.status,now,id]);
      if(!r.rowCount)return false;
      if(p.data.message)await client.query("INSERT INTO customer_ticket_messages(ticket_id,author_type,author_name,message,created_at) VALUES($1,'staff',$2,$3,$4)",[id,req.staff.name,p.data.message,now]);
      return true;
    });
    if(!updated)return res.status(404).json({message:"Support ticket not found."});
    res.json({message:p.data.message?"Ticket status updated and response sent.":"Ticket status updated."});
  }catch(e){next(e);}});

  app.post("/api/client/auth/password",requireClient,async(req,res,next)=>{try{
    const p=z.object({currentPassword:z.string().min(1).max(200),newPassword:z.string().min(14).max(200)}).safeParse(req.body);
    if(!p.success)return res.status(400).json({message:"Enter your current password and a new password of at least 14 characters."});
    const account=await pool.query("SELECT password_hash AS \"passwordHash\",password_salt AS \"passwordSalt\" FROM customer_accounts WHERE customer_id=$1",[req.customer.id]);
    const stored=account.rows[0];
    if(!stored)return res.status(400).json({message:"Customer account is not activated."});
    const supplied=Buffer.from(digest(p.data.currentPassword,stored.passwordSalt),"hex"),expected=Buffer.from(stored.passwordHash,"hex");
    if(supplied.length!==expected.length||!crypto.timingSafeEqual(supplied,expected))return res.status(401).json({message:"Current password is incorrect."});
    const salt=crypto.randomBytes(16).toString("hex"),now=new Date().toISOString(),token=readCookie(req,cookieName);
    await pool.query("UPDATE customer_accounts SET password_hash=$1,password_salt=$2,updated_at=$3 WHERE customer_id=$4",[digest(p.data.newPassword,salt),salt,now,req.customer.id]);
    await pool.query("DELETE FROM customer_sessions WHERE customer_id=$1 AND token_hash<>$2",[req.customer.id,hash(token)]);
    res.json({message:"Password updated. Other active sessions have been signed out."});
  }catch(e){next(e);}});

  app.get("/api/admin/tasks",requireAdmin,async(_req,res,next)=>{try{
    const r=await pool.query("SELECT t.id,t.staff_id AS \"staffId\",m.name AS \"staffName\",t.title,t.description,t.status,t.due_date AS \"dueDate\",t.created_at AS \"createdAt\" FROM staff_tasks t JOIN staff_members m ON m.id=t.staff_id ORDER BY t.created_at DESC");
    res.json({tasks:r.rows});
  }catch(e){next(e);}});
  app.post("/api/admin/tasks",requireAdmin,async(req,res,next)=>{try{
    const p=z.object({staffId:z.number().int().positive(),title:z.string().trim().min(3).max(160),description:z.string().max(2000).optional().default(""),dueDate:z.string().max(30).optional().default("")}).safeParse(req.body);
    if(!p.success)return res.status(400).json({message:"Check the task details."});
    const now=new Date().toISOString();const r=await pool.query("INSERT INTO staff_tasks(staff_id,title,description,due_date,created_at,updated_at) SELECT id,$2,$3,NULLIF($4,''),$5,$5 FROM staff_members WHERE id=$1 AND status='active' RETURNING id",[p.data.staffId,p.data.title,p.data.description,p.data.dueDate,now]);
    if(!r.rowCount)return res.status(404).json({message:"Active staff member not found."});res.status(201).json({id:Number(r.rows[0].id),message:"Task assigned to staff member."});
  }catch(e){next(e);}});
  app.get("/api/staff/tasks",requireStaff,async(req,res,next)=>{try{
    const r=await pool.query("SELECT id,title,description,status,due_date AS \"dueDate\",created_at AS \"createdAt\" FROM staff_tasks WHERE staff_id=$1 ORDER BY CASE status WHEN 'todo' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END,created_at DESC",[req.staff.id]);
    res.json({staff:req.staff,tasks:r.rows});
  }catch(e){next(e);}});
  app.patch("/api/staff/tasks/:id",requireStaff,async(req,res,next)=>{try{
    const p=z.object({status:z.enum(["todo","in_progress","done"])}).safeParse(req.body),id=Number(req.params.id);
    if(!Number.isSafeInteger(id)||id<1||!p.success)return res.status(400).json({message:"Choose a valid task status."});
    const r=await pool.query("UPDATE staff_tasks SET status=$1,updated_at=$2 WHERE id=$3 AND staff_id=$4 RETURNING id",[p.data.status,new Date().toISOString(),id,req.staff.id]);
    if(!r.rowCount)return res.status(404).json({message:"Task not found in your workspace."});res.json({message:"Task status updated."});
  }catch(e){next(e);}});

}
module.exports={initializeCustomerTables,registerCustomerRoutes};
