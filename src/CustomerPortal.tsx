import "./customer-portal.css";
import { useEffect,useState,type FormEvent } from "react";
import { ArrowRight,LogOut,ShieldCheck } from "lucide-react";

const API_BASE=(import.meta.env.VITE_API_BASE_URL||"").replace(/\/$/,"");
const APP_BASE=import.meta.env.BASE_URL;
async function api<T>(url:string,init?:RequestInit):Promise<T>{
 if(!API_BASE&&!import.meta.env.DEV) throw new Error("API is not configured.");
 const response=await fetch(API_BASE+url,{credentials:"include",...init});
 if(!(response.headers.get("content-type")||"").includes("application/json"))throw new Error("The API is temporarily unavailable.");
 const payload=await response.json();if(!response.ok)throw new Error(payload.message||"Request failed.");return payload as T;
}
type CustomerRecord={id:number;name:string;organisation:string;email:string;status:string;activated:boolean;invitePending:boolean;createdAt:string};
export function CustomerAdminPanel(){
 const [customers,setCustomers]=useState<CustomerRecord[]>([]);const [name,setName]=useState("");const [organisation,setOrganisation]=useState("");const [email,setEmail]=useState("");const [projectCustomer,setProjectCustomer]=useState("");const [projectName,setProjectName]=useState("");const [projectDescription,setProjectDescription]=useState("");const [projectProgress,setProjectProgress]=useState("0");const [nextMilestone,setNextMilestone]=useState("");const [createdProjectId,setCreatedProjectId]=useState("");const [updateMessage,setUpdateMessage]=useState("");const [error,setError]=useState("");const [notice,setNotice]=useState("");const [busy,setBusy]=useState(false);
 async function load(){setBusy(true);try{const d=await api<{customers:CustomerRecord[]}>("/api/admin/customers");setCustomers(d.customers);}catch(e){setError(e instanceof Error?e.message:"Unable to load customers.");}finally{setBusy(false);}}
 useEffect(()=>{void load();},[]);
 async function create(e:FormEvent){e.preventDefault();setError("");setNotice("");setBusy(true);try{const d=await api<{message:string}>("/api/admin/customers",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,organisation,email})});setNotice(d.message);setName("");setOrganisation("");setEmail("");await load();}catch(e){setError(e instanceof Error?e.message:"Unable to create customer.");}finally{setBusy(false);}}
 async function invite(id:number){setError("");setNotice("");try{const d=await api<{message:string}>("/api/admin/customers/"+id+"/invite",{method:"POST"});setNotice(d.message);await load();}catch(e){setError(e instanceof Error?e.message:"Unable to send invitation.");}}
 async function toggleCustomerStatus(customer:CustomerRecord){setError("");setNotice("");try{const status=customer.status==="active"?"inactive":"active";const d=await api<{message:string}>("/api/admin/customers/"+customer.id+"/status",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status})});setNotice(d.message);await load();}catch(e){setError(e instanceof Error?e.message:"Unable to update customer status.");}}
 async function createProject(e:FormEvent){e.preventDefault();setError("");setNotice("");try{const d=await api<{id:number;message:string}>("/api/admin/customers/"+projectCustomer+"/projects",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:projectName,description:projectDescription,progress:Number(projectProgress),nextMilestone})});setNotice(d.message);setCreatedProjectId(String(d.id));setProjectName("");setProjectDescription("");}catch(e){setError(e instanceof Error?e.message:"Unable to create project.");}}
 async function publishUpdate(e:FormEvent){e.preventDefault();setError("");setNotice("");try{const d=await api<{message:string}>("/api/admin/projects/"+createdProjectId+"/updates",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:updateMessage})});setNotice(d.message);setUpdateMessage("");}catch(e){setError(e instanceof Error?e.message:"Unable to publish update.");}}
 return <div className="business-staff-layout"><section className="business-panel"><div className="business-panel-heading"><h2>Customer accounts</h2><span>{customers.length} records</span></div>{busy&&<p>Loading customer records…</p>}{customers.map(c=><article className="business-activity" key={c.id}><div><strong>{c.name}</strong><span>{c.organisation} · {c.email}</span><span>{c.activated?"Portal activated":c.invitePending?"Invitation pending":"Not invited"} · {c.status}</span></div><div className="business-staff-actions"><button className="button button-outline" disabled={c.status!=="active"} onClick={()=>void invite(c.id)}>{c.activated?"Resend invitation":"Send invitation"}</button><button className="button button-outline" onClick={()=>void toggleCustomerStatus(c)}>{c.status==="active"?"Deactivate":"Reactivate"}</button></div></article>)}{!busy&&!customers.length&&<p>No customer accounts yet. Create one after receiving an enquiry.</p>}</section>
 <section className="business-panel"><h2>Create customer account</h2><p>Use this after a customer contacts Boston Picks through the enquiry form or business email. Public self-registration is disabled.</p><form className="business-staff-form" onSubmit={create}><label>Customer name<input required minLength={2} maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label><label>Organisation<input required minLength={2} maxLength={160} value={organisation} onChange={e=>setOrganisation(e.target.value)}/></label><label>Business email<input required type="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label><button className="button button-dark" disabled={busy}>Create customer <ArrowRight size={15}/></button></form></section>
 <section className="business-panel"><h2>Start a customer project</h2><p>Create a project record that will appear in the customer portal.</p><form className="business-staff-form" onSubmit={createProject}><label>Customer<select required value={projectCustomer} onChange={e=>setProjectCustomer(e.target.value)}><option value="">Select customer</option>{customers.map(c=><option key={c.id} value={c.id}>{c.name} — {c.organisation}</option>)}</select></label><label>Project name<input required minLength={2} maxLength={160} value={projectName} onChange={e=>setProjectName(e.target.value)}/></label><label>Description<textarea rows={3} maxLength={2000} value={projectDescription} onChange={e=>setProjectDescription(e.target.value)}/></label><label>Initial progress (%)<input type="number" min="0" max="100" value={projectProgress} onChange={e=>setProjectProgress(e.target.value)}/></label><label>Next milestone<input maxLength={200} value={nextMilestone} onChange={e=>setNextMilestone(e.target.value)}/></label><button className="button button-dark" disabled={!projectCustomer}>Create project <ArrowRight size={15}/></button></form></section>{createdProjectId&&<section className="business-panel"><h2>Publish customer update</h2><p>Post a visible update to the project just created (project #{createdProjectId}).</p><form className="business-staff-form" onSubmit={publishUpdate}><label>Project update<textarea required minLength={5} maxLength={2000} rows={4} value={updateMessage} onChange={e=>setUpdateMessage(e.target.value)}/></label><button className="button button-dark">Publish update <ArrowRight size={15}/></button></form></section>}{error&&<p className="admin-error">{error}</p>}{notice&&<p className="admin-success">{notice}</p>}</div>;
}


type StaffTask={id:number;title:string;description:string;status:"todo"|"in_progress"|"done";dueDate:string};
export function StaffWorkspace({staff,onSignOut}:{staff:{name:string;email:string;jobTitle:string;departmentId:string;roleId:string;permissions:string[]};onSignOut:()=>void}){
 const [tasks,setTasks]=useState<StaffTask[]>([]);
 const [error,setError]=useState("");
 const [loading,setLoading]=useState(true);
 async function load(){
  try{const d=await api<{tasks:StaffTask[]}>("/api/staff/tasks");setTasks(d.tasks);}
  catch(e){setError(e instanceof Error?e.message:"Unable to load assigned tasks.");}
  finally{setLoading(false);}
 }
 useEffect(()=>{void load();},[]);
 async function update(id:number,status:StaffTask["status"]){
  try{await api("/api/staff/tasks/"+id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status})});await load();}
  catch(e){setError(e instanceof Error?e.message:"Unable to update task.");}
 }
 const canViewProjects=staff.permissions.includes("*")||staff.permissions.some(p=>["projects.read","projects.manage","projects.assign","client.projects.read","milestones.manage"].includes(p));
 const canManageTickets=staff.permissions.includes("*")||staff.permissions.some(p=>["tickets.manage","support.manage"].includes(p));
 return <main className="business-admin-shell customer-portal-shell">
  <aside className="business-sidebar">
   <a className="brand" href={APP_BASE}><img className="brand-mark" src={APP_BASE+"boston-picks-mark-light.svg"} alt="" aria-hidden="true"/><span className="brand-word">Boston <span>Picks</span></span></a>
   <span className="business-sidebar-label">STAFF WORKSPACE</span>
   <div className="customer-profile"><span className="customer-avatar">{staff.name.slice(0,1).toUpperCase()}</span><strong>{staff.name}</strong><small>{staff.jobTitle}</small></div>
   <a href="#my-tasks">My tasks</a>
   {canViewProjects&&<a href="#staff-projects">Projects</a>}
   {canManageTickets&&<a href="#staff-tickets">Support tickets</a>}
   <a href="#my-access">My permissions</a>
   <a href="#staff-account">Account</a>
   <button className="business-signout" onClick={onSignOut}><LogOut size={16}/> Sign out</button>
  </aside>
  <section className="business-admin-main">
   <div className="business-admin-top"><div><span className="business-sidebar-label">PERSONAL WORKSPACE</span><h1>Welcome, {staff.name.split(" ")[0]}.</h1><p>{staff.jobTitle} · {staff.departmentId.replaceAll("_"," ")}</p></div><span className="business-live-label"><ShieldCheck size={15}/> Secure staff session</span></div>
   <div className="business-kpi-grid">
    <article className="business-kpi"><span>Assigned tasks</span><strong>{tasks.length}</strong><small>Your current workload</small></article>
    <article className="business-kpi"><span>To do</span><strong>{tasks.filter(t=>t.status==="todo").length}</strong><small>Waiting to start</small></article>
    <article className="business-kpi"><span>In progress</span><strong>{tasks.filter(t=>t.status==="in_progress").length}</strong><small>Being worked on</small></article>
    <article className="business-kpi"><span>Completed</span><strong>{tasks.filter(t=>t.status==="done").length}</strong><small>Finished tasks</small></article>
   </div>
   <section className="business-panel" id="my-tasks">
    <div className="business-panel-heading"><h2>My assigned tasks</h2><span>{tasks.length} tasks</span></div>
    {loading&&<p>Loading your tasks…</p>}
    {tasks.map(t=><article className="business-activity" key={t.id}><div><strong>{t.title}</strong><span>{t.description}</span><small>{t.dueDate?"Due "+new Date(t.dueDate).toLocaleDateString():"No due date"}</small></div><select aria-label={"Status for "+t.title} value={t.status} onChange={e=>void update(t.id,e.target.value as StaffTask["status"])}><option value="todo">To do</option><option value="in_progress">In progress</option><option value="done">Done</option></select></article>)}
    {!loading&&!tasks.length&&<div className="admin-empty"><strong>No tasks assigned yet</strong><p>New assignments from your manager will appear here.</p></div>}
   </section>
   {canViewProjects&&<section id="staff-projects"><ProjectOperationsPanel audience="staff" permissions={staff.permissions}/></section>}
   {canManageTickets&&<section id="staff-tickets"><TicketManagementPanel audience="staff"/></section>}
   <section className="business-panel" id="my-access"><h2>Your role permissions</h2><div className="business-feature-list">{staff.permissions.map(p=><span key={p}>{p}</span>)}</div></section>
   <section id="staff-account"><StaffAccountPanel endpoint="/api/staff/auth/password" accountName={staff.email}/></section>
   {error&&<p className="admin-error">{error}</p>}
  </section>
 </main>;
}
type StaffRecord={id:number;name:string;email:string;jobTitle:string;status:string};
export function StaffTaskAdminPanel(){
 const [staff,setStaff]=useState<StaffRecord[]>([]);const [tasks,setTasks]=useState<Array<{id:number;staffName:string;title:string;status:string;dueDate:string}>>([]);const [staffId,setStaffId]=useState("");const [title,setTitle]=useState("");const [description,setDescription]=useState("");const [dueDate,setDueDate]=useState("");const [error,setError]=useState("");const [notice,setNotice]=useState("");
 async function load(){try{const [a,b]=await Promise.all([api<{staff:StaffRecord[]}>("/api/admin/staff"),api<{tasks:Array<{id:number;staffName:string;title:string;status:string;dueDate:string}>}>("/api/admin/tasks")]);setStaff(a.staff);setTasks(b.tasks);if(!staffId&&a.staff[0])setStaffId(String(a.staff[0].id));}catch(e){setError(e instanceof Error?e.message:"Unable to load staff tasks.");}}
 useEffect(()=>{void load();},[]);
 async function create(e:FormEvent){e.preventDefault();setError("");setNotice("");try{const d=await api<{message:string}>("/api/admin/tasks",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({staffId:Number(staffId),title,description,dueDate})});setNotice(d.message);setTitle("");setDescription("");setDueDate("");await load();}catch(e){setError(e instanceof Error?e.message:"Unable to assign task.");}}
 return <div className="business-staff-layout"><section className="business-panel"><div className="business-panel-heading"><h2>Task assignments</h2><span>{tasks.length} tasks</span></div>{tasks.map(t=><article className="business-activity" key={t.id}><div><strong>{t.title}</strong><span>Assigned to {t.staffName}</span><small>{t.status.replaceAll("_"," ")}{t.dueDate?" · due "+new Date(t.dueDate).toLocaleDateString():""}</small></div></article>)}{!tasks.length&&<p>No tasks assigned yet.</p>}</section><section className="business-panel"><h2>Assign a task</h2><form className="business-staff-form" onSubmit={create}><label>Staff member<select required value={staffId} onChange={e=>setStaffId(e.target.value)}><option value="">Select staff member</option>{staff.filter(x=>x.status==="active").map(x=><option key={x.id} value={x.id}>{x.name} — {x.jobTitle}</option>)}</select></label><label>Task title<input required minLength={3} maxLength={160} value={title} onChange={e=>setTitle(e.target.value)}/></label><label>Description<textarea rows={3} maxLength={2000} value={description} onChange={e=>setDescription(e.target.value)}/></label><label>Due date<input type="date" value={dueDate} onChange={e=>setDueDate(e.target.value)}/></label><button className="button button-dark" disabled={!staffId}>Assign task <ArrowRight size={15}/></button></form>{error&&<p className="admin-error">{error}</p>}{notice&&<p className="admin-success">{notice}</p>}</section></div>;
}

