import React, { useEffect, useState } from "react";
import { AdminCourses } from "./CourseCommerce";
import AdminContentManagement from "./AdminContentManagement";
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
const sections = [
  ["overview", "◫", "Overview"],
  ["approvals", "₹", "Course Purchase Requests"],
  ["requests", "◇", "Course requests"],
  ["users", "♙", "Members"],
  ["courses", "▤", "Courses & lessons"],
  ["content", "✦", "Course Content Management"],
  ["messages", "✉", "Contact messages"],
  ["notifications", "♧", "Notifications"],
];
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
    [busy, setBusy] = useState("");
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
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <button className="admin-logo" onClick={onWebsite}>
          <img src="/garbh-sanskar-logo.png" alt="" />
          <span>
            GARBH SANSKAR<small>ADMIN WORKSPACE</small>
          </span>
        </button>
        <p className="admin-nav-label">WORKSPACE</p>
        <nav aria-label="Admin navigation">
          {sections.map(([id, icon, label]) => (
            <button
              key={id}
              className={active === id ? "admin-nav-active" : ""}
              aria-current={active === id ? "page" : undefined}
              onClick={() => {
                setActive(id);
                setError("");
                setSuccess("");
              }}
            >
              <span aria-hidden="true">{icon}</span>
              {label}
              {id === "approvals" &&
                purchases.some(
                  (p) =>
                    p.status === "paid" &&
                    (!p.approvalStatus || p.approvalStatus === "pending"),
                ) && (
                  <b>
                    {
                      purchases.filter(
                        (p) =>
                          p.status === "paid" &&
                          (!p.approvalStatus || p.approvalStatus === "pending"),
                      ).length
                    }
                  </b>
                )}
              {id === "requests" && overview?.pending > 0 && (
                <b>{overview.pending}</b>
              )}
            </button>
          ))}
        </nav>
        <div className="admin-side-bottom">
          <button onClick={onWebsite}>↗ &nbsp; View website</button>
          <button onClick={onLogout}>↪ &nbsp; Log out</button>
        </div>
      </aside>
      <main className="admin-main">
        <header className="admin-top">
          <div>
            <p className="admin-eyebrow">GARBH SANSKAR CENTRE</p>
            <strong>Admin workspace</strong>
          </div>
          <div className="admin-user">
            <span>{user.name?.charAt(0)?.toUpperCase()}</span>
            <div>
              <strong>{user.name}</strong>
              <small>Administrator</small>
            </div>
          </div>
        </header>
        <div className="admin-body">
          <div className="admin-heading">
            <div>
              <p className="admin-eyebrow">✦ &nbsp; CENTRE MANAGEMENT</p>
              <h1>{sections.find((s) => s[0] === active)?.[2]}</h1>
              <p>
                {active === "overview"
                  ? "A clear view of your community and course activity."
                  : active === "approvals"
                    ? "Review successful UPI QR payments and activate course access."
                  : active === "requests"
                    ? "Review course access requests from members."
                    : active === "users"
                      ? "View registered member accounts."
                      : active === "courses"
                        ? "Manage the course catalogue and weekly content."
                        : active === "content"
                          ? "Build weekly videos, daily activities and release schedules."
                        : active === "messages"
                          ? "Read enquiries received through the website."
                          : "Updates from your centre workspace."}
              </p>
            </div>
            <button className="admin-refresh" onClick={load} disabled={loading}>
              {loading ? "Refreshing…" : "↻  Refresh"}
            </button>
          </div>
          {error && (
            <p className="admin-alert" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p className="admin-success" role="status">
              {success}
            </p>
          )}
          {active === "overview" && (
            <>
              <div className="admin-welcome">
                <div>
                  <p>YOUR CENTRE AT A GLANCE</p>
                  <h2>Welcome back, {user.name}.</h2>
                  <span>
                    Manage your members, learning content and enquiries in one
                    place.
                  </span>
                </div>
                <span aria-hidden="true">✳</span>
              </div>
              <div className="admin-stats">
                {[
                  ["♙", "Registered members", overview?.users, "users"],
                  ["◇", "Pending requests", overview?.pending, "requests"],
                  ["♡", "Approved members", overview?.approved, "users"],
                  ["▤", "Courses", overview?.courses, "courses"],
                  ["▷", "Published lessons", overview?.lessons, "courses"],
                  ["✉", "Contact messages", overview?.messages, "messages"],
                  ["₹", "Paid purchases", overview?.purchases, "approvals"],
                ].map(([icon, label, value, target]) => (
                  <button
                    key={label}
                    className="admin-stat"
                    onClick={() => setActive(target)}
                  >
                    <span className="admin-stat-icon">{icon}</span>
                    <span>{label}</span>
                    <strong>{value ?? "—"}</strong>
                    <small>View details →</small>
                  </button>
                ))}
              </div>
              <div className="admin-box">
                <div className="admin-box-head">
                  <div>
                    <h2>Recent course requests</h2>
                    <p>New requests waiting for your review.</p>
                  </div>
                  <button onClick={() => setActive("requests")}>
                    View all →
                  </button>
                </div>
                {requests
                  .filter((r) => r.requestStatus === "pending")
                  .slice(0, 4)
                  .map((r) => (
                    <div className="admin-item" key={r.id}>
                      <div>
                        <strong>{r.name}</strong>
                        <small>{r.email}</small>
                      </div>
                      <span className="admin-status pending">Pending</span>
                    </div>
                  ))}
                {!loading &&
                  !requests.some((r) => r.requestStatus === "pending") && (
                    <p className="admin-empty">No pending requests.</p>
                  )}
              </div>
            </>
          )}
          {active === "approvals" && (
            <div className="admin-box">
              <div className="admin-box-head">
                <div>
                  <h2>Course Purchase Requests</h2>
                  <p>
                    Only verified paid purchases can be approved. Declining
                    access does not refund a payment.
                  </p>
                </div>
              </div>
              {purchases.length === 0 && !loading && (
                <p className="admin-empty">
                  No purchases yet. Verified payments will appear here for
                  review.
                </p>
              )}
              {purchases.map((p) => (
                <article className="admin-request" key={p._id}>
                  <div className="admin-request-info">
                    <div>
                      <strong>
                        {p.user?.name || "Member"} ·{" "}
                        {p.course?.title || "Course"}
                      </strong>
                      <small>
                        {p.email || p.user?.email} · {p.mobile || p.user?.phone}
                      </small>
                    </div>
                    <span
                      className={
                        "admin-status " + (p.approvalStatus || "pending")
                      }
                    >
                      {p.status === "paid"
                        ? p.approvalStatus || "pending"
                        : p.status}
                    </span>
                  </div>
                  <p>
                    {new Intl.NumberFormat("en-IN", {
                      style: "currency",
                      currency: p.currency,
                    }).format(p.amountMinor / 100)}{" "}
                    · Payment: {p.status}
                  </p>
                  <small>
                    Order: {p.providerOrderId} · Transaction:{" "}
                    {p.providerPaymentId || "—"}
                  </small>
                  <div className="admin-purchase-details">
                    <p><strong>Purchase date</strong>{new Date(p.paidAt || p.createdAt).toLocaleString()}</p>
                    <p><strong>Language</strong>{({en:"English",hi:"Hindi",mr:"Marathi"})[p.language] || p.language}</p>
                    <p><strong>Full address</strong>{p.address}</p>
                    <p><strong>Expected delivery</strong>{p.expectedDeliveryDate ? new Date(p.expectedDeliveryDate).toLocaleDateString() : "Not provided"}</p>
                    <p><strong>LMP / pregnancy start</strong>{p.lmpDate ? new Date(p.lmpDate).toLocaleDateString() : "Not provided"}</p>
                    <p><strong>Payment method</strong>UPI QR</p>
                  </div>
                  {p.decisionMessage && <p>{p.decisionMessage}</p>}
                  {p.status === "paid" &&
                    (!p.approvalStatus || p.approvalStatus === "pending") && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          reviewPurchase(
                            p._id,
                            e.nativeEvent.submitter.value,
                            new FormData(e.currentTarget).get("message") || "",
                          );
                        }}
                      >
                        <label>
                          Message to mother
                          <textarea name="message" maxLength="500" rows="2" />
                        </label>
                        <div className="admin-actions">
                          <button
                            className="admin-primary"
                            value="approved"
                            disabled={!!busy}
                          >
                            Approve & activate course
                          </button>
                          <button
                            className="admin-outline"
                            value="rejected"
                            disabled={!!busy}
                          >
                            Decline access
                          </button>
                        </div>
                      </form>
                    )}
                </article>
              ))}
            </div>
          )}
          {active === "requests" && (
            <div className="admin-box">
              <div className="admin-box-head">
                <div>
                  <h2>Course requests</h2>
                  <p>Showing up to 200 recent requests.</p>
                </div>
              </div>
              {requests.length === 0 && !loading ? (
                <p className="admin-empty">No course requests yet.</p>
              ) : (
                requests.map((r) => (
                  <article className="admin-request" key={r.id}>
                    <div className="admin-request-info">
                      <div>
                        <strong>{r.name}</strong>
                        <small>
                          {r.email}
                          {r.phone ? " · " + r.phone : ""}
                        </small>
                      </div>
                      <span className={"admin-status " + r.requestStatus}>
                        {r.requestStatus}
                      </span>
                    </div>
                    {r.decisionMessage && <p>{r.decisionMessage}</p>}
                    {r.requestStatus === "pending" && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const action = e.nativeEvent.submitter?.value;
                          decide(
                            r.id,
                            action,
                            new FormData(e.currentTarget).get("message") || "",
                          );
                        }}
                      >
                        <label>
                          Optional message
                          <textarea
                            name="message"
                            maxLength="500"
                            rows="2"
                            placeholder="Add a note for this member"
                          />
                        </label>
                        <div className="admin-actions">
                          <button
                            className="admin-primary"
                            name="action"
                            value="approved"
                            disabled={!!busy}
                          >
                            Approve
                          </button>
                          <button
                            className="admin-outline"
                            name="action"
                            value="rejected"
                            disabled={!!busy}
                          >
                            Reject
                          </button>
                        </div>
                      </form>
                    )}
                  </article>
                ))
              )}
            </div>
          )}
          {active === "users" && (
            <div className="admin-box">
              <div className="admin-box-head">
                <div>
                  <h2>Members</h2>
                  <p>{total} registered members</p>
                </div>
              </div>
              {members.length === 0 && !loading ? (
                <p className="admin-empty">No members to show.</p>
              ) : (
                members.map((m) => (
                  <div className="admin-item" key={m.id}>
                    <div>
                      <strong>{m.name}</strong>
                      <small>
                        {m.email}
                        {m.phone ? " · " + m.phone : ""}
                      </small>
                    </div>
                    <span className={"admin-status " + m.requestStatus}>
                      {m.requestStatus === "none"
                        ? "No request"
                        : m.requestStatus}
                    </span>
                  </div>
                ))
              )}
              <div className="admin-pagination">
                <button
                  disabled={page <= 1 || loading}
                  onClick={() => setPage(page - 1)}
                >
                  ← Previous
                </button>
                <span>Page {page}</span>
                <button
                  disabled={page * 50 >= total || loading}
                  onClick={() => setPage(page + 1)}
                >
                  Next →
                </button>
              </div>
            </div>
          )}
          {active === "courses" && (
            <div className="admin-courses">
              <AdminCourses token={token} />
            </div>
          )}
          {active === "content" && <AdminContentManagement token={token} />}
          {active === "messages" && (
            <div className="admin-box">
              <div className="admin-box-head">
                <div>
                  <h2>Contact messages</h2>
                  <p>Showing up to 200 recent enquiries.</p>
                </div>
              </div>
              {messages.length === 0 && !loading ? (
                <p className="admin-empty">No messages yet.</p>
              ) : (
                messages.map((m) => (
                  <article className="admin-request" key={m._id}>
                    <div className="admin-request-info">
                      <div>
                        <strong>{m.subject}</strong>
                        <small>
                          {m.name} · {m.email}
                        </small>
                      </div>
                      <span className="admin-status">{m.status}</span>
                    </div>
                    <p className="admin-message">{m.message}</p>
                  </article>
                ))
              )}
            </div>
          )}
          {active === "notifications" && (
            <div className="admin-box">
              <div className="admin-box-head">
                <div>
                  <h2>Notifications</h2>
                  <p>Latest updates for your account.</p>
                </div>
              </div>
              {notifications.length === 0 && !loading ? (
                <p className="admin-empty">No notifications yet.</p>
              ) : (
                notifications.map((n) => (
                  <div className="admin-item" key={n._id}>
                    <div>
                      <strong>{n.message}</strong>
                      <small>{new Date(n.createdAt).toLocaleString()}</small>
                    </div>
                    {!n.readAt && (
                      <button
                        className="admin-outline"
                        onClick={() => markRead(n._id)}
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
