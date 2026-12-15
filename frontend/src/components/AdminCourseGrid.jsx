import React, { useEffect, useState } from "react";
const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
async function api(path, token) {
  const r = await fetch(API + path, { headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` } }),
    d = await r.json();
  if (!r.ok) throw Error(d.error || "Please try again.");
  return d;
}
export function weekState(lesson) {
  if (!lesson) return "empty";
  return lesson.published ? "published" : "draft";
}
/* 9 months × 4 weeks grid. Pure presentation: the parent owns the lessons and the selected week. */
export function WeekGrid({ lessons, selected, onSelect, weeks = 36 }) {
  const byWeek = Object.fromEntries((lessons || []).map((l) => [l.week, l]));
  const months = Math.ceil(weeks / 4);
  const counts = { published: 0, draft: 0, empty: 0 };
  for (let w = 1; w <= weeks; w++) counts[weekState(byWeek[w])]++;
  return (
    <div className="admin-week-grid-wrap">
      <div className="admin-legend wrap">
        <span><i className="published" />Published {counts.published}</span>
        <span><i className="draft" />Draft {counts.draft}</span>
        <span><i className="empty" />Not created {counts.empty}</span>
      </div>
      <div className="admin-week-grid">
        {Array.from({ length: months }, (_, m) => {
          const ws = Array.from({ length: 4 }, (_, i) => m * 4 + i + 1).filter((w) => w <= weeks);
          const done = ws.filter((w) => byWeek[w]?.published).length;
          return (
            <div className="admin-month" key={m} style={{ animationDelay: m * 35 + "ms" }}>
              <div className="admin-month-head"><strong>Month {m + 1}</strong><small>{done}/{ws.length}</small></div>
              <div className="admin-month-weeks">
                {ws.map((w) => {
                  const l = byWeek[w], st = weekState(l);
                  return (
                    <button key={w} type="button" className={"admin-week " + st + (selected === w ? " selected" : "")} aria-pressed={selected === w} aria-label={`Week ${w}, ${st === "empty" ? "not created" : st}${l?.activities?.length ? ", " + l.activities.length + " activities" : ""}`} title={l?.title || "Not created yet"} onClick={() => onSelect(w)}>
                      W{w}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
export default function AdminCourseGrid({ token, onOpenWeek }) {
  const [course, setCourse] = useState(null), [lessons, setLessons] = useState([]), [selected, setSelected] = useState(1), [error, setError] = useState(""), [loading, setLoading] = useState(true);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const c = await api("/admin/courses", token);
        const first = c.courses?.[0];
        if (!live) return;
        setCourse(first || null);
        if (first) {
          const d = await api(`/admin/courses/${first._id}/lessons`, token);
          if (live) setLessons(d.lessons || []);
        }
      } catch (e) {
        if (live) setError(e.message);
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => { live = false; };
  }, [token]);
  const weeks = Math.min(52, course?.durationWeeks || 36);
  const lesson = lessons.find((l) => l.week === selected);
  const days = Array.from({ length: 7 }, (_, i) => (lesson?.activities || []).filter((a) => a.day === i + 1));
  return (
    <section className="admin-split admin-course-overview">
      <div className="admin-card">
        <div className="admin-card-head"><div><h2>{course ? `${course.title}` : "9-month course"}</h2><p>{weeks} weekly sessions · pick a week to see its video and daily activities</p></div></div>
        {error && <p className="admin-empty">{error}</p>}
        {loading ? <div className="admin-skeleton block" /> : course ? <WeekGrid lessons={lessons} selected={selected} onSelect={setSelected} weeks={weeks} /> : <p className="admin-empty">No course yet. Create one in Courses &amp; lessons.</p>}
      </div>
      <div className="admin-card admin-week-panel" key={selected}>
        <p className="admin-kicker">Month {Math.ceil(selected / 4)} · Week {selected}</p>
        <h2>{lesson?.title || "Not created yet"}</h2>
        <div className="admin-video-row">
          <span className={"admin-video-thumb" + (lesson?.published ? "" : " muted")} aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></span>
          <div><strong>{lesson?.video?.title || lesson?.videoFile || "No weekly video yet"}</strong><small className={lesson?.published ? "ok" : ""}>{lesson ? `${lesson.published ? "Published" : "Draft"} · review ${lesson.video?.reviewStatus || "pending"}` : "Create this week in Courses & lessons"}</small></div>
        </div>
        <ul className="admin-day-list">
          {days.map((acts, i) => (
            <li key={i}><b>Day {i + 1}</b><span>{acts.length ? acts.map((a) => a.title).join(", ") : <em>No activity</em>}</span><i className={acts.some((a) => a.status === "published") ? "published" : acts.length ? "draft" : "empty"} aria-hidden="true" /></li>
          ))}
        </ul>
        <button className="admin-primary full" onClick={() => onOpenWeek(selected)}>Edit week in content studio</button>
      </div>
    </section>
  );
}
