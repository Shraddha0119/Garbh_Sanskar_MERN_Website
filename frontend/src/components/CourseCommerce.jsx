import React, { useEffect, useState } from "react";
import DemoPurchaseFlow from "./DemoPurchaseFlow";
import MotherJourneyDashboard from "./MotherJourneyDashboard";
import "./purchase.css";
import "./journey-reference.css";
const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
async function api(path, token, options = {}) {
  const res = await fetch(API + path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Please try again.");
  return data;
}
export function CourseCatalogue({ token, onLogin, onDashboard }) {
  const [courses, setCourses] = useState([]),
    [selected, setSelected] = useState(null),
    [purchasing, setPurchasing] = useState(null),
    [error, setError] = useState("");
  useEffect(() => {
    api("/courses")
      .then((x) => {
        setCourses(x.courses);
        const resumeId = new URLSearchParams(window.location.search).get(
          "resume",
        );
        const resumeCourse = x.courses.find((course) => course._id === resumeId);
        if (token && resumeCourse) {
          setPurchasing(resumeCourse);
          window.history.replaceState({}, "", "/courses");
        }
      })
      .catch(() => setError("Course information is temporarily unavailable."));
  }, [token]);
  if (purchasing)
    return (
      <DemoPurchaseFlow
        course={purchasing}
        token={token}
        onClose={() => setPurchasing(null)}
        onDashboard={onDashboard}
      />
    );
  return (
    <section
      className="course-compact wrap"
      id="courses"
      aria-label="Garbh Sanskar courses"
    >
      <p className="home-kicker">✦ &nbsp; OUR COURSE</p>
      {courses.length ? (
        courses.map((c) => (
          <article className="panel course-sale-card" key={c._id}>
            <h3>{c.title}</h3>
            <p>{c.description}</p>
            <p>
              <strong>
                {new Intl.NumberFormat("en-IN", {
                  style: "currency",
                  currency: c.currency,
                }).format(c.priceMinor / 100)}
              </strong>{" "}
              · {c.durationWeeks} weeks · {c.videoCount} videos
            </p>
            {c.benefits?.length > 0 && (
              <ul>
                {c.benefits.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
            <div className="actions">
              <button className="outline" onClick={() => setSelected(c)}>
                Course details
              </button>
              <button
                className="home-button"
                onClick={() => (token ? setPurchasing(c) : onLogin())}
              >
                Purchase Course →
              </button>
            </div>
          </article>
        ))
      ) : (
        <div className="panel">
          <h3>Full Garbh Sanskar Course</h3>
          <p>A planned nine-month program for expecting mothers.</p>
          <p>
            <strong>Planned price: ₹4,999</strong> · 9 months · 36 weeks · 36
            planned videos · 7 daily activity slots per week
          </p>
          <p>{error || "The centre has not published this course yet."}</p>
          <button className="home-button" disabled>
            Purchase Course
          </button>
        </div>
      )}
      {selected && (
        <div className="panel" id="course-details">
          <h3>{selected.title}</h3>
          <p>{selected.description}</p>
          <p>
            <strong>
              {new Intl.NumberFormat("en-IN", {
                style: "currency",
                currency: selected.currency,
              }).format(selected.priceMinor / 100)}
            </strong>{" "}
            · 9 months · 36 weekly sessions · 252 daily activity slots
          </p>
          <button
            className="home-button"
            onClick={() => (token ? setPurchasing(selected) : onLogin())}
          >
            Purchase Course →
          </button>
          <p>
            Pay by UPI QR. Course access begins after payment verification and admin approval.
          </p>
        </div>
      )}
    </section>
  );
}
export function MyCourses({ token }) {
  const [items, setItems] = useState([]),
    [incomplete, setIncomplete] = useState(null),
    [course, setCourse] = useState(null),
    [error, setError] = useState("");
  async function refresh() {
    try {
      const d = await api("/my-courses", token);
      const paidPurchases = d.purchases.filter(
        (purchase) => purchase.status === "paid",
      );
      setItems(paidPurchases);
      setIncomplete(
        d.purchases.find((purchase) =>
          ["pending", "failed"].includes(purchase.status),
        ) || null,
      );
      const activePurchase = paidPurchases.find(
        (purchase) =>
          purchase.status === "paid" &&
          purchase.approvalStatus === "approved",
      );
      if (activePurchase) {
        setCourse(await api("/my-courses/" + activePurchase.course._id, token));
      } else {
        setCourse(null);
      }
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    refresh();
  }, [token]);
  async function open(id) {
    try {
      setCourse(await api("/my-courses/" + id, token));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  async function toggle(lesson, activity, completed, started = false) {
    try {
      await api(
        `/my-courses/${course.course._id}/lessons/${lesson._id}/activities/${activity._id}`,
        token,
        { method: "PUT", body: JSON.stringify({ completed, started }) },
      );
      await open(course.course._id);
    } catch (e) {
      setError(e.message);
    }
  }
  async function completeVideo(lesson) {
    try {
      await api(
        `/my-courses/${course.course._id}/lessons/${lesson._id}/video-progress`,
        token,
        { method: "PUT", body: JSON.stringify({ completed: true }) },
      );
      await open(course.course._id);
    } catch (e) {
      setError(e.message);
    }
  }
  async function dismissAnnouncement(announcement) {
    try {
      await api(
        `/my-courses/${course.course._id}/announcements/${announcement._id}`,
        token,
        { method: "PUT", body: JSON.stringify({ dismissed: true }) },
      );
      await open(course.course._id);
    } catch (e) {
      setError(e.message);
    }
  }
  async function readAnnouncement(announcement) {
    try {
      await api(
        `/my-courses/${course.course._id}/announcements/${announcement._id}`,
        token,
        { method: "PUT", body: JSON.stringify({ read: true }) },
      );
      await open(course.course._id);
    } catch (e) {
      setError(e.message);
    }
  }
  async function media(lesson, kind, id) {
    try {
      const response = await fetch(
        `${API}/my-courses/${course.course._id}/lessons/${lesson._id}/media/${kind}/${id}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const data = response.ok ? null : await response.json();
      if (!response.ok)
        throw Error(data?.error || "This material is not available.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(url), 120000);
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <div className="panel my-journey">
      <div className="journey-title">
        <div>
          <p className="home-kicker">✦ MY PREGNANCY JOURNEY</p>
          <h3>My Courses</h3>
        </div>
        <button className="outline" onClick={refresh}>
          Refresh status
        </button>
      </div>
      {error && (
        <p className="purchase-error" role="alert">
          {error}
        </p>
      )}
      {items.length === 0 ? (
        <div className="incomplete-purchase">
          <p>
            {incomplete
              ? "Your purchase details are saved, but payment is not complete."
              : "No active course yet. Visit Courses to begin."}
          </p>
          {incomplete && (
            <button
              className="outline"
              onClick={() =>
                window.location.assign(
                  `/courses?resume=${incomplete.course._id}`,
                )
              }
            >
              Continue payment →
            </button>
          )}
        </div>
      ) : (
        items.map((p) => (
          <div className="request" key={p._id}>
            <div>
              <strong>{p.course.title}</strong>
              <p>
                Payment: {p.status === "paid" ? "Successful" : p.status} ·
                Approval: {p.approvalStatus}
              </p>
              <small>Order: {p.providerOrderId}</small>
            </div>
            {p.status === "paid" && p.approvalStatus === "approved" ? (
              <span className="approval-note approved">Course active</span>
            ) : (
              <div className={"approval-note " + p.approvalStatus}>
                <p role="status">
                  {p.status === "failed"
                    ? "Payment could not be confirmed. You can try again or contact the care team."
                    : p.status !== "paid"
                      ? "Payment not completed."
                      : p.approvalStatus === "rejected"
                        ? "Course request rejected."
                        : "Payment received — pending admin approval."}
                </p>
                {p.decisionMessage && <p>{p.decisionMessage}</p>}
              </div>
            )}
          </div>
        ))
      )}
      {!course && items.some((purchase) => purchase.approvalStatus === "pending") && (
        <section className="pending-journey-welcome" aria-label="Course approval status">
          <div className="pending-journey-copy">
            <span className="pending-heart">♡</span>
            <p className="home-kicker">YOUR PLACE IS RESERVED</p>
            <h3>We are preparing your personal journey</h3>
            <p>
              Your payment is safe and your registration is complete. The care
              team is reviewing your course request before your daily activities
              and classes are opened.
            </p>
            <a className="outline" href="https://wa.me/917588801255" target="_blank" rel="noreferrer">
              Need help? Chat on WhatsApp →
            </a>
          </div>
          <div className="pending-journey-steps">
            <div className="complete"><span>✓</span><strong>Account created</strong><small>Your profile is ready</small></div>
            <div className="complete"><span>✓</span><strong>Payment received</strong><small>Your place is reserved</small></div>
            <div className="current"><span>3</span><strong>Approval in progress</strong><small>The centre is reviewing your request</small></div>
            <div><span>4</span><strong>Journey unlocks</strong><small>Activities, classes and support appear here</small></div>
          </div>
        </section>
      )}
      {course && <MotherJourneyDashboard data={course} onToggle={toggle} onMedia={media} onVideoComplete={completeVideo} onDismissAnnouncement={dismissAnnouncement} onReadAnnouncement={readAnnouncement} />}
    </div>
  );
}
export function AdminCourses({ token }) {
  const [courses, setCourses] = useState([]),
    [purchases, setPurchases] = useState([]),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [editing, setEditing] = useState(null),
    [lessons, setLessons] = useState([]),
    [week, setWeek] = useState(1);
  async function load() {
    try {
      const [c, p] = await Promise.all([
        api("/admin/courses", token),
        api("/admin/purchases", token),
      ]);
      setCourses(c.courses);
      setPurchases(p.purchases);
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, [token]);
  async function save(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const data = {
      title: f.get("title"),
      description: f.get("description"),
      benefits: String(f.get("benefits"))
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean),
      priceMinor: Math.round(Number(f.get("price")) * 100),
      currency: "INR",
      durationWeeks: Number(f.get("weeks")),
      videoCount: Number(f.get("videos")),
      published: f.get("published") === "on",
    };
    try {
      await api("/admin/courses" + (editing ? "/" + editing._id : ""), token, {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify(data),
      });
      setMessage("Course saved.");
      setEditing(null);
      e.target.reset();
      await load();
    } catch (err) {
      setError(err.message);
    }
  }
  async function edit(c) {
    setEditing(c);
    try {
      const d = await api(`/admin/courses/${c._id}/lessons`, token);
      setLessons(d.lessons);
    } catch (e) {
      setError(e.message);
    }
  }
  async function saveLesson(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const old = lessons.find((x) => x.week === week);
    const activities = String(f.get("activities"))
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean)
      .map((title, i) => ({
        ...(old?.activities?.[i]?.title === title ? old.activities[i] : {}),
        title,
      }));
    try {
      await api(`/admin/courses/${editing._id}/lessons/${week}`, token, {
        method: "PUT",
        body: JSON.stringify({
          title: f.get("lessonTitle"),
          description: f.get("lessonDescription"),
          videoFile: f.get("videoFile"),
          resources: old?.resources || [],
          activities,
          published: f.get("lessonPublished") === "on",
        }),
      });
      setMessage("Lesson saved.");
      await edit(editing);
    } catch (err) {
      setError(err.message);
    }
  }
  return (
    <div className="panel">
      <h3>Manage courses</h3>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {courses.map((c) => (
        <div className="request" key={c._id}>
          <span>
            {c.title} · ₹{(c.priceMinor / 100).toFixed(2)} ·{" "}
            {c.published ? "Published" : "Draft"}
          </span>
          <button className="outline" onClick={() => edit(c)}>
            Edit
          </button>
        </div>
      ))}
      <form key={editing ? editing._id : "new"} onSubmit={save}>
        <label>
          Course title
          <input
            name="title"
            required
            defaultValue={editing?.title || "Garbh Sanskar: Nine-Month Journey"}
          />
        </label>
        <label>
          Description
          <textarea
            name="description"
            required
            defaultValue={
              editing?.description ||
              "A nine-month Garbh Sanskar learning journey for expecting mothers."
            }
          />
        </label>
        <label>
          Benefits, one per line
          <textarea
            name="benefits"
            defaultValue={editing?.benefits?.join("\n") || ""}
          />
        </label>
        <div className="form-row">
          <label>
            Price (INR)
            <input
              name="price"
              type="number"
              min="0.01"
              step="0.01"
              required
              defaultValue={editing ? editing.priceMinor / 100 : 2}
            />
          </label>
          <label>
            Weeks
            <input
              name="weeks"
              type="number"
              min="1"
              max="52"
              required
              defaultValue={editing?.durationWeeks || 36}
            />
          </label>
          <label>
            Video count
            <input
              name="videos"
              type="number"
              min="0"
              defaultValue={editing?.videoCount || 36}
            />
          </label>
        </div>
        <label className="check">
          <input
            type="checkbox"
            name="published"
            defaultChecked={editing?.published}
          />{" "}
          Publish course details
        </label>
        <button className="button">
          {editing ? "Save course" : "Create course"}
        </button>
        {editing && (
          <button
            type="button"
            className="outline"
            onClick={() => {
              setEditing(null);
              setLessons([]);
            }}
          >
            New course
          </button>
        )}
      </form>
      {editing && (
        <>
          <h3>Manage weekly lessons</h3>
          <label>
            Week
            <select
              value={week}
              onChange={(e) => setWeek(Number(e.target.value))}
            >
              {Array.from({ length: editing.durationWeeks }, (_, i) => (
                <option value={i + 1} key={i}>
                  Week {i + 1}
                </option>
              ))}
            </select>
          </label>
          <form
            key={
              "lesson" +
              editing._id +
              "-" +
              week +
              "-" +
              (lessons.find((x) => x.week === week)?.updatedAt || "new")
            }
            onSubmit={saveLesson}
          >
            <p>
              Files must be placed in the private media directory. Existing
              resources are preserved.
            </p>
            <label>
              Lesson title
              <input
                name="lessonTitle"
                required
                defaultValue={lessons.find((x) => x.week === week)?.title || ""}
              />
            </label>
            <label>
              Description
              <textarea
                name="lessonDescription"
                defaultValue={
                  lessons.find((x) => x.week === week)?.description || ""
                }
              />
            </label>
            <label>
              Private video filename
              <input
                name="videoFile"
                placeholder="week-01.mp4"
                defaultValue={
                  lessons.find((x) => x.week === week)?.videoFile || ""
                }
              />
            </label>
            <label>
              Activities, up to seven titles, one per line
              <textarea
                name="activities"
                defaultValue={
                  lessons
                    .find((x) => x.week === week)
                    ?.activities?.map((a) => a.title)
                    .join("\n") || ""
                }
              />
            </label>
            <label className="check">
              <input
                type="checkbox"
                name="lessonPublished"
                defaultChecked={lessons.find((x) => x.week === week)?.published}
              />{" "}
              Publish lesson
            </label>
            <button className="button">Save lesson</button>
          </form>
        </>
      )}
      <h3>Purchases</h3>
      {purchases.length === 0 ? (
        <p>No purchases yet.</p>
      ) : (
        purchases.map((p) => (
          <p key={p._id}>
            {p.user?.email} · {p.course?.title} · {p.status}
          </p>
        ))
      )}
    </div>
  );
}
