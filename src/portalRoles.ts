export type PortalAudience = "staff" | "client";

export type Department = {
  id: string;
  name: string;
  purpose: string;
  roles: { id: string; title: string; level: "lead" | "specialist" | "associate"; permissions: string[] }[];
};

export const staffDepartments: Department[] = [
  {
    id: "leadership",
    name: "Leadership & Operations",
    purpose: "Company-wide planning, delivery oversight, people and business operations.",
    roles: [
      { id: "super_admin", title: "Super Administrator", level: "lead", permissions: ["*"] },
      { id: "admin", title: "Administrator", level: "lead", permissions: ["leads", "clients", "projects", "tasks", "staff", "roles", "finance", "content", "reports", "settings"] },
      { id: "department_head", title: "Department Head", level: "lead", permissions: ["leads.assign", "projects.manage", "tasks.assign", "staff.read", "reports.read"] },
      { id: "team_lead", title: "Team Lead", level: "lead", permissions: ["projects.manage", "tasks.manage", "milestones.manage", "documents.manage"] },
      { id: "employee", title: "Employee", level: "associate", permissions: ["projects.read", "tasks.own", "documents.read"] },
      { id: "hr", title: "HR", level: "specialist", permissions: ["staff.manage", "tasks.assign", "reports.read"] },
      { id: "finance", title: "Finance", level: "specialist", permissions: ["finance.overview", "invoices.manage", "expenses.manage", "reports.read"] },
      { id: "director", title: "Director / Business Head", level: "lead", permissions: ["company.overview", "departments.overview", "reports.read", "approvals.manage"] },
      { id: "operations_manager", title: "Operations Manager", level: "lead", permissions: ["projects.read", "projects.assign", "staff.read", "workflows.manage", "reports.read"] },
      { id: "project_manager", title: "Project Manager", level: "lead", permissions: ["projects.read", "projects.manage", "tasks.assign", "clients.read", "milestones.manage"] },
      { id: "hr_manager", title: "HR Manager", level: "lead", permissions: ["staff.read", "staff.manage", "attendance.manage", "leave.manage", "hiring.manage"] },
      { id: "hr_executive", title: "HR Executive", level: "associate", permissions: ["staff.read", "attendance.manage", "leave.review", "hiring.coordinate"] },
    ],
  },
  {
    id: "web_software",
    name: "Web & Software Development",
    purpose: "Discovery, UX, engineering, quality assurance and release management.",
    roles: [
      { id: "tech_lead", title: "Technical Lead / Solution Architect", level: "lead", permissions: ["projects.read", "architecture.manage", "code.review", "tasks.assign"] },
      { id: "business_analyst", title: "Business Analyst", level: "specialist", permissions: ["requirements.manage", "documentation.manage", "clients.coordinate"] },
      { id: "ui_ux_designer", title: "UI/UX Designer", level: "specialist", permissions: ["design.manage", "prototypes.manage", "assets.manage"] },
      { id: "frontend_developer", title: "Frontend Developer", level: "specialist", permissions: ["frontend.tasks", "code.read", "code.submit", "build.preview"] },
      { id: "backend_developer", title: "Backend Developer", level: "specialist", permissions: ["backend.tasks", "api.manage", "database.dev"] },
      { id: "full_stack_developer", title: "Full-Stack Developer", level: "specialist", permissions: ["frontend.tasks", "backend.tasks", "code.submit"] },
      { id: "mobile_developer", title: "Mobile App Developer", level: "specialist", permissions: ["mobile.tasks", "code.submit"] },
      { id: "qa_engineer", title: "QA / Software Tester", level: "specialist", permissions: ["testcases.manage", "bugs.manage", "releases.verify"] },
      { id: "devops_engineer", title: "DevOps / Deployment Engineer", level: "specialist", permissions: ["ci.manage", "deploy.staging", "monitoring.read"] },
      { id: "support_engineer", title: "Application Support Engineer", level: "associate", permissions: ["tickets.manage", "monitoring.read", "incidents.coordinate"] },
    ],
  },
  {
    id: "digital_marketing",
    name: "Digital Marketing & Growth",
    purpose: "Strategy, acquisition, search visibility, social channels, paid media and measurement.",
    roles: [
      { id: "marketing_director", title: "Digital Marketing Director", level: "lead", permissions: ["marketing.overview", "campaigns.approve", "budgets.approve", "reports.read"] },
      { id: "marketing_manager", title: "Digital Marketing Manager", level: "lead", permissions: ["campaigns.manage", "tasks.assign", "channels.manage", "reports.read"] },
      { id: "marketing_strategist", title: "Marketing Strategist", level: "specialist", permissions: ["strategy.manage", "audiences.manage", "campaigns.plan"] },
      { id: "seo_specialist", title: "SEO Specialist", level: "specialist", permissions: ["seo.audit", "keywords.manage", "content.optimize", "search_console.read"] },
      { id: "sem_specialist", title: "SEM / PPC Specialist", level: "specialist", permissions: ["ads.manage", "keywords.manage", "budgets.read", "campaigns.optimize"] },
      { id: "social_media_manager", title: "Social Media Manager", level: "specialist", permissions: ["social.calendar.manage", "publishing.manage", "community.manage"] },
      { id: "content_writer", title: "Content Writer / Copywriter", level: "specialist", permissions: ["content.create", "content.edit", "content.submit"] },
      { id: "email_marketer", title: "Email & Marketing Automation Specialist", level: "specialist", permissions: ["email.campaigns", "automation.manage", "segments.manage"] },
      { id: "marketing_analyst", title: "Digital Marketing Analyst", level: "specialist", permissions: ["analytics.read", "dashboards.manage", "reports.create"] },
      { id: "cro_specialist", title: "CRO / Conversion Specialist", level: "specialist", permissions: ["experiments.manage", "funnels.analyze", "recommendations.create"] },
    ],
  },
  {
    id: "creative",
    name: "Creative, Design & Production",
    purpose: "Brand identity, visual design, video, motion and production.",
    roles: [
      { id: "creative_director", title: "Creative Director", level: "lead", permissions: ["creative.overview", "creative.approve", "brand.manage"] },
      { id: "graphic_designer", title: "Graphic Designer", level: "specialist", permissions: ["design.assets", "brand.assets.read"] },
      { id: "video_editor", title: "Video Editor", level: "specialist", permissions: ["video.edit", "media.manage", "render.submit"] },
      { id: "motion_designer", title: "Motion Graphics Designer", level: "specialist", permissions: ["motion.design", "render.submit"] },
      { id: "photographer", title: "Photographer / Videographer", level: "associate", permissions: ["media.upload", "production.tasks"] },
      { id: "content_producer", title: "Content Producer", level: "specialist", permissions: ["production.plan", "scripts.manage", "media.coordinate"] },
    ],
  },
  {
    id: "ai_data",
    name: "AI, Automation & Data",
    purpose: "AI solutions, integrations, data pipelines, analytics engineering and responsible deployment.",
    roles: [
      { id: "ai_lead", title: "AI & Data Lead", level: "lead", permissions: ["ai.projects.manage", "models.approve", "data.governance"] },
      { id: "ai_engineer", title: "AI / ML Engineer", level: "specialist", permissions: ["models.develop", "evaluations.run", "ai.tasks"] },
      { id: "automation_developer", title: "Automation Developer", level: "specialist", permissions: ["workflows.develop", "integrations.manage"] },
      { id: "data_analyst", title: "Data Analyst", level: "specialist", permissions: ["data.read", "dashboards.create", "reports.create"] },
      { id: "data_engineer", title: "Data Engineer", level: "specialist", permissions: ["pipelines.manage", "data.platform.dev"] },
    ],
  },
  {
    id: "sales_accounts",
    name: "Sales, Accounts & Customer Success",
    purpose: "Lead qualification, proposals, account relationships and customer support.",
    roles: [
      { id: "sales_manager", title: "Sales Manager", level: "lead", permissions: ["leads.read", "leads.assign", "proposals.approve", "sales.reports"] },
      { id: "business_development", title: "Business Development Executive", level: "specialist", permissions: ["leads.manage", "prospects.manage", "meetings.schedule"] },
      { id: "account_manager", title: "Account Manager", level: "specialist", permissions: ["accounts.manage", "clients.coordinate", "renewals.manage"] },
      { id: "customer_success", title: "Customer Success Executive", level: "associate", permissions: ["client.projects.read", "support.manage", "feedback.collect"] },
      { id: "support_agent", title: "Customer Support Agent", level: "associate", permissions: ["tickets.manage", "client.profile.limited"] },
    ],
  },
  {
    id: "finance_admin",
    name: "Finance & Administration",
    purpose: "Billing, procurement, expense controls and administrative records.",
    roles: [
      { id: "finance_manager", title: "Finance Manager", level: "lead", permissions: ["finance.overview", "invoices.manage", "expenses.approve", "finance.reports"] },
      { id: "accountant", title: "Accountant", level: "specialist", permissions: ["invoices.create", "payments.record", "expenses.process"] },
      { id: "admin_executive", title: "Administrative Executive", level: "associate", permissions: ["office.admin", "vendor.records", "assets.records"] },
    ],
  },
];

export const clientRoles = [
  { id: "client_owner", title: "Client Account Owner", description: "Manages the organisation profile, invites client colleagues and views all projects for that organisation." },
  { id: "client_project_manager", title: "Client Project Manager", description: "Reviews milestones, approves deliverables and coordinates requirements for assigned projects." },
  { id: "client_contributor", title: "Client Team Member", description: "Shares briefs and files, comments on work and follows assigned project updates." },
  { id: "client_viewer", title: "Client Viewer", description: "Read-only access to approved project updates, files and reports." },
] as const;

export const portalModules = [
  "Overview & role-based dashboard",
  "Projects, milestones and task boards",
  "Department workspaces and assignments",
  "Client organisations and project collaboration",
  "Lead and enquiry CRM",
  "Creative review and approval",
  "SEO, social, paid campaign and analytics workspaces",
  "Software development, QA and deployment workflow",
  "AI and automation project workspace",
  "Timesheets, attendance and leave",
  "Invoices, expenses and reports",
  "Notifications, audit trail and account settings",
] as const;
