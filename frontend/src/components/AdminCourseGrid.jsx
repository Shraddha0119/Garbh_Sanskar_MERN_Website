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
  let videoWeek = null, activityWeek = null, activityDays = 0;
  for (let w = 1; w <= weeks; w++) {
    const l = byWeek[w];
    if (!videoWeek && (!l || !l.published)) videoWeek = w;
    const days = new Set((l?.activities || []).map((a) => a.day)).size;
    if (!activityWeek && l && days < 7) { activityWeek = w; activityDays = days; }
  }
  return (
    <section className="admin-card admin-course-status" aria-label="Course status">
      <div className="admin-card-head"><h2>{course?.title || "Course"}</h2>{course && <span className="admin-count">{ready} / {weeks} weeks ready</span>}</div>
      {loading ? <div className="admin-skeleton block short" /> : error ? <p className="admin-empty">{error}</p> : !course ? <p className="admin-empty">No course yet. Create one in Courses.</p> : (<>
        <div className="admin-progress" role="progressbar" aria-valuemin={0} aria-valuemax={weeks} aria-valuenow={ready} aria-label="Weeks ready"><i style={{ width: (ready / weeks) * 100 + "%" }} /></div>
        <div className="admin-status-rows">
          <div className="admin-status-row">
            <span className="admin-status-dot video" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM10 9v6l5-3z" /></svg></span>
            <div><strong>{videoWeek ? `Week ${videoWeek} video is not ready yet` : "All weekly videos are ready"}</strong><small>{videoWeek ? `Month ${Math.ceil(videoWeek / 4)} · add or publish it` : "Nothing to add"}</small></div>
            {videoWeek && <button className="admin-ghost" onClick={() => onAddVideo(videoWeek)}>Add video</button>}
          </div>
          <div className="admin-status-row">
            <span className="admin-status-dot act" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" /></svg></span>
            <div><strong>{activityWeek ? `Week ${activityWeek}: ${activityDays} of 7 days have activities` : "Daily activities are complete"}</strong><small>{activityWeek ? "Fill the missing days" : "For every created week"}</small></div>
            {activityWeek && <button className="admin-ghost" onClick={() => onAddActivity(activityWeek)}>Add activity</button>}
          </div>
        </div>
      </>)}
    </section>
  );
}
