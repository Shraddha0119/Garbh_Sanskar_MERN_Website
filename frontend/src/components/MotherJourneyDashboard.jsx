import React, { useState } from "react";
import "./journey-app.css";
import ActivityArt, { TILE_INFO, activityKind } from "./ActivityArt.jsx";

const DAY_MS = 86400000;
const sameDay = (a, b) =>
  a && b && new Date(a).toDateString() === new Date(b).toDateString();

// Weekly sequence from the Garbh Sanskar diary: day 1 = Monday ... day 7 = Sunday.
const WEEKDAY_PLAN = [
  null,
  { name: "Monday", theme: "गर्भसंवाद · Garbh Samvad" },
  { name: "Tuesday", theme: "RF · Right-brain activity" },
  { name: "Wednesday", theme: "जीवन चरित्र · Story" },
  { name: "Thursday", theme: "श्लोक · Video" },
  { name: "Friday", theme: "LF · Left-brain activity" },
  { name: "Saturday", theme: "गर्भसत्संग · Lecture" },
  { name: "Sunday", theme: "प्रार्थना · Prarthana" },
];

// Daily information from the diary (baby's message, yoga, aahar). Shown every day, not counted as tasks.
const INFO_CATEGORIES = new Set(["Pratham Maas / Month-wise Guidance", "Yoga & Dhyan", "Aahar Awareness", "Reflection & Journaling"]);
const isInfo = (activity) => INFO_CATEGORIES.has(activity?.category?.name);
const DAY_KIND = { 1: "samvad", 2: "art", 3: "story", 5: "brain", 6: "satsang", 7: "prayer" };
const tileKind = (activity) =>
  !isInfo(activity) && DAY_KIND[activity.day] ? DAY_KIND[activity.day] : activityKind(activity);

const youtubeLink = (activity) => {
  const text = `${activity?.title || ""} ${activity?.description || ""}`;
  if (!/youtube|video/i.test(text)) return "";
  const quoted = text.match(/['‘’"“”]([^'‘’"“”]{4,120})['‘’"“”]/);
  const query = quoted ? quoted[1] : (activity.title || "").replace(/^(video|activity|story)\s*[–-]\s*/i, "");
  return query ? `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}` : "";
};

