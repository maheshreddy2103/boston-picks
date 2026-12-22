
const { Pool } = require("pg");

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing. Set it in the existing shared PostgreSQL configuration in .env (copy .env.example) or in the Render environment.");
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL pool error:", error);
});

async function initializeDatabase() {
  const client = await pool.connect();

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS leads (
        id BIGSERIAL PRIMARY KEY,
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
        status TEXT NOT NULL DEFAULT 'new'
          CHECK (status IN ('new', 'contacted', 'qualified', 'closed')),
        notification_status TEXT NOT NULL DEFAULT 'not_configured'
          CHECK (notification_status IN ('not_configured', 'sent', 'failed')),
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS leads_created_at_idx
        ON leads(created_at DESC);

      CREATE TABLE IF NOT EXISTS admin_users (
        id BIGSERIAL PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        password_salt TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS admin_sessions (
        token_hash TEXT PRIMARY KEY,
        user_id BIGINT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS admin_sessions_expiry_idx
        ON admin_sessions(expires_at);

      CREATE TABLE IF NOT EXISTS staff_members (
        id BIGSERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        department_id TEXT NOT NULL,
        role_id TEXT NOT NULL,
        job_title TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active'
          CHECK (status IN ('active', 'inactive')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE UNIQUE INDEX IF NOT EXISTS staff_email_lower_idx
        ON staff_members(LOWER(email));

      CREATE INDEX IF NOT EXISTS staff_department_idx
        ON staff_members(department_id, status);

      CREATE TABLE IF NOT EXISTS staff_accounts (
        id BIGSERIAL PRIMARY KEY,
        staff_id BIGINT NOT NULL UNIQUE
          REFERENCES staff_members(id) ON DELETE CASCADE,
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
        staff_id BIGINT NOT NULL
          REFERENCES staff_members(id) ON DELETE CASCADE,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS staff_sessions_expiry_idx
        ON staff_sessions(expires_at);
    `);

    console.log("PostgreSQL database tables initialized.");
  } finally {
    client.release();
  }
}

module.exports = { pool, initializeDatabase };
