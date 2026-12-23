require("dotenv").config();
const crypto = require("node:crypto");
const { pool, initializeDatabase } = require("./db.cjs");
const { initializeCustomerTables } = require("./customer.cjs");

const isProd = process.env.NODE_ENV === "production";
const demoExplicitlyEnabled = process.env.ENABLE_DEMO_ACCOUNT === "true";

if (isProd && !demoExplicitlyEnabled) {
  console.error("Refusing to seed demo customer in production. Set ENABLE_DEMO_ACCOUNT=true only for an intentional demo environment.");
  process.exit(1);
}

const DEMO_EMAIL = (process.env.DEMO_CUSTOMER_EMAIL || "demo.customer@bostonpicks.test").trim().toLowerCase();
const DEMO_PASSWORD = process.env.DEMO_CUSTOMER_PASSWORD || "DemoBoston@2027!";
const DEMO_NAME = "Alex Morgan";
const DEMO_ORG = "Demo Business Solutions";
const RESET = process.argv.includes("--reset");

if (DEMO_PASSWORD.length < 14) {
  console.error("DEMO_CUSTOMER_PASSWORD must be at least 14 characters.");
  process.exit(1);
}

const hashPassword = (password, salt) =>
  crypto.scryptSync(password, salt, 64).toString("hex");

