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
        <div className="admin-card-head"><div><h2>{course ? `${course.title}` : "9-month course"}</h2><p>{weeks} weeks · pick a week</p></div></div>
        {error && <p className="admin-empty">{error}</p>}
        {loading ? <div className="admin-skeleton block" /> : course ? <WeekGrid lessons={lessons} selected={selected} onSelect={setSelected} weeks={weeks} /> : <p className="admin-empty">No course yet. Create one in Courses.</p>}
      </div>
      <div className="admin-card admin-week-panel" key={selected}>
        <p className="admin-kicker">Month {Math.ceil(selected / 4)} · Week {selected}</p>
        <h2>{lesson?.title || "Not created yet"}</h2>
        <div className="admin-video-row">
          <span className={"admin-video-thumb" + (lesson?.published ? "" : " muted")} aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></span>
          <div><strong>{lesson?.video?.title || lesson?.videoFile || "No weekly video yet"}</strong><small className={lesson?.published ? "ok" : ""}>{lesson ? `${lesson.published ? "Published" : "Draft"} · review ${lesson.video?.reviewStatus || "pending"}` : "Create this week in Courses"}</small></div>
        </div>
        <ul className="admin-day-list">
          {days.map((acts, i) => (
            <li key={i}><b>Day {i + 1}</b><span>{acts.length ? acts.map((a) => a.title).join(", ") : <em>No activity</em>}</span><i className={acts.some((a) => a.status === "published") ? "published" : acts.length ? "draft" : "empty"} aria-hidden="true" /></li>
          ))}
        </ul>
        <button className="admin-primary full" onClick={() => onOpenWeek(selected)}>Edit Week {selected}</button>
      </div>
    </section>
  );
}

/* Home card: how ready the course is, and the next week that needs a video or activities. Read-only. */
export function CourseStatus({ token, onAddVideo, onAddActivity }) {
  const [course, setCourse] = useState(null), [lessons, setLessons] = useState([]), [loading, setLoading] = useState(true), [error, setError] = useState("");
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
  const byWeek = Object.fromEntries(lessons.map((l) => [l.week, l]));
  const ready = lessons.filter((l) => l.published && l.week <= weeks).length;
  /* Weeks still to finish: video not published, or fewer than 7 days of activities. */
  const todo = [];
  for (let w = 1; w <= weeks && todo.length < 3; w++) {
    const l = byWeek[w];
    const video = !!(l && l.published);
    const days = new Set((l?.activities || []).map((a) => a.day)).size;
    if (!video || days < 7) todo.push({ week: w, video, days, created: !!l });
  }
  const left = Array.from({ length: weeks }, (_, i) => byWeek[i + 1]).filter((l) => !l || !l.published || new Set((l.activities || []).map((a) => a.day)).size < 7).length;
  return (
    <section className="admin-card admin-course-status" aria-label="Course status">
      <div className="admin-card-head"><h2>{course?.title || "Course content"}</h2>{course && <span className="admin-count">{ready} / {weeks} weeks ready</span>}</div>
      {loading ? <div className="admin-skeleton block short" /> : error ? <p className="admin-empty">Could not load the course: {error}</p> : !course ? <p className="admin-empty">No course yet. Create one in Courses.</p> : (<>
        <div className="admin-progress" role="progressbar" aria-valuemin={0} aria-valuemax={weeks} aria-valuenow={ready} aria-label="Weeks ready"><i style={{ width: (ready / weeks) * 100 + "%" }} /></div>
        {todo.length === 0 ? <p className="admin-all-ready">✓ All {weeks} weeks have their video and 7 days of activities.</p> : (<>
          <p className="admin-week-sub">Next weeks to finish{left > todo.length ? ` · ${left} in total` : ""}</p>
          <ul className="admin-week-list">
            {todo.map((t) => (
              <li key={t.week}>
                <div className="admin-week-name"><strong>Week {t.week}</strong><small>Month {Math.ceil(t.week / 4)}</small></div>
                <button className={"admin-chip " + (t.video ? "ok" : "miss")} onClick={() => onAddVideo(t.week)} title={t.video ? "Open this week's video" : "Add this week's video"}>{t.video ? "✓ Video" : "+ Video"}</button>
                <button className={"admin-chip " + (t.days >= 7 ? "ok" : "miss")} onClick={() => onAddActivity(t.week)} title="Open this week's daily activities">{t.days >= 7 ? "✓" : "+"} Activities {t.days}/7</button>
              </li>
            ))}
          </ul>
        </>)}
        <p className="admin-week-sub">All weeks · tap one to open it</p>
        <div className="admin-week-grid">
          {Array.from({ length: weeks }, (_, i) => {
            const w = i + 1, l = byWeek[w];
            const days = new Set((l?.activities || []).map((a) => a.day)).size;
            const state = !l ? "none" : l.published && days >= 7 ? "ok" : "part";
            return <button key={w} className={"admin-week-cell " + state} onClick={() => (l && l.published ? onAddActivity(w) : onAddVideo(w))} title={`Week ${w}: ${!l ? "not created" : (l.published ? "video ready" : "video not published") + ", " + days + "/7 days of activities"}`}>{w}</button>;
          })}
        </div>
        <div className="admin-week-legend"><span className="ok">Ready</span><span className="part">Unfinished</span><span className="none">Not created</span></div>
      </>)}
    </section>
  );
}
