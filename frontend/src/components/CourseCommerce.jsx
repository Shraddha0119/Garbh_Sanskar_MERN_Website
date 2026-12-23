import React, { useEffect, useState } from "react";
import DemoPurchaseFlow from "./DemoPurchaseFlow";
import MotherJourneyDashboard from "./MotherJourneyDashboard";
import { useI18n } from "../i18n";
import TranslationFields, { readTranslations } from "./TranslationFields";
const COURSE_TRANSLATION_FIELDS = [
  { name: "title", label: "Course title", maxLength: 150 },
  { name: "description", label: "Description", multiline: true, maxLength: 3000 },
  { name: "benefits", label: "Benefits, one per line", list: true },
];
const LESSON_TRANSLATION_FIELDS = [
  { name: "title", label: "Lesson title", maxLength: 150 },
  { name: "description", label: "Description", multiline: true, maxLength: 3000 },
];
import "./purchase.css";
import "./journey-reference.css";
import "./course-page.css";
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
  const { t, tc } = useI18n();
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
  const money = (c) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: c.currency || "INR", maximumFractionDigits: 0 }).format(c.priceMinor / 100);
  const buy = (c) => (token ? setPurchasing(c) : onLogin());
  const showDetails = (c) => {
    setSelected(c);
    requestAnimationFrame(() => document.getElementById("course-details")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const Check = () => (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" /></svg>
  );
  const stats = (c) => [
    [c.durationWeeks || 36, t("weekly lessons")],
    [(c.durationWeeks || 36) * 7, t("guided activities")],
    [c.videoCount || c.durationWeeks || 36, t("recorded videos")],
    [3, t("languages")],
  ];
  return (
    <div className="cp-page" id="courses">
      <section className="cp-hero">
        <div className="wrap cp-hero-inner">
          <nav className="cp-crumbs" aria-label={t("Breadcrumb")}>
            <a href="/">{t("Home")}</a> / <span aria-current="page">{t("Course")}</span>
          </nav>
          <p className="home-kicker">✦ &nbsp; {t("OUR COURSE")}</p>
          <h1>{t("One gentle course for all nine months")}</h1>
          <p className="cp-lead">{t("A weekly lesson and a short daily activity, planned month by month, so you and your baby grow calmer together.")}</p>
        </div>
      </section>

      <section className="wrap cp-body" aria-label={t("Garbh Sanskar courses")}>
        {courses.length ? (
          courses.map((c) => (
            <article className="cp-card" key={c._id}>
              <div className="cp-main">
                <span className="cp-tag">{t("9-month program")}</span>
                <h2>{tc(c, "title")}</h2>
                <p className="cp-desc">{tc(c, "description")}</p>
                <dl className="cp-stats">
                  {stats(c).map(([n, label]) => (
                    <div key={label}><dt>{n}</dt><dd>{label}</dd></div>
                  ))}
                </dl>
                {tc(c, "benefits")?.length > 0 && (
                  <>
                    <h3>{t("What you get")}</h3>
                    <ul className="cp-benefits">
                      {tc(c, "benefits").map((b) => (
                        <li key={b}><Check />{b}</li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
              <aside className="cp-buy" aria-label={t("Price")}>
                <p className="cp-price-label">{t("One-time price")}</p>
                <p className="cp-price">{money(c)}</p>
                <p className="cp-price-note">{t("Full access for {n} weeks", { n: c.durationWeeks || 36 })}</p>
                <button className="home-button cp-buy-btn" onClick={() => buy(c)}>
                  {t("Purchase Course")} →
                </button>
                <button className="cp-link-btn" onClick={() => showDetails(c)}>
                  {t("Course details")}
                </button>
                <ul className="cp-trust">
                  <li><Check />{t("Pay by UPI QR")}</li>
                  <li><Check />{t("Confirmed by our team")}</li>
                  <li><Check />{t("English, Hindi and Marathi")}</li>
                </ul>
                <a className="cp-help" href="https://wa.me/917588801255?text=Hello%2C%20I%20would%20like%20to%20know%20more%20about%20Garbh%20Sanskar." target="_blank" rel="noreferrer">
                  {t("Questions? Chat on WhatsApp")}
                </a>
              </aside>
              <div className="cp-mbar" aria-hidden="true">
                <span><small>{t("One-time price")}</small><strong>{money(c)}</strong></span>
                <button className="home-button" tabIndex={-1} onClick={() => buy(c)}>{t("Purchase Course")} →</button>
              </div>
            </article>
          ))
        ) : (
          <article className="cp-card">
            <div className="cp-main">
              <h2>{t("Full Garbh Sanskar Course")}</h2>
              <p className="cp-desc">{t("A planned nine-month program for expecting mothers.")}</p>
              <p><strong>{t("Planned price: ₹4,999")}</strong> · {t("9 months · 36 weeks · 36 planned videos · 7 daily activity slots per week")}</p>
              <p>{t(error || "The centre has not published this course yet.")}</p>
            </div>
            <aside className="cp-buy">
              <button className="home-button cp-buy-btn" disabled>{t("Purchase Course")}</button>
            </aside>
          </article>
        )}

        <section className="cp-steps" aria-labelledby="cp-steps-title">
          <h2 id="cp-steps-title">{t("How it works")}</h2>
          <ol>
            <li><b>1</b><h3>{t("Create your account")}</h3><p>{t("Sign up with your mobile number or email in a minute.")}</p></li>
            <li><b>2</b><h3>{t("Pay by UPI")}</h3><p>{t("Scan the QR code and share your payment reference.")}</p></li>
            <li><b>3</b><h3>{t("Start learning")}</h3><p>{t("Once our team confirms, your weekly lessons open in your dashboard.")}</p></li>
          </ol>
        </section>

        <section className="cp-months" aria-labelledby="cp-months-title">
          <h2 id="cp-months-title">{t("Your nine months, step by step")}</h2>
          <div className="cp-month-grid">
            <div className="cp-month a"><span>{t("Months 1–3")}</span><h3>{t("Rooting")}</h3><p>{t("A calm daily routine, good food and getting to know Garbh Sanskar.")}</p></div>
            <div className="cp-month b"><span>{t("Months 4–6")}</span><h3>{t("Growing")}</h3><p>{t("Talking, music and stories as your baby begins to respond to sound.")}</p></div>
            <div className="cp-month c"><span>{t("Months 7–9")}</span><h3>{t("Blossoming")}</h3><p>{t("Breathing, rest and a peaceful mind for the days ahead.")}</p></div>
          </div>
        </section>

        {selected && (
          <section className="cp-details" id="course-details" aria-labelledby="cp-details-title">
            <h2 id="cp-details-title">{tc(selected, "title")}</h2>
            <p>{tc(selected, "description")}</p>
            <p><strong>{money(selected)}</strong> · {t("9 months · 36 weekly sessions · 252 daily activity slots")}</p>
            <p className="cp-details-note">{t("Pay by UPI QR. Course access begins after payment verification and admin approval.")}</p>
            <button className="home-button" onClick={() => buy(selected)}>{t("Purchase Course")} →</button>
          </section>
        )}
      </section>
    </div>
  );
}

export function MyCourses({ token }) {
  const { t, tc } = useI18n();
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
  /* Fetches a protected activity file and returns a temporary link for the players. */
  async function mediaUrl(lesson, kind, id) {
    const response = await fetch(
      `${API}/my-courses/${course.course._id}/lessons/${lesson._id}/media/${kind}/${id}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!response.ok) throw Error("This material is not available.");
    return URL.createObjectURL(await response.blob());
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
          <p className="home-kicker">✦ {t("MY PREGNANCY JOURNEY")}</p>
          <h3>{t("My Courses")}</h3>
        </div>
        <button className="outline" onClick={refresh}>
          {t("Refresh status")}
        </button>
      </div>
      {error && (
        <p className="purchase-error" role="alert">
          {t(error)}
        </p>
      )}
      {items.length === 0 ? (
        <div className="incomplete-purchase">
          <p>
            {t(incomplete
              ? "Your purchase details are saved, but payment is not complete."
              : "No active course yet. Visit Courses to begin.")}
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
              {t("Continue payment")} →
            </button>
          )}
        </div>
      ) : (
        items.map((p) => (
          <div className="request" key={p._id}>
            <div>
              <strong>{tc(p.course, "title")}</strong>
              <p>
                {t("Payment")}: {t(p.status === "paid" ? "Successful" : p.status)} ·{" "}
                {t("Approval")}: {t(p.approvalStatus)}
              </p>
              <small>{t("Order")}: {p.providerOrderId}</small>
            </div>
            {p.status === "paid" && p.approvalStatus === "approved" ? (
              <span className="approval-note approved">{t("Course active")}</span>
            ) : (
              <div className={"approval-note " + p.approvalStatus}>
                <p role="status">
                  {t(p.status === "failed"
                    ? "Payment could not be confirmed. You can try again or contact the care team."
                    : p.status !== "paid"
                      ? "Payment not completed."
                      : p.approvalStatus === "rejected"
                        ? "Course request rejected."
                        : "Payment received — pending admin approval.")}
                </p>
                {p.decisionMessage && <p>{p.decisionMessage}</p>}
              </div>
            )}
          </div>
        ))
      )}
      {!course && items.some((purchase) => purchase.approvalStatus === "pending") && (
        <section className="pending-journey-welcome" aria-label={t("Course approval status")}>
          <div className="pending-journey-copy">
            <span className="pending-heart">♡</span>
            <p className="home-kicker">{t("YOUR PLACE IS RESERVED")}</p>
            <h3>{t("We are preparing your personal journey")}</h3>
            <p>
              {t("Your payment is safe and your registration is complete. The care team is reviewing your course request before your daily activities and classes are opened.")}
            </p>
            <a className="outline" href="https://wa.me/917588801255" target="_blank" rel="noreferrer">
              {t("Need help? Chat on WhatsApp")} →
            </a>
          </div>
          <div className="pending-journey-steps">
            <div className="complete"><span>✓</span><strong>{t("Account created")}</strong><small>{t("Your profile is ready")}</small></div>
            <div className="complete"><span>✓</span><strong>{t("Payment received")}</strong><small>{t("Your place is reserved")}</small></div>
            <div className="current"><span>3</span><strong>{t("Approval in progress")}</strong><small>{t("The centre is reviewing your request")}</small></div>
            <div><span>4</span><strong>{t("Journey unlocks")}</strong><small>{t("Activities, classes and support appear here")}</small></div>
          </div>
        </section>
      )}
      {course && <MotherJourneyDashboard data={course} onToggle={toggle} onMedia={media} loadMedia={mediaUrl} onVideoComplete={completeVideo} onDismissAnnouncement={dismissAnnouncement} onReadAnnouncement={readAnnouncement} />}
    </div>
  );
}
export function AdminCourses({ token }) {
  const { t, tc } = useI18n();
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
      translations: readTranslations(f, COURSE_TRANSLATION_FIELDS),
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
          translations: readTranslations(f, LESSON_TRANSLATION_FIELDS),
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
      <h3>{t("Manage courses")}</h3>
      {error && <p role="alert">{t(error)}</p>}
      {message && <p role="status">{t(message)}</p>}
      {courses.map((c) => (
        <div className="request" key={c._id}>
          <span>
            {tc(c, "title")} · ₹{(c.priceMinor / 100).toFixed(2)} ·{" "}
            {t(c.published ? "Published" : "Draft")}
          </span>
          <button className="outline" onClick={() => edit(c)}>
            {t("Edit")}
          </button>
        </div>
      ))}
      <form key={editing ? editing._id : "new"} onSubmit={save}>
        <label>
          {t("Course title")}
          <input
            name="title"
            required
            defaultValue={editing?.title || "Garbh Sanskar: Nine-Month Journey"}
          />
        </label>
        <label>
          {t("Description")}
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
          {t("Benefits, one per line")}
          <textarea
            name="benefits"
            defaultValue={editing?.benefits?.join("\n") || ""}
          />
        </label>
        <div className="form-row">
          <label>
            {t("Price (INR)")}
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
            {t("Weeks")}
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
            {t("Video count")}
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
          {t("Publish course details")}
        </label>
        <TranslationFields fields={COURSE_TRANSLATION_FIELDS} values={editing?.translations} />
        <button className="button">
          {t(editing ? "Save course" : "Create course")}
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
            {t("New course")}
          </button>
        )}
      </form>
      {editing && (
        <>
          <h3>{t("Manage weekly lessons")}</h3>
          <label>
            {t("Week")}
            <select
              value={week}
              onChange={(e) => setWeek(Number(e.target.value))}
            >
              {Array.from({ length: editing.durationWeeks }, (_, i) => (
                <option value={i + 1} key={i}>
                  {t("Week {n}", { n: i + 1 })}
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
              {t("Files must be placed in the private media directory. Existing resources are preserved.")}
            </p>
            <label>
              {t("Lesson title")}
              <input
                name="lessonTitle"
                required
                defaultValue={lessons.find((x) => x.week === week)?.title || ""}
              />
            </label>
            <label>
              {t("Description")}
              <textarea
                name="lessonDescription"
                defaultValue={
                  lessons.find((x) => x.week === week)?.description || ""
                }
              />
            </label>
            <label>
              {t("Private video filename")}
              <input
                name="videoFile"
                placeholder="week-01.mp4"
                defaultValue={
                  lessons.find((x) => x.week === week)?.videoFile || ""
                }
              />
            </label>
            <label>
              {t("Activities, up to seven titles, one per line")}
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
              {t("Publish lesson")}
            </label>
            <TranslationFields fields={LESSON_TRANSLATION_FIELDS} values={lessons.find((x) => x.week === week)?.translations} />
            <button className="button">{t("Save lesson")}</button>
          </form>
        </>
      )}
      <h3>{t("Purchases")}</h3>
      {purchases.length === 0 ? (
        <p>{t("No purchases yet.")}</p>
      ) : (
        purchases.map((p) => (
          <p key={p._id}>
            {p.user?.email} · {tc(p.course, "title")} · {t(p.status)}
          </p>
        ))
      )}
    </div>
  );
}
