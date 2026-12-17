import React, { useEffect, useMemo, useState } from "react";
import { AdminCourses } from "./CourseCommerce";
import AdminContentManagement from "./AdminContentManagement";
import { CourseStatus } from "./AdminCourseGrid";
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
  videos: "M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM10 9v6l5-3z",
  activities: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  inbox: "M4 13l2.5-8h11L20 13v6H4zM4 13h5l1 2h4l1-2h5",
  announcements: "M4 10v4h3l6 4V6L7 10zM17 9a4 4 0 0 1 0 6",
  pending: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  approved: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l2.5 2.5L16 9.5",
  chevron: "M9 6l6 6-6 6",
};
export function Icon({ name, size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}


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


function MothersTable({ rows, purchases, busy, onDecide, onDetails, total, emptyText, initialTab = "all", hideTabs = false }) {
  const [query, setQuery] = useState(""), [tab, setTab] = useState(initialTab);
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
      <div className="admin-toolbar">
        {!hideTabs && <div className="admin-tabs" role="tablist" aria-label="Filter by status">
          {[["all", "All", total ?? rows.length], ["pending", "Pending", counts.pending || 0], ["approved", "Approved", counts.approved || 0], ["rejected", "Declined", counts.rejected || 0]].map(([id, label, n]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}>{label} <b>{n}</b></button>
          ))}
        </div>}
        <label className="admin-search">
          <Icon name="search" size={16} />
          <span className="sr-only">Search mothers</span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email or phone" />
        </label>
      </div>
      <div className="admin-table-scroll">
        <table className="admin-table">
          <thead><tr><th scope="col">Mother</th><th scope="col">Pregnancy</th><th scope="col">Payment</th><th scope="col">Status</th><th scope="col" className="right"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {shown.map((r) => {
              const p = purchaseByEmail[(r.email || "").toLowerCase()], wk = pregnancyWeek(p?.lmpDate);
              return (
                <tr key={r.id}>
                  <th scope="row"><div className="admin-person"><span className={"admin-avatar " + r.requestStatus}>{initials(r.name)}</span><div><strong>{r.name}</strong><small>{r.email}{r.phone ? " · " + r.phone : ""}</small></div></div></th>
                  <td>{wk ? <>Week {wk} <small className="admin-muted">· Month {Math.min(9, Math.ceil(wk / 4))}</small></> : <span className="admin-muted">—</span>}</td>
                  <td>{p ? <>{inr(p.amountMinor, p.currency)} <small className="admin-muted">· {STATUS_LABEL[p.status] || p.status}</small></> : <span className="admin-muted">—</span>}</td>
                  <td><StatusBadge status={r.requestStatus} /></td>
                  <td className="right">
                    <div className="admin-row-actions">
                      {r.requestStatus === "pending" && onDecide && (<>
                        <button className="admin-approve" disabled={!!busy} onClick={() => onDecide(r, "approved")}><Icon name="check" size={15} />Approve</button>
                        <button className="admin-decline" disabled={!!busy} onClick={() => onDecide(r, "rejected")}>Decline</button>
                      </>)}
                      {onDetails && <button className="admin-ghost" onClick={() => onDetails(r, p)}>View</button>}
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
            const meta = [wk ? `Week ${wk}` : null, p ? inr(p.amountMinor, p.currency) : null].filter(Boolean).join(" · ") || r.email;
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
        {shown.length === 0 && <p className="admin-empty">{rows.length ? "No mothers match this filter." : emptyText}</p>}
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

function Segments({ value, onChange, items, label }) {
  return (
    <div className="admin-segments" role="tablist" aria-label={label}>
      {items.map(([id, text, n]) => (
        <button key={id} role="tab" aria-selected={value === id} className={value === id ? "active" : ""} onClick={() => onChange(id)}>
          {text}{n > 0 && <b>{n}</b>}
        </button>
      ))}
    </div>
  );
}


function PurchaseCard({ p, busy, ask }) {
  return (
    <article className="admin-card admin-purchase">
      <div className="admin-purchase-top">
        <div className="admin-person"><span className={"admin-avatar " + (isPendingPurchase(p) ? "pending" : p.approvalStatus || "")}>{initials(p.user?.name)}</span><div><strong>{p.user?.name || "Member"}</strong><small>{p.course?.title || "Course"}</small></div></div>
        {isPendingPurchase(p) && <span className="admin-action-text">Payment received. Start her course?</span>}
        <StatusBadge status={p.status === "paid" ? p.approvalStatus || "pending" : p.status} label={p.status === "paid" ? undefined : "Payment " + (STATUS_LABEL[p.status] || p.status).toLowerCase()} />
        {isPendingPurchase(p) && (
          <div className="admin-row-actions">
            <button className="admin-approve" disabled={!!busy} onClick={() => ask("purchase", p._id, "approved", p.user?.name || "this mother")}><Icon name="check" size={15} />Approve</button>
            <button className="admin-decline" disabled={!!busy} onClick={() => ask("purchase", p._id, "rejected", p.user?.name || "this mother")}>Decline</button>
          </div>
        )}
      </div>
      <dl className="admin-pay-facts">
        <div><dt>Amount</dt><dd><strong>{inr(p.amountMinor, p.currency)}</strong></dd></div>
        <div><dt>Paid on</dt><dd>{new Date(p.paidAt || p.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</dd></div>
        <div><dt>Transaction ID</dt><dd className="mono">{p.providerPaymentId || "—"}</dd></div>
        <div><dt>Method</dt><dd>UPI QR</dd></div>
        <div><dt>Phone</dt><dd>{p.mobile || p.user?.phone || "—"}</dd></div>
      </dl>
      <details className="admin-more">
        <summary>More details</summary>
        <dl className="admin-purchase-details">
          <div><dt>Email</dt><dd>{p.email || p.user?.email || "—"}</dd></div>
          <div><dt>Order ID</dt><dd>{p.providerOrderId || "—"}</dd></div>
          <div><dt>Language</dt><dd>{({ en: "English", hi: "Hindi", mr: "Marathi" })[p.language] || p.language || "—"}</dd></div>
          <div><dt>Due date</dt><dd>{p.expectedDeliveryDate ? new Date(p.expectedDeliveryDate).toLocaleDateString() : "—"}</dd></div>
          <div><dt>LMP</dt><dd>{p.lmpDate ? new Date(p.lmpDate).toLocaleDateString() : "—"}</dd></div>
          <div className="full"><dt>Address</dt><dd>{p.address || "—"}</dd></div>
        </dl>
      </details>
      {p.decisionMessage && <p className="admin-note">“{p.decisionMessage}”</p>}
    </article>
  );
}

/* Sidebar: five pages. */
const sections = [
  ["overview", "Home", "overview"],
  ["users", "Mothers", "users"],
  ["payments", "Payments", "approvals"],
  ["content", "Course content", "videos"],
  ["courses", "Courses", "courses"],
  ["inbox", "Messages", "inbox"],
];
const CONTENT_TITLE = "Course content";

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
    [purchaseTab, setPurchaseTab] = useState("all"),
    [mothersTab, setMothersTab] = useState("action"),
    [inboxTab, setInboxTab] = useState("messages"),
    [contentTab, setContentTab] = useState("video"),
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
  /* go(page, tab, week): open a page, optionally on one of its tabs (and, for course content, a week). */
  function go(id, sub, week) {
    if (id === "content") { setContentTab(sub || "video"); if (week) setContentWeek(week); }
    if (id === "users") setMothersTab(sub || "action");
    if (id === "payments") setPurchaseTab(sub || "all");
    if (id === "inbox" && sub) setInboxTab(sub);
    setActive(id);
    setNavOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  const pendingPurchases = purchases.filter(isPendingPurchase);
  const pendingRequestRows = requests.filter((r) => r.requestStatus === "pending");
  const pendingRequests = overview?.pending ?? pendingRequestRows.length;
  const unread = notifications.filter((n) => !n.readAt).length;
  const newMessages = messages.filter((m) => m.status === "new").length;
  const collected = purchases.filter((p) => p.status === "paid").reduce((s, p) => s + (p.amountMinor || 0), 0);
  const needsAction = pendingPurchases.length + pendingRequests;
  const badges = { users: pendingRequests, payments: pendingPurchases.length, inbox: unread + newMessages };
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const paidThisMonth = purchases.filter((p) => p.status === "paid" && new Date(p.paidAt || p.createdAt).getTime() >= monthStart);
  const approvedPayments = purchases.filter((p) => p.status === "paid" && p.approvalStatus === "approved").length;
  const ask = (kind, id, status, name) => setDecision({ kind, id, status, name });
  const shownPurchases = purchases.filter((p) => purchaseTab === "all" ? true : purchaseTab === "pending" ? isPendingPurchase(p) : p.approvalStatus === purchaseTab);
  const title = sections.find((s) => s[0] === active)?.[1] || CONTENT_TITLE;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const todos = [
    pendingPurchases.length > 0 && { key: "pay", tone: "warn", icon: "approvals", title: `${pendingPurchases.length} ${pendingPurchases.length === 1 ? "mother has" : "mothers have"} paid`, sub: "Check the payment and start the course.", action: "Review payments", primary: "approve", onClick: () => go("payments", "pending") },
    pendingRequests > 0 && { key: "req", icon: "users", title: `${pendingRequests} new ${pendingRequests === 1 ? "sign-up wants" : "sign-ups want"} access`, sub: "Approve or decline each request.", action: "See requests", primary: "plum", onClick: () => go("users", "action") },
    newMessages > 0 && { key: "msg", icon: "messages", title: `${newMessages} new ${newMessages === 1 ? "message" : "messages"}`, sub: "From the website contact form.", action: "Read", onClick: () => go("inbox", "messages") },
    unread > 0 && { key: "note", icon: "notifications", title: `${unread} unread ${unread === 1 ? "notification" : "notifications"}`, sub: "Updates about payments and members.", action: "Open", onClick: () => go("inbox", "notifications") },
  ].filter(Boolean);
  const navItems = (
    <nav className="admin-nav" aria-label="Admin navigation">
      {sections.map(([id, label, icon]) => (
        <button key={id} className={active === id ? "admin-nav-active" : ""} aria-current={active === id ? "page" : undefined} title={collapsed ? label : undefined} onClick={() => go(id)}>
          <Icon name={icon} />
          <span className="admin-nav-text">{label}</span>
          {badges[id] > 0 && <b>{badges[id]}</b>}
        </button>
      ))}
    </nav>
  );
  const requestRow = (r) => (
    <div className="admin-card admin-purchase" key={r.id}>
      <div className="admin-purchase-top">
        <div className="admin-person"><span className="admin-avatar">{initials(r.name)}</span><div><strong>{r.name}</strong><small>{r.email}{r.phone ? " · " + r.phone : ""}</small></div></div>
        <span className="admin-action-text plum">Signed up. Asking to join.</span>
        <div className="admin-row-actions">
          <button className="admin-approve" disabled={!!busy} onClick={() => ask("request", r.id, "approved", r.name)}><Icon name="check" size={15} />Approve</button>
          <button className="admin-decline" disabled={!!busy} onClick={() => ask("request", r.id, "rejected", r.name)}>Decline</button>
          <button className="admin-ghost" onClick={() => setDetail({ member: r })}>View</button>
        </div>
      </div>
    </div>
  );
  return (
    <div className={"admin-shell" + (collapsed ? " admin-collapsed" : "") + (navOpen ? " admin-nav-open" : "")}>
      <aside className="admin-sidebar">
        <button className="admin-logo" onClick={onWebsite} title="View website">
          <img src="/garbh-sanskar-logo.png" alt="" />
          <span className="admin-nav-text">Garbh Sanskar<small>Admin</small></span>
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
          <h1 className="admin-title">{title}</h1>
          <button className="admin-refresh" onClick={load} disabled={loading} aria-label="Refresh"><span className={loading ? "admin-spin" : ""}><Icon name="refresh" size={16} /></span><span className="admin-refresh-label">{loading ? "Refreshing…" : "Refresh"}</span></button>
          <div className="admin-user" title={user.name}>
            <span>{user.name?.charAt(0)?.toUpperCase()}</span>
            <div><strong>{user.name}</strong><small>Admin</small></div>
          </div>
        </div>
        <div className="admin-body">
          <div className="admin-page" key={active}>
            {active === "overview" && (
              <div className="admin-home">
                <header className="admin-hello">
                  <div>
                    <h2>{greeting}, {user.name || "Admin"}</h2>
                    <p>{!overview ? "Loading your day…" : todos.length ? <>You have <strong>{todos.length} {todos.length === 1 ? "thing" : "things"}</strong> to do today.</> : "Nothing is waiting. You are all caught up."}</p>
                  </div>
                  <div className="admin-quick-add" aria-label="Add something new">
                    <button onClick={() => go("content", "video")}><span>+</span>Weekly video</button>
                    <button onClick={() => go("content", "activities")}><span>+</span>Daily activity</button>
                    <button onClick={() => go("content", "announcements")}><span>+</span>Announcement</button>
                  </div>
                </header>
                <section className="admin-numbers" aria-label="Key figures">
                  {[
                    ["Total mothers", overview?.users, "", () => go("users", "all")],
                    ["Approved", overview?.approved, "ok", () => go("users", "active")],
                    ["Waiting", overview ? needsAction : undefined, "warn", () => (pendingPurchases.length ? go("payments", "pending") : go("users", "action"))],
                    ["Collected", overview ? inr(collected) : undefined, "", () => go("payments", "all")],
                  ].map(([label, value, tone, onClick]) => (
                    <button key={label} className={"admin-number " + tone} onClick={onClick}>
                      {value === undefined ? <i className="admin-skeleton" /> : <strong>{value}</strong>}
                      <span>{label}</span>
                    </button>
                  ))}
                </section>
                <div className="admin-home-grid">
                  <section className="admin-card admin-todo-card" aria-label="To do today">
                    <div className="admin-card-head"><h2>To do today</h2>{todos.length > 0 && <span className="admin-count">{todos.length}</span>}</div>
                    {todos.length === 0 && overview && <div className="admin-todo done"><span className="admin-todo-icon"><Icon name="approved" size={20} /></span><div><strong>All done</strong><small>No payments, requests or messages are waiting.</small></div></div>}
                    {todos.map((t, i) => (
                      <div key={t.key} className={"admin-todo" + (t.tone ? " " + t.tone : "")} style={{ animationDelay: i * 60 + "ms" }}>
                        <span className="admin-todo-icon"><Icon name={t.icon} size={20} /></span>
                        <div><strong>{t.title}</strong><small>{t.sub}</small></div>
                        <button className={t.primary === "approve" ? "admin-approve" : t.primary === "plum" ? "admin-primary" : "admin-ghost"} onClick={t.onClick}>{t.action}</button>
                      </div>
                    ))}
                  </section>
                  <CourseStatus token={token} onAddVideo={(w) => go("content", "video", w)} onAddActivity={(w) => go("content", "activities", w)} />
                </div>
              </div>
            )}
            {active === "users" && (
              <>
                <Segments label="Show" value={mothersTab} onChange={setMothersTab} items={[["action", "Needs action", pendingRequests], ["active", "Active"], ["all", "All mothers"]]} />
                {mothersTab === "action" && (
                  <div className="admin-purchase-list">
                    {!loading && pendingRequestRows.length === 0 && <div className="admin-card"><p className="admin-empty">No sign-up requests waiting.{pendingPurchases.length > 0 && <> {pendingPurchases.length} payments are waiting in <button className="admin-link" onClick={() => go("payments", "pending")}>Payments</button>.</>}</p></div>}
                    {pendingRequestRows.map(requestRow)}
                  </div>
                )}
                {mothersTab === "active" && (
                  <MothersTable key="active" hideTabs rows={members.filter((m) => m.requestStatus === "approved")} purchases={purchases} busy={busy} onDecide={(r, s) => ask("request", r.id, s, r.name)} onDetails={(r, p) => setDetail({ member: r, purchase: p })} emptyText="No mothers yet." />
                )}
                {mothersTab === "all" && (
                  <>
                    <MothersTable key="all" rows={members} total={total} purchases={purchases} busy={busy} onDecide={(r, s) => ask("request", r.id, s, r.name)} onDetails={(r, p) => setDetail({ member: r, purchase: p })} emptyText="No mothers yet." />
                    <div className="admin-pagination">
                      <span>{members.length ? (page - 1) * 50 + 1 : 0}–{(page - 1) * 50 + members.length} of {total}</span>
                      <div>
                        <button disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>← Prev</button>
                        <b>{page}</b>
                        <button disabled={page * 50 >= total || loading} onClick={() => setPage(page + 1)}>Next →</button>
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
            {active === "payments" && (
              <>
                <section className="admin-pay-summary" aria-label="Payment summary">
                  <div><span>Total collected</span><strong>{inr(collected)}</strong></div>
                  <div><span>This month</span><strong>{inr(paidThisMonth.reduce((s, p) => s + (p.amountMinor || 0), 0))}</strong><small>{paidThisMonth.length} {paidThisMonth.length === 1 ? "payment" : "payments"}</small></div>
                  <div className={pendingPurchases.length ? "warn" : ""}><span>Waiting approval</span><strong>{pendingPurchases.length}</strong></div>
                  <div className="ok"><span>Approved</span><strong>{approvedPayments}</strong></div>
                </section>
                <div className="admin-filter-row">
                  <div className="admin-tabs" role="tablist" aria-label="Filter payments">
                    {[["all", "All", purchases.length], ["pending", "Waiting", pendingPurchases.length], ["approved", "Approved"], ["rejected", "Declined"]].map(([id, label, n]) => (
                      <button key={id} role="tab" aria-selected={purchaseTab === id} className={purchaseTab === id ? "active" : ""} onClick={() => setPurchaseTab(id)}>{label}{n !== undefined && <b>{n}</b>}</button>
                    ))}
                  </div>
                </div>
                {shownPurchases.length === 0 && !loading && <div className="admin-card"><p className="admin-empty">{purchases.length ? "No payments in this view." : "No payments yet."}</p></div>}
                <div className="admin-purchase-list">{shownPurchases.map((p) => <PurchaseCard key={p._id} p={p} busy={busy} ask={ask} />)}</div>
              </>
            )}
            {active === "courses" && (
              <div className="admin-courses">
                <AdminCourses token={token} />
              </div>
            )}
            {active === "content" && <AdminContentManagement token={token} initialWeek={contentWeek} tab={contentTab} onTab={setContentTab} />}
            {active === "inbox" && (
              <>
                <Segments label="Messages" value={inboxTab} onChange={setInboxTab} items={[["messages", "Website messages", newMessages], ["notifications", "Notifications", unread]]} />
                {inboxTab === "messages" && (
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
                {inboxTab === "notifications" && (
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
              </>
            )}
          </div>
        </div>
      </main>
      <nav className="admin-bottom-bar" aria-label="Admin quick navigation">
        {[["overview", "Home", "overview"], ["users", "Mothers", "users"], ["payments", "Payments", "approvals"], ["content", "Content", "videos"]].map(([id, label, icon]) => (
          <button key={id} className={active === id ? "active" : ""} aria-current={active === id ? "page" : undefined} onClick={() => go(id)}><Icon name={icon} size={20} />{label}{badges[id] > 0 && <b>{badges[id]}</b>}</button>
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
              <textarea name="message" maxLength="500" rows="3" placeholder="Short note she will see" autoFocus />
            </label>
            <div className="admin-actions end">
              <button type="button" className="admin-ghost" onClick={() => setDecision(null)}>Cancel</button>
              <button className={decision.status === "approved" ? "admin-approve" : "admin-decline solid"}>{decision.status === "approved" ? "Approve" : "Decline"}</button>
            </div>
          </form>
        </Modal>
      )}
      {detail && (
        <Modal title={detail.member.name} onClose={() => setDetail(null)}>
          <dl className="admin-purchase-details single">
            <div><dt>Email</dt><dd>{detail.member.email}</dd></div>
            <div><dt>Phone</dt><dd>{detail.member.phone || "—"}</dd></div>
            <div><dt>Access</dt><dd><StatusBadge status={detail.member.requestStatus} /></dd></div>
            {detail.member.decisionMessage && <div><dt>Last note</dt><dd>{detail.member.decisionMessage}</dd></div>}
            {detail.purchase ? (<>
              <div><dt>Latest purchase</dt><dd>{inr(detail.purchase.amountMinor, detail.purchase.currency)} · {detail.purchase.course?.title || "Course"} · <StatusBadge status={detail.purchase.status === "paid" ? detail.purchase.approvalStatus || "pending" : detail.purchase.status} /></dd></div>
              <div><dt>LMP</dt><dd>{detail.purchase.lmpDate ? new Date(detail.purchase.lmpDate).toLocaleDateString() : "—"}</dd></div>
              <div><dt>Due date</dt><dd>{detail.purchase.expectedDeliveryDate ? new Date(detail.purchase.expectedDeliveryDate).toLocaleDateString() : "—"}</dd></div>
            </>) : <div><dt>Purchases</dt><dd>None</dd></div>}
          </dl>
          <div className="admin-actions end"><button className="admin-ghost" onClick={() => setDetail(null)}>Close</button></div>
        </Modal>
      )}
    </div>
  );
}
