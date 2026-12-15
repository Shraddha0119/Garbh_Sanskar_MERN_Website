import React, { useEffect, useMemo, useState } from "react";
import { AdminCourses } from "./CourseCommerce";
import AdminContentManagement from "./AdminContentManagement";
import AdminCourseGrid from "./AdminCourseGrid";
import "./admin.css";
const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
async function request(path, token, options = {}) {
  const response = await fetch(API + path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Please try again.");
  return data;
}

const ICONS = {
  overview: "M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z",
  approvals: "M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18M7 15h3",
  requests: "M8 14a4 4 0 1 1 3.5-6H21v3h-2v3h-3v-3h-4.5A4 4 0 0 1 8 14z",
  users: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 20c0-3.3 3.1-6 7-6s7 2.7 7 6M16 4a4 4 0 0 1 0 7M22 20c0-2.6-1.8-4.8-4.5-5.6",
  courses: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M8 7h7",
  content: "M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6",
  messages: "M4 6h16v12H4zM4 7l8 6 8-6",
  notifications: "M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0",
  website: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  logout: "M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10",
  collapse: "M11 17l-5-5 5-5M18 17l-5-5 5-5",
  menu: "M4 7h16M4 12h16M4 17h10",
  refresh: "M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7.5",
  more: "M5 12h.01M12 12h.01M19 12h.01",
};
export function Icon({ name, size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

const sections = [
  ["overview", "Overview", ""],
  ["users", "Members", "MOTHERS"],
  ["approvals", "Purchase approvals", ""],
  ["requests", "Access requests", ""],
  ["courses", "Courses & lessons", "COURSE"],
  ["content", "Content studio", ""],
  ["messages", "Contact messages", "INBOX"],
  ["notifications", "Notifications", ""],
];
const descriptions = {
  overview: "A clear view of your community and course activity.",
  approvals: "Review successful UPI QR payments and activate course access.",
  requests: "Review course access requests from members.",
  users: "Search, filter and review every registered mother.",
  courses: "Manage the course catalogue and weekly lessons.",
  content: "Build weekly videos, daily activities and release schedules.",
  messages: "Read enquiries received through the website.",
  notifications: "Updates from your centre workspace.",
};
const STATUS_LABEL = { pending: "Pending", approved: "Approved", rejected: "Declined", none: "No request", paid: "Paid", created: "Unpaid", failed: "Failed" };
const inr = (minor, currency = "INR") =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: currency || "INR", maximumFractionDigits: 0 }).format((minor || 0) / 100);
const initials = (name = "") => name.split(" ").filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase() || "M";
const isPendingPurchase = (p) => p.status === "paid" && (!p.approvalStatus || p.approvalStatus === "pending");
function pregnancyWeek(lmp) {
  if (!lmp) return null;
  const week = Math.floor((Date.now() - new Date(lmp).getTime()) / 604800000) + 1;
  return week >= 1 && week <= 42 ? week : null;
}

export function StatusBadge({ status, label }) {
  return <span className={"admin-status " + (status || "none")}>{label || STATUS_LABEL[status] || status}</span>;
}

function EnrolmentChart({ purchases }) {
  const months = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      const inMonth = purchases.filter((p) => {
        const t = new Date(p.paidAt || p.createdAt);
        return p.status === "paid" && t.getFullYear() === d.getFullYear() && t.getMonth() === d.getMonth();
      });
      return {
        label: d.toLocaleString("en-IN", { month: "short" }),
        enrolments: inMonth.filter((p) => p.approvalStatus === "approved").length,
        collected: inMonth.reduce((s, p) => s + (p.amountMinor || 0), 0),
      };
    });
  }, [purchases]);
  const maxE = Math.max(1, ...months.map((m) => m.enrolments)), maxC = Math.max(1, ...months.map((m) => m.collected));
  const pts = (key, max) => months.map((m, i) => `${(i / 5) * 600},${180 - (m[key] / max) * 150}`).join(" ");
  const total = months.reduce((s, m) => s + m.collected, 0);
  return (
    <div className="admin-card admin-chart">
      <div className="admin-card-head">
        <div><h2>Enrolments and collections</h2><p>Last 6 months · {inr(total)} collected</p></div>
        <div className="admin-legend"><span><i className="plum" />Enrolments</span><span><i className="gold" />₹ collected</span></div>
      </div>
      <svg viewBox="0 0 600 200" preserveAspectRatio="none" role="img" aria-label="Enrolments and collections for the last six months">
        <g className="admin-grid-lines"><path d="M0 30H600M0 80H600M0 130H600M0 180H600" /></g>
        <polygon points={`0,180 ${pts("enrolments", maxE)} 600,180`} className="admin-area" />
        <polyline points={pts("enrolments", maxE)} className="admin-line plum" />
        <polyline points={pts("collected", maxC)} className="admin-line gold" />
      </svg>
      <div className="admin-chart-x">{months.map((m) => <span key={m.label} title={`${m.enrolments} enrolments · ${inr(m.collected)}`}>{m.label}</span>)}</div>
    </div>
  );
}

