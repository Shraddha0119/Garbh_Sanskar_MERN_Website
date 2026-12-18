import React, { useEffect, useState } from "react";
import "./journey-app.css";
import ActivityArt, { TILE_INFO, activityKind } from "./ActivityArt.jsx";
import { useI18n, LanguageSelect } from "../i18n";
import { ThemeToggle } from "../theme";

const DAY_MS = 86400000;
const sameDay = (a, b) =>
  a && b && new Date(a).toDateString() === new Date(b).toDateString();

// Weekly sequence from the Garbh Sanskar diary: day 1 = Monday ... day 7 = Sunday.
const WEEKDAY_PLAN = [
  null,
  { name: "Monday", short: "Mon", theme: "Garbh Samvad" },
  { name: "Tuesday", short: "Tue", theme: "Right-brain activity" },
  { name: "Wednesday", short: "Wed", theme: "Life story" },
  { name: "Thursday", short: "Thu", theme: "Shlok video" },
  { name: "Friday", short: "Fri", theme: "Left-brain activity" },
  { name: "Saturday", short: "Sat", theme: "Garbh Satsang lecture" },
  { name: "Sunday", short: "Sun", theme: "Prarthana (prayer)" },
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
  const { t, tc, formatDate } = useI18n();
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
  const [openClassMonths, setOpenClassMonths] = useState(() => new Set([Math.ceil((currentWeek || 1) / 4)]));
  const toggleClassMonth = (month) => setOpenClassMonths((open) => { const next = new Set(open); if (next.has(month)) next.delete(month); else next.add(month); return next; });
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
  const trimester = pregnancyWeek === null ? null : pregnancyWeek < 14 ? "1st trimester" : pregnancyWeek < 28 ? "2nd trimester" : "3rd trimester";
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
      return { at: new Date(item.completedAt), title: (found && tc(found.activity, "title")) || t("Activity"), kind: found ? (isInfo(found.activity) ? activityKind(found.activity) : tileKind(found.activity)) : "samvad", type: found && isInfo(found.activity) ? "Daily reading" : "Activity" };
    }),
    ...videoProgress.filter(completed).map((item) => ({
      at: new Date(item.completedAt),
      title: tc(lessonById.get(String(item.lesson)), "title") || t("Weekly class"),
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

  // On phones the history calendar scrolls sideways: open it at today instead of week 1.
  useEffect(() => {
    if (tab !== "history") return;
    const today = document.querySelector(".journey-heatmap i.today");
    const box = today?.closest(".journey-heatmap-scroll");
    if (today && box && box.scrollWidth > box.clientWidth) box.scrollLeft = Math.max(0, today.getBoundingClientRect().left - box.getBoundingClientRect().left + box.scrollLeft - box.clientWidth / 2);
  }, [tab]);

  const classMonths = releasedLessons.reduce((months, lesson) => {
    const month = Math.ceil(lesson.week / 4);
    const group = months.find((item) => item.month === month);
    if (group) group.lessons.push(lesson);
    else months.push({ month, lessons: [lesson] });
    return months;
  }, []);

  return (
    <div className="journey-app-shell">
      <main className="journey-app">
        <header className="journey-app-header">
          <div>
            <span className="journey-app-mark">♡</span>
            <div>
              <small>{t("MY GARBH SANSKAR")}</small>
              <strong>{t("My Journey")}</strong>
            </div>
          </div>
          <div className="journey-app-status">
            <LanguageSelect compact className="journey-lang-full" />
            <LanguageSelect mini className="journey-lang-mini" />
            <div className="journey-theme-slot"><ThemeToggle /></div>
            <button aria-label={t("Open profile menu")} onClick={() => setMenuOpen((open) => !open)}>♡</button>
            {menuOpen && (
              <div className="journey-profile-menu">
                <a href="/">{t("Website home")}</a>
                <button onClick={() => {
                  sessionStorage.removeItem("token");
                  localStorage.removeItem("token");
                  window.location.assign("/");
                }}>{t("Log out")}</button>
              </div>
            )}
          </div>
        </header>

        {announcements.length > 0 && (
          <aside className={`journey-announcement ${announcements[0].priority || "normal"}`} aria-label={t("Latest centre announcement")}>
            <span>✦</span>
            <div>
              <small>{t(announcements[0].priority === "urgent" ? "URGENT CARE TEAM UPDATE" : announcements[0].priority === "important" ? "IMPORTANT UPDATE" : "MESSAGE FROM YOUR CARE TEAM")}</small>
              <strong>{tc(announcements[0], "message")}</strong>
            </div>
            {!previewMode && <div className="announcement-actions">
              {!announcements[0].readAt && <button onClick={() => onReadAnnouncement(announcements[0])}>{t("Mark read")}</button>}
              <button aria-label={t("Dismiss announcement")} onClick={() => onDismissAnnouncement(announcements[0])}>×</button>
            </div>}
          </aside>
        )}

        <section className="journey-greeting">
          <div>
            <h1>{t(greeting)} <span aria-hidden="true">🌸</span></h1>
            <p>{daysToGo !== null ? t("{n} days until you meet your baby", { n: daysToGo }) : t("One gentle step every day")}</p>
          </div>
          {pregnancyWeek !== null && pregnancyWeek <= 42 && (
            <div className="journey-preg-chip">
              <strong>{t("Week {n}", { n: pregnancyWeek })}</strong>
              <small>{t(trimester)}</small>
            </div>
          )}
        </section>

        <nav className="journey-primary-tabs" aria-label={t("Dashboard sections")}>
          <button className={tab === "activities" ? "active" : ""} onClick={() => openTab("activities")}>
            <strong>{t("Today")}</strong>
          </button>
          <button className={tab === "classes" ? "active" : ""} onClick={() => openTab("classes")}>
            <strong>{t("Classes")}</strong>
          </button>
          <button className={tab === "history" ? "active" : ""} onClick={() => openTab("history")}>
            <strong>{t("History")}</strong>
          </button>
          <button className={tab === "support" ? "active" : ""} onClick={() => openTab("support")}>
            <strong>{t("Support")}</strong>
          </button>
        </nav>

        {tab === "activities" && (
          <section className="journey-content">
            <section className={`journey-hero${heroDone ? " is-done" : ""}`} aria-label={t("Today's activity")}>
              <div className="journey-hero-art">
                <ActivityArt kind={heroActivity ? tileKind(heroActivity) : "samvad"} />
              </div>
              <div className="journey-hero-copy">
                <small>{t(heroPlan.name).toUpperCase()} · {t("TODAY’S ACTIVITY")}</small>
                <h2>{heroActivity ? tc(heroActivity, "title") : t("A gentle day for you")}</h2>
                <p>{heroDone ? t("Completed. Tomorrow: {theme}.", { theme: t(WEEKDAY_PLAN[(heroDay % 7) + 1].theme) }) : tc(heroActivity, "description") || t("Your care team is preparing today’s activity.")}</p>
                <div className="journey-hero-meta">
                  <span>{t(heroPlan.theme)}</span>
                  {heroActivity && <span>◷ {t("{n} min", { n: heroActivity.durationMinutes || 5 })}</span>}
                </div>
                {heroActivity && (
                  <button onClick={() => openActivity(heroActivity, heroLesson)}>
                    {t(heroDone ? "✓ Completed · View again" : activityInProgress(heroActivity._id) ? "Continue today’s activity →" : "Let’s start today’s activity →")}
                  </button>
                )}
              </div>
              <div className="journey-hero-stats">
                <div className="today-focus-progress" style={{ "--progress": `${weeklyPercent * 3.6}deg` }}>
                  <span>{weeklyCompleted}/{lessonActivities.length || 7}</span><small>{t("this week")}</small>
                </div>
                <p>{t("{done} of {total} done", { done: journeyDone, total: 252 })}<br />{streak ? t("{n}-day streak", { n: streak }) : t("Start your streak today")}</p>
              </div>
            </section>

            {heroInfo.length > 0 && (
              <section className="journey-for-today" aria-label={t("Today's information")}>
                <div className="journey-section-title"><h3>{t("For today")}</h3><small>{t("From your Garbh Sanskar diary")}</small></div>
                <div className="journey-for-today-grid">
                  {babyMessage && (
                    <button className="journey-letter" onClick={() => openActivity(babyMessage, heroLesson)}>
                      <small>💌 {t("A message from your baby")}</small>
                      <p>{(tc(babyMessage, "description") || tc(babyMessage, "title")).slice(0, 160)}{(tc(babyMessage, "description") || "").length > 160 ? "…" : ""}</p>
                      <span>{t("Read →")}</span>
                    </button>
                  )}
                  {yogaItems.length > 0 && (
                    <div className="journey-info-card">
                      <small>🧘 {t("Yoga & breathing")} · {yogaItems.length}</small>
                      <ul>
                        {yogaItems.map((item) => (
                          <li key={item._id}><button onClick={() => openActivity(item, heroLesson)}>{tc(item, "title")}<span>›</span></button></li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {otherInfo.map((item) => (
                    <button key={item._id} className="journey-info-card single" onClick={() => openActivity(item, heroLesson)}>
                      <small>{item.category?.name === "Aahar Awareness" ? "🥗 " + t("Aahar · today’s food") : "✦ " + (tc(item.category, "name") || t("Guidance"))}</small>
                      <strong>{tc(item, "title")}</strong>
                      <span>{t("Read →")}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section className="journey-week" aria-label={t("Your week")}>
              <div className="journey-section-title">
                <h3>{viewingCurrentWeek ? t("Your week") : t("Course week {n}", { n: selectedWeek })}</h3>
                <div className="journey-week-nav">
                  <button aria-label={t("Previous week")} disabled={selectedWeek <= 1} onClick={() => goWeek(-1)}>‹</button>
                  <small>{formatDate(weekDates[0], { day: "numeric", month: "short" })} – {formatDate(weekDates[6], { day: "numeric", month: "short" })}</small>
                  <button aria-label={t("Next week")} disabled={selectedWeek >= 36} onClick={() => goWeek(1)}>›</button>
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
                        {isTodayTile && <span className="journey-tile-ribbon">{t("TODAY")}</span>}
                        <p className="journey-tile-day">{t(WEEKDAY_PLAN[activity.day]?.short || "")} {date?.getDate()}</p>
                        <ActivityArt kind={kind} />
                        <strong>{t(info.label)}</strong>
                        <p title={tc(activity, "title")}>{tc(activity, "title")}</p>
                        <button disabled={locked} onClick={(event) => { event.stopPropagation(); openActivity(activity); }}>
                          {locked ? "🔒 " + t("Opens {day}", { day: t(WEEKDAY_PLAN[activity.day]?.short || "") }) : done ? t("✓ Done") : inProgress ? t("Continue →") : `${t(info.verb)} →`}
                        </button>
                      </article>
                    );
                  })
                ) : (
                  <div className="journey-empty-state">
                    <span>♡</span>
                    <h2>{t("Activities for this week will appear here")}</h2>
                    <p>{t("Your care team is preparing them. Meanwhile, visit Classes.")}</p>
                    <button onClick={() => openTab("classes")}>{t("View classes →")}</button>
                  </div>
                )}
              </div>
            </section>
          </section>
        )}

        {tab === "classes" && (
          <section className="journey-content journey-classes-view">
            <div className="journey-section-heading">
              <div><small>{t("YOUR WEEKLY LEARNING")}</small><h1>{t("Classes")}</h1></div>
              <span>{t("{n} available", { n: releasedLessons.length })}</span>
            </div>
            <div className="journey-class-list">
              {releasedLessons.length ? classMonths.map(({ month, lessons }) => {
                const open = openClassMonths.has(month);
                const watched = lessons.filter((lesson) => videoDone(lesson._id)).length;
                return (
                  <section className={"journey-class-month" + (open ? " is-open" : "")} key={month}>
                    <button type="button" className="journey-class-month-toggle" aria-expanded={open} onClick={() => toggleClassMonth(month)}>
                      <strong>{t("Month {n}", { n: month })} · {t("Weeks {from}–{to}", { from: lessons[0].week, to: lessons[lessons.length - 1].week })}</strong>
                      <small>{t("{done} of {total} watched", { done: watched, total: lessons.length })}</small>
                      <span aria-hidden="true">⌄</span>
                    </button>
                    <div className="journey-class-month-list">
                      {lessons.map((lesson) => (
                        <article className={lesson.week === currentWeek ? "current" : ""} key={lesson._id}>
                          <div className="journey-class-number">{String(lesson.week).padStart(2, "0")}</div>
                          <div>
                            <small>{t("WEEK {n}", { n: lesson.week })}</small>
                            <h2>{tc(lesson, "title")}</h2>
                            <p>{tc(lesson, "description") || t("Your guided weekly Garbh Sanskar class.")}</p>
                          </div>
                          <div className="journey-class-actions">
                            <button onClick={() => onMedia(lesson, "video", "file")}>▷ {t("Watch class")}</button>
                            <button className="secondary" onClick={() => onVideoComplete(lesson)}>
                              {t(videoDone(lesson._id) ? "✓ Completed" : "Mark complete")}
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                );
              }) : <p>{t("No classes are available yet.")}</p>}
            </div>
          </section>
        )}

        {tab === "history" && (
          <section className="journey-content journey-history" aria-label={t("Your history")}>
            <div className="journey-section-title"><h3>{t("Your journey so far")}</h3><small>{t("Saved with your account")}</small></div>
            <div className="journey-history-stats">
              <article><strong>{scheduledDone}</strong><span>{t("of {n} activities done", { n: 252 })}</span></article>
              <article><strong>{completions.filter((item) => item.type === "Class").length}</strong><span>{t("classes watched")}</span></article>
              <article><strong>{currentStreak}</strong><span>{t("day current streak")}</span></article>
              <article><strong>{longestStreak}</strong><span>{t("day longest streak")}</span></article>
              <article><strong>{activeDays}</strong><span>{t("active days")}</span></article>
              <article><strong>{missedSoFar}</strong><span>{t("to catch up")}</span></article>
            </div>

            <div className="journey-heatmap-card">
              <div className="journey-heatmap-head">
                <strong>{t("{n} completions in your 36-week journey", { n: completions.length })}</strong>
                <div className="journey-heatmap-legend" aria-hidden="true">{t("Less")} <i className="l0" /><i className="l1" /><i className="l2" /><i className="l3" /><i className="l4" /> {t("More")}</div>
              </div>
              <div className="journey-heatmap-scroll">
                <div className="journey-heatmap">
                  <div className="journey-heatmap-days" aria-hidden="true"><span>{t("Mon")}</span><span /><span>{t("Wed")}</span><span /><span>{t("Fri")}</span><span /><span>{t("Sun")}</span></div>
                  {calendarWeeks.map((week, index) => (
                    <div className="journey-heatmap-week" key={index}>
                      <small>{week[0].getDate() <= 7 || index === 0 ? formatDate(week[0], { month: "short" }) : ""}</small>
                      {week.map((date) => {
                        const count = perDay.get(dateKey(date)) || 0;
                        const future = date > todayDate;
                        return (
                          <i
                            key={date.toISOString()}
                            className={`l${heatLevel(count)}${future ? " future" : ""}${sameDay(date, todayDate) ? " today" : ""}`}
                            title={`${formatDate(date, { weekday: "short", day: "numeric", month: "short" })}: ${t("{n} completed", { n: count })}`}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
              <p className="journey-heatmap-note">{t("Each square is one day of your course, Monday to Sunday. Darker squares mean more activities completed that day.")}</p>
            </div>

            <div className="journey-history-columns">
              <div className="journey-info-card">
                <small>🕘 {t("RECENT ACTIVITY")}</small>
                {completions.length ? (
                  <ul className="journey-history-list">
                    {completions.slice(0, 12).map((item, index) => (
                      <li key={index}>
                        <ActivityArt kind={item.kind} />
                        <span><strong>{item.title}</strong><small>{t(item.type)} · {formatDate(item.at, { weekday: "short", day: "numeric", month: "short" })}</small></span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="journey-heatmap-note">{t("Your completed activities will appear here.")}</p>}
              </div>
              <div className="journey-info-card">
                <small>✦ {t("BY TYPE")}</small>
                {Object.keys(categoryCounts).length ? (
                  <ul className="journey-type-bars">
                    {Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]).map(([label, count]) => (
                      <li key={label}><span>{t(label)}</span><i style={{ "--w": `${Math.min(100, (count / Math.max(...Object.values(categoryCounts))) * 100)}%` }} /><b>{count}</b></li>
                    ))}
                  </ul>
                ) : <p className="journey-heatmap-note">{t("Complete an activity to see your mix of practices.")}</p>}
              </div>
            </div>
          </section>
        )}

        {tab === "support" && (
          <section className="journey-content journey-support-view">
            <div className="journey-support-hero">
              <span>☏</span>
              <small>{t("CARE TEAM")}</small>
              <h1>{t("We are here for you")}</h1>
              <p>{t("For course, schedule, account, or general wellness questions, connect with the Garbh Sanskar care team.")}</p>
              <a href="https://wa.me/917588801255" target="_blank" rel="noreferrer">{t("Chat on WhatsApp")} →</a>
            </div>
            <div className="journey-support-side">
              <article><span>✉</span><div><strong>{t("Email support")}</strong><a href="mailto:garbhsanskarcenter@gmail.com">garbhsanskarcenter@gmail.com</a></div></article>
              <article><span>◷</span><div><strong>{t("Your course")}</strong><p>{t("Week {n}", { n: currentWeek })} · {t("{n} learning items completed", { n: totalCompleted })}</p></div></article>
              {announcements.length > 0 && <article><span>✦</span><div><strong>{t("Latest update")}</strong><p>{tc(announcements[0], "message")}</p></div></article>}
              <p className="journey-care-note">{t("Educational wellness support only. For medical concerns, contact your healthcare professional.")}</p>
            </div>
          </section>
        )}

        <nav className="journey-bottom-nav" aria-label={t("Journey navigation")}>
          <button className={tab === "activities" ? "active" : ""} aria-current={tab === "activities" ? "page" : undefined} onClick={() => openTab("activities")}><span aria-hidden="true">♡</span><small>{t("Today")}</small></button>
          <button className={tab === "classes" ? "active" : ""} aria-current={tab === "classes" ? "page" : undefined} onClick={() => openTab("classes")}><span aria-hidden="true">▷</span><small>{t("Classes")}</small></button>
          <button className={tab === "history" ? "active" : ""} aria-current={tab === "history" ? "page" : undefined} onClick={() => openTab("history")}><span aria-hidden="true">▤</span><small>{t("History")}</small></button>
          <button className={tab === "support" ? "active" : ""} aria-current={tab === "support" ? "page" : undefined} onClick={() => openTab("support")}><span aria-hidden="true">✆</span><small>{t("Support")}</small></button>
        </nav>
      </main>

      {selectedActivity && (
        <div className="journey-activity-modal" role="dialog" aria-modal="true" aria-label={tc(selectedActivity, "title")}>
          <article>
            <button className="journey-modal-close" aria-label={t("Close")} onClick={() => setSelectedActivity(null)}>×</button>
            <div className="journey-modal-art"><ActivityArt kind={tileKind(selectedActivity)} /></div>
            <p className="home-kicker">{WEEKDAY_PLAN[selectedActivity.day]?.name ? t(WEEKDAY_PLAN[selectedActivity.day].name).toUpperCase() : t("DAY {n}", { n: selectedActivity.day })} · {tc(selectedActivity.category, "name") || t("DAILY PRACTICE")}</p>
            {selectedDone && <p className="journey-complete-status">{activityRecord(selectedActivity._id)?.completedAt ? t("✓ Completed on {date}", { date: formatDate(activityRecord(selectedActivity._id).completedAt) }) : t("✓ Completed")}</p>}
            <h2>{tc(selectedActivity, "title")}</h2>
            <p>{tc(selectedActivity, "description") || t("A gentle moment for you and your baby.")}</p>
            {tc(selectedActivity, "instructions")?.length > 0 && (
              <ol>{tc(selectedActivity, "instructions").map((instruction, index) => <li key={index}>{instruction}</li>)}</ol>
            )}
            {selectedActivity.safetyNote && <p className="journey-safety"><strong>{t("Safety note:")}</strong> {tc(selectedActivity, "safetyNote")}</p>}
            {justCompleted === String(selectedActivity._id) && selectedDone && (
              <div className="journey-complete-message" role="status">
                <strong>{t("Wonderful! Activity completed")} 🌸</strong>
                <span>{nextAfterSelected ? t("Next today: {title}", { title: tc(nextAfterSelected, "title") }) : t("All of today’s activities are done. Tomorrow: {theme}.", { theme: t(tomorrowPlan.theme) })}</span>
              </div>
            )}
            <div className="journey-modal-actions">
              {selectedActivity.resource?.kind && selectedActivity.resource.kind !== "none" && (
                <button className="secondary" onClick={() => onMedia(selectedActivity.lesson, "activity", selectedActivity._id)}>{t("Open " + selectedActivity.resource.kind)}</button>
              )}
              {selectedVideo && (
                <a className="journey-video-link" href={selectedVideo} target="_blank" rel="noopener noreferrer">▶ {t("Watch on YouTube")}</a>
              )}
              {isInfo(selectedActivity) ? (
                <button onClick={() => setSelectedActivity(null)}>{t("Close")}</button>
              ) : selectedDone ? (
                nextAfterSelected ? (
                  <button onClick={() => openActivity(nextAfterSelected)}>{t("Next activity →")}</button>
                ) : (
                  <button onClick={() => setSelectedActivity(null)}>{t("Close")} ✓</button>
                )
              ) : (
                <button className="journey-complete-button" disabled={saving || previewMode} onClick={completeActivity}>
                  {t(saving ? "Saving…" : "Complete Activity ✓")}
                </button>
              )}
            </div>
          </article>
        </div>
      )}
      {showOnboarding && (
        <div className="journey-onboarding" role="dialog" aria-modal="true" aria-label={t("Welcome to your journey")}>
          <article>
            <span className="onboarding-mark">♡</span>
            <p className="home-kicker">{t("WELCOME TO YOUR JOURNEY")}</p>
            <h2>{t("Everything you need, one gentle step at a time")}</h2>
            <div>
              <section><span>1</span><strong>{t("See today’s activity")}</strong><p>{t("Your most relevant practice always appears first.")}</p></section>
              <section><span>2</span><strong>{t("Complete at your pace")}</strong><p>{t("Open the activity, follow the guidance, and mark it complete.")}</p></section>
              <section><span>3</span><strong>{t("Watch your progress")}</strong><p>{t("Your weekly ring and gentle streak update automatically.")}</p></section>
            </div>
            <button onClick={() => { localStorage.setItem(onboardingKey, "1"); setShowOnboarding(false); }}>{t("Begin my journey →")}</button>
          </article>
        </div>
      )}
    </div>
  );
}