type ProjectOperation = {
 id:number|string;customerId:number|string;customerName:string;organisation:string;name:string;description:string;
 status:"planning"|"in_progress"|"review"|"completed"|"on_hold";progress:number;nextMilestone:string;updatedAt:string;
};
type ProjectMilestone = {
 id:number|string;projectId:number|string;projectName:string;title:string;description:string;dueDate:string|null;
 status:"pending"|"in_progress"|"completed"|"blocked";
};
type TicketRecord = {
 id:number|string;customerName:string;organisation:string;subject:string;message:string;status:"open"|"in_progress"|"resolved";
 createdAt:string;updatedAt:string;
};
type TicketMessageRecord = {
 id:number|string;ticketId:number|string;authorType:"customer"|"staff";authorName:string;message:string;createdAt:string;
};
type OperationsAudience = "admin"|"staff";
const statusOptions=["planning","in_progress","review","completed","on_hold"] as const;
const milestoneOptions=["pending","in_progress","completed","blocked"] as const;
const ticketOptions=["open","in_progress","resolved"] as const;

export function ProjectOperationsPanel({audience="admin",permissions=[]}:{audience?:OperationsAudience;permissions?:string[]}){
 const root=audience==="staff"?"/api/staff":"/api/admin";
 const canManage=audience==="admin"||permissions.includes("*")||permissions.some(p=>["projects.manage","projects.assign","milestones.manage"].includes(p));
 const canManageMilestones=audience==="admin"||permissions.includes("*")||permissions.some(p=>["projects.manage","milestones.manage"].includes(p));
 const [projects,setProjects]=useState<ProjectOperation[]>([]);
 const [milestones,setMilestones]=useState<ProjectMilestone[]>([]);
 const [selectedProject,setSelectedProject]=useState("");
 const [milestoneTitle,setMilestoneTitle]=useState("");
 const [milestoneDescription,setMilestoneDescription]=useState("");
 const [milestoneDueDate,setMilestoneDueDate]=useState("");
 const [updateText,setUpdateText]=useState("");
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [loading,setLoading]=useState(true);
 async function load(){
  setLoading(true);setError("");
  try{
   const [projectData,milestoneData]=await Promise.all([
    api<{projects:ProjectOperation[]}>(root+"/projects"),
    api<{milestones:ProjectMilestone[]}>(root+"/milestones"),
   ]);
   setProjects(projectData.projects);setMilestones(milestoneData.milestones);
   if(!selectedProject&&projectData.projects[0])setSelectedProject(String(projectData.projects[0].id));
  }catch(e){setError(e instanceof Error?e.message:"Unable to load project operations.");}
  finally{setLoading(false);}
 }
 useEffect(()=>{void load();},[]);
 async function saveProject(event:FormEvent,project:ProjectOperation){
  event.preventDefault();setError("");setNotice("");
  try{
   const d=await api<{message:string}>(root+"/projects/"+project.id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status:project.status,progress:Number(project.progress),nextMilestone:project.nextMilestone})});
   setNotice(d.message);await load();
  }catch(e){setError(e instanceof Error?e.message:"Unable to save project.");}
 }
 async function addMilestone(event:FormEvent){
  event.preventDefault();setError("");setNotice("");
  try{
   const d=await api<{message:string}>(root+"/projects/"+selectedProject+"/milestones",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title:milestoneTitle,description:milestoneDescription,dueDate:milestoneDueDate})});
   setNotice(d.message);setMilestoneTitle("");setMilestoneDescription("");setMilestoneDueDate("");await load();
  }catch(e){setError(e instanceof Error?e.message:"Unable to add milestone.");}
 }
 async function updateMilestone(milestone:ProjectMilestone,status:ProjectMilestone["status"]){
  setError("");setNotice("");
  try{
   const d=await api<{message:string}>(root+"/milestones/"+milestone.id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status,dueDate:milestone.dueDate||""})});
   setNotice(d.message);await load();
  }catch(e){setError(e instanceof Error?e.message:"Unable to update milestone.");}
 }
 async function publishUpdate(event:FormEvent){
  event.preventDefault();setError("");setNotice("");
  try{
   const d=await api<{message:string}>(root+"/projects/"+selectedProject+"/updates",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:updateText})});
   setNotice(d.message);setUpdateText("");
  }catch(e){setError(e instanceof Error?e.message:"Unable to publish project update.");}
 }
 return <div className="business-staff-layout">
  <section className="business-panel">
   <div className="business-panel-heading"><h2>Project delivery</h2><span>{projects.length} projects</span></div>
   {loading&&<p>Loading project records…</p>}
   {!loading&&!projects.length&&<p>No customer projects have been created yet.</p>}
   {projects.map(project=><article className="business-project-operation" key={project.id}>
    <div><small>{project.customerName} · {project.organisation}</small><h3>{project.name}</h3><p>{project.description||"No project description provided."}</p></div>
    <form className="business-staff-form project-operation-form" onSubmit={e=>void saveProject(e,project)}>
     <label>Status<select disabled={!canManage} value={project.status} onChange={e=>setProjects(current=>current.map(p=>p.id===project.id?{...p,status:e.target.value as ProjectOperation["status"]}:p))}>{statusOptions.map(s=><option key={s} value={s}>{s.replaceAll("_"," ")}</option>)}</select></label>
     <label>Progress (%)<input disabled={!canManage} type="number" min="0" max="100" value={project.progress} onChange={e=>setProjects(current=>current.map(p=>p.id===project.id?{...p,progress:Number(e.target.value)}:p))}/></label>
     <label>Next milestone<input disabled={!canManage} maxLength={200} value={project.nextMilestone} onChange={e=>setProjects(current=>current.map(p=>p.id===project.id?{...p,nextMilestone:e.target.value}:p))}/></label>
     {canManage&&<button className="button button-dark">Save project</button>}
    </form>
    <div className="business-milestone-list"><strong>Milestones</strong>{milestones.filter(m=>String(m.projectId)===String(project.id)).map(m=><div className="business-milestone" key={m.id}><span><b>{m.title}</b><small>{m.description||"No details"}{m.dueDate?" · due "+new Date(m.dueDate).toLocaleDateString():""}</small></span><select aria-label={"Status for "+m.title} disabled={!canManageMilestones} value={m.status} onChange={e=>void updateMilestone(m,e.target.value as ProjectMilestone["status"])}>{milestoneOptions.map(s=><option key={s} value={s}>{s.replaceAll("_"," ")}</option>)}</select></div>)}{!milestones.some(m=>String(m.projectId)===String(project.id))&&<p>No milestones recorded.</p>}</div>
   </article>)}
  </section>
  {canManageMilestones&&<section className="business-panel"><h2>Add milestone</h2><form className="business-staff-form" onSubmit={addMilestone}>
   <label>Project<select required value={selectedProject} onChange={e=>setSelectedProject(e.target.value)}><option value="">Select project</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name} — {p.customerName}</option>)}</select></label>
   <label>Milestone title<input required minLength={2} maxLength={160} value={milestoneTitle} onChange={e=>setMilestoneTitle(e.target.value)}/></label>
   <label>Details<textarea rows={3} maxLength={2000} value={milestoneDescription} onChange={e=>setMilestoneDescription(e.target.value)}/></label>
   <label>Due date<input type="date" value={milestoneDueDate} onChange={e=>setMilestoneDueDate(e.target.value)}/></label>
   <button className="button button-dark" disabled={!selectedProject}>Add milestone <ArrowRight size={15}/></button>
  </form></section>}
  {canManage&&<section className="business-panel"><h2>Publish project update</h2><form className="business-staff-form" onSubmit={publishUpdate}>
   <label>Project<select required value={selectedProject} onChange={e=>setSelectedProject(e.target.value)}><option value="">Select project</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name} — {p.customerName}</option>)}</select></label>
   <label>Update<textarea required minLength={5} maxLength={2000} rows={4} value={updateText} onChange={e=>setUpdateText(e.target.value)}/></label>
   <button className="button button-dark" disabled={!selectedProject}>Publish customer update <ArrowRight size={15}/></button>
  </form></section>}
  {error&&<p className="admin-error">{error}</p>}{notice&&<p className="admin-success">{notice}</p>}
 </div>;
}