function MothersTable({ rows, purchases, busy, onDecide, onDetails, total, emptyText, compact }) {
  const [query, setQuery] = useState(""), [tab, setTab] = useState("all");
  const purchaseByEmail = useMemo(() => {
    const map = {};
    purchases.forEach((p) => {
      const email = (p.user?.email || p.email || "").toLowerCase();
      if (email && !map[email]) map[email] = p;
    });
    return map;
  }, [purchases]);
  const counts = useMemo(() => rows.reduce((c, r) => ({ ...c, [r.requestStatus]: (c[r.requestStatus] || 0) + 1 }), {}), [rows]);
  const q = query.trim().toLowerCase();
  const shown = rows.filter((r) => (tab === "all" || r.requestStatus === tab) && (!q || [r.name, r.email, r.phone].some((v) => String(v || "").toLowerCase().includes(q))));
  return (
    <div className="admin-card admin-table-card">
      {!compact && (
        <div className="admin-toolbar">
          <div className="admin-tabs" role="tablist" aria-label="Filter by status">
            {[["all", "All", total ?? rows.length], ["pending", "Pending", counts.pending || 0], ["approved", "Approved", counts.approved || 0], ["rejected", "Declined", counts.rejected || 0]].map(([id, label, n]) => (
              <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}>{label} <b>{n}</b></button>
            ))}
          </div>
          <label className="admin-search">
            <Icon name="search" size={16} />
            <span className="sr-only">Search mothers</span>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, email or phone" />
          </label>
        </div>
      )}
      <div className="admin-table-scroll">
        <table className="admin-table">
          <thead><tr><th scope="col">Mother</th><th scope="col">Phone</th><th scope="col">Pregnancy</th><th scope="col">Payment</th><th scope="col">Status</th><th scope="col" className="right">Actions</th></tr></thead>
          <tbody>
            {shown.map((r) => {
              const p = purchaseByEmail[(r.email || "").toLowerCase()], wk = pregnancyWeek(p?.lmpDate);
              return (
                <tr key={r.id}>
                  <th scope="row"><div className="admin-person"><span className={"admin-avatar " + r.requestStatus}>{initials(r.name)}</span><div><strong>{r.name}</strong><small>{r.email}</small></div></div></th>
                  <td>{r.phone || "—"}</td>
                  <td>{wk ? `Week ${wk} · Month ${Math.min(9, Math.ceil(wk / 4))}` : <span className="admin-muted">Not shared</span>}</td>
                  <td>{p ? <>{inr(p.amountMinor, p.currency)} <small className="admin-muted">· {STATUS_LABEL[p.status] || p.status}</small></> : <span className="admin-muted">None</span>}</td>
                  <td><StatusBadge status={r.requestStatus} /></td>
                  <td className="right">
                    <div className="admin-row-actions">
                      {r.requestStatus === "pending" && onDecide && (<>
                        <button className="admin-approve" disabled={!!busy} onClick={() => onDecide(r, "approved")}><Icon name="check" size={15} />Approve</button>
                        <button className="admin-decline" disabled={!!busy} onClick={() => onDecide(r, "rejected")}>Decline</button>
                      </>)}
                      {onDetails && <button className="admin-ghost" onClick={() => onDetails(r, p)}>Details</button>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <ul className="admin-mother-cards" aria-label="Mothers">
          {shown.map((r) => {
            const p = purchaseByEmail[(r.email || "").toLowerCase()], wk = pregnancyWeek(p?.lmpDate);
            const meta = [wk ? `Month ${Math.min(9, Math.ceil(wk / 4))} · Week ${wk}` : null, p ? `${inr(p.amountMinor, p.currency)} UPI` : "Request"].filter(Boolean).join(" · ");
            const pending = r.requestStatus === "pending" && onDecide;
            return (
              <li key={r.id} className={"admin-mother-card" + (pending ? " pending" : "")}>
                <button type="button" className="admin-mother-main" onClick={() => onDetails?.(r, p)} aria-label={`${r.name}, ${STATUS_LABEL[r.requestStatus] || r.requestStatus}. Open details`}>
                  <span className={"admin-avatar " + r.requestStatus}>{initials(r.name)}</span>
                  <span className="admin-mother-text"><strong>{r.name}</strong><small>{meta}</small></span>
                  <StatusBadge status={r.requestStatus} />
                </button>
                {pending && (
                  <div className="admin-mother-actions">
                    <button className="admin-approve" disabled={!!busy} onClick={() => onDecide(r, "approved")}><Icon name="check" size={15} />Approve</button>
                    <button className="admin-decline" disabled={!!busy} onClick={() => onDecide(r, "rejected")}>Decline</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {shown.length === 0 && <p className="admin-empty">{rows.length ? "No mothers match this search or filter." : emptyText}</p>}
      </div>
    </div>
  );
}

function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="admin-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={"admin-modal" + (wide ? " wide" : "")} role="dialog" aria-modal="true" aria-label={title}>
        <div className="admin-modal-head"><h2>{title}</h2><button className="admin-icon-btn" aria-label="Close" onClick={onClose}><Icon name="close" /></button></div>
        {children}
      </div>
    </div>
  );
}

export default function AdminDashboard({ user, token, onLogout, onWebsite }) {
  const [purchases, setPurchases] = useState([]),
    [active, setActive] = useState("overview"),
    [overview, setOverview] = useState(null),
    [requests, setRequests] = useState([]),
    [members, setMembers] = useState([]),
    [page, setPage] = useState(1),
    [total, setTotal] = useState(0),
    [messages, setMessages] = useState([]),
    [notifications, setNotifications] = useState([]),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(""),
    [loading, setLoading] = useState(false),
    [busy, setBusy] = useState(""),
    [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem("adminSidebarCollapsed") === "1"; } catch { return false; } }),
    [navOpen, setNavOpen] = useState(false),
    [decision, setDecision] = useState(null),
    [detail, setDetail] = useState(null),
    [purchaseTab, setPurchaseTab] = useState("pending"),
    [contentWeek, setContentWeek] = useState(1);
  useEffect(() => { try { localStorage.setItem("adminSidebarCollapsed", collapsed ? "1" : "0"); } catch {} }, [collapsed]);
  async function load() {
    setLoading(true);
    setError("");
    try {
      const [o, r, u, m, n, p] = await Promise.all([
        request("/admin/overview", token),
        request("/admin/course-requests", token),
        request("/admin/users?page=" + page, token),
        request("/admin/contact-messages", token),
        request("/notifications", token),
        request("/admin/purchases", token),
      ]);
      setPurchases(p.purchases);
      setOverview(o);
      setRequests(r.requests);
      setMembers(u.users);
      setTotal(u.total);
      setMessages(m.messages);
      setNotifications(n.notifications);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, [token, page]);
  useEffect(() => {
    if (!success && !error) return;
    const t = window.setTimeout(() => { setSuccess(""); setError(""); }, error ? 8000 : 4000);
    return () => window.clearTimeout(t);
  }, [success, error]);
  async function decide(id, status, message) {
    setBusy(id);
    setError("");
    setSuccess("");
    try {
      await request("/admin/course-requests/" + id, token, {
        method: "PATCH",
        body: JSON.stringify({ status, message }),
      });
      await load();
      setSuccess(`Request ${status}.`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }
  async function reviewPurchase(id, status, message) {
    setBusy(id);
    setError("");
    setSuccess("");
    try {
      await request("/admin/purchases/" + id + "/approval", token, {
        method: "PATCH",
        body: JSON.stringify({ status, message }),
      });
      await load();
      setSuccess(
        status === "approved"
          ? "Course activated for this mother."
          : "Access declined. Payment is not automatically refunded.",
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }
  async function markRead(id) {
    try {
      await request("/notifications/" + id + "/read", token, {
        method: "PATCH",
      });
      setNotifications((items) =>
        items.map((n) =>
          n._id === id ? { ...n, readAt: new Date().toISOString() } : n,
        ),
      );
    } catch (e) {
      setError(e.message);
    }
  }
  function go(id) {
    setActive(id);
    setNavOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  const pendingPurchases = purchases.filter(isPendingPurchase);
  const unread = notifications.filter((n) => !n.readAt).length;
  const collected = purchases.filter((p) => p.status === "paid").reduce((s, p) => s + (p.amountMinor || 0), 0);
  const badges = { approvals: pendingPurchases.length, requests: overview?.pending || 0, notifications: unread };
  const queue = [
    ...pendingPurchases.map((p) => ({ key: p._id, kind: "purchase", id: p._id, name: p.user?.name || "Member", sub: `${inr(p.amountMinor, p.currency)} paid · ${p.providerPaymentId || "UPI QR"}`, paid: true })),
    ...requests.filter((r) => r.requestStatus === "pending").map((r) => ({ key: r.id, kind: "request", id: r.id, name: r.name, sub: "Course access request" })),
  ];
  const ask = (kind, id, status, name) => setDecision({ kind, id, status, name });
  const shownPurchases = purchases.filter((p) => purchaseTab === "all" ? true : purchaseTab === "pending" ? isPendingPurchase(p) : p.approvalStatus === purchaseTab);
  const title = sections.find((s) => s[0] === active)?.[1];
  const navItems = (
    <nav className="admin-nav" aria-label="Admin navigation">
      {sections.map(([id, label, group]) => (
        <React.Fragment key={id}>
          {group && <p className="admin-nav-label">{group}</p>}
          <button className={active === id ? "admin-nav-active" : ""} aria-current={active === id ? "page" : undefined} title={collapsed ? label : undefined} onClick={() => go(id)}>
            <Icon name={id} />
            <span className="admin-nav-text">{label}</span>
            {badges[id] > 0 && <b>{badges[id]}</b>}
          </button>
        </React.Fragment>
      ))}
    </nav>
  );
  return (
    <div className={"admin-shell" + (collapsed ? " admin-collapsed" : "") + (navOpen ? " admin-nav-open" : "")}>
      <aside className="admin-sidebar">
        <button className="admin-logo" onClick={onWebsite} title="View website">
          <img src="/garbh-sanskar-logo.png" alt="" />
          <span className="admin-nav-text">Garbh Sanskar<small>Admin console</small></span>
        </button>
        {navItems}
        <div className="admin-side-bottom">
          <button onClick={onWebsite} title={collapsed ? "View website" : undefined}><Icon name="website" /><span className="admin-nav-text">View website</span></button>
          <button onClick={onLogout} title={collapsed ? "Log out" : undefined}><Icon name="logout" /><span className="admin-nav-text">Log out</span></button>
          <button className="admin-collapse" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}><Icon name="collapse" /><span className="admin-nav-text">Collapse</span></button>
        </div>
      </aside>
      <button className="admin-scrim" aria-label="Close menu" onClick={() => setNavOpen(false)} tabIndex={navOpen ? 0 : -1} />
      <main className="admin-main">
        <div className="admin-top">
          <button className="admin-icon-btn admin-menu-btn" aria-label="Open menu" onClick={() => setNavOpen(true)}><Icon name="menu" /></button>
          <p className="admin-crumb">Admin <span>/</span> <strong>{title}</strong></p>
          <button className="admin-refresh" onClick={load} disabled={loading}><span className={loading ? "admin-spin" : ""}><Icon name="refresh" size={16} /></span><span className="admin-refresh-label">{loading ? "Refreshing…" : "Refresh"}</span></button>
          <div className="admin-user">
            <span>{user.name?.charAt(0)?.toUpperCase()}</span>
            <div><strong>{user.name}</strong><small>Administrator</small></div>
          </div>
        </div>
        <div className="admin-body">
          <div className="admin-page" key={active}>
            <div className="admin-heading">
              <div>
                <h1>{active === "overview" ? `Welcome back, ${user.name || "Admin"}` : title}</h1>
                <p>{descriptions[active]}</p>
              </div>
            </div>
            {active === "overview" && (
              <>
                <section className="admin-kpis" aria-label="Key figures">
                  {[
                    ["Mothers", overview?.users, `${overview?.approved ?? "—"} approved`, "users"],
                    ["Paid purchases", overview?.purchases, `${inr(collected)} collected`, "approvals"],
                    ["Waiting for you", overview ? pendingPurchases.length + (overview.pending || 0) : undefined, `${pendingPurchases.length} paid · ${overview?.pending ?? 0} ${(overview?.pending ?? 0) === 1 ? "request" : "requests"}`, pendingPurchases.length ? "approvals" : "requests", true],
                    ["Published lessons", overview?.lessons, `${overview?.courses ?? "—"} course${overview?.courses === 1 ? "" : "s"}`, "content"],
                    ["Messages", overview?.messages, "From the website", "messages"],
                  ].map(([label, value, note, target, warn], i) => (
                    <button key={label} className={"admin-kpi" + (warn && value > 0 ? " warn" : "")} style={{ animationDelay: i * 50 + "ms" }} onClick={() => go(target)}>
                      <span>{label}</span>
                      {value === undefined ? <i className="admin-skeleton" /> : <strong>{value}</strong>}
                      <small>{note}</small>
                    </button>
                  ))}
                </section>
                <section className="admin-split">
                  <EnrolmentChart purchases={purchases} />
                  <div className="admin-card admin-queue">
                    <div className="admin-card-head"><div><h2>Approval queue</h2><p>Paid purchases first, then access requests</p></div>{queue.length > 0 && <span className="admin-count warn">{queue.length} waiting</span>}</div>
                    {queue.slice(0, 5).map((q) => (
                      <div key={q.key} className={"admin-queue-item" + (q.paid ? " paid" : "")}>
                        <div><strong>{q.name}</strong><small>{q.sub}</small></div>
                        <button className="admin-icon-btn approve" aria-label={"Approve " + q.name} disabled={!!busy} onClick={() => ask(q.kind, q.id, "approved", q.name)}><Icon name="check" /></button>
                        <button className="admin-icon-btn decline" aria-label={"Decline " + q.name} disabled={!!busy} onClick={() => ask(q.kind, q.id, "rejected", q.name)}><Icon name="close" /></button>
                      </div>
                    ))}
                    {!loading && queue.length === 0 && <p className="admin-empty">Nothing waiting. You are all caught up.</p>}
                    {queue.length > 5 && <button className="admin-link" onClick={() => go(pendingPurchases.length ? "approvals" : "requests")}>View all {queue.length} →</button>}
                  </div>
                </section>
                <AdminCourseGrid token={token} onOpenWeek={(w) => { setContentWeek(w); go("content"); }} />
                <div className="admin-section-head"><h2>Newest mothers</h2><button className="admin-link" onClick={() => go("users")}>View all →</button></div>
                <MothersTable compact rows={members.slice(0, 5)} purchases={purchases} busy={busy} onDecide={(r, s) => ask("request", r.id, s, r.name)} onDetails={(r, p) => setDetail({ member: r, purchase: p })} emptyText="No members yet." />
              </>
            )}
            {active === "approvals" && (
              <>
                <div className="admin-tabs admin-tabs-bar" role="tablist" aria-label="Filter purchases">
                  {[["pending", "Waiting", pendingPurchases.length], ["approved", "Approved"], ["rejected", "Declined"], ["all", "All", purchases.length]].map(([id, label, n]) => (
                    <button key={id} role="tab" aria-selected={purchaseTab === id} className={purchaseTab === id ? "active" : ""} onClick={() => setPurchaseTab(id)}>{label}{n !== undefined && <b>{n}</b>}</button>
                  ))}
                </div>
                <p className="admin-hint">Only verified paid purchases can be approved. Declining access does not refund a payment.</p>
                {shownPurchases.length === 0 && !loading && <div className="admin-card"><p className="admin-empty">{purchases.length ? "No purchases in this view." : "No purchases yet. Verified payments will appear here for review."}</p></div>}
                <div className="admin-purchase-list">
                  {shownPurchases.map((p) => (
                    <article className="admin-card admin-purchase" key={p._id}>
                      <div className="admin-purchase-top">
                        <div className="admin-person"><span className="admin-avatar">{initials(p.user?.name)}</span><div><strong>{p.user?.name || "Member"}</strong><small>{p.email || p.user?.email} · {p.mobile || p.user?.phone}</small></div></div>
                        <div className="admin-purchase-amount"><strong>{inr(p.amountMinor, p.currency)}</strong><small>{p.course?.title || "Course"}</small></div>
                        <StatusBadge status={p.status === "paid" ? p.approvalStatus || "pending" : p.status} label={p.status === "paid" ? undefined : "Payment " + (STATUS_LABEL[p.status] || p.status).toLowerCase()} />
                      </div>
                      <dl className="admin-purchase-details">
                        <div><dt>Purchase date</dt><dd>{new Date(p.paidAt || p.createdAt).toLocaleString()}</dd></div>
                        <div><dt>Language</dt><dd>{({ en: "English", hi: "Hindi", mr: "Marathi" })[p.language] || p.language || "—"}</dd></div>
                        <div><dt>Expected delivery</dt><dd>{p.expectedDeliveryDate ? new Date(p.expectedDeliveryDate).toLocaleDateString() : "Not provided"}</dd></div>
                        <div><dt>LMP / pregnancy start</dt><dd>{p.lmpDate ? new Date(p.lmpDate).toLocaleDateString() : "Not provided"}</dd></div>
                        <div><dt>Payment method</dt><dd>UPI QR</dd></div>
                        <div><dt>Order · Transaction</dt><dd>{p.providerOrderId} · {p.providerPaymentId || "—"}</dd></div>
                        <div className="full"><dt>Full address</dt><dd>{p.address || "—"}</dd></div>
                      </dl>
                      {p.decisionMessage && <p className="admin-note">“{p.decisionMessage}”</p>}
                      {isPendingPurchase(p) && (
                        <div className="admin-actions">
                          <button className="admin-approve" disabled={!!busy} onClick={() => ask("purchase", p._id, "approved", p.user?.name || "this mother")}><Icon name="check" size={16} />Approve &amp; activate course</button>
                          <button className="admin-decline" disabled={!!busy} onClick={() => ask("purchase", p._id, "rejected", p.user?.name || "this mother")}>Decline access</button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </>
            )}
            {active === "requests" && (
              <MothersTable rows={requests} purchases={purchases} busy={busy} onDecide={(r, s) => ask("request", r.id, s, r.name)} onDetails={(r, p) => setDetail({ member: r, purchase: p })} emptyText="No course requests yet." />
            )}
            {active === "users" && (
              <>
                <MothersTable rows={members} total={total} purchases={purchases} busy={busy} onDecide={(r, s) => ask("request", r.id, s, r.name)} onDetails={(r, p) => setDetail({ member: r, purchase: p })} emptyText="No members to show." />
                <div className="admin-pagination">
                  <span>Showing {members.length ? (page - 1) * 50 + 1 : 0}–{(page - 1) * 50 + members.length} of {total} · search covers this page</span>
                  <div>
                    <button disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>← Previous</button>
                    <b>{page}</b>
                    <button disabled={page * 50 >= total || loading} onClick={() => setPage(page + 1)}>Next →</button>
                  </div>
                </div>
              </>
            )}
            {active === "courses" && (
              <div className="admin-courses">
                <AdminCourses token={token} />
              </div>
            )}
            {active === "content" && <AdminContentManagement token={token} initialWeek={contentWeek} />}
            {active === "messages" && (
              <div className="admin-message-list">
                {messages.length === 0 && !loading && <div className="admin-card"><p className="admin-empty">No messages yet.</p></div>}
                {messages.map((m) => (
                  <article className="admin-card admin-message-card" key={m._id}>
                    <div className="admin-person"><span className="admin-avatar">{initials(m.name)}</span><div><strong>{m.subject}</strong><small>{m.name}{m.email ? " · " + m.email : ""}{m.phone ? " · " + m.phone : ""}{m.createdAt ? " · " + new Date(m.createdAt).toLocaleDateString() : ""}</small></div></div>
                    {m.status && <StatusBadge status={m.status === "new" ? "pending" : "none"} label={m.status} />}
                    <p className="admin-message">{m.message}</p>
                  </article>
                ))}
              </div>
            )}
            {active === "notifications" && (
              <div className="admin-card admin-notifications">
                {notifications.length === 0 && !loading && <p className="admin-empty">No notifications yet.</p>}
                {notifications.map((n) => (
                  <div className={"admin-notification" + (n.readAt ? "" : " unread")} key={n._id}>
                    <i aria-hidden="true" />
                    <div><strong>{n.message}</strong><small>{new Date(n.createdAt).toLocaleString()}</small></div>
                    {!n.readAt && <button className="admin-ghost" onClick={() => markRead(n._id)}>Mark read</button>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
      <nav className="admin-bottom-bar" aria-label="Admin quick navigation">
        {[["overview", "Overview"], ["users", "Members"], ["approvals", "Approvals"], ["content", "Course"]].map(([id, label]) => (
          <button key={id} className={active === id ? "active" : ""} aria-current={active === id ? "page" : undefined} onClick={() => go(id)}><Icon name={id} size={20} />{label}{badges[id] > 0 && <b>{badges[id]}</b>}</button>
        ))}
        <button onClick={() => setNavOpen(true)}><Icon name="more" size={20} />More</button>
      </nav>
      <div className="admin-toasts" aria-live="polite">
        {error && <p className="admin-toast error" role="alert">{error}<button aria-label="Dismiss" onClick={() => setError("")}><Icon name="close" size={14} /></button></p>}
        {success && <p className="admin-toast" role="status"><Icon name="check" size={16} />{success}</p>}
      </div>
      {decision && (
        <Modal title={decision.status === "approved" ? (decision.kind === "purchase" ? "Approve and activate course" : "Approve access request") : (decision.kind === "purchase" ? "Decline course access" : "Decline access request")} onClose={() => setDecision(null)}>
          <form onSubmit={(e) => {
            e.preventDefault();
            const message = new FormData(e.currentTarget).get("message") || "";
            const { kind, id, status } = decision;
            setDecision(null);
            (kind === "purchase" ? reviewPurchase : decide)(id, status, message);
          }}>
            <p className="admin-modal-text">
              {decision.status === "approved"
                ? <>This will {decision.kind === "purchase" ? "activate the course" : "approve course access"} for <strong>{decision.name}</strong> and notify her.</>
                : <>This will decline <strong>{decision.name}</strong>{decision.kind === "purchase" ? ". The payment is not automatically refunded." : "."} She will be notified.</>}
            </p>
            <label>Message to mother <small>(optional)</small>
              <textarea name="message" maxLength="500" rows="3" placeholder="Add a short note she will see in her notification" autoFocus />
            </label>
            <div className="admin-actions end">
              <button type="button" className="admin-ghost" onClick={() => setDecision(null)}>Cancel</button>
              <button className={decision.status === "approved" ? "admin-approve" : "admin-decline solid"}>{decision.status === "approved" ? "Confirm approval" : "Confirm decline"}</button>
            </div>
          </form>
        </Modal>
      )}
      {detail && (
        <Modal title={detail.member.name} onClose={() => setDetail(null)}>
          <dl className="admin-purchase-details single">
            <div><dt>Email</dt><dd>{detail.member.email}</dd></div>
            <div><dt>Phone</dt><dd>{detail.member.phone || "—"}</dd></div>
            <div><dt>Access status</dt><dd><StatusBadge status={detail.member.requestStatus} /></dd></div>
            {detail.member.decisionMessage && <div><dt>Last decision note</dt><dd>{detail.member.decisionMessage}</dd></div>}
            {detail.purchase ? (<>
              <div><dt>Latest purchase</dt><dd>{inr(detail.purchase.amountMinor, detail.purchase.currency)} · {detail.purchase.course?.title || "Course"} · <StatusBadge status={detail.purchase.status === "paid" ? detail.purchase.approvalStatus || "pending" : detail.purchase.status} /></dd></div>
              <div><dt>LMP / pregnancy start</dt><dd>{detail.purchase.lmpDate ? new Date(detail.purchase.lmpDate).toLocaleDateString() : "Not provided"}</dd></div>
              <div><dt>Expected delivery</dt><dd>{detail.purchase.expectedDeliveryDate ? new Date(detail.purchase.expectedDeliveryDate).toLocaleDateString() : "Not provided"}</dd></div>
            </>) : <div><dt>Purchases</dt><dd>No purchase on record</dd></div>}
          </dl>
          <div className="admin-actions end"><button className="admin-ghost" onClick={() => setDetail(null)}>Close</button></div>
        </Modal>
      )}
    </div>
  );
}
