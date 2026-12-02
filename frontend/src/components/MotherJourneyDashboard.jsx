import React, { useMemo, useState } from "react";
import "./mother-dashboard.css";
import "./compact-dashboard.css";
import "./contribution-calendar.css";
const dayMs = 86400000;
const sameDay = (a, b) =>
  a && b && new Date(a).toDateString() === new Date(b).toDateString();
export default function MotherJourneyDashboard({
  data,
  onToggle,
  onMedia,
  onVideoComplete,
}) {
  const {
    course,
    enrollment,
    currentWeek,
    lessons,
    progress,
    videoProgress = [],
    announcements = [],
  } = data;
  const [calendarMode, setCalendarMode] = useState("month"),
    [cursor, setCursor] = useState(new Date()),
    [selectedDate, setSelectedDate] = useState(new Date()),
    [openMonth, setOpenMonth] = useState(Math.ceil(currentWeek / 4)),
    [selectedActivity, setSelectedActivity] = useState(null);
  const start = new Date(enrollment.startDate),
    pregnancyWeek = data.lmpDate
      ? Math.max(1, Math.floor((Date.now() - new Date(data.lmpDate)) / (7 * dayMs)) + 1)
      : null,
    pregnancyMonth = pregnancyWeek ? Math.min(9, Math.ceil(pregnancyWeek / 4)) : null,
    courseDay = Math.max(0, Math.floor((selectedDate - start) / dayMs)),
    selectedWeek = Math.min(36, Math.floor(courseDay / 7) + 1),
    selectedDay = (courseDay % 7) + 1,
    selectedLesson = lessons.find((l) => l.week === selectedWeek),
    dayActivities =
      selectedLesson?.activities?.filter((a) => a.day === selectedDay) || [];
  const completed = (p) => !!p.completedAt;
  const activityDone = (id) =>
    progress.find((p) => String(p.activity) === String(id) && completed(p));
  const videoDone = (id) =>
    videoProgress.some((p) => String(p.lesson) === String(id) && p.completedAt);
  const releasedLessons = lessons.filter((l) => l.released),
    releasedActivities = releasedLessons.flatMap((l) => l.activities || []),
    releasedVideos = releasedLessons.length,
    totalCompleted =
      progress.filter(completed).length +
      videoProgress.filter(completed).length,
    overall = Math.round((totalCompleted / Math.max(1, 252 + 36)) * 100);
  const activeLesson = lessons.find((l) => l.week === currentWeek),
    weekCompleted =
      (activeLesson?.activities || []).filter((a) => activityDone(a._id))
        .length + (activeLesson && videoDone(activeLesson._id) ? 1 : 0),
    weekTotal = (activeLesson?.activities?.length || 0) + 1,
    weekProgress = Math.round((weekCompleted / Math.max(1, weekTotal)) * 100);
  const days = useMemo(() => {
    if (calendarMode === "week") {
      const d = new Date(cursor),
        offset = (d.getDay() + 6) % 7;
      d.setDate(d.getDate() - offset);
      return Array.from(
        { length: 7 },
        (_, i) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + i),
      );
    }
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1),
      lastDay = new Date(
        cursor.getFullYear(),
        cursor.getMonth() + 1,
        0,
      ).getDate();
    return Array.from(
      { length: lastDay },
      (_, i) => new Date(first.getFullYear(), first.getMonth(), i + 1),
    );
  }, [cursor, calendarMode]);
  const move = (n) =>
    setCursor((d) => {
      const x = new Date(d);
      calendarMode === "month"
        ? x.setMonth(x.getMonth() + n)
        : x.setDate(x.getDate() + 7 * n);
      return x;
    });
  return (
    <div className="mother-dashboard">
      <section className="mother-welcome">
        <div>
          <p className="home-kicker">✦ YOUR PERSONAL JOURNEY</p>
          <h2>My Pregnancy Journey</h2>
          <p>
            Your course schedule and pregnancy information are shown separately.
            Course Week {currentWeek} is based on your activation date.
            {pregnancyWeek
              ? ` Pregnancy Week ${pregnancyWeek} is calculated separately from the LMP date you provided.`
              : " Add an LMP date during purchase to display pregnancy week separately."}
          </p>
        </div>
        <div className="welcome-numbers">
          <span>
            Course Month<strong>{Math.ceil(currentWeek / 4)}</strong>
          </span>
          <span>
            Course Week<strong>{currentWeek}</strong>
          </span>
          <span>
            Pregnancy Month<strong>{pregnancyMonth || "Not provided"}</strong>
          </span>
          <span>
            Activated<strong>{start.toLocaleDateString()}</strong>
          </span>
        </div>
      </section>
      <section className="journey-progress">
        <div>
          <span>Overall 9-month progress</span>
          <strong>{overall}%</strong>
          <i style={{ width: overall + "%" }} />
        </div>
        <div>
          <span>Current week progress</span>
          <strong>{weekProgress}%</strong>
          <i style={{ width: weekProgress + "%" }} />
        </div>
        <p>
          {totalCompleted} completed ·{" "}
          {Math.max(
            0,
            releasedActivities.length + releasedVideos - totalCompleted,
          )}{" "}
          currently pending
        </p>
      </section>
      <section className="pregnancy-calendar">
        <div className="calendar-head">
          <div>
            <p className="home-kicker">PREGNANCY & COURSE CALENDAR</p>
            <h3>
              {cursor.toLocaleString("en-IN", {
                month: "long",
                year: "numeric",
              })}
            </h3>
          </div>
          <div>
            <button
              className="outline"
              onClick={() =>
                setCalendarMode(calendarMode === "month" ? "week" : "month")
              }
            >
              {calendarMode === "month" ? "Weekly view" : "Monthly view"}
            </button>
            <button onClick={() => move(-1)}>←</button>
            <button onClick={() => move(1)}>→</button>
          </div>
        </div>
        <div className={"calendar-grid " + calendarMode}>
          {days.map((d, index) => {
            const offset = Math.floor((d - start) / dayMs),
              week = Math.floor(offset / 7) + 1,
              courseDayNumber = ((offset % 7) + 7) % 7 + 1,
              calendarLesson = lessons.find((l) => l.week === week),
              scheduledDayActivities =
                calendarLesson?.activities?.filter(
                  (activity) => activity.day === courseDayNumber,
                ) || [],
              dayDone =
                offset >= 0 &&
                scheduledDayActivities.length > 0 &&
                scheduledDayActivities.every((activity) =>
                  activityDone(activity._id),
                ),
              weekDone =
                offset >= 0 &&
                (calendarLesson?.activities?.length || 0) > 0 &&
                calendarLesson.activities.every((activity) =>
                  activityDone(activity._id),
                ),
              active = week === currentWeek && offset >= 0,
              upcoming = offset >= 0 && week > currentWeek;
            return (
              <button
                key={d.toISOString()}
                className={[
                  sameDay(d, new Date()) ? "today" : "",
                  sameDay(d, selectedDate) ? "selected" : "",
                  active ? "active" : "",
                  upcoming ? "upcoming" : "",
                  dayDone ? "activity-day-done" : "",
                  weekDone ? "week-complete" : "",
                ].join(" ")}
                style={
                  calendarMode === "month" && index === 0
                    ? { gridColumnStart: ((d.getDay() + 6) % 7) + 1 }
                    : undefined
                }
                onClick={() => setSelectedDate(d)}
              >
                <small>{d.toLocaleString("en-IN", { weekday: "short" })}</small>
                <strong>{d.getDate()}</strong>
                {offset >= 0 && week <= 36 && <em>W{week}</em>}
              </button>
            );
          })}
        </div>
        <div className="calendar-completion-legend" aria-label="Calendar completion colours">
          <span><i className="legend-open" /> Pending</span>
          <span><i className="legend-day" /> Day complete</span>
          <span><i className="legend-week" /> Full week complete</span>
        </div>
        <div className="calendar-details">
          <div>
            <h4>
              {selectedDate.toLocaleDateString("en-IN", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </h4>
            <p>
              {courseDay >= 0 && selectedWeek <= 36
                ? `Course Week ${selectedWeek} · Day ${selectedDay}`
                : "Outside your course schedule"}
            </p>
            <p>
              Course start: {start.toLocaleDateString()}
              {data.expectedDeliveryDate &&
                ` · Expected delivery: ${new Date(data.expectedDeliveryDate).toLocaleDateString()}`}
            </p>
          </div>
          <div>
            <strong>Today's activities</strong>
            {dayActivities.length ? (
              dayActivities.map((a) => (
                <button
                  key={a._id}
                  onClick={() =>
                    setSelectedActivity({ ...a, lesson: selectedLesson })
                  }
                >
                  {activityDone(a._id) ? "✓" : "○"} {a.title}
                </button>
              ))
            ) : (
              <p>No published activities for this date.</p>
            )}
          </div>
        </div>
        {announcements.length > 0 && (
          <div className="announcement-strip">
            <strong>Admin announcements</strong>
            {announcements.map((a) => (
              <p key={a._id}>{a.message}</p>
            ))}
          </div>
        )}
      </section>
      <section className="roadmap">
        <p className="home-kicker">✦ MY 9-MONTH ROADMAP</p>
        <h3>36 weeks, one gentle step at a time</h3>
        {Array.from({ length: 9 }, (_, m) => {
          const month = m + 1,
            monthLessons = lessons.filter(
              (l) => Math.ceil(l.week / 4) === month,
            );
          return (
            <article className="roadmap-month" key={month}>
              <button
                onClick={() => setOpenMonth(openMonth === month ? 0 : month)}
              >
                <span>MONTH {String(month).padStart(2, "0")}</span>
                <strong>
                  {month === Math.ceil(currentWeek / 4)
                    ? "Current month"
                    : month < Math.ceil(currentWeek / 4)
                      ? "Released"
                      : "Upcoming"}
                </strong>
                <b>{openMonth === month ? "−" : "+"}</b>
              </button>
              {openMonth === month && (
                <div className="roadmap-weeks">
                  {monthLessons.map((l) => {
                    const activityCount = l.activities?.length || 0,
                      doneCount =
                        (l.activities || []).filter((a) => activityDone(a._id))
                          .length + (videoDone(l._id) ? 1 : 0);
                    return (
                      <div
                        className={l.released ? "available" : "locked"}
                        key={l._id}
                      >
                        <small>
                          Week {l.week} ·{" "}
                          {new Date(l.releaseDate).toLocaleDateString()}–
                          {new Date(
                            new Date(l.releaseDate).getTime() + 6 * dayMs,
                          ).toLocaleDateString()}
                        </small>
                        <h4>{l.title}</h4>
                        <p>
                          {l.released
                            ? `${doneCount}/${activityCount + 1} learning items complete`
                            : "🔒 Available on " +
                              new Date(l.releaseDate).toLocaleDateString()}
                        </p>
                        {l.released && (
                          <>
                            <div className="weekly-video">
                              <span>▷</span>
                              <div>
                                <strong>
                                  {l.video?.title || "Weekly course video"}
                                </strong>
                                <small>
                                  {l.video?.durationMinutes
                                    ? `${l.video.durationMinutes} min · `
                                    : ""}
                                  {l.video?.language?.toUpperCase() || "EN"}{" "}
                                  {l.video?.objectives?.length
                                    ? `· ${l.video.objectives.join(", ")}`
                                    : ""}
                                </small>
                              </div>
                              <button
                                className="outline"
                                onClick={() => onMedia(l, "video", "file")}
                              >
                                Watch Video
                              </button>
                              <button
                                className="outline"
                                onClick={() => onVideoComplete(l)}
                              >
                                {videoDone(l._id)
                                  ? "✓ Completed"
                                  : "Mark complete"}
                              </button>
                            </div>
                            <div className="seven-days">
                              {[1, 2, 3, 4, 5, 6, 7].map((day) => (
                                <div key={day}>
                                  <strong>Day {day}</strong>
                                  {(l.activities || [])
                                    .filter((a) => a.day === day)
                                    .map((a) => (
                                      <button
                                        key={a._id}
                                        onClick={() =>
                                          setSelectedActivity({
                                            ...a,
                                            lesson: l,
                                          })
                                        }
                                      >
                                        {activityDone(a._id) ? "✓" : "○"}{" "}
                                        {a.title}
                                      </button>
                                    ))}
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </article>
          );
        })}
      </section>
      {selectedActivity && (
        <div className="activity-overlay" role="dialog" aria-modal="true">
          <article>
            <button
              className="activity-close"
              onClick={() => setSelectedActivity(null)}
            >
              ×
            </button>
            <p className="home-kicker">
              DAY {selectedActivity.day} ·{" "}
              {selectedActivity.category?.name || "LEARNING ACTIVITY"}
            </p>
            <h3>{selectedActivity.title}</h3>
            <p>{selectedActivity.description}</p>
            {selectedActivity.durationMinutes > 0 && (
              <p>
                <strong>Estimated time:</strong>{" "}
                {selectedActivity.durationMinutes} minutes
              </p>
            )}
            {selectedActivity.instructions?.length > 0 && (
              <ol>
                {selectedActivity.instructions.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ol>
            )}
            {selectedActivity.safetyNote && (
              <p className="safety-note">
                <strong>Safety note:</strong> {selectedActivity.safetyNote}
              </p>
            )}
            <p className="care-note">
              This is an educational wellness activity. Follow your healthcare
              professional’s guidance.
            </p>
            {selectedActivity.resource?.kind &&
              selectedActivity.resource.kind !== "none" && (
              <button
                className="outline"
                onClick={() =>
                  onMedia(
                    selectedActivity.lesson,
                    "activity",
                    selectedActivity._id,
                  )
                }
              >
                Open {selectedActivity.resource.kind}
              </button>
              )}
            <div className="actions">
              <button
                className="outline"
                onClick={() =>
                  onToggle(
                    selectedActivity.lesson,
                    selectedActivity,
                    false,
                    true,
                  )
                }
              >
                Start / Resume
              </button>
              <button
                className="home-button"
                onClick={() => {
                  onToggle(selectedActivity.lesson, selectedActivity, true);
                  setSelectedActivity(null);
                }}
              >
                {activityDone(selectedActivity._id)
                  ? "Completed ✓"
                  : "Mark as Complete"}
              </button>
            </div>
          </article>
        </div>
      )}
    </div>
  );
}
