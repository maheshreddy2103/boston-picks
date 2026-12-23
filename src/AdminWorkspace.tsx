import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import {
  Activity,
  ArrowRight,
  Bell,
  Check,
  Download,
  FileText,
  LayoutDashboard,
  LogOut,
  Plus,
  Trash2,
} from "lucide-react";
import { staffDepartments } from "./portalRoles";
import {
  CustomerAdminPanel,
  ProjectOperationsPanel,
  StaffAccountPanel,
  TicketManagementPanel,
} from "./CustomerPortal";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
const APP_BASE = import.meta.env.BASE_URL;

export type WorkspaceUser = {
  accountType: "admin" | "staff";
  id: number;
  name: string;
  email: string;
  roleId: string;
  jobTitle: string;
  departmentId: string;
  permissions: string[];
};

type ModuleItem = { id: string; label: string };

async function wapi<T>(path: string, init?: RequestInit): Promise<T> {
  if (!API_BASE && !import.meta.env.DEV) {
    throw new Error("API base URL is not configured.");
  }
  const response = await fetch(API_BASE + path, {
    credentials: "include",
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers || {}),
    },
  });
  const ct = response.headers.get("content-type") || "";
  if (!ct.includes("application/json")) {
    throw new Error(`API returned non-JSON response (HTTP ${response.status}).`);
  }
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.message || "Request failed.");
  return payload as T;
}

const fmtMoney = (cents: number | string, currency = "USD") => {
  const value = Number(cents || 0) / 100;
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
};

function hasPerm(user: WorkspaceUser, needed: string | string[]) {
  if (user.permissions.includes("*")) return true;
  const list = Array.isArray(needed) ? needed : [needed];
  return list.some((p) => user.permissions.includes(p));
}