export function TicketManagementPanel({audience="admin"}:{audience?:OperationsAudience}){
 const endpoint=audience==="staff"?"/api/staff/tickets":"/api/admin/tickets";
 const [tickets,setTickets]=useState<TicketRecord[]>([]);
 const [messages,setMessages]=useState<TicketMessageRecord[]>([]);
 const [responses,setResponses]=useState<Record<string,string>>({});
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [loading,setLoading]=useState(true);
 async function load(){
  setLoading(true);setError("");
  try{const d=await api<{tickets:TicketRecord[];messages:TicketMessageRecord[]}>(endpoint);setTickets(d.tickets);setMessages(d.messages);}
  catch(e){setError(e instanceof Error?e.message:"Unable to load support tickets.");}
  finally{setLoading(false);}
 }
 useEffect(()=>{void load();},[]);
 async function updateTicket(event:FormEvent,ticket:TicketRecord){
  event.preventDefault();setError("");setNotice("");
  try{
   const d=await api<{message:string}>(endpoint+"/"+ticket.id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status:ticket.status,message:responses[String(ticket.id)]||""})});
   setNotice(d.message);setResponses(current=>({...current,[String(ticket.id)]: ""}));await load();
  }catch(e){setError(e instanceof Error?e.message:"Unable to update support ticket.");}
 }
 return <section className="business-panel">
  <div className="business-panel-heading"><h2>Customer support tickets</h2><span>{tickets.length} requests</span></div>
  {loading&&<p>Loading customer support…</p>}
  {!loading&&!tickets.length&&<p>No support tickets have been submitted.</p>}
  {tickets.map(ticket=><article className="business-ticket" key={ticket.id}>
   <div className="business-ticket-heading"><div><small>{ticket.customerName} · {ticket.organisation}</small><h3>{ticket.subject}</h3></div><small>Opened {new Date(ticket.createdAt).toLocaleDateString()}</small></div>
   <div className="business-ticket-thread">{messages.filter(m=>String(m.ticketId)===String(ticket.id)).map(m=><p key={m.id}><b>{m.authorType==="staff"?"Boston Picks":m.authorName}</b>{m.message}<small>{new Date(m.createdAt).toLocaleString()}</small></p>)}{!messages.some(m=>String(m.ticketId)===String(ticket.id))&&<p><b>{ticket.customerName}</b>{ticket.message}</p>}</div>
   <form className="business-staff-form ticket-response-form" onSubmit={e=>void updateTicket(e,ticket)}>
    <label>Status<select value={ticket.status} onChange={e=>setTickets(current=>current.map(t=>t.id===ticket.id?{...t,status:e.target.value as TicketRecord["status"]}:t))}>{ticketOptions.map(s=><option key={s} value={s}>{s.replaceAll("_"," ")}</option>)}</select></label>
    <label>Reply to customer<textarea rows={3} maxLength={4000} value={responses[String(ticket.id)]||""} onChange={e=>setResponses(current=>({...current,[String(ticket.id)]:e.target.value}))}/></label>
    <button className="button button-dark">Save status{(responses[String(ticket.id)]||"").trim()?" & send reply":""}</button>
   </form>
  </article>)}
  {error&&<p className="admin-error">{error}</p>}{notice&&<p className="admin-success">{notice}</p>}
 </section>;
}

