import React, { useEffect, useRef, useState } from "react";
import { motion, animate, useReducedMotion } from "motion/react";
import "./journey-app.css";
import "./mother-shell.css";
import ActivityArt, { TILE_INFO, activityKind } from "./ActivityArt.jsx";
import ActivityBody from "./ActivityBody.jsx";
import SatsangPlayer from "./SatsangPlayer.jsx";
import "./activity-reader.css";
import { useI18n, LanguageSelect } from "../i18n";
import { ThemeToggle } from "../theme";

const DAY_MS = 86400000;

/* Today's progress ring: fills smoothly up to the new value instead of jumping. */
function MotionRing({ percent, children }) {
  const ref = useRef(null);
  const last = useRef(0);
  const [start] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const set = (v) => el.style.setProperty("--p", v * 3.6 + "deg");
    if (reduce) { set(percent); last.current = percent; return undefined; }
    const run = animate(last.current, percent, { duration: 0.9, ease: [0.22, 0.7, 0.2, 1], onUpdate: set });
    last.current = percent;
    return () => run.stop();
  }, [percent, reduce]);
  return <div className="mj-ring" ref={ref} style={{ "--p": start + "deg" }}>{children}</div>;
}

/* A small celebration when an activity is marked complete: a drawn tick and petals. */
function CompleteBurst() {
  const reduce = useReducedMotion();
  return (
    <span className="mj-burst" aria-hidden="true">
      {!reduce && Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return (
          <motion.i
            key={i}
            initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
            animate={{ x: Math.cos(a) * 34, y: Math.sin(a) * 34, scale: 1, opacity: 0 }}
            transition={{ duration: 0.9, ease: "easeOut", delay: 0.15 }}
          />
        );
      })}
      <svg viewBox="0 0 40 40" width="40" height="40">
        <motion.circle cx="20" cy="20" r="18" fill="#A2B09A" initial={{ scale: reduce ? 1 : 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 16 }} />
        <motion.path d="M12 20.5l5.5 5.5L28.5 14" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"
          initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.2, ease: "easeOut" }} />
      </svg>
    </span>
  );
}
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

/* Files the admin added to an activity, shown right inside the activity. */
const MEDIA_ORDER = ["video", "audio", "pdf", "image"];
function ActivityMedia({ activity, loadMedia, skip }) {
  const { t } = useI18n();
  const kinds = MEDIA_ORDER.filter((k) => activity.mediaNames?.[k] && k !== skip);
  const [urls, setUrls] = useState({});
  const [failed, setFailed] = useState({});
  useEffect(() => {
    let live = true;
    const made = [];
    setUrls({});
    setFailed({});
    kinds.forEach((k) =>
      loadMedia(activity.lesson, "activity-" + k, activity._id)
        .then((u) => { made.push(u); if (live) setUrls((x) => ({ ...x, [k]: u })); })
        .catch(() => live && setFailed((x) => ({ ...x, [k]: true }))),
    );
    return () => { live = false; made.forEach((u) => URL.revokeObjectURL(u)); };
  }, [activity._id]);
  if (!kinds.length) return null;
  return (
    <div className="mj-media">
      {kinds.map((k) => (
        <section key={k} className={"mj-media-item " + k}>
          <small>{t({ video: "WATCH", audio: "LISTEN", pdf: "READ", image: "LOOK" }[k])}</small>
          {failed[k] ? <p className="mj-media-wait">{t("This file could not be opened. Please try again later.")}</p>
            : !urls[k] ? <p className="mj-media-wait">{t("Loading…")}</p>
            : k === "video" ? <video src={urls[k]} controls playsInline controlsList="nodownload" />
            : k === "audio" ? <audio src={urls[k]} controls controlsList="nodownload" />
            : k === "pdf" ? <><iframe src={urls[k]} title={t("PDF")} /><a href={urls[k]} target="_blank" rel="noopener noreferrer">{t("Open PDF full screen")} ↗</a></>
            : <img src={urls[k]} alt="" />}
        </section>
      ))}
    </div>
  );
}

