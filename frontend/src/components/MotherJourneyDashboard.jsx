import React, { useMemo, useState } from "react";
import "./journey-app.css";

const DAY_MS = 86400000;
const sameDay = (a, b) =>
  a && b && new Date(a).toDateString() === new Date(b).toDateString();

const activityIcon = (activity, index) => {
  const text = `${activity?.category?.name || ""} ${activity?.title || ""}`.toLowerCase();
  if (text.includes("music") || text.includes("song") || text.includes("sangeet")) return "♫";
  if (text.includes("meditat") || text.includes("mind")) return "ॐ";
  if (text.includes("yoga") || text.includes("breath")) return "☼";
  if (text.includes("story") || text.includes("read")) return "❦";
  return ["♡", "✿", "ॐ", "☀"][index % 4];
};

const CATEGORY_LIBRARY = [
  { name: "Aahar Awareness", icon: "◉", tone: "peach" },
  { name: "Brain Activities", icon: "✦", tone: "sage" },
  { name: "Drawing Activity", icon: "✎", tone: "lilac" },
  { name: "Garbh Satsang", icon: "❋", tone: "gold" },
  { name: "Jeevan Charitra", icon: "❦", tone: "rose" },
  { name: "Prarthana", icon: "ॐ", tone: "plum" },
  { name: "Pratham Maas / Month-wise Guidance", icon: "☾", tone: "sage" },
  { name: "Reflection & Journaling", icon: "✍", tone: "lilac" },
  { name: "Shlok Learning", icon: "श्री", tone: "gold" },
  { name: "Story Time", icon: "▤", tone: "peach" },
  { name: "Yoga & Dhyan", icon: "☼", tone: "rose" },
];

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
  const [filter, setFilter] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [locallyStarted, setLocallyStarted] = useState(() => new Set());
  const [menuOpen, setMenuOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(() => !previewMode && localStorage.getItem(onboardingKey) !== "1");

  const start = new Date(enrollment.startDate);
  start.setHours(0, 0, 0, 0);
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
  const lessonActivities = selectedLesson?.activities || [];
  const todaysActivities = lessonActivities.filter((activity) => activity.day === selectedDay);
  const primaryToday = todaysActivities[0];
  const suggestedActivities = lessonActivities
    .filter((activity) => activity.day !== selectedDay)
    .slice(0, 5);
  const activityFeed = [...todaysActivities, ...suggestedActivities]
    .filter((activity) =>
      selectedCategory === "all" || activity.category?.name === selectedCategory,
    )
    .filter((activity, index) => {
      if (filter === "all") return true;
      if (filter === "inprogress") return activityInProgress(activity._id);
      if (filter === "morning") return index % 2 === 0;
      return index % 2 === 1;
    })
    .sort((a, b) => Number(activityInProgress(b._id)) - Number(activityInProgress(a._id)));
  const inProgressCount = lessonActivities.filter((activity) => activityInProgress(activity._id)).length;
  const releasedLessons = lessons.filter((lesson) => lesson.released);
  const weeklyCompleted = lessonActivities.filter((activity) => activityDone(activity._id)).length;
  const weeklyPercent = lessonActivities.length ? Math.round((weeklyCompleted / lessonActivities.length) * 100) : 0;
  const completedDays = new Set(lessonActivities.filter((activity) => activityDone(activity._id)).map((activity) => activity.day));
  let streak = 0;
  for (let day = selectedDay; day >= 1 && completedDays.has(day); day -= 1) streak += 1;

  const journeyDates = useMemo(
    () =>
      Array.from({ length: 5 }, (_, index) => {
        const date = new Date();
        date.setHours(0, 0, 0, 0);
        date.setDate(date.getDate() + index - 2);
        return date;
      }),
    [],
  );

  const openTab = (nextTab) => {
    setTab(nextTab);
    window.requestAnimationFrame(() =>
      document.querySelector(".journey-app")?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };

  const openActivity = (activity, lesson = selectedLesson) => {
    setSelectedActivity({ ...activity, lesson });
    if (!activityRecord(activity._id)) {
      setLocallyStarted((current) => new Set(current).add(String(activity._id)));
      onToggle(lesson, activity, false, true);
    }
  };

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
            <span>Week {currentWeek}</span>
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

        <section className="journey-today-focus" aria-label="Today's activity">
          <div className="today-focus-progress" style={{ "--progress": `${weeklyPercent * 3.6}deg` }}>
            <span>{weeklyPercent}%</span><small>week</small>
          </div>
          <div className="today-focus-copy">
            <small>TODAY · DAY {selectedDay}</small>
            <h2>{primaryToday?.title || "A gentle day for you"}</h2>
            <p>{primaryToday?.description || "Your care team is preparing today’s activity. You can explore the weekly library meanwhile."}</p>
            <div><span>{weeklyCompleted}/{lessonActivities.length || 0} completed this week</span><span>{streak ? `${streak}-day gentle streak` : "Begin at your own pace"}</span></div>
          </div>
          {primaryToday ? <button onClick={() => openActivity(primaryToday)}>{activityDone(primaryToday._id) ? "View again" : activityInProgress(primaryToday._id) ? "Continue today’s activity" : "Start today’s activity"} →</button> : <button onClick={() => setTab("activities")}>Explore activities →</button>}
        </section>

        <section className="journey-day-panel">
          <button
            className="journey-arrow"
            aria-label="Previous day"
            onClick={() => setSelectedDate((date) => new Date(date.getTime() - DAY_MS))}
          >
            ‹
          </button>
          <div>
            <p>Pregnancy Day {courseDay + 1}</p>
            <small>Course week {selectedWeek} · Day {selectedDay}</small>
          </div>
          <button
            className="journey-arrow"
            aria-label="Next day"
            onClick={() => setSelectedDate((date) => new Date(date.getTime() + DAY_MS))}
          >
            ›
          </button>
        </section>

        <section className="journey-date-row" aria-label="Choose a journey day">
          {journeyDates.map((date, index) => {
            const offset = Math.max(0, Math.floor((date - start) / DAY_MS));
            const labels = ["Earlier", "Yesterday", "Today", "Tomorrow", "Later"];
            return (
              <button
                key={date.toISOString()}
                className={sameDay(date, selectedDate) ? "active" : ""}
                onClick={() => setSelectedDate(date)}
              >
                <small>{labels[index]}</small>
                <strong>{offset + 1}</strong>
                {index > 2 && <i>♙</i>}
              </button>
            );
          })}
        </section>

        <nav className="journey-primary-tabs" aria-label="Dashboard sections">
          <button className={tab === "activities" ? "active" : ""} onClick={() => openTab("activities")}>
            <strong>Activities</strong><small>For self practice</small>
          </button>
          <button className={tab === "classes" ? "active" : ""} onClick={() => openTab("classes")}>
            <strong>Classes</strong><small>Weekly guidance</small>
          </button>
          <button className={tab === "support" ? "active" : ""} onClick={() => openTab("support")}>
            <strong>Support</strong><small>We are with you</small>
          </button>
        </nav>

        {tab === "activities" && (
          <section className="journey-content">
            <div className="journey-chip-row" aria-label="Activity time filter">
              <button className={filter === "all" ? "active" : ""} onClick={() => setFilter("all")}>All ({activityFeed.length})</button>
              <button className={filter === "inprogress" ? "active" : ""} onClick={() => setFilter("inprogress")}>◷ In progress ({inProgressCount})</button>
              <button className={filter === "morning" ? "active" : ""} onClick={() => setFilter("morning")}>☀ Morning picks</button>
              <button className={filter === "midday" ? "active" : ""} onClick={() => setFilter("midday")}>✿ Midday picks</button>
            </div>

            <div className="journey-category-heading">
              <div><small>ACTIVITY LIBRARY</small><h2>Explore by category</h2></div>
              {selectedCategory !== "all" && <button onClick={() => setSelectedCategory("all")}>Clear filter ×</button>}
            </div>
            <div className="journey-category-library" aria-label="Enabled activity categories">
              <button className={selectedCategory === "all" ? "active" : ""} onClick={() => setSelectedCategory("all")}>
                <span className="category-icon all">✦</span><strong>All Activities</strong><small>{lessonActivities.length} this week</small>
              </button>
              {CATEGORY_LIBRARY.map((category) => {
                const count = lessonActivities.filter((activity) => activity.category?.name === category.name).length;
                return (
                  <button key={category.name} className={selectedCategory === category.name ? "active" : ""} onClick={() => setSelectedCategory(category.name)}>
                    <span className={`category-icon ${category.tone}`}>{category.icon}</span>
                    <strong>{category.name}</strong>
                    <small>{count ? `${count} available` : "Not published yet"}</small>
                  </button>
                );
              })}
            </div>

            <div className="journey-activity-feed">
              {activityFeed.length ? (
                activityFeed.map((activity, index) => {
                  const done = activityDone(activity._id);
                  const inProgress = !done && activityInProgress(activity._id);
                  const isToday = activity.day === selectedDay;
                  return (
                    <article className={isToday && index === 0 ? "journey-feature-card" : "journey-activity-card"} key={activity._id}>
                      <span className="journey-card-dot" />
                      <div className="journey-card-art" aria-hidden="true">{activityIcon(activity, index)}</div>
                      <div className="journey-card-copy">
                        <div className="journey-card-meta">
                          <span>{isToday ? "TODAY'S PRACTICE" : `DAY ${activity.day}`}</span>
                          <small>◷ {activity.durationMinutes || 5} min</small>
                        </div>
                        <h2>{activity.title}</h2>
                        <p>{activity.description || "A gentle moment for you and your baby."}</p>
                        <button onClick={() => openActivity(activity)}>
                          {done ? "Completed · View again" : inProgress ? "Continue activity" : "Begin activity"} →
                        </button>
                      </div>
                      {done && <span className="journey-done">✓ Done</span>}
                      {inProgress && <span className="journey-in-progress">◷ In progress</span>}
                    </article>
                  );
                })
              ) : (
                <div className="journey-empty-state">
                  <span>♡</span>
                  <h2>Your next activity will appear here</h2>
                  <p>{selectedCategory === "all" ? "The centre will add your activities here. Choose another available day or visit Classes." : `${selectedCategory} activities will appear here when the centre publishes them.`}</p>
                  <button onClick={() => selectedCategory === "all" ? openTab("classes") : setSelectedCategory("all")}>{selectedCategory === "all" ? "View classes" : "Show all activities"} →</button>
                </div>
              )}
            </div>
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
          <button onClick={() => openTab("classes")}><span>▣</span><small>Programme</small></button>
          <button className="active" onClick={() => openTab("activities")}><span>♡</span><small>My Journey</small></button>
          <button onClick={() => openTab("classes")}><span>▷</span><small>Classes</small></button>
          <button onClick={() => openTab("support")}><span>⌘</span><small>More</small></button>
        </nav>
      </main>

      {selectedActivity && (
        <div className="journey-activity-modal" role="dialog" aria-modal="true" aria-label={selectedActivity.title}>
          <article>
            <button className="journey-modal-close" aria-label="Close" onClick={() => setSelectedActivity(null)}>×</button>
            <div className="journey-modal-art">{activityIcon(selectedActivity, 0)}</div>
            <p className="home-kicker">DAY {selectedActivity.day} · {selectedActivity.category?.name || "DAILY PRACTICE"}</p>
            <h2>{selectedActivity.title}</h2>
            <p>{selectedActivity.description || "A gentle moment for you and your baby."}</p>
            {selectedActivity.instructions?.length > 0 && (
              <ol>{selectedActivity.instructions.map((instruction, index) => <li key={index}>{instruction}</li>)}</ol>
            )}
            {selectedActivity.safetyNote && <p className="journey-safety"><strong>Safety note:</strong> {selectedActivity.safetyNote}</p>}
            <div className="journey-modal-actions">
              {selectedActivity.resource?.kind && selectedActivity.resource.kind !== "none" && (
                <button className="secondary" onClick={() => onMedia(selectedActivity.lesson, "activity", selectedActivity._id)}>Open {selectedActivity.resource.kind}</button>
              )}
              <button onClick={() => { onToggle(selectedActivity.lesson, selectedActivity, true); setSelectedActivity(null); }}>
                {activityDone(selectedActivity._id) ? "Completed ✓" : "Mark as complete"}
              </button>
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