export function StaffAccountPanel({endpoint,accountName}:{endpoint:string;accountName:string}){
 const [currentPassword,setCurrentPassword]=useState("");
 const [newPassword,setNewPassword]=useState("");
 const [confirmPassword,setConfirmPassword]=useState("");
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [busy,setBusy]=useState(false);
 async function submit(event:FormEvent){
  event.preventDefault();setError("");setNotice("");
  if(newPassword!==confirmPassword){setError("New passwords do not match.");return;}
  setBusy(true);
  try{const d=await api<{message:string}>(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({currentPassword,newPassword})});setNotice(d.message);setCurrentPassword("");setNewPassword("");setConfirmPassword("");}
  catch(e){setError(e instanceof Error?e.message:"Unable to update account password.");}
  finally{setBusy(false);}
 }
 return <section className="business-panel"><h2>Account & security</h2><p>Signed in as <strong>{accountName}</strong>. Passwords must contain at least 14 characters.</p><form className="business-staff-form" onSubmit={submit}><label>Current password<input required type="password" autoComplete="current-password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)}/></label><label>New password<input required type="password" minLength={14} maxLength={200} autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)}/></label><label>Confirm new password<input required type="password" minLength={14} maxLength={200} autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)}/></label><button className="button button-dark" disabled={busy}>{busy?"Updating…":"Update password"}</button></form>{error&&<p className="admin-error">{error}</p>}{notice&&<p className="admin-success">{notice}</p>}</section>;
}