export default function MotherJourneyDashboard({ data, onToggle, onMedia, loadMedia, onVideoComplete, onDismissAnnouncement = () => {}, onReadAnnouncement = () => {}, previewMode = false }) {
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
  const [tab, setTab] = useState("journey");
  const [dayOffset, setDayOffset] = useState(0);
  const [dayFilter, setDayFilter] = useState("all");
  const [classMode, setClassMode] = useState("recorded");
  const [classQuery, setClassQuery] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [locallyStarted, setLocallyStarted] = useState(() => new Set());
  const [justCompleted, setJustCompleted] = useState(null);
  const [switchOpen, setSwitchOpen] = useState(false);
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
  const pregnancyDays = lmp && !Number.isNaN(lmp.getTime()) ? Math.floor((todayDate - lmp) / DAY_MS) : null;
  const pregnancyWeek = pregnancyDays !== null && pregnancyDays >= 0 ? Math.floor(pregnancyDays / 7) : null;
  const trimester = pregnancyWeek === null ? null : pregnancyWeek < 14 ? "1st trimester" : pregnancyWeek < 28 ? "2nd trimester" : "3rd trimester";
  const daysToGo = due && !Number.isNaN(due.getTime()) ? Math.max(0, Math.ceil((due - todayDate) / DAY_MS)) : null;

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


  // ----- My Journey: every item of one day (yesterday, today or tomorrow) -----
  const dayIndex = Math.max(0, todayIndex + dayOffset);
  const dayWeek = Math.min(36, Math.floor(dayIndex / 7) + 1);
  const dayNumber = (dayIndex % 7) + 1;
  const dayLesson = lessons.find((lesson) => lesson.week === dayWeek);
  const itemsOfDay = (lesson, day) =>
    [...(lesson?.activities || [])]
      .filter((activity) => (activity.day || 1) === day)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  const dayItems = itemsOfDay(dayLesson, dayNumber);
  const dayBabyMessage = dayItems.find((item) => item.category?.name === "Pratham Maas / Month-wise Guidance");
  const dayCards = dayItems.filter((item) => item !== dayBabyMessage);
  const dayDone = dayItems.filter((item) => activityDone(item._id)).length;
  const dayPercent = dayItems.length ? Math.round((dayDone / dayItems.length) * 100) : 0;
  const shownCards = dayCards.filter((item) =>
    dayFilter === "done" ? activityDone(item._id) : dayFilter === "todo" ? !activityDone(item._id) : true,
  );
  const cardKind = (activity) => activityKind(activity);
  const FOCUS = [
    ["Mind", ["brain", "story", "shlok", "video"]],
    ["Body", ["yoga", "food"]],
    ["Soul", ["prayer", "satsang"]],
    ["Heart", ["samvad", "letter", "art"]],
  ];
  const focusRows = FOCUS.map(([label, kinds]) => {
    const items = dayItems.filter((item) => kinds.includes(cardKind(item)));
    return { label, total: items.length, done: items.filter((item) => activityDone(item._id)).length };
  });
  const dayLabel = dayOffset === -1 ? "Yesterday" : dayOffset === 1 ? "Tomorrow" : dayOffset === 0 ? "Today" : "Other";
  const totalDays = Math.min(36, enrollment.totalWeeks || 36) * 7;
  const goToDay = (index) => setDayOffset(Math.min(totalDays - 1, Math.max(0, index)) - todayIndex);
  const dayDate = new Date(start);
  dayDate.setDate(start.getDate() + dayIndex);

  // ----- Classes: recorded weekly videos, search and filters -----
  const query = classQuery.trim().toLowerCase();
  const classMatches = (lesson) =>
    (!query || `${tc(lesson, "title")} ${tc(lesson, "description")} ${lesson.week}`.toLowerCase().includes(query)) &&
    (classFilter === "all" ||
      (classFilter === "week" && lesson.week === currentWeek) ||
      (classFilter === "todo" && !videoDone(lesson._id)) ||
      (classFilter === "watched" && videoDone(lesson._id)));
  const filteredLessons = releasedLessons.filter(classMatches);
  const thisWeekClass = releasedLessons.find((lesson) => lesson.week === currentWeek) || releasedLessons[releasedLessons.length - 1];
  const watchedCount = releasedLessons.filter((lesson) => videoDone(lesson._id)).length;
  const recentLessons = [...releasedLessons].sort((a, b) => b.week - a.week).slice(0, 4);
  const isNewClass = (lesson) => lesson.releaseDate && Date.now() - new Date(lesson.releaseDate).getTime() < 7 * DAY_MS;
  const classesFiltered = Boolean(query) || classFilter !== "all";

  const navSection = tab === "history" || tab === "support" ? "more" : tab;
  const openTab = (nextTab) => {
    setTab(nextTab);
    setMenuOpen(false);
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  };

  const openActivity = (activity, lesson = selectedLesson) => {
    if (isLocked(activity, lesson)) return;
    setJustCompleted(null);
    setSelectedActivity({ ...activity, lesson });
    if (!previewMode && !activityRecord(activity._id)) {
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
  // All items of the open activity's day, for the quick switch circles in the popup.
  const selectedSiblings = selectedActivity ? itemsOfDay(selectedActivity.lesson, selectedActivity.day || 1) : [];
  const nextAfterSelected = selectedActivity &&
    selectedSiblings.find((item) => String(item._id) !== String(selectedActivity._id) && !activityDone(item._id) && !isLocked(item, selectedActivity.lesson));
  const tomorrowPlan = WEEKDAY_PLAN[((selectedActivity?.day || selectedDay) % 7) + 1];
  const selectedVideo = selectedActivity && youtubeLink(selectedActivity);

  // On phones the history calendar scrolls sideways: open it at today instead of week 1.
  useEffect(() => {
    if (tab !== "history") return;
    const today = document.querySelector(".journey-heatmap i.today");
    const box = today?.closest(".journey-heatmap-scroll");
    if (today && box && box.scrollWidth > box.clientWidth) box.scrollLeft = Math.max(0, today.getBoundingClientRect().left - box.getBoundingClientRect().left + box.scrollLeft - box.clientWidth / 2);
  }, [tab]);

  const classMonths = filteredLessons.reduce((months, lesson) => {
    const month = Math.ceil(lesson.week / 4);
    const group = months.find((item) => item.month === month);
    if (group) group.lessons.push(lesson);
    else months.push({ month, lessons: [lesson] });
    return months;
  }, []);

  const NAV = [
    ["learn", "Learn"],
    ["programs", "Programs"],
    ["journey", "My Journey"],
    ["classes", "Classes"],
    ["more", "More"],
  ];
  const navButton = ([key, label], className) => (
    <button
      key={key}
      type="button"
      className={`${className}${navSection === key ? " active" : ""}${key === "journey" ? " is-centre" : ""}`}
      aria-current={navSection === key ? "page" : undefined}
      onClick={() => openTab(key)}
    >
      <span className="mj-nav-icon"><NavIcon name={key} /></span>
      <small>{t(label)}</small>
    </button>
  );
  const pregnancyChip = pregnancyWeek !== null && pregnancyWeek <= 42
    ? t("Week {n} · Day {d}", { n: pregnancyWeek, d: pregnancyDays })
    : t("Course week {n}", { n: currentWeek || heroWeek });

  return (
    <div className="journey-app-shell mj-shell">
      <aside className="mj-side" aria-label={t("Dashboard sections")}>
        <div className="mj-brand">
          <span className="mj-brand-mark" aria-hidden="true">♡</span>
          <div><small>{t("MY GARBH SANSKAR")}</small><strong>{t("Mother dashboard")}</strong></div>
        </div>
        <nav className="mj-side-nav">{NAV.map((item) => navButton(item, "mj-side-link"))}</nav>
        <div className="mj-care-card">
          <small>{t("CARE TEAM")}</small>
          <strong>{t("We are here for you")}</strong>
          <a href="https://wa.me/917588801255" target="_blank" rel="noreferrer">{t("Chat on WhatsApp")} →</a>
        </div>
      </aside>

      <main className="mj-main">
        <header className="mj-top">
          <div className="mj-top-left">
            <span className="mj-brand-mark mj-phone-only" aria-hidden="true">♡</span>
            <div className="mj-preg-chip">
              <small>{t("Pregnant")}</small>
              <strong>{pregnancyChip}</strong>
            </div>
            {daysToGo !== null && <p className="mj-countdown">{t("{n} days until you meet your baby", { n: daysToGo })}</p>}
          </div>
          <div className="mj-top-actions journey-app-status">
            <LanguageSelect compact className="journey-lang-full" />
            <LanguageSelect mini className="journey-lang-mini" />
            <div className="journey-theme-slot"><ThemeToggle /></div>
            <button className="mj-avatar" aria-label={t("Open profile menu")} onClick={() => setMenuOpen((open) => !open)}>♡</button>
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

        <div className="mj-content">
          {announcements.length > 0 && (
            <aside className={`journey-announcement mj-announcement ${announcements[0].priority || "normal"}`} aria-label={t("Latest centre announcement")}>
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

          {tab === "journey" && (
            <section className="mj-section mj-journey" aria-label={t("My Journey")}>
              <div className="mj-hello">
                <h1>{t(greeting)} <span aria-hidden="true">🌸</span></h1>
                <p>✦ {t("Any hour works · baby feels your love, not the clock")} ✦</p>
              </div>

              <div className="mj-day-strip" role="tablist" aria-label={t("Choose a day")}>
                {[-1, 0, 1].map((offset) => {
                  const date = new Date(start);
                  date.setDate(start.getDate() + Math.max(0, todayIndex + offset));
                  const blocked = offset < 0 && todayIndex === 0;
                  return (
                    <button
                      key={offset}
                      type="button"
                      role="tab"
                      aria-selected={dayOffset === offset}
                      disabled={blocked}
                      className={dayOffset === offset ? "active" : ""}
                      onClick={() => setDayOffset(offset)}
                    >
                      <small>{t(offset < 0 ? "Yesterday" : offset > 0 ? "Tomorrow" : "Today")}{offset > 0 ? " 🔒" : ""}</small>
                      <strong>{t("Day {n}", { n: (pregnancyDays !== null && pregnancyDays >= 0 ? pregnancyDays : todayIndex + 1) + offset })}</strong>
                      <span>{formatDate(date, { day: "numeric", month: "short" })}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mj-day-picker">
                <button type="button" aria-label={t("Previous day")} disabled={dayIndex <= 0} onClick={() => goToDay(dayIndex - 1)}>‹</button>
                <label>
                  <span>{t("Go to any day")}</span>
                  <select value={dayIndex} onChange={(event) => goToDay(Number(event.target.value))}>
                    {Array.from({ length: totalDays }, (_, index) => (
                      <option key={index} value={index}>
                        {t("Course day {n}", { n: index + 1 })} · {t("Week {n}", { n: Math.floor(index / 7) + 1 })} · {t(WEEKDAY_PLAN[(index % 7) + 1].short)}{index === todayIndex ? " · " + t("Today") : index > todayIndex ? " 🔒" : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" aria-label={t("Next day")} disabled={dayIndex >= totalDays - 1} onClick={() => goToDay(dayIndex + 1)}>›</button>
                {dayOffset !== 0 && <button type="button" className="mj-day-picker-today" onClick={() => setDayOffset(0)}>{t("Back to today")}</button>}
              </div>

              <div className="mj-journey-top">
                <button
                  type="button"
                  className="mj-baby-card"
                  disabled={!dayBabyMessage || isLocked(dayBabyMessage, dayLesson)}
                  onClick={() => dayBabyMessage && openActivity(dayBabyMessage, dayLesson)}
                >
                  <span className="mj-baby-heart" aria-hidden="true">♥</span>
                  <span className="mj-chip">◷ {t("{n} min", { n: dayBabyMessage?.durationMinutes || 1 })}</span>
                  <MotherArt />
                  <span className="mj-baby-copy">
                    <small>{t("TODAY'S MESSAGE FROM BABY")}</small>
                    <strong>{dayBabyMessage ? tc(dayBabyMessage, "title") : t("Dear Aai")}</strong>
                    <em>{dayBabyMessage
                      ? `${(tc(dayBabyMessage, "description") || "").slice(0, 110)}${(tc(dayBabyMessage, "description") || "").length > 110 ? "…" : ""}`
                      : t("Your baby's message for this day will appear here.")}</em>
                    {dayBabyMessage && <span className="mj-pill">{activityDone(dayBabyMessage._id) ? t("✓ Done") : t("Open message →")}</span>}
                  </span>
                </button>

                <div className="mj-progress-card" aria-label={t("Today's progress")}>
                  <MotionRing percent={dayPercent}>
                    <strong>{dayDone}/{dayItems.length || 0}</strong>
                    <small>{t("done")}</small>
                  </MotionRing>
                  <div className="mj-focus">
                    <small>{t(dayLabel === "Today" ? "TODAY'S PROGRESS" : "DAY PROGRESS")}</small>
                    {focusRows.map((row) => (
                      <div className="mj-focus-row" key={row.label}>
                        <span>{t(row.label)}</span>
                        <i><b style={{ width: `${row.total ? (row.done / row.total) * 100 : 0}%` }} /></i>
                        <em>{row.done}/{row.total}</em>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mj-list-head">
                <h2>{t(dayLabel === "Today" ? "TODAY'S ACTIVITIES" : dayLabel === "Yesterday" ? "YESTERDAY'S ACTIVITIES" : dayLabel === "Tomorrow" ? "TOMORROW'S ACTIVITIES" : "COURSE DAY {n} ACTIVITIES", { n: dayIndex + 1 })} · {dayCards.length}</h2>
                <div className="mj-chips">
                  {[["all", "All"], ["todo", "To do"], ["done", "Done"]].map(([key, label]) => (
                    <button key={key} type="button" className={dayFilter === key ? "active" : ""} onClick={() => setDayFilter(key)}>{t(label)}</button>
                  ))}
                </div>
              </div>

              <div className="journey-activity-feed mj-grid">
                {shownCards.length ? shownCards.map((activity) => {
                  const done = activityDone(activity._id);
                  const inProgress = !done && activityInProgress(activity._id);
                  const kind = cardKind(activity);
                  const info = TILE_INFO[kind];
                  const locked = isLocked(activity, dayLesson);
                  return (
                    <article
                      className={`journey-tile mj-tile kind-${kind}${done ? " done" : ""}${inProgress ? " in-progress" : ""}${locked ? " locked" : ""}`}
                      key={activity._id}
                      onClick={() => openActivity(activity, dayLesson)}
                    >
                      <span className="journey-tile-dot" aria-hidden="true" />
                      <span className="journey-tile-time">◷ {t("{n} min", { n: activity.durationMinutes || 5 })}</span>
                      <ActivityArt kind={kind} />
                      <strong title={tc(activity, "title")}>{tc(activity, "title")}</strong>
                      <p>{tc(activity.category, "name") || t(info.label)}</p>
                      <button disabled={locked} onClick={(event) => { event.stopPropagation(); openActivity(activity, dayLesson); }}>
                        {locked ? "🔒 " + t("Opens tomorrow") : done ? t("✓ Done") : inProgress ? t("Continue →") : t(info.verb)}
                      </button>
                    </article>
                  );
                }) : (
                  <div className="journey-empty-state">
                    <span>♡</span>
                    <h2>{t(dayItems.length ? "Nothing in this list" : "Activities for this day will appear here")}</h2>
                    <p>{t("Your care team is preparing them. Meanwhile, visit Classes.")}</p>
                    <button onClick={() => openTab("classes")}>{t("View classes →")}</button>
                  </div>
                )}
              </div>
            </section>
          )}

          {tab === "programs" && (
            <section className="mj-section mj-programs" aria-label={t("Your 36-week program")}>
              <div className="mj-page-head">
                <small>{t("YOUR PROGRAM")}</small>
                <h1>{t("Your 36-week program")}</h1>
                <p>{t("{done} of {total} done", { done: journeyDone, total: 252 })} · {streak ? t("{n}-day streak", { n: streak }) : t("Start your streak today")}</p>
                <div className="mj-bar"><b style={{ width: `${Math.min(100, (journeyDone / 252) * 100)}%` }} /></div>
              </div>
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
            <section className="mj-section mj-classes" aria-label={t("Classes")}>
              <div className="mj-segment" role="tablist">
                {[["live", "Live"], ["recorded", "Recorded"]].map(([key, label]) => (
                  <button key={key} type="button" role="tab" aria-selected={classMode === key} className={classMode === key ? "active" : ""} onClick={() => setClassMode(key)}>{t(label)}</button>
                ))}
              </div>

              {classMode === "live" ? (
                <div className="mj-soon">
                  <span aria-hidden="true">◉</span>
                  <h2>{t("Live classes are coming soon")}</h2>
                  <p>{t("Your care team will announce live sessions here. Until then, all recorded classes are ready for you.")}</p>
                  <button type="button" onClick={() => setClassMode("recorded")}>{t("See recorded classes →")}</button>
                </div>
              ) : (
                <>
                  <label className="mj-search">
                    <span aria-hidden="true">⌕</span>
                    <input type="search" value={classQuery} onChange={(event) => setClassQuery(event.target.value)} placeholder={t("Search classes")} aria-label={t("Search classes")} />
                  </label>
                  <div className="mj-chips">
                    {[["all", "All"], ["week", "This week"], ["todo", "Not watched"], ["watched", "Watched"]].map(([key, label]) => (
                      <button key={key} type="button" className={classFilter === key ? "active" : ""} onClick={() => setClassFilter(key)}>{t(label)}</button>
                    ))}
                  </div>

                  {thisWeekClass && !classesFiltered && (
                    <article className="mj-week-class">
                      <div>
                        <small>{t("THIS WEEK'S CLASS · WEEK {n}", { n: thisWeekClass.week })}</small>
                        <h2>{tc(thisWeekClass, "title")}</h2>
                        <p>{t("{done} of {total} classes watched", { done: watchedCount, total: releasedLessons.length })}</p>
                        <div className="mj-bar light"><b style={{ width: `${releasedLessons.length ? (watchedCount / releasedLessons.length) * 100 : 0}%` }} /></div>
                        <div className="mj-week-actions">
                          <button type="button" onClick={() => onMedia(thisWeekClass, "video", "file")}>▷ {t("Watch class")}</button>
                          <button type="button" className="ghost" onClick={() => onVideoComplete(thisWeekClass)}>{t(videoDone(thisWeekClass._id) ? "✓ Completed" : "Mark complete")}</button>
                        </div>
                      </div>
                      <ClassThumb week={thisWeekClass.week} large />
                    </article>
                  )}

                  {recentLessons.length > 0 && !classesFiltered && (
                    <>
                      <div className="mj-list-head"><h2>{t("RECENTLY ADDED")}</h2></div>
                      <div className="mj-rail">
                        {recentLessons.map((lesson) => (
                          <button type="button" className="mj-rail-card" key={lesson._id} onClick={() => onMedia(lesson, "video", "file")}>
                            <ClassThumb week={lesson.week} isNew={isNewClass(lesson)} />
                            <strong>{tc(lesson, "title")}</strong>
                            <small>{t("Week {n}", { n: lesson.week })}{lesson.video?.durationMinutes ? ` · ${t("{n} min", { n: lesson.video.durationMinutes })}` : ""}{videoDone(lesson._id) ? ` · ${t("✓ Watched")}` : ""}</small>
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  <div className="mj-list-head">
                    <h2>{t("GARBH SANSKAR CLASSES")} · {t("{n} classes", { n: filteredLessons.length })}</h2>
                  </div>
                  <div className="journey-class-list">
                    {filteredLessons.length ? classMonths.map(({ month, lessons }) => {
                      const open = classesFiltered || openClassMonths.has(month);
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
                              <article className={`mj-class-row${lesson.week === currentWeek ? " current" : ""}`} key={lesson._id}>
                                <ClassThumb week={lesson.week} />
                                <div>
                                  <small>{t("WEEK {n}", { n: lesson.week })}{lesson.video?.durationMinutes ? ` · ${t("{n} min", { n: lesson.video.durationMinutes })}` : ""}</small>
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
                    }) : <p className="mj-empty-line">{t(releasedLessons.length ? "No classes match your search." : "No classes are available yet.")}</p>}
                  </div>
                </>
              )}
            </section>
          )}

          {tab === "learn" && (
            <section className="mj-section mj-learn" aria-label={t("Learn")}>
              <div className="mj-page-head">
                <small>{t("A COMPLETE GUIDE")}</small>
                <h1>{t("Learn Garbh Sanskar, step by step")}</h1>
              </div>
              <div className="mj-soon">
                <span aria-hidden="true">❦</span>
                <h2>{t("Chapters are coming soon")}</h2>
                <p>{t("Easy chapters to read or watch, in English, Hindi and Marathi. Until then, your weekly classes are ready.")}</p>
                <button type="button" onClick={() => openTab("classes")}>{t("Go to classes →")}</button>
              </div>
            </section>
          )}

          {tab === "more" && (
            <section className="mj-section mj-more" aria-label={t("More")}>
              <div className="mj-page-head">
                <small>{t("EXPLORE OUR SMART TOOLS")}</small>
                <h1>{t("More for you")}</h1>
              </div>
              <div className="mj-tools">
                {[
                  ["history", "My history", "Your calendar, streaks and completed activities", () => openTab("history")],
                  ["support", "Care team", "WhatsApp, email and help", () => openTab("support")],
                  ["programs", "Week tracker", "Browse every week of your program", () => openTab("programs")],
                  ["classes", "Classes", "All weekly class videos", () => openTab("classes")],
                  ["baby", "Baby size", null],
                  ["water", "Water reminder", null],
                  ["kick", "Kick counter", null],
                  ["breath", "Breathing timer", null],
                ].map(([key, label, note, action]) => (
                  <button type="button" key={key} className={`mj-tool${action ? "" : " soon"}`} disabled={!action} onClick={action}>
                    <span className="mj-tool-icon"><NavIcon name={key} /></span>
                    <strong>{t(label)}</strong>
                    <small>{note ? t(note) : t("Coming soon")}</small>
                  </button>
                ))}
              </div>
              <div className="mj-more-links">
                <a href="/">{t("Website home")} →</a>
                <button type="button" onClick={() => {
                  sessionStorage.removeItem("token");
                  localStorage.removeItem("token");
                  window.location.assign("/");
                }}>{t("Log out")}</button>
              </div>
              <p className="journey-care-note">{t("Educational wellness support only. For medical concerns, contact your healthcare professional.")}</p>
            </section>
          )}

          {tab === "history" && (
            <section className="mj-section journey-history" aria-label={t("Your history")}>
              <button type="button" className="mj-back" onClick={() => openTab("more")}>‹ {t("More")}</button>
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
            <section className="mj-section">
              <button type="button" className="mj-back" onClick={() => openTab("more")}>‹ {t("More")}</button>
              <div className="journey-support-view">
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
              </div>
            </section>
          )}
        </div>

        <nav className="mj-bottom-nav" aria-label={t("Journey navigation")}>
          {NAV.map((item) => navButton(item, "mj-bottom-link"))}
        </nav>
      </main>
      {selectedActivity && (
        <div className="journey-activity-modal" role="dialog" aria-modal="true" aria-label={tc(selectedActivity, "title")}>
          <article>
            <button className="journey-modal-close" aria-label={t("Close")} onClick={() => setSelectedActivity(null)}>×</button>
            <div className="journey-modal-art"><ActivityArt kind={activityKind(selectedActivity)} /></div>
            <p className="home-kicker">{WEEKDAY_PLAN[selectedActivity.day]?.name ? t(WEEKDAY_PLAN[selectedActivity.day].name).toUpperCase() : t("DAY {n}", { n: selectedActivity.day })} · {tc(selectedActivity.category, "name") || t("DAILY PRACTICE")}</p>
            {selectedDone && <p className="journey-complete-status">{activityRecord(selectedActivity._id)?.completedAt ? t("✓ Completed on {date}", { date: formatDate(activityRecord(selectedActivity._id).completedAt) }) : t("✓ Completed")}</p>}
            <h2>{tc(selectedActivity, "title")}</h2>
            {activityKind(selectedActivity) === "satsang" && (
              <SatsangPlayer key={"sp" + selectedActivity._id} t={t} activity={selectedActivity} loadMedia={loadMedia}
                text={tc(selectedActivity, "description")} />
            )}
            <ActivityBody key={selectedActivity._id} t={t} kind={activityKind(selectedActivity)}
              text={tc(selectedActivity, "description") || t("A gentle moment for you and your baby.")}
              steps={tc(selectedActivity, "instructions")} />
            {loadMedia && <ActivityMedia activity={selectedActivity} loadMedia={loadMedia} skip={activityKind(selectedActivity) === "satsang" && /\n\s*\d+\)/.test("\n" + tc(selectedActivity, "description")) ? "audio" : undefined} />}
            {selectedActivity.safetyNote && <p className="journey-safety"><strong>{t("Safety note:")}</strong> {tc(selectedActivity, "safetyNote")}</p>}
            {selectedSiblings.length > 1 && (
              <div className={`mj-switch${switchOpen ? " open" : ""}`} aria-label={t("This day's activities")}>
                <small>{t("THIS DAY'S ACTIVITIES")} · {selectedSiblings.filter((item) => activityDone(item._id)).length}/{selectedSiblings.length}</small>
                <button type="button" className="mj-switch-toggle" aria-expanded={switchOpen} onClick={() => setSwitchOpen((o) => !o)}>
                  <span className="mj-burger" aria-hidden="true"><i /><i /><i /></span>
                  {t("THIS DAY'S ACTIVITIES")} · {selectedSiblings.filter((item) => activityDone(item._id)).length}/{selectedSiblings.length}
                  <span className="mj-switch-chev" aria-hidden="true">{switchOpen ? "▴" : "▾"}</span>
                </button>
                <div className="mj-switch-grid">
                  {selectedSiblings.map((item) => {
                    const current = String(item._id) === String(selectedActivity._id);
                    const done = activityDone(item._id);
                    const isNext = !current && nextAfterSelected && String(item._id) === String(nextAfterSelected._id);
                    const locked = isLocked(item, selectedActivity.lesson);
                    const kind = cardKind(item);
                    return (
                      <button
                        type="button"
                        key={item._id}
                        disabled={locked}
                        aria-current={current ? "true" : undefined}
                        className={`mj-switch-item${current ? " current" : ""}${done ? " done" : ""}${isNext ? " next" : ""}`}
                        onClick={() => { if (!current) { setSwitchOpen(false); openActivity(item, selectedActivity.lesson); } }}
                      >
                        <span className="mj-switch-circle"><ActivityArt kind={kind} />{done && <i aria-hidden="true">✓</i>}</span>
                        {isNext && <b>{t("NEXT")}</b>}
                        <small>{item.category?.name === "Pratham Maas / Month-wise Guidance" ? t("Baby message") : tc(item.category, "name") || t(TILE_INFO[kind].label)}</small>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {justCompleted === String(selectedActivity._id) && selectedDone && (
              <motion.div className="journey-complete-message mj-complete-anim" role="status"
                initial={{ opacity: 0, y: 10, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 180, damping: 18 }}>
                <CompleteBurst />
                <strong>{t("Wonderful! Activity completed")} 🌸</strong>
                <span>{nextAfterSelected ? t("Next today: {title}", { title: tc(nextAfterSelected, "title") }) : t("All of today’s activities are done. Tomorrow: {theme}.", { theme: t(tomorrowPlan.theme) })}</span>
              </motion.div>
            )}
            <div className="journey-modal-actions">
              {selectedActivity.resource?.kind && selectedActivity.resource.kind !== "none" && (
                <button className="secondary" onClick={() => onMedia(selectedActivity.lesson, "activity", selectedActivity._id)}>{t("Open " + selectedActivity.resource.kind)}</button>
              )}
              {selectedVideo && (
                <a className="journey-video-link" href={selectedVideo} target="_blank" rel="noopener noreferrer">▶ {t("Watch on YouTube")}</a>
              )}
              {selectedDone ? (
                nextAfterSelected ? (
                  <button onClick={() => openActivity(nextAfterSelected, selectedActivity.lesson)}>{t("Next activity →")}</button>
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

// Simple line icons for the dashboard menu and tools (our own drawings).
const ICONS = {
  learn: <><path d="M4 6.5C7 5 10 5 12 7c2-2 5-2 8-.5V19c-3-1.5-6-1.5-8 .5-2-2-5-2-8-.5z" /><path d="M12 7v12.5" /></>,
  programs: <><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M8 3v4M16 3v4M4 10h16M8 14h3M13 14h3M8 17h3" /></>,
  journey: <><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></>,
  classes: <><rect x="3" y="5" width="18" height="13" rx="3" /><path d="M10 9l5 2.5-5 2.5z" /></>,
  more: <><circle cx="6" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="18" cy="12" r="1.6" /></>,
  history: <><path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5" /><path d="M4 4v4.5h4.5M12 8v4l3 2" /></>,
  support: <><path d="M5 13v-1a7 7 0 0 1 14 0v1" /><rect x="3" y="13" width="4" height="6" rx="2" /><rect x="17" y="13" width="4" height="6" rx="2" /></>,
  baby: <><circle cx="12" cy="10" r="5" /><path d="M7 20c1-3 3-4.5 5-4.5s4 1.5 5 4.5M10.5 10h.01M13.5 10h.01" /></>,
  water: <><path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z" /></>,
  kick: <><path d="M9 4c3 0 4 3 4 6s1 4 4 5 2 5-2 5-8-1-9-5 0-11 3-11z" /></>,
  breath: <><path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h6" /></>,
};
function NavIcon({ name }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {ICONS[name] || ICONS.more}
    </svg>
  );
}

// Mother with baby bump, drawn in the website palette.
function MotherArt() {
  return (
    <svg className="mj-mother-art" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <circle cx="60" cy="62" r="52" fill="#F6E1D9" />
      <circle cx="88" cy="30" r="9" fill="#F3D9A4" opacity=".9" />
      <path d="M50 30c4-10 20-10 23 1 2 8-3 14-11 14s-14-6-12-15z" fill="#463B37" />
      <circle cx="61" cy="37" r="9" fill="#E9C2A6" />
      <path d="M44 112c-1-26 2-46 12-58 8-2 14 2 16 10 10 4 16 14 14 26-2 12-10 20-24 22z" fill="#633B46" />
      <ellipse cx="78" cy="86" rx="14" ry="15" fill="#8A5A64" />
      <path d="M71 86c3-4 9-4 11 0-2 4-5.5 6.5-5.5 6.5S73 90 71 86z" fill="#E9BDAF" />
      <path d="M58 60c-6 8-8 18-4 26 6 2 14 0 20-6" stroke="#E9C2A6" strokeWidth="5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

// Class thumbnail: soft tinted field, sun, hills and a play button.
const THUMB_TINTS = ["#F6E1D9", "#E3E9DC", "#F5EAD2", "#EFE3EA"];
function ClassThumb({ week, isNew = false, large = false }) {
  const { t } = useI18n();
  const tint = THUMB_TINTS[(week || 0) % THUMB_TINTS.length];
  return (
    <span className={`mj-thumb${large ? " large" : ""}`} aria-hidden="true">
      <svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice">
        <rect width="160" height="100" fill={tint} />
        <circle cx="122" cy="28" r="12" fill="#F3D9A4" />
        <path d="M0 74c30-18 58-18 86-4s52 12 74 0v30H0z" fill="#A2B09A" opacity=".55" />
        <path d="M0 86c34-12 70-10 100 0s44 6 60 0v14H0z" fill="#C5A16B" opacity=".35" />
        <circle cx="80" cy="50" r="17" fill="#633B46" opacity=".92" />
        <path d="M75 42l13 8-13 8z" fill="#FFFFFF" />
      </svg>
      <em>{String(week).padStart(2, "0")}</em>
      {isNew && <b>{t("New")}</b>}
    </span>
  );
}