function daysFromNow(days) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function hoursAgo(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

const SAMPLE_PROJECTS = [
  {
    name: "Business Website Development",
    description: "Service: Web & Software Development — Design and development of a responsive business website with service pages, enquiry workflows and performance optimisation.",
    status: "in_progress",
    progress: 65,
    nextMilestone: "Content migration & QA review",
    updatedAt: hoursAgo(6),
    milestones: [
      { title: "Discovery & sitemap approval", description: "Confirmed navigation, user journeys and page hierarchy.", dueDate: daysFromNow(-28), status: "completed" },
      { title: "UI design system & wireframes", description: "Desktop and mobile layouts signed off using brand tokens.", dueDate: daysFromNow(-14), status: "completed" },
      { title: "Frontend & API integration", description: "Responsive React build connected to shared enquiry API.", dueDate: daysFromNow(5), status: "in_progress" },
      { title: "Content migration & QA review", description: "Cross-browser testing, accessibility audit and final copy check.", dueDate: daysFromNow(14), status: "pending" },
    ],
    updates: [
      { message: "Responsive homepage, services catalogue and enquiry form are live on the staging preview for review.", createdAt: hoursAgo(6) },
      { message: "Completed API integration for the public contact form with validation and lead capture.", createdAt: hoursAgo(72) },
    ],
  },
  {
    name: "Digital Marketing Campaign",
    description: "Service: Digital Marketing & Growth — SEO, social media strategy and online brand promotion structured around qualified enquiry goals.",
    status: "in_progress",
    progress: 40,
    nextMilestone: "Q1 paid search launch",
    updatedAt: hoursAgo(18),
    milestones: [
      { title: "Technical SEO & keyword audit", description: "Reviewed crawl health, metadata and target search terms.", dueDate: daysFromNow(-18), status: "completed" },
      { title: "Content calendar & social playbook", description: "Prepared 8-week editorial plan and creative briefs.", dueDate: daysFromNow(3), status: "in_progress" },
      { title: "Q1 paid search launch", description: "Campaign structure, ad copy and conversion tracking setup.", dueDate: daysFromNow(12), status: "pending" },
    ],
    updates: [
      { message: "Keyword research pack delivered. On-page SEO updates are queued alongside the website build.", createdAt: hoursAgo(18) },
      { message: "Baseline analytics and conversion tracking checklist shared with your team.", createdAt: hoursAgo(120) },
    ],
  },
  {
    name: "Brand Identity Design",
    description: "Service: Creative & Design — Logo, brand identity, promotional graphics and marketing creatives aligned across digital and print channels.",
    status: "completed",
    progress: 100,
    nextMilestone: "Delivered — final brand kit archived",
    updatedAt: hoursAgo(96),
    milestones: [
      { title: "Brand concept exploration", description: "Presented three visual directions and colour palettes.", dueDate: daysFromNow(-42), status: "completed" },
      { title: "Final logo suite & typography", description: "Delivered SVG, PNG and monochrome logo lockups.", dueDate: daysFromNow(-24), status: "completed" },
      { title: "Marketing & social creative pack", description: "Posters, banners and presentation template delivered.", dueDate: daysFromNow(-10), status: "completed" },
    ],
    updates: [
      { message: "All final brand assets, guidelines and social media templates have been delivered and signed off.", createdAt: hoursAgo(96) },
    ],
  },
  {
    name: "AI Customer Support Automation",
    description: "Service: AI & Automation — Intelligent customer support workflow and business automation scoped around ticket triage and FAQ assistance.",
    status: "planning",
    progress: 10,
    nextMilestone: "Workflow discovery workshop",
    updatedAt: hoursAgo(30),
    milestones: [
      { title: "Workflow discovery workshop", description: "Map top enquiry categories, escalation rules and human oversight.", dueDate: daysFromNow(7), status: "in_progress" },
      { title: "Knowledge base & prompt design", description: "Curate approved response policies and sample conversations.", dueDate: daysFromNow(21), status: "pending" },
      { title: "Pilot evaluation & launch readiness", description: "Test accuracy, privacy controls and handoff to support agents.", dueDate: daysFromNow(35), status: "pending" },
    ],
    updates: [
      { message: "Initial intake checklist created ahead of next week's discovery workshop.", createdAt: hoursAgo(30) },
    ],
  },
];

const SAMPLE_TICKETS = [
  {
    subject: "Homepage hero copy update request",
    message: "Hi team, can we tweak the subheading on the Business Website Development staging preview to highlight our B2B service turnaround?",
    status: "resolved",
    createdAt: hoursAgo(80),
    updatedAt: hoursAgo(40),
    thread: [
      { authorType: "customer", authorName: DEMO_NAME, message: "Hi team, can we tweak the subheading on the Business Website Development staging preview to highlight our B2B service turnaround?", createdAt: hoursAgo(80) },
      { authorType: "staff", authorName: "Boston Picks", message: "Updated the staging preview with the revised subheading. Let us know if you would like any further wording adjustments before QA.", createdAt: hoursAgo(52) },
      { authorType: "customer", authorName: DEMO_NAME, message: "Looks great — thanks for turning that around quickly!", createdAt: hoursAgo(40) },
    ],
  },
  {
    subject: "Discovery call agenda for AI automation",
    message: "Could you share the pre-read checklist before our AI Customer Support Automation workshop next week?",
    status: "in_progress",
    createdAt: hoursAgo(20),
    updatedAt: hoursAgo(8),
    thread: [
      { authorType: "customer", authorName: DEMO_NAME, message: "Could you share the pre-read checklist before our AI Customer Support Automation workshop next week?", createdAt: hoursAgo(20) },
      { authorType: "staff", authorName: "Boston Picks", message: "Absolutely! Please bring examples of your top 15 recurring support questions and your preferred escalation rules for urgent tickets. We are preparing the full agenda now.", createdAt: hoursAgo(8) },
    ],
  },
];

async function run() {
  await initializeDatabase();
  await initializeCustomerTables(pool);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const now = new Date().toISOString();

    const existingRes = await client.query(
      "SELECT id FROM customers WHERE LOWER(email) = LOWER($1)",
      [DEMO_EMAIL],
    );

    let customerId;
    if (existingRes.rows[0]) {
      customerId = Number(existingRes.rows[0].id);
      await client.query(
        "UPDATE customers SET name=$1, organisation=$2, status='active', updated_at=$3 WHERE id=$4",
        [DEMO_NAME, DEMO_ORG, now, customerId],
      );
      console.log(`Reusing existing demo customer id=${customerId} (${DEMO_EMAIL}).`);
    } else {
      const inserted = await client.query(
        "INSERT INTO customers (name, organisation, email, status, created_at, updated_at) VALUES ($1,$2,$3,'active',$4,$4) RETURNING id",
        [DEMO_NAME, DEMO_ORG, DEMO_EMAIL, now],
      );
      customerId = Number(inserted.rows[0].id);
      console.log(`Created demo customer id=${customerId} (${DEMO_EMAIL}).`);
    }

    // Always ensure demo account credentials are properly hashed with scrypt + random salt
    const salt = crypto.randomBytes(16).toString("hex");
    const passwordHash = hashPassword(DEMO_PASSWORD, salt);
    await client.query(`
      INSERT INTO customer_accounts
        (customer_id, password_hash, password_salt, invite_token_hash, invite_expires_at, activated_at, created_at, updated_at)
      VALUES ($1, $2, $3, NULL, NULL, $4, $4, $4)
      ON CONFLICT (customer_id) DO UPDATE SET
        password_hash = EXCLUDED.password_hash,
        password_salt = EXCLUDED.password_salt,
        invite_token_hash = NULL,
        invite_expires_at = NULL,
        activated_at = COALESCE(customer_accounts.activated_at, EXCLUDED.activated_at),
        updated_at = EXCLUDED.updated_at
    `, [customerId, passwordHash, salt, now]);

    const projectCountRes = await client.query(
      "SELECT COUNT(*)::int AS count FROM customer_projects WHERE customer_id=$1",
      [customerId],
    );
    const hasProjects = projectCountRes.rows[0].count > 0;

    if (RESET) {
      await client.query("DELETE FROM customer_projects WHERE customer_id=$1", [customerId]);
      await client.query("DELETE FROM customer_tickets WHERE customer_id=$1", [customerId]);
      await client.query("DELETE FROM customer_sessions WHERE customer_id=$1", [customerId]);
      console.log("Reset existing demo projects, tickets and sessions.");
    }

    if (RESET || !hasProjects) {
      for (const proj of SAMPLE_PROJECTS) {
        const pRes = await client.query(`
          INSERT INTO customer_projects
            (customer_id, name, description, status, progress, next_milestone, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $7)
          RETURNING id
        `, [customerId, proj.name, proj.description, proj.status, proj.progress, proj.nextMilestone, proj.updatedAt]);
        const projectId = Number(pRes.rows[0].id);

        for (const ms of proj.milestones) {
          await client.query(`
            INSERT INTO customer_project_milestones
              (project_id, title, description, due_date, status, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, $6)
          `, [projectId, ms.title, ms.description, ms.dueDate, ms.status, proj.updatedAt]);
        }

        for (const upd of proj.updates) {
          await client.query(`
            INSERT INTO customer_project_updates (project_id, message, created_at)
            VALUES ($1, $2, $3)
          `, [projectId, upd.message, upd.createdAt]);
        }
      }

      for (const tkt of SAMPLE_TICKETS) {
        const tRes = await client.query(`
          INSERT INTO customer_tickets (customer_id, subject, message, status, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6)
          RETURNING id
        `, [customerId, tkt.subject, tkt.message, tkt.status, tkt.createdAt, tkt.updatedAt]);
        const ticketId = Number(tRes.rows[0].id);

        for (const msg of tkt.thread) {
          await client.query(`
            INSERT INTO customer_ticket_messages (ticket_id, author_type, author_name, message, created_at)
            VALUES ($1, $2, $3, $4, $5)
          `, [ticketId, msg.authorType, msg.authorName, msg.message, msg.createdAt]);
        }
      }
      console.log(`Seeded ${SAMPLE_PROJECTS.length} sample projects, milestones, updates and ${SAMPLE_TICKETS.length} support tickets.`);
    } else {
      console.log(`Demo customer already has ${projectCountRes.rows[0].count} project(s). Pass --reset to recreate sample records.`);
    }

    await client.query("COMMIT");
    console.log("Demo customer seed complete.");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch((error) => {
  console.error("Demo seed failed:", error);
  process.exit(1);
});