export function UnifiedAdminWorkspace({
  user,
  modules,
  onSignOut,
}: {
  user: WorkspaceUser;
  modules: ModuleItem[];
  onSignOut: () => void;
}) {
  const [active, setActive] = useState(modules[0]?.id || "overview");
  const isStaff = user.accountType === "staff";
  const currentLabel = modules.find((m) => m.id === active)?.label || "Dashboard";

  return (
    <main className="business-admin-shell">
      <aside className="business-sidebar">
        <a className="brand" href={APP_BASE} aria-label="Boston Picks Home">
          <img className="brand-mark" src={`${APP_BASE}boston-picks-mark-light.svg`} alt="" aria-hidden="true" />
          <span className="brand-word">Boston <span>Picks</span></span>
        </a>
        <span className="business-sidebar-label">ADMIN WORKSPACE</span>
        <div className="ws-user-chip">
          <strong>{user.name}</strong>
          <small>{user.jobTitle}</small>
        </div>
        <div className="ws-nav-list">
          {modules.map((m) => (
            <button key={m.id} type="button" className={active === m.id ? "active" : ""} onClick={() => setActive(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
        <button type="button" className="business-signout" onClick={onSignOut}>
          <LogOut size={15} /> Sign out
        </button>
      </aside>

      <section className="business-admin-main">
        <div className="business-admin-top">
          <div>
            <div className="eyebrow"><span /> Boston Picks · {user.roleId.replaceAll("_", " ")}</div>
            <h1>{currentLabel}</h1>
            <p>Protected unified workspace · shared PostgreSQL database</p>
          </div>
          <span className="business-live-label">Secure {user.accountType} session</span>
        </div>

        {active === "overview" && <OverviewModule user={user} />}
        {active === "leads" && <LeadsModule user={user} />}
        {active === "customers" && (
          <div className="ws-stack">
            {user.accountType === "admin" ? (
              <CustomerAdminPanel />
            ) : (
              <CustomerReadOnlyOrEditPanel user={user} />
            )}
            <CustomerHistoryPanel />
          </div>
        )}
        {active === "projects" && (
          <div className="ws-stack">
            <ProjectOperationsPanel audience={isStaff ? "staff" : "admin"} permissions={user.permissions} />
            {hasPerm(user, ["projects.assign", "projects.manage"]) && <ProjectAssignmentsPanel />}
          </div>
        )}
        {active === "tasks" && <TasksModule user={user} />}
        {active === "tickets" && <TicketManagementPanel audience={isStaff ? "staff" : "admin"} />}
        {active === "documents" && <DocumentsModule user={user} />}
        {active === "people" && <EmployeesModule user={user} />}
        {active === "roles" && <RolesModule />}
        {active === "catalog" && <CatalogModule />}
        {active === "finance" && <FinanceModule user={user} />}
        {active === "content" && <ContentModule />}
        {active === "analytics" && <AnalyticsModule />}
        {active === "settings" && <SettingsModule user={user} />}

        <div className="business-admin-footer">
          <span><LayoutDashboard size={15} /> Boston Picks Admin Workspace</span>
          <span>Permissions enforced server-side</span>
        </div>
      </section>
    </main>
  );
}

function OverviewModule({ user }: { user: WorkspaceUser }) {
  const [data, setData] = useState<{
    kpis: Record<string, number>;
    recentActivity: Array<{ id: number; actorName: string; action: string; entityType: string; details: string; createdAt: string }>;
    notifications: Array<{ id: number; title: string; message: string; isRead: boolean; createdAt: string }>;
  } | null>(null);
  const [error, setError] = useState("");

  async function load() {
    try {
      setData(await wapi("/api/workspace/overview"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load dashboard.");
    }
  }
  useEffect(() => { void load(); }, []);

  async function markRead(id: number) {
    try {
      await wapi(`/api/workspace/notifications/${id}/read`, { method: "PATCH" });
      await load();
    } catch { /* ignore */ }
  }

  if (error) return <p className="admin-error">{error}</p>;
  if (!data) return <div className="business-panel"><p>Loading workspace overview…</p></div>;
  const k = data.kpis;
  const cards: Array<[string, string | number]> = [
    ["Total enquiries", k.totalLeads ?? 0],
    ["Active customers", k.activeCustomers ?? 0],
    ["Active projects", k.activeProjects ?? 0],
    ["Completed projects", k.completedProjects ?? 0],
    ["Pending tasks", k.pendingTasks ?? 0],
    ["Revenue collected", fmtMoney(k.revenueCollectedCents ?? 0)],
    ["Outstanding invoices", fmtMoney(k.outstandingCents ?? 0)],
    ["New enquiries", k.newLeads ?? 0],
  ];

  return (
    <div className="ws-stack">
      <div className="business-kpi-grid">
        {cards.map(([label, val]) => (
          <article className="business-kpi" key={label}>
            <span>{label}</span>
            <strong>{val}</strong>
          </article>
        ))}
      </div>
      <div className="business-staff-layout">
        <section className="business-panel">
          <div className="business-panel-heading"><h2><Bell size={17} /> Notifications</h2><span>{data.notifications.filter((n) => !n.isRead).length} unread</span></div>
          {data.notifications.length ? data.notifications.map((n) => (
            <article className="business-activity" key={n.id}>
              <div><strong>{n.title}</strong><span>{n.message}</span><small>{new Date(n.createdAt).toLocaleString()}</small></div>
              {!n.isRead && <button type="button" className="button button-outline" onClick={() => void markRead(n.id)}>Mark read</button>}
            </article>
          )) : <p>No notifications yet.</p>}
        </section>
        <section className="business-panel">
          <div className="business-panel-heading"><h2><Activity size={17} /> Recent activity</h2><span>{hasPerm(user, "logs.read") ? "Audit trail" : "Restricted"}</span></div>
          {data.recentActivity.length ? data.recentActivity.map((a) => (
            <article className="business-activity" key={a.id}>
              <div><strong>{a.action}</strong><span>{a.actorName} · {a.entityType} {a.details}</span></div>
              <small>{new Date(a.createdAt).toLocaleDateString()}</small>
            </article>
          )) : <p>{hasPerm(user, "logs.read") ? "No recent activity recorded yet." : "Activity logs require logs.read permission."}</p>}
        </section>
      </div>
    </div>
  );
}

type LeadItem = {
  id: number; name: string; organisation: string; email: string; phone: string;
  industry: string; solution: string; category: string; message: string;
  status: "new" | "contacted" | "qualified" | "closed"; source: string;
  assignedStaffId: number | null; assignedStaffName: string | null;
  followUpDate: string | null; internalNotes: string;
  convertedCustomerId: number | null; createdAt: string;
};

function LeadsModule({ user }: { user: WorkspaceUser }) {
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [staff, setStaff] = useState<Array<{ id: number; name: string }>>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const canEdit = hasPerm(user, ["leads.manage", "leads.assign"]);
  const canConvert = hasPerm(user, ["clients.manage"]);

  async function load() {
    try {
      const l = await wapi<{ leads: LeadItem[] }>("/api/workspace/leads");
      setLeads(l.leads);
      if (hasPerm(user, ["staff.read", "leads.assign", "staff.manage"])) {
        try {
          const s = await wapi<{ staff: Array<{ id: number; name: string }> }>("/api/admin/staff");
          setStaff(s.staff);
        } catch { /* staff user without /api/admin/staff */ }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load enquiries.");
    }
  }
  useEffect(() => { void load(); }, []);

  async function saveLead(lead: LeadItem) {
    setError(""); setNotice("");
    try {
      const d = await wapi<{ message: string }>(`/api/workspace/leads/${lead.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: lead.status,
          assignedStaffId: lead.assignedStaffId ? Number(lead.assignedStaffId) : null,
          followUpDate: lead.followUpDate || "",
          internalNotes: lead.internalNotes || "",
          source: lead.source || "website",
        }),
      });
      setNotice(d.message); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to save enquiry."); }
  }

  async function convert(leadId: number) {
    setError(""); setNotice("");
    try {
      const d = await wapi<{ message: string }>(`/api/workspace/leads/${leadId}/convert`, { method: "POST" });
      setNotice(d.message); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to convert enquiry."); }
  }

  return (
    <section className="business-panel">
      <div className="business-panel-heading"><h2>Incoming enquiries &amp; leads</h2><span>{leads.length} records</span></div>
      {error && <p className="admin-error">{error}</p>}
      {notice && <p className="admin-success">{notice}</p>}
      {!leads.length && <p>No enquiries submitted yet.</p>}
      {leads.map((lead) => (
        <article className="business-project-operation" key={lead.id}>
          <div className="business-ticket-heading">
            <div>
              <small>{lead.category} · {lead.solution} · {lead.source}</small>
              <h3>{lead.name} — {lead.organisation}</h3>
              <p>{lead.email} · {lead.phone} · {lead.industry}</p>
            </div>
            <span className={`lead-pill lead-${lead.status}`}>{lead.status}</span>
          </div>
          <p>{lead.message}</p>
          {canEdit && (
            <div className="ws-inline-grid">
              <label>Status
                <select value={lead.status} onChange={(e) => setLeads((c) => c.map((x) => x.id === lead.id ? { ...x, status: e.target.value as LeadItem["status"] } : x))}>
                  {["new", "contacted", "qualified", "closed"].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <label>Follow-up date
                <input type="date" value={lead.followUpDate || ""} onChange={(e) => setLeads((c) => c.map((x) => x.id === lead.id ? { ...x, followUpDate: e.target.value } : x))} />
              </label>
              {staff.length > 0 && (
                <label>Assigned to
                  <select value={lead.assignedStaffId || ""} onChange={(e) => setLeads((c) => c.map((x) => x.id === lead.id ? { ...x, assignedStaffId: e.target.value ? Number(e.target.value) : null } : x))}>
                    <option value="">Unassigned</option>
                    {staff.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </label>
              )}
              <label className="ws-span-all">Internal notes
                <input value={lead.internalNotes || ""} onChange={(e) => setLeads((c) => c.map((x) => x.id === lead.id ? { ...x, internalNotes: e.target.value } : x))} placeholder="Internal call notes, quotation status..." />
              </label>
              <div className="ws-actions">
                <button type="button" className="button button-dark" onClick={() => void saveLead(lead)}>Save enquiry</button>
                {canConvert && !lead.convertedCustomerId && (
                  <button type="button" className="button button-outline" onClick={() => void convert(lead.id)}>Convert to customer</button>
                )}
                {lead.convertedCustomerId && <span className="staff-active">Converted (#{lead.convertedCustomerId})</span>}
              </div>
            </div>
          )}
        </article>
      ))}
    </section>
  );
}

function CustomerReadOnlyOrEditPanel({ user }: { user: WorkspaceUser }) {
  const [customers, setCustomers] = useState<Array<{ id: number; name: string; organisation: string; email: string; status: string }>>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    wapi<{ customers: typeof customers }>("/api/admin/customers")
      .then((d) => setCustomers(d.customers))
      .catch(() => setError("Full customer directory requires administrator access."));
  }, [user.id]);
  return (
    <section className="business-panel">
      <h2>Customers</h2>
      {error && <p>{error}</p>}
      {customers.map((c) => (
        <article className="business-activity" key={c.id}>
          <div><strong>{c.name}</strong><span>{c.organisation} · {c.email}</span></div>
          <small>{c.status}</small>
        </article>
      ))}
    </section>
  );
}

function CustomerHistoryPanel() {
  const [customerId, setCustomerId] = useState("");
  const [history, setHistory] = useState<{
    projects: Array<{ id: number; name: string; status: string; progress: number }>;
    tickets: Array<{ id: number; subject: string; status: string }>;
    invoices: Array<{ id: number; invoiceNumber: string; title: string; amountCents: number; currency: string; status: string }>;
    documents: Array<{ id: number; title: string; visibility: string }>;
  } | null>(null);
  const [error, setError] = useState("");

  async function inspect(e: FormEvent) {
    e.preventDefault(); setError(""); setHistory(null);
    try {
      setHistory(await wapi(`/api/workspace/customers/${customerId}/history`));
    } catch (err) { setError(err instanceof Error ? err.message : "Could not load history."); }
  }
  return (
    <section className="business-panel">
      <h2>Customer history lookup</h2>
      <form className="ws-inline-form" onSubmit={inspect}>
        <label>Customer ID<input required type="number" min="1" value={customerId} onChange={(e) => setCustomerId(e.target.value)} placeholder="e.g. 4" /></label>
        <button className="button button-outline" type="submit">View history</button>
      </form>
      {error && <p className="admin-error">{error}</p>}
      {history && (
        <div className="ws-history-grid">
          <div><strong>Projects ({history.projects.length})</strong>{history.projects.map((p) => <p key={p.id}>{p.name} — {p.progress}% ({p.status})</p>)}</div>
          <div><strong>Tickets ({history.tickets.length})</strong>{history.tickets.map((t) => <p key={t.id}>{t.subject} ({t.status})</p>)}</div>
          <div><strong>Invoices ({history.invoices.length})</strong>{history.invoices.map((i) => <p key={i.id}>{i.invoiceNumber} — {fmtMoney(i.amountCents, i.currency)} ({i.status})</p>)}</div>
          <div><strong>Documents ({history.documents.length})</strong>{history.documents.map((d) => <p key={d.id}>{d.title} ({d.visibility})</p>)}</div>
        </div>
      )}
    </section>
  );
}

function ProjectAssignmentsPanel() {
  const [projectId, setProjectId] = useState("");
  const [staffId, setStaffId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [meta, setMeta] = useState({ serviceCategory: "", startDate: "", targetEndDate: "", internalNotes: "" });

  async function assign(e: FormEvent) {
    e.preventDefault(); setError(""); setNotice("");
    try {
      const d = await wapi<{ message: string }>(`/api/workspace/projects/${projectId}/assignments`, {
        method: "POST",
        body: JSON.stringify({ staffId: Number(staffId) }),
      });
      setNotice(d.message);
    } catch (err) { setError(err instanceof Error ? err.message : "Assignment failed."); }
  }

  async function saveMeta(e: FormEvent) {
    e.preventDefault(); setError(""); setNotice("");
    try {
      const d = await wapi<{ message: string }>(`/api/workspace/projects/${projectId}/meta`, {
        method: "PATCH",
        body: JSON.stringify(meta),
      });
      setNotice(d.message);
    } catch (err) { setError(err instanceof Error ? err.message : "Update failed."); }
  }

  return (
    <section className="business-panel">
      <h2>Project scope &amp; employee assignments</h2>
      <div className="business-staff-layout">
        <form className="business-staff-form" onSubmit={assign}>
          <label>Project ID<input required type="number" min="1" value={projectId} onChange={(e) => setProjectId(e.target.value)} /></label>
          <label>Employee ID<input required type="number" min="1" value={staffId} onChange={(e) => setStaffId(e.target.value)} /></label>
          <button className="button button-dark" type="submit">Assign employee <ArrowRight size={15} /></button>
        </form>
        <form className="business-staff-form" onSubmit={saveMeta}>
          <label>Service category<input value={meta.serviceCategory} onChange={(e) => setMeta({ ...meta, serviceCategory: e.target.value })} placeholder="Web & Software Development" /></label>
          <label>Start date<input type="date" value={meta.startDate} onChange={(e) => setMeta({ ...meta, startDate: e.target.value })} /></label>
          <label>Target completion date<input type="date" value={meta.targetEndDate} onChange={(e) => setMeta({ ...meta, targetEndDate: e.target.value })} /></label>
          <label>Internal notes (hidden from customers)<textarea rows={2} value={meta.internalNotes} onChange={(e) => setMeta({ ...meta, internalNotes: e.target.value })} /></label>
          <button className="button button-outline" type="submit" disabled={!projectId}>Save scope &amp; dates</button>
        </form>
      </div>
      {error && <p className="admin-error">{error}</p>}
      {notice && <p className="admin-success">{notice}</p>}
    </section>
  );
}

type WsTask = {
  id: number; staffId: number; staffName: string; projectId: number | null; projectName: string | null;
  title: string; description: string; status: "todo" | "in_progress" | "done";
  priority: "low" | "medium" | "high" | "urgent"; dueDate: string | null;
  submissionNote: string; reviewStatus: string; reviewNote: string;
};

function TasksModule({ user }: { user: WorkspaceUser }) {
  const [tasks, setTasks] = useState<WsTask[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [form, setForm] = useState({ staffId: "", projectId: "", title: "", description: "", priority: "medium", dueDate: "" });
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    try {
      const d = await wapi<{ tasks: WsTask[]; canManage: boolean }>("/api/workspace/tasks");
      setTasks(d.tasks); setCanManage(d.canManage);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load tasks."); }
  }
  useEffect(() => { void load(); }, []);

  async function createTask(e: FormEvent) {
    e.preventDefault(); setError(""); setNotice("");
    try {
      const d = await wapi<{ message: string }>("/api/workspace/tasks", {
        method: "POST",
        body: JSON.stringify({
          staffId: Number(form.staffId),
          projectId: form.projectId ? Number(form.projectId) : null,
          title: form.title,
          description: form.description,
          priority: form.priority,
          dueDate: form.dueDate,
        }),
      });
      setNotice(d.message);
      setForm({ staffId: "", projectId: "", title: "", description: "", priority: "medium", dueDate: "" });
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to create task."); }
  }

  async function submitWork(id: number, status: WsTask["status"]) {
    setError(""); setNotice("");
    try {
      const d = await wapi<{ message: string }>(`/api/workspace/tasks/${id}/submit`, {
        method: "PATCH",
        body: JSON.stringify({ status, submissionNote: notes[id] || "" }),
      });
      setNotice(d.message); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to update task."); }
  }

  async function reviewTask(id: number, reviewStatus: "approved" | "revision_requested") {
    setError(""); setNotice("");
    try {
      const d = await wapi<{ message: string }>(`/api/workspace/tasks/${id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ reviewStatus, reviewNote: notes[id] || "" }),
      });
      setNotice(d.message); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to review task."); }
  }

  return (
    <div className={canManage ? "business-staff-layout" : "ws-stack"}>
      <section className="business-panel">
        <div className="business-panel-heading"><h2>Tasks &amp; work review</h2><span>{tasks.length} tasks</span></div>
        {error && <p className="admin-error">{error}</p>}
        {notice && <p className="admin-success">{notice}</p>}
        {tasks.map((t) => (
          <article className="business-project-operation" key={t.id}>
            <div className="business-ticket-heading">
              <div>
                <small>{t.staffName}{t.projectName ? ` · ${t.projectName}` : ""} · priority: {t.priority}</small>
                <h3>{t.title}</h3>
                {t.description && <p>{t.description}</p>}
              </div>
              <span className="lead-pill">{t.status.replaceAll("_", " ")} · {t.reviewStatus.replaceAll("_", " ")}</span>
            </div>
            {t.submissionNote && <p><strong>Submission:</strong> {t.submissionNote}</p>}
            {t.reviewNote && <p><strong>Review:</strong> {t.reviewNote}</p>}
            <div className="ws-inline-form">
              <input placeholder="Submission or review note" value={notes[t.id] || ""} onChange={(e) => setNotes((c) => ({ ...c, [t.id]: e.target.value }))} />
              <select value={t.status} onChange={(e) => void submitWork(t.id, e.target.value as WsTask["status"])}>
                <option value="todo">To do</option><option value="in_progress">In progress</option><option value="done">Done / submit</option>
              </select>
              {hasPerm(user, ["tasks.assign", "tasks.manage"]) && (
                <>
                  <button type="button" className="button button-outline" onClick={() => void reviewTask(t.id, "approved")}><Check size={14} /> Approve</button>
                  <button type="button" className="button button-outline" onClick={() => void reviewTask(t.id, "revision_requested")}>Request revision</button>
                </>
              )}
            </div>
          </article>
        ))}
        {!tasks.length && <p>No tasks yet.</p>}
      </section>
      {canManage && (
        <section className="business-panel">
          <h2>Create &amp; assign task</h2>
          <form className="business-staff-form" onSubmit={createTask}>
            <label>Employee ID<input required type="number" min="1" value={form.staffId} onChange={(e) => setForm({ ...form, staffId: e.target.value })} /></label>
            <label>Project ID (optional)<input type="number" min="1" value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })} /></label>
            <label>Title<input required minLength={3} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
            <label>Priority
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option>
              </select>
            </label>
            <label>Due date<input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></label>
            <label>Description<textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
            <button className="button button-dark" type="submit"><Plus size={15} /> Assign task</button>
          </form>
        </section>
      )}
    </div>
  );
}

function DocumentsModule({ user }: { user: WorkspaceUser }) {
  const [docs, setDocs] = useState<Array<{ id: number; customerName: string; projectName: string; title: string; fileName: string; fileSize: number; visibility: string; uploadedByName: string; createdAt: string }>>([]);
  const [form, setForm] = useState({ customerId: "", projectId: "", title: "", visibility: "customer" as "customer" | "internal", fileName: "", mimeType: "", contentBase64: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const canUpload = hasPerm(user, ["documents.manage", "projects.manage"]);

  async function load() {
    try { setDocs((await wapi<{ documents: typeof docs }>("/api/workspace/documents")).documents); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to load documents."); }
  }
  useEffect(() => { void load(); }, []);

  function pickFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { setError("File must be 2 MB or smaller."); return; }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((f) => ({ ...f, fileName: file.name, mimeType: file.type || "text/plain", contentBase64: String(reader.result || "") }));
    };
    reader.readAsDataURL(file);
  }

  async function upload(e: FormEvent) {
    e.preventDefault(); setError(""); setNotice("");
    try {
      const d = await wapi<{ message: string }>("/api/workspace/documents", {
        method: "POST",
        body: JSON.stringify({
          customerId: Number(form.customerId),
          projectId: form.projectId ? Number(form.projectId) : null,
          title: form.title,
          visibility: form.visibility,
          fileName: form.fileName,
          mimeType: form.mimeType,
          contentBase64: form.contentBase64,
        }),
      });
      setNotice(d.message);
      setForm({ customerId: "", projectId: "", title: "", visibility: "customer", fileName: "", mimeType: "", contentBase64: "" });
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Upload failed."); }
  }

  async function remove(id: number) {
    try { await wapi(`/api/workspace/documents/${id}`, { method: "DELETE" }); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "Delete failed."); }
  }

  return (
    <div className={canUpload ? "business-staff-layout" : "ws-stack"}>
      <section className="business-panel">
        <div className="business-panel-heading"><h2>Documents</h2><span>{docs.length} files</span></div>
        {error && <p className="admin-error">{error}</p>}
        {notice && <p className="admin-success">{notice}</p>}
        {docs.map((d) => (
          <article className="business-activity" key={d.id}>
            <div>
              <strong><FileText size={14} /> {d.title}</strong>
              <span>{d.fileName} ({Math.ceil(d.fileSize / 1024)} KB) · {d.customerName || "—"} {d.projectName ? `· ${d.projectName}` : ""}</span>
              <small>Visibility: {d.visibility} · By {d.uploadedByName}</small>
            </div>
            <div className="business-staff-actions">
              <a className="button button-outline" href={`${API_BASE}/api/workspace/documents/${d.id}/download`}><Download size={14} /> Download</a>
              {hasPerm(user, "documents.manage") && <button type="button" className="button button-outline" onClick={() => void remove(d.id)}><Trash2 size={14} /></button>}
            </div>
          </article>
        ))}
        {!docs.length && <p>No documents uploaded yet.</p>}
      </section>
      {canUpload && (
        <section className="business-panel">
          <h2>Upload document</h2>
          <form className="business-staff-form" onSubmit={upload}>
            <label>Customer ID<input required type="number" min="1" value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} /></label>
            <label>Project ID (optional)<input type="number" min="1" value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })} /></label>
            <label>Document title<input required minLength={2} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
            <label>Visibility
              <select value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value as "customer" | "internal" })}>
                <option value="customer">Shared with customer</option>
                <option value="internal">Internal staff only</option>
              </select>
            </label>
            <label>File (max 2 MB: PDF, PNG, JPEG, WEBP, TXT, CSV, DOCX, XLSX)<input required type="file" onChange={pickFile} /></label>
            <button className="button button-dark" type="submit" disabled={!form.contentBase64}>Upload document</button>
          </form>
        </section>
      )}
    </div>
  );
}