export default function MotherJourneyDashboard({ data, onToggle, onMedia, onVideoComplete, onDismissAnnouncement = () => {}, onReadAnnouncement = () => {}, previewMode = false }) {
  const {
    enrollment,
    currentWeek,
    lessons,
    progress,
    videoProgress = [],
    announcements = [],
  } = data;
  const onboardingKey = `journeyOnboardingDone:${enrollment?._id || "member"}`;
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [tab, setTab] = useState("activities");
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [locallyStarted, setLocallyStarted] = useState(() => new Set());
  const [justCompleted, setJustCompleted] = useState(null);
  const [saving, setSaving] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(() => !previewMode && localStorage.getItem(onboardingKey) !== "1");

  // The journey starts on the Monday of the enrolment week, so course day 1 is always Monday.
  const start = new Date(enrollment.startDate);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const todayIndex = Math.max(0, Math.floor((new Date().setHours(0, 0, 0, 0) - start) / DAY_MS));
  const isLocked = (activity, lesson = selectedLesson) =>
    !previewMode && ((lesson?.week || 1) - 1) * 7 + (activity.day || 1) - 1 > todayIndex;
  const completed = (item) => Boolean(item?.completedAt);
  const activityDone = (id) =>
    progress.some((item) => String(item.activity) === String(id) && completed(item));
  const activityRecord = (id) =>
    progress.find((item) => String(item.activity) === String(id));
  const activityInProgress = (id) => {
    const record = activityRecord(id);
    return locallyStarted.has(String(id)) || Boolean(record?.startedAt && !record?.completedAt);
  };
  const videoDone = (id) =>
    videoProgress.some((item) => String(item.lesson) === String(id) && completed(item));

  const totalCompleted = progress.filter(completed).length + videoProgress.filter(completed).length;
  const courseDay = Math.max(0, Math.floor((selectedDate - start) / DAY_MS));
  const selectedWeek = Math.min(36, Math.floor(courseDay / 7) + 1);
  const selectedDay = (courseDay % 7) + 1;
  const selectedLesson = lessons.find((lesson) => lesson.week === selectedWeek);
  const weekActivities = [...(selectedLesson?.activities || [])].sort(
    (a, b) => (a.day || 0) - (b.day || 0) || (a.order || 0) - (b.order || 0),
  );
  // One activity per day (Mon–Sun); the diary's daily information is shown beside it.
  const lessonActivities = weekActivities.filter((activity) => !isInfo(activity));
  const todaysActivities = lessonActivities.filter((activity) => activity.day === selectedDay);
  const todaysInfo = weekActivities.filter((activity) => isInfo(activity) && activity.day === selectedDay);
  const todayPlan = WEEKDAY_PLAN[selectedDay];
  const todayDoneCount = todaysActivities.filter((activity) => activityDone(activity._id)).length;
  const allTodayDone = todaysActivities.length > 0 && todayDoneCount === todaysActivities.length;
  const nextOpenToday = (exceptId) =>
    todaysActivities.find((activity) => String(activity._id) !== String(exceptId) && !activityDone(activity._id));
  const primaryToday = nextOpenToday() || todaysActivities[0];
  const releasedLessons = lessons.filter((lesson) => lesson.released);
  const weeklyCompleted = lessonActivities.filter((activity) => activityDone(activity._id)).length;
  const weeklyPercent = lessonActivities.length ? Math.round((weeklyCompleted / lessonActivities.length) * 100) : 0;
  const completedDays = new Set(lessonActivities.filter((activity) => activityDone(activity._id)).map((activity) => activity.day));
  let streak = 0;
  for (let day = selectedDay; day >= 1 && completedDays.has(day); day -= 1) streak += 1;

  // Mon–Sun dates of the selected course week, for the week strip.
  const weekDates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + (selectedWeek - 1) * 7 + index);
    return date;
  });
  const todayDate = new Date();
  todayDate.setHours(0, 0, 0, 0);
  const dayStatus = (day) => {
    const items = lessonActivities.filter((activity) => activity.day === day);
    if (items.length && items.every((activity) => activityDone(activity._id))) return "done";
    if (items.length && isLocked(items[0])) return "locked";
    return "open";
  };

  // Real pregnancy progress from the LMP date the mother gave at purchase.
  const lmp = data.lmpDate ? new Date(data.lmpDate) : null;
  const due = data.expectedDeliveryDate ? new Date(data.expectedDeliveryDate) : null;
  const pregnancyDays = lmp && !Number.isNaN(lmp.getTime()) ? Math.floor((selectedDate - lmp) / DAY_MS) : null;
  const pregnancyWeek = pregnancyDays !== null && pregnancyDays >= 0 ? Math.floor(pregnancyDays / 7) : null;
  const trimester = pregnancyWeek === null ? null : pregnancyWeek < 14 ? "1st" : pregnancyWeek < 28 ? "2nd" : "3rd";
  const daysToGo = due && !Number.isNaN(due.getTime()) ? Math.max(0, Math.ceil((due - selectedDate) / DAY_MS)) : null;

  // Today's hero always follows the real date, whatever week the mother is browsing.
  const heroWeek = Math.min(36, Math.floor(todayIndex / 7) + 1);
  const heroDay = (todayIndex % 7) + 1;
  const heroLesson = lessons.find((lesson) => lesson.week === heroWeek);
  const heroAll = heroLesson?.activities || [];
  const heroActivity = heroAll.find((activity) => !isInfo(activity) && activity.day === heroDay);
  const heroInfo = heroAll
    .filter((activity) => isInfo(activity) && activity.day === heroDay)
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  const heroDone = heroActivity && activityDone(heroActivity._id);
  const heroPlan = WEEKDAY_PLAN[heroDay];
  const babyMessage = heroInfo.find((item) => item.category?.name === "Pratham Maas / Month-wise Guidance");
  const yogaItems = heroInfo.filter((item) => item.category?.name === "Yoga & Dhyan");
  const otherInfo = heroInfo.filter((item) => item !== babyMessage && !yogaItems.includes(item));
  const journeyDone = lessons.reduce(
    (sum, lesson) => sum + (lesson.activities || []).filter((activity) => !isInfo(activity) && activityDone(activity._id)).length,
    0,
  );
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const viewingCurrentWeek = selectedWeek === heroWeek;
  const goWeek = (step) =>
    setSelectedDate((date) => {
      const next = new Date(date.getTime() + step * 7 * DAY_MS);
      return next < start ? new Date(start) : next;
    });

  // ----- History: GitHub-style calendar of everything she has completed -----
  const dateKey = (date) => {
    const d = new Date(date);
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  };
  const activityById = new Map();
  lessons.forEach((lesson) =>
    (lesson.activities || []).forEach((activity) => activityById.set(String(activity._id), { activity, lesson })),
  );
  const lessonById = new Map(lessons.map((lesson) => [String(lesson._id), lesson]));
  const completions = [
    ...progress.filter(completed).map((item) => {
      const found = activityById.get(String(item.activity));
      return { at: new Date(item.completedAt), title: found?.activity?.title || "Activity", kind: found ? (isInfo(found.activity) ? activityKind(found.activity) : tileKind(found.activity)) : "samvad", type: found && isInfo(found.activity) ? "Daily reading" : "Activity" };
    }),
    ...videoProgress.filter(completed).map((item) => ({
      at: new Date(item.completedAt),
      title: lessonById.get(String(item.lesson))?.title || "Weekly class",
      kind: "video",
      type: "Class",
    })),
  ].sort((a, b) => b.at - a.at);
  const perDay = new Map();
  completions.forEach((item) => perDay.set(dateKey(item.at), (perDay.get(dateKey(item.at)) || 0) + 1));
  const activeDays = perDay.size;
  const streakFrom = (startDate) => {
    let count = 0;
    const cursor = new Date(startDate);
    while (perDay.has(dateKey(cursor))) { count += 1; cursor.setDate(cursor.getDate() - 1); }
    return count;
  };
  const yesterday = new Date(todayDate); yesterday.setDate(yesterday.getDate() - 1);
  const currentStreak = perDay.has(dateKey(todayDate)) ? streakFrom(todayDate) : streakFrom(yesterday);
  let longestStreak = 0;
  [...perDay.keys()].forEach((key) => {
    const [y, m, d] = key.split("-").map(Number);
    const day = new Date(y, m - 1, d);
    const before = new Date(day); before.setDate(day.getDate() - 1);
    if (perDay.has(dateKey(before))) return;
    let run = 0;
    const cursor = new Date(day);
    while (perDay.has(dateKey(cursor))) { run += 1; cursor.setDate(cursor.getDate() + 1); }
    longestStreak = Math.max(longestStreak, run);
  });
  const calendarWeeks = Array.from({ length: 36 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const date = new Date(start);
      date.setDate(start.getDate() + week * 7 + day);
      return date;
    }),
  );
  const heatLevel = (count) => (count >= 4 ? 4 : count);
  const scheduledDone = lessons.reduce(
    (sum, lesson) => sum + (lesson.activities || []).filter((activity) => !isInfo(activity) && activityDone(activity._id)).length,
    0,
  );
  const scheduledSoFar = lessons.reduce(
    (sum, lesson) => sum + (lesson.activities || []).filter((activity) => !isInfo(activity) && !isLocked(activity, lesson)).length,
    0,
  );
  const missedSoFar = Math.max(0, scheduledSoFar - scheduledDone - (heroActivity && !heroDone ? 1 : 0));
  const categoryCounts = {};
  completions.filter((item) => item.type === "Activity").forEach((item) => {
    const label = TILE_INFO[item.kind]?.label || "Other";
    categoryCounts[label] = (categoryCounts[label] || 0) + 1;
  });

  const openTab = (nextTab) => {
    setTab(nextTab);
    window.requestAnimationFrame(() =>
      document.querySelector(".journey-app")?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };

  const openActivity = (activity, lesson = selectedLesson) => {
    if (isLocked(activity, lesson)) return;
    setJustCompleted(null);
    setSelectedActivity({ ...activity, lesson });
    if (!previewMode && !isInfo(activity) && !activityRecord(activity._id)) {
      setLocallyStarted((current) => new Set(current).add(String(activity._id)));
      onToggle(lesson, activity, false, true);
    }
  };

  const completeActivity = async () => {
    if (!selectedActivity || saving) return;
    setSaving(true);
    try {
      await onToggle(selectedActivity.lesson, selectedActivity, true);
      setJustCompleted(String(selectedActivity._id));
    } finally {
      setSaving(false);
    }
  };
  const selectedDone = selectedActivity && activityDone(selectedActivity._id);
  const nextAfterSelected = selectedActivity && nextOpenToday(selectedActivity._id);
  const tomorrowPlan = WEEKDAY_PLAN[((selectedActivity?.day || selectedDay) % 7) + 1];
  const selectedVideo = selectedActivity && youtubeLink(selectedActivity);

  return (
    <div className="journey-app-shell">
      <main className="journey-app">
        <header className="journey-app-header">
          <div>
            <span className="journey-app-mark">♡</span>
            <div>
              <small>MY GARBH SANSKAR</small>
              <strong>My Journey</strong>
            </div>
          </div>
          <div className="journey-app-status">
            <button aria-label="Open profile menu" onClick={() => setMenuOpen((open) => !open)}>♡</button>
            {menuOpen && (
              <div className="journey-profile-menu">
                <a href="/">Website home</a>
                <button onClick={() => {
                  sessionStorage.removeItem("token");
                  localStorage.removeItem("token");
                  window.location.assign("/");
                }}>Log out</button>
              </div>
            )}
          </div>
        </header>

        {announcements.length > 0 && (
          <aside className={`journey-announcement ${announcements[0].priority || "normal"}`} aria-label="Latest centre announcement">
            <span>✦</span>
            <div>
              <small>{announcements[0].priority === "urgent" ? "URGENT CARE TEAM UPDATE" : announcements[0].priority === "important" ? "IMPORTANT UPDATE" : "MESSAGE FROM YOUR CARE TEAM"}</small>
              <strong>{announcements[0].message}</strong>
            </div>
            {!previewMode && <div className="announcement-actions">
              {!announcements[0].readAt && <button onClick={() => onReadAnnouncement(announcements[0])}>Mark read</button>}
              <button aria-label="Dismiss announcement" onClick={() => onDismissAnnouncement(announcements[0])}>×</button>
            </div>}
          </aside>
        )}

        <section className="journey-greeting">
          <div>
            <h1>{greeting} <span aria-hidden="true">🌸</span></h1>
            <p>{daysToGo !== null ? `${daysToGo} days until you meet your baby` : "One gentle step every day"}</p>
          </div>
          {pregnancyWeek !== null && pregnancyWeek <= 42 && (
            <div className="journey-preg-chip">
              <strong>Week {pregnancyWeek}</strong>
              <small>{trimester} trimester</small>
            </div>
          )}
        </section>

        <nav className="journey-primary-tabs" aria-label="Dashboard sections">
          <button className={tab === "activities" ? "active" : ""} onClick={() => openTab("activities")}>
            <strong>Today</strong>
          </button>
          <button className={tab === "classes" ? "active" : ""} onClick={() => openTab("classes")}>
            <strong>Classes</strong>
          </button>
          <button className={tab === "history" ? "active" : ""} onClick={() => openTab("history")}>
            <strong>History</strong>
          </button>
          <button className={tab === "support" ? "active" : ""} onClick={() => openTab("support")}>
            <strong>Support</strong>
          </button>
        </nav>

        {tab === "activities" && (
          <section className="journey-content">
            <section className={`journey-hero${heroDone ? " is-done" : ""}`} aria-label="Today's activity">
              <div className="journey-hero-art">
                <ActivityArt kind={heroActivity ? tileKind(heroActivity) : "samvad"} />
              </div>
              <div className="journey-hero-copy">
                <small>{heroPlan.name.toUpperCase()} · TODAY’S ACTIVITY</small>
                <h2>{heroActivity ? heroActivity.title : "A gentle day for you"}</h2>
                <p>{heroDone ? `Completed. Tomorrow: ${WEEKDAY_PLAN[(heroDay % 7) + 1].theme}.` : heroActivity?.description || "Your care team is preparing today’s activity."}</p>
                <div className="journey-hero-meta">
                  <span>{heroPlan.theme}</span>
                  {heroActivity && <span>◷ {heroActivity.durationMinutes || 5} min</span>}
                </div>
                {heroActivity && (
                  <button onClick={() => openActivity(heroActivity, heroLesson)}>
                    {heroDone ? "✓ Completed · View again" : activityInProgress(heroActivity._id) ? "Continue today’s activity →" : "Let’s start today’s activity →"}
                  </button>
                )}
              </div>
              <div className="journey-hero-stats">
                <div className="today-focus-progress" style={{ "--progress": `${weeklyPercent * 3.6}deg` }}>
                  <span>{weeklyCompleted}/{lessonActivities.length || 7}</span><small>this week</small>
                </div>
                <p><strong>{journeyDone}</strong> of 252 done<br />{streak ? `${streak}-day streak` : "Start your streak today"}</p>
              </div>
            </section>

            {heroInfo.length > 0 && (
              <section className="journey-for-today" aria-label="Today's information">
                <div className="journey-section-title"><h3>For today</h3><small>From your Garbh Sanskar diary</small></div>
                <div className="journey-for-today-grid">
                  {babyMessage && (
                    <button className="journey-letter" onClick={() => openActivity(babyMessage, heroLesson)}>
                      <small>💌 A message from your baby</small>
                      <p>{(babyMessage.description || babyMessage.title).slice(0, 160)}{(babyMessage.description || "").length > 160 ? "…" : ""}</p>
                      <span>Read →</span>
                    </button>
                  )}
                  {yogaItems.length > 0 && (
                    <div className="journey-info-card">
                      <small>🧘 Yoga & breathing · {yogaItems.length}</small>
                      <ul>
                        {yogaItems.map((item) => (
                          <li key={item._id}><button onClick={() => openActivity(item, heroLesson)}>{item.title}<span>›</span></button></li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {otherInfo.map((item) => (
                    <button key={item._id} className="journey-info-card single" onClick={() => openActivity(item, heroLesson)}>
                      <small>{item.category?.name === "Aahar Awareness" ? "🥗 Aahar · today’s food" : "✦ " + (item.category?.name || "Guidance")}</small>
                      <strong>{item.title}</strong>
                      <span>Read →</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section className="journey-week" aria-label="Your week">
              <div className="journey-section-title">
                <h3>{viewingCurrentWeek ? "Your week" : `Course week ${selectedWeek}`}</h3>
                <div className="journey-week-nav">
                  <button aria-label="Previous week" disabled={selectedWeek <= 1} onClick={() => goWeek(-1)}>‹</button>
                  <small>{weekDates[0].toLocaleDateString(undefined, { day: "numeric", month: "short" })} – {weekDates[6].toLocaleDateString(undefined, { day: "numeric", month: "short" })}</small>
                  <button aria-label="Next week" disabled={selectedWeek >= 36} onClick={() => goWeek(1)}>›</button>
                </div>
              </div>
              <div className="journey-activity-feed">
                {lessonActivities.length ? (
                  lessonActivities.map((activity) => {
                    const done = activityDone(activity._id);
                    const inProgress = !done && activityInProgress(activity._id);
                    const kind = tileKind(activity);
                    const info = TILE_INFO[kind];
                    const locked = isLocked(activity);
                    const isTodayTile = viewingCurrentWeek && activity.day === heroDay;
                    const date = weekDates[(activity.day || 1) - 1];
                    return (
                      <article
                        className={`journey-tile${isTodayTile && !done ? " today" : ""}${done ? " done" : ""}${inProgress ? " in-progress" : ""}${locked ? " locked" : ""}`}
                        key={activity._id}
                        onClick={() => openActivity(activity)}
                      >
                        {isTodayTile && <span className="journey-tile-ribbon">TODAY</span>}
                        <p className="journey-tile-day">{WEEKDAY_PLAN[activity.day]?.name.slice(0, 3)} {date?.getDate()}</p>
                        <ActivityArt kind={kind} />
                        <strong>{info.label}</strong>
                        <p title={activity.title}>{activity.title}</p>
                        <button disabled={locked} onClick={(event) => { event.stopPropagation(); openActivity(activity); }}>
                          {locked ? "🔒 Opens " + WEEKDAY_PLAN[activity.day]?.name.slice(0, 3) : done ? "✓ Done" : inProgress ? "Continue →" : `${info.verb} →`}
                        </button>
                      </article>
                    );
                  })
                ) : (
                  <div className="journey-empty-state">
                    <span>♡</span>
                    <h2>Activities for this week will appear here</h2>
                    <p>Your care team is preparing them. Meanwhile, visit Classes.</p>
                    <button onClick={() => openTab("classes")}>View classes →</button>
                  </div>
                )}
              </div>
            </section>
          </section>
        )}

        {tab === "classes" && (
          <section className="journey-content journey-classes-view">
            <div className="journey-section-heading">
              <div><small>YOUR WEEKLY LEARNING</small><h1>Classes</h1></div>
              <span>{releasedLessons.length} available</span>
            </div>
            <div className="journey-class-list">
              {releasedLessons.length ? releasedLessons.map((lesson) => (
                <article className={lesson.week === currentWeek ? "current" : ""} key={lesson._id}>
                  <div className="journey-class-number">{String(lesson.week).padStart(2, "0")}</div>
                  <div>
                    <small>WEEK {lesson.week}</small>
                    <h2>{lesson.title}</h2>
                    <p>{lesson.description || "Your guided weekly Garbh Sanskar class."}</p>
                  </div>
                  <div className="journey-class-actions">
                    <button onClick={() => onMedia(lesson, "video", "file")}>▷ Watch class</button>
                    <button className="secondary" onClick={() => onVideoComplete(lesson)}>
                      {videoDone(lesson._id) ? "✓ Completed" : "Mark complete"}
                    </button>
                  </div>
                </article>
              )) : <p>No classes are available yet.</p>}
            </div>
          </section>
        )}

        {tab === "history" && (
          <section className="journey-content journey-history" aria-label="Your history">
            <div className="journey-section-title"><h3>Your journey so far</h3><small>Saved with your account</small></div>
            <div className="journey-history-stats">
              <article><strong>{scheduledDone}</strong><span>of 252 activities done</span></article>
              <article><strong>{completions.filter((item) => item.type === "Class").length}</strong><span>classes watched</span></article>
              <article><strong>{currentStreak}</strong><span>day current streak</span></article>
              <article><strong>{longestStreak}</strong><span>day longest streak</span></article>
              <article><strong>{activeDays}</strong><span>active days</span></article>
              <article><strong>{missedSoFar}</strong><span>to catch up</span></article>
            </div>

            <div className="journey-heatmap-card">
              <div className="journey-heatmap-head">
                <strong>{completions.length} completions in your 36-week journey</strong>
                <div className="journey-heatmap-legend" aria-hidden="true">Less <i className="l0" /><i className="l1" /><i className="l2" /><i className="l3" /><i className="l4" /> More</div>
              </div>
              <div className="journey-heatmap-scroll">
                <div className="journey-heatmap">
                  <div className="journey-heatmap-days" aria-hidden="true"><span>Mon</span><span /><span>Wed</span><span /><span>Fri</span><span /><span>Sun</span></div>
                  {calendarWeeks.map((week, index) => (
                    <div className="journey-heatmap-week" key={index}>
                      <small>{week[0].getDate() <= 7 || index === 0 ? week[0].toLocaleDateString(undefined, { month: "short" }) : ""}</small>
                      {week.map((date) => {
                        const count = perDay.get(dateKey(date)) || 0;
                        const future = date > todayDate;
                        return (
                          <i
                            key={date.toISOString()}
                            className={`l${heatLevel(count)}${future ? " future" : ""}${sameDay(date, todayDate) ? " today" : ""}`}
                            title={`${date.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}: ${count} completed`}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
              <p className="journey-heatmap-note">Each square is one day of your course, Monday to Sunday. Darker squares mean more activities completed that day.</p>
            </div>

            <div className="journey-history-columns">
              <div className="journey-info-card">
                <small>🕘 RECENT ACTIVITY</small>
                {completions.length ? (
                  <ul className="journey-history-list">
                    {completions.slice(0, 12).map((item, index) => (
                      <li key={index}>
                        <ActivityArt kind={item.kind} />
                        <span><strong>{item.title}</strong><small>{item.type} · {item.at.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</small></span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="journey-heatmap-note">Your completed activities will appear here.</p>}
              </div>
              <div className="journey-info-card">
                <small>✦ BY TYPE</small>
                {Object.keys(categoryCounts).length ? (
                  <ul className="journey-type-bars">
                    {Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]).map(([label, count]) => (
                      <li key={label}><span>{label}</span><i style={{ "--w": `${Math.min(100, (count / Math.max(...Object.values(categoryCounts))) * 100)}%` }} /><b>{count}</b></li>
                    ))}
                  </ul>
                ) : <p className="journey-heatmap-note">Complete an activity to see your mix of practices.</p>}
              </div>
            </div>
          </section>
        )}

        {tab === "support" && (
          <section className="journey-content journey-support-view">
            <div className="journey-support-hero">
              <span>☏</span>
              <small>CARE TEAM</small>
              <h1>We are here for you</h1>
              <p>For course, schedule, account, or general wellness questions, connect with the Garbh Sanskar care team.</p>
              <a href="https://wa.me/917588801255" target="_blank" rel="noreferrer">Chat on WhatsApp →</a>
            </div>
            <div className="journey-support-side">
              <article><span>✉</span><div><strong>Email support</strong><a href="mailto:garbhsanskarcenter@gmail.com">garbhsanskarcenter@gmail.com</a></div></article>
              <article><span>◷</span><div><strong>Your course</strong><p>Week {currentWeek} · {totalCompleted} learning items completed</p></div></article>
              {announcements.length > 0 && <article><span>✦</span><div><strong>Latest update</strong><p>{announcements[0].message}</p></div></article>}
              <p className="journey-care-note">Educational wellness support only. For medical concerns, contact your healthcare professional.</p>
            </div>
          </section>
        )}

        <nav className="journey-bottom-nav" aria-label="Journey navigation">
          <button onClick={() => openTab("activities")}><span>▤</span><small>Learn</small></button>
          <button className={tab === "classes" ? "active" : ""} onClick={() => openTab("classes")}><span>▣</span><small>Programme</small></button>
          <button className={tab === "activities" ? "active" : ""} onClick={() => openTab("activities")}><span>♡</span><small>My Journey</small></button>
          <button onClick={() => openTab("classes")}><span>▷</span><small>Classes</small></button>
          <button className={tab === "history" || tab === "support" ? "active" : ""} onClick={() => openTab("history")}><span>⌘</span><small>More</small></button>
        </nav>
      </main>

      {selectedActivity && (
        <div className="journey-activity-modal" role="dialog" aria-modal="true" aria-label={selectedActivity.title}>
          <article>
            <button className="journey-modal-close" aria-label="Close" onClick={() => setSelectedActivity(null)}>×</button>
            <div className="journey-modal-art"><ActivityArt kind={tileKind(selectedActivity)} /></div>
            <p className="home-kicker">{WEEKDAY_PLAN[selectedActivity.day]?.name?.toUpperCase() || "DAY " + selectedActivity.day} · {selectedActivity.category?.name || "DAILY PRACTICE"}</p>
            {selectedDone && <p className="journey-complete-status">✓ Completed{activityRecord(selectedActivity._id)?.completedAt ? " on " + new Date(activityRecord(selectedActivity._id).completedAt).toLocaleDateString() : ""}</p>}
            <h2>{selectedActivity.title}</h2>
            <p>{selectedActivity.description || "A gentle moment for you and your baby."}</p>
            {selectedActivity.instructions?.length > 0 && (
              <ol>{selectedActivity.instructions.map((instruction, index) => <li key={index}>{instruction}</li>)}</ol>
            )}
            {selectedActivity.safetyNote && <p className="journey-safety"><strong>Safety note:</strong> {selectedActivity.safetyNote}</p>}
            {justCompleted === String(selectedActivity._id) && selectedDone && (
              <div className="journey-complete-message" role="status">
                <strong>Wonderful! Activity completed 🌸</strong>
                <span>{nextAfterSelected ? `Next today: ${nextAfterSelected.title}` : `All of today’s activities are done. Tomorrow: ${tomorrowPlan.theme}.`}</span>
              </div>
            )}
            <div className="journey-modal-actions">
              {selectedActivity.resource?.kind && selectedActivity.resource.kind !== "none" && (
                <button className="secondary" onClick={() => onMedia(selectedActivity.lesson, "activity", selectedActivity._id)}>Open {selectedActivity.resource.kind}</button>
              )}
              {selectedVideo && (
                <a className="journey-video-link" href={selectedVideo} target="_blank" rel="noopener noreferrer">▶ Watch on YouTube</a>
              )}
              {isInfo(selectedActivity) ? (
                <button onClick={() => setSelectedActivity(null)}>Close</button>
              ) : selectedDone ? (
                nextAfterSelected ? (
                  <button onClick={() => openActivity(nextAfterSelected)}>Next activity →</button>
                ) : (
                  <button onClick={() => setSelectedActivity(null)}>Close ✓</button>
                )
              ) : (
                <button className="journey-complete-button" disabled={saving || previewMode} onClick={completeActivity}>
                  {saving ? "Saving…" : "Complete Activity ✓"}
                </button>
              )}
            </div>
          </article>
        </div>
      )}
      {showOnboarding && (
        <div className="journey-onboarding" role="dialog" aria-modal="true" aria-label="Welcome to your journey">
          <article>
            <span className="onboarding-mark">♡</span>
            <p className="home-kicker">WELCOME TO YOUR JOURNEY</p>
            <h2>Everything you need, one gentle step at a time</h2>
            <div>
              <section><span>1</span><strong>See today’s activity</strong><p>Your most relevant practice always appears first.</p></section>
              <section><span>2</span><strong>Complete at your pace</strong><p>Open the activity, follow the guidance, and mark it complete.</p></section>
              <section><span>3</span><strong>Watch your progress</strong><p>Your weekly ring and gentle streak update automatically.</p></section>
            </div>
            <button onClick={() => { localStorage.setItem(onboardingKey, "1"); setShowOnboarding(false); }}>Begin my journey →</button>
          </article>
        </div>
      )}
    </div>
  );
}