function EmployeesModule({ user }: { user: WorkspaceUser }) {
  const [members, setMembers] = useState<Array<{ id: number; name: string; email: string; departmentId: string; roleId: string; jobTitle: string; status: string }>>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [departmentId, setDepartmentId] = useState(staffDepartments[0].id);
  const [roleId, setRoleId] = useState(staffDepartments[0].roles[0].id);
  const [jobTitle, setJobTitle] = useState(staffDepartments[0].roles[0].title);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const selectedDept = staffDepartments.find((d) => d.id === departmentId) || staffDepartments[0];

  async function load() {
    try { setMembers((await wapi<{ staff: typeof members }>("/api/admin/staff")).staff); }
    catch { setError("Employee management directory requires administrator access."); }
  }
  useEffect(() => { void load(); }, []);

  async function add(e: FormEvent) {
    e.preventDefault(); setError(""); setNotice("");
    try {
      const d = await wapi<{ message: string }>("/api/admin/staff", { method: "POST", body: JSON.stringify({ name, email, departmentId, roleId, jobTitle }) });
      setNotice(d.message); setName(""); setEmail(""); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not add employee."); }
  }

  async function invite(id: number) {
    setError(""); setNotice("");
    try { setNotice((await wapi<{ message: string }>(`/api/admin/staff/${id}/invite`, { method: "POST" })).message); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not send invitation."); }
  }

  async function toggle(id: number, status: string) {
    setError(""); setNotice("");
    try {
      await wapi(`/api/admin/staff/${id}/status`, { method: "PATCH", body: JSON.stringify({ status: status === "active" ? "inactive" : "active" }) });
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Status update failed."); }
  }

  return (
    <div className="business-staff-layout">
      <section className="business-panel">
        <div className="business-panel-heading"><h2>Employees</h2><span>{members.length} records</span></div>
        {error && <p className="admin-error">{error}</p>}
        {notice && <p className="admin-success">{notice}</p>}
        {members.map((m) => (
          <article className="business-activity" key={m.id}>
            <div><strong>#{m.id} · {m.name}</strong><span>{m.jobTitle} ({m.roleId}) · {m.email}</span></div>
            <div className="business-staff-actions">
              <small className={m.status === "active" ? "staff-active" : "staff-inactive"}>{m.status}</small>
              {user.accountType === "admin" && m.status === "active" && <button type="button" className="button button-outline" onClick={() => void invite(m.id)}>Invite</button>}
              {user.accountType === "admin" && <button type="button" className="button button-outline" onClick={() => void toggle(m.id, m.status)}>{m.status === "active" ? "Deactivate" : "Reactivate"}</button>}
            </div>
          </article>
        ))}
      </section>
      {hasPerm(user, "staff.manage") && (
        <section className="business-panel">
          <h2>Add employee</h2>
          <form className="business-staff-form" onSubmit={add}>
            <label>Full name<input required value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label>Work email<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label>Department
              <select value={departmentId} onChange={(e) => { const d = staffDepartments.find((x) => x.id === e.target.value) || staffDepartments[0]; setDepartmentId(d.id); setRoleId(d.roles[0].id); setJobTitle(d.roles[0].title); }}>
                {staffDepartments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </label>
            <label>Role
              <select value={roleId} onChange={(e) => { const r = selectedDept.roles.find((x) => x.id === e.target.value) || selectedDept.roles[0]; setRoleId(r.id); setJobTitle(r.title); }}>
                {selectedDept.roles.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
              </select>
            </label>
            <button className="button button-dark" type="submit">Create employee</button>
          </form>
        </section>
      )}
    </div>
  );
}

function RolesModule() {
  const [roles, setRoles] = useState<Array<{ id: string; permissions: string[] }>>([]);
  useEffect(() => {
    wapi<{ coreRoles: typeof roles }>("/api/workspace/roles").then((d) => setRoles(d.coreRoles)).catch(() => {});
  }, []);
  return (
    <section className="business-panel">
      <h2>Core roles &amp; backend permissions</h2>
      <p>Permissions are enforced by backend Express middleware on every API call. Employees do not receive administrator privileges by default.</p>
      {roles.map((r) => (
        <article className="business-project-operation" key={r.id}>
          <h3>{r.id.replaceAll("_", " ").toUpperCase()}</h3>
          <div className="business-feature-list">
            {r.permissions.map((p) => <span key={p}>{p === "*" ? "Full Super Admin access (*)" : p}</span>)}
          </div>
        </article>
      ))}
    </section>
  );
}

function CatalogModule() {
  const [items, setItems] = useState<Array<{ id: number; itemType: string; slug: string; title: string; category: string; summary: string; isPublished: boolean }>>([]);
  const [form, setForm] = useState({ itemType: "service", slug: "", title: "", category: "", summary: "", description: "", imageUrl: "", isPublished: true });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    try { setItems((await wapi<{ items: typeof items }>("/api/workspace/catalog")).items); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to load catalog."); }
  }
  useEffect(() => { void load(); }, []);

  async function save(e: FormEvent) {
    e.preventDefault(); setError(""); setNotice("");
    try {
      const d = await wapi<{ message: string }>("/api/workspace/catalog", { method: "POST", body: JSON.stringify(form) });
      setNotice(d.message);
      setForm({ itemType: "service", slug: "", title: "", category: "", summary: "", description: "", imageUrl: "", isPublished: true });
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save item."); }
  }

  async function remove(id: number) {
    await wapi(`/api/workspace/catalog/${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="business-staff-layout">
      <section className="business-panel">
        <div className="business-panel-heading"><h2>Services, products, industries &amp; portfolio</h2><span>{items.length} items</span></div>
        {error && <p className="admin-error">{error}</p>}
        {notice && <p className="admin-success">{notice}</p>}
        {items.map((it) => (
          <article className="business-activity" key={it.id}>
            <div><strong>{it.title}</strong><span>{it.itemType} · {it.slug} · {it.isPublished ? "Public" : "Hidden"}</span></div>
            <button type="button" className="button button-outline" onClick={() => void remove(it.id)}><Trash2 size={14} /></button>
          </article>
        ))}
        {!items.length && <p>No dynamic catalog overrides saved yet. Add items to manage public visibility via API.</p>}
      </section>
      <section className="business-panel">
        <h2>Add catalog item</h2>
        <form className="business-staff-form" onSubmit={save}>
          <label>Type
            <select value={form.itemType} onChange={(e) => setForm({ ...form, itemType: e.target.value })}>
              <option value="service">Service</option><option value="product">Product</option><option value="industry">Industry</option><option value="portfolio">Portfolio project</option>
            </select>
          </label>
          <label>Slug (lowercase-hyphen)<input required pattern="[a-z0-9-]+" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} /></label>
          <label>Title<input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
          <label>Category<input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></label>
          <label>Summary<textarea rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></label>
          <label>Image URL<input value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} /></label>
          <button className="button button-dark" type="submit">Save item</button>
        </form>
      </section>
    </div>
  );
}

function FinanceModule({ user }: { user: WorkspaceUser }) {
  const [summary, setSummary] = useState({ invoicedCents: 0, collectedCents: 0, outstandingCents: 0, expensesCents: 0, netCents: 0 });
  const [invoices, setInvoices] = useState<Array<{ id: number; invoiceNumber: string; customerName: string; title: string; amountCents: number; currency: string; status: string; dueDate: string | null }>>([]);
  const [expenses, setExpenses] = useState<Array<{ id: number; title: string; category: string; amountCents: number; currency: string; expenseDate: string }>>([]);
  const [invForm, setInvForm] = useState({ customerId: "", projectId: "", title: "", amount: "", currency: "USD", dueDate: "", status: "issued" });
  const [expForm, setExpForm] = useState({ title: "", category: "operations", amount: "", expenseDate: new Date().toISOString().slice(0, 10) });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    try {
      const [s, i, e] = await Promise.all([
        wapi<typeof summary>("/api/workspace/finance/summary"),
        wapi<{ invoices: typeof invoices }>("/api/workspace/invoices"),
        wapi<{ expenses: typeof expenses }>("/api/workspace/expenses"),
      ]);
      setSummary(s); setInvoices(i.invoices); setExpenses(e.expenses);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to load finance data."); }
  }
  useEffect(() => { void load(); }, []);

  async function createInvoice(e: FormEvent) {
    e.preventDefault(); setError(""); setNotice("");
    try {
      const d = await wapi<{ message: string }>("/api/workspace/invoices", {
        method: "POST",
        body: JSON.stringify({
          customerId: Number(invForm.customerId),
          projectId: invForm.projectId ? Number(invForm.projectId) : null,
          title: invForm.title,
          amountCents: Math.round(Number(invForm.amount) * 100),
          currency: invForm.currency,
          dueDate: invForm.dueDate,
          status: invForm.status,
        }),
      });
      setNotice(d.message);
      setInvForm({ customerId: "", projectId: "", title: "", amount: "", currency: "USD", dueDate: "", status: "issued" });
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Invoice failed."); }
  }

  async function recordFullPayment(invoice: { id: number; amountCents: number }) {
    setError(""); setNotice("");
    try {
      await wapi(`/api/workspace/invoices/${invoice.id}/payments`, {
        method: "POST",
        body: JSON.stringify({ amountCents: Number(invoice.amountCents), paymentMethod: "bank_transfer" }),
      });
      setNotice("Payment recorded and invoice marked paid."); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Payment failed."); }
  }

  async function addExpense(e: FormEvent) {
    e.preventDefault(); setError(""); setNotice("");
    try {
      await wapi("/api/workspace/expenses", {
        method: "POST",
        body: JSON.stringify({ title: expForm.title, category: expForm.category, amountCents: Math.round(Number(expForm.amount) * 100), expenseDate: expForm.expenseDate }),
      });
      setNotice("Expense recorded.");
      setExpForm({ title: "", category: "operations", amount: "", expenseDate: new Date().toISOString().slice(0, 10) });
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Expense failed."); }
  }

  return (
    <div className="ws-stack">
      <div className="business-kpi-grid">
        <article className="business-kpi"><span>Total invoiced</span><strong>{fmtMoney(summary.invoicedCents)}</strong></article>
        <article className="business-kpi"><span>Collected</span><strong>{fmtMoney(summary.collectedCents)}</strong></article>
        <article className="business-kpi"><span>Outstanding</span><strong>{fmtMoney(summary.outstandingCents)}</strong></article>
        <article className="business-kpi"><span>Expenses / Net</span><strong>{fmtMoney(summary.netCents)}</strong><small>Expenses: {fmtMoney(summary.expensesCents)}</small></article>
      </div>
      {error && <p className="admin-error">{error}</p>}
      {notice && <p className="admin-success">{notice}</p>}
      <div className="business-staff-layout">
        <section className="business-panel">
          <h2>Invoices</h2>
          {invoices.map((i) => (
            <article className="business-activity" key={i.id}>
              <div><strong>{i.invoiceNumber} · {i.title}</strong><span>{i.customerName} · {fmtMoney(i.amountCents, i.currency)} · {i.status}</span></div>
              {hasPerm(user, "invoices.manage") && i.status !== "paid" && i.status !== "void" && (
                <button type="button" className="button button-outline" onClick={() => void recordFullPayment(i)}>Mark paid</button>
              )}
            </article>
          ))}
          {!invoices.length && <p>No invoices yet.</p>}
          <h2 style={{ marginTop: 24 }}>Expenses</h2>
          {expenses.map((ex) => (
            <article className="business-activity" key={ex.id}>
              <div><strong>{ex.title}</strong><span>{ex.category} · {ex.expenseDate}</span></div>
              <strong>{fmtMoney(ex.amountCents, ex.currency)}</strong>
            </article>
          ))}
        </section>
        <div className="ws-stack">
          <section className="business-panel">
            <h2>Create invoice</h2>
            <form className="business-staff-form" onSubmit={createInvoice}>
              <label>Customer ID<input required type="number" min="1" value={invForm.customerId} onChange={(e) => setInvForm({ ...invForm, customerId: e.target.value })} /></label>
              <label>Title<input required value={invForm.title} onChange={(e) => setInvForm({ ...invForm, title: e.target.value })} /></label>
              <label>Amount<input required type="number" step="0.01" min="1" value={invForm.amount} onChange={(e) => setInvForm({ ...invForm, amount: e.target.value })} /></label>
              <label>Due date<input type="date" value={invForm.dueDate} onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })} /></label>
              <label>Status
                <select value={invForm.status} onChange={(e) => setInvForm({ ...invForm, status: e.target.value })}>
                  <option value="issued">Issued (visible to customer)</option><option value="draft">Draft (internal)</option>
                </select>
              </label>
              <button className="button button-dark" type="submit">Create invoice</button>
            </form>
          </section>
          <section className="business-panel">
            <h2>Record expense</h2>
            <form className="business-staff-form" onSubmit={addExpense}>
              <label>Title<input required value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} /></label>
              <label>Category<input value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} /></label>
              <label>Amount<input required type="number" step="0.01" min="0.01" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })} /></label>
              <label>Date<input required type="date" value={expForm.expenseDate} onChange={(e) => setExpForm({ ...expForm, expenseDate: e.target.value })} /></label>
              <button className="button button-outline" type="submit">Record expense</button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}

function ContentModule() {
  const [entries, setEntries] = useState<Array<{ key: string; section: string; title: string; body: string; updatedAt: string }>>([]);
  const [form, setForm] = useState({ key: "home.hero", section: "homepage", title: "", body: "" });
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function load() {
    try { setEntries((await wapi<{ entries: typeof entries }>("/api/workspace/content")).entries); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to load content."); }
  }
  useEffect(() => { void load(); }, []);

  async function save(e: FormEvent) {
    e.preventDefault(); setError(""); setNotice("");
    try {
      const d = await wapi<{ message: string }>(`/api/workspace/content/${encodeURIComponent(form.key)}`, {
        method: "PUT",
        body: JSON.stringify({ section: form.section, title: form.title, body: form.body }),
      });
      setNotice(d.message); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save content."); }
  }

  return (
    <div className="business-staff-layout">
      <section className="business-panel">
        <h2>Website content entries</h2>
        {entries.map((it) => (
          <article className="business-activity" key={it.key}>
            <div><strong>{it.title}</strong><span>{it.section} · <code>{it.key}</code></span></div>
            <button type="button" className="button button-outline" onClick={() => setForm({ key: it.key, section: it.section, title: it.title, body: it.body })}>Edit</button>
          </article>
        ))}
        {!entries.length && <p>No content entries saved yet.</p>}
      </section>
      <section className="business-panel">
        <h2>Update content</h2>
        <form className="business-staff-form" onSubmit={save}>
          <label>Key<input required value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} /></label>
          <label>Section
            <select value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })}>
              <option value="homepage">Homepage</option><option value="company">Company info</option><option value="insights">Insights &amp; articles</option><option value="navigation">Navigation</option><option value="settings">Settings</option>
            </select>
          </label>
          <label>Title<input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
          <label>Body<textarea rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></label>
          <button className="button button-dark" type="submit">Save content</button>
        </form>
        {error && <p className="admin-error">{error}</p>}
        {notice && <p className="admin-success">{notice}</p>}
      </section>
    </div>
  );
}

function AnalyticsModule() {
  const [data, setData] = useState<{
    leadsByStatus: Array<{ status: string; count: number }>;
    leadsBySolution: Array<{ solution: string; count: number }>;
    projectsByStatus: Array<{ status: string; count: number }>;
    employeePerformance: Array<{ name: string; roleId: string; total: number; done: number }>;
    finance: { collectedCents: number; expensesCents: number; outstandingCents: number };
  } | null>(null);
  useEffect(() => { wapi<typeof data>("/api/workspace/reports").then(setData).catch(() => {}); }, []);
  if (!data) return <div className="business-panel"><p>Loading reports…</p></div>;

  return (
    <div className="ws-stack">
      <div className="business-kpi-grid">
        <article className="business-kpi"><span>Collected revenue</span><strong>{fmtMoney(data.finance.collectedCents)}</strong></article>
        <article className="business-kpi"><span>Outstanding</span><strong>{fmtMoney(data.finance.outstandingCents)}</strong></article>
        <article className="business-kpi"><span>Expenses</span><strong>{fmtMoney(data.finance.expensesCents)}</strong></article>
        <article className="business-kpi"><span>Tracked employees</span><strong>{data.employeePerformance.length}</strong></article>
      </div>
      <div className="business-staff-layout">
        <section className="business-panel">
          <h2>Enquiries by service</h2>
          {data.leadsBySolution.length ? data.leadsBySolution.map((r) => (
            <div className="business-bar-row" key={r.solution}><span>{r.solution}</span><div><i style={{ width: `${Math.min(100, r.count * 20)}%` }} /></div><b>{r.count}</b></div>
          )) : <p>No enquiry data yet.</p>}
          <h2 style={{ marginTop: 22 }}>Projects by status</h2>
          {data.projectsByStatus.map((r) => (
            <div className="business-bar-row" key={r.status}><span>{r.status.replaceAll("_", " ")}</span><div><i style={{ width: `${Math.min(100, r.count * 25)}%` }} /></div><b>{r.count}</b></div>
          ))}
        </section>
        <section className="business-panel">
          <h2>Employee task completion</h2>
          {data.employeePerformance.map((emp) => (
            <article className="business-activity" key={emp.name}>
              <div><strong>{emp.name}</strong><span>{emp.roleId.replaceAll("_", " ")}</span></div>
              <small>{emp.done} / {emp.total} done</small>
            </article>
          ))}
          {!data.employeePerformance.length && <p>No employees tracked yet.</p>}
        </section>
      </div>
    </div>
  );
}

function SettingsModule({ user }: { user: WorkspaceUser }) {
  const [logs, setLogs] = useState<Array<{ id: number; actorName: string; action: string; entityType: string; details: string; createdAt: string }>>([]);
  useEffect(() => {
    if (hasPerm(user, "logs.read")) {
      wapi<{ logs: typeof logs }>("/api/workspace/activity-logs").then((d) => setLogs(d.logs)).catch(() => {});
    }
  }, [user]);
  const endpoint = user.accountType === "admin" ? "/api/auth/password" : "/api/staff/auth/password";

  return (
    <div className="ws-stack">
      <StaffAccountPanel endpoint={endpoint} accountName={user.email} />
      {hasPerm(user, "logs.read") && (
        <section className="business-panel">
          <h2>System activity logs</h2>
          {logs.map((l) => (
            <article className="business-activity" key={l.id}>
              <div><strong>{l.action}</strong><span>{l.actorName} · {l.entityType} {l.details}</span></div>
              <small>{new Date(l.createdAt).toLocaleString()}</small>
            </article>
          ))}
          {!logs.length && <p>No audit log entries yet.</p>}
        </section>
      )}
    </div>
  );
}
