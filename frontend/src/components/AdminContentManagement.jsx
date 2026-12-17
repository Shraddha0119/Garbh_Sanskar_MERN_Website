import React, { useEffect, useState } from "react";
import "./admin-content-builder.css";
import MotherJourneyDashboard from "./MotherJourneyDashboard";
import { WeekGrid } from "./AdminCourseGrid";
const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
async function api(path, token, options = {}) {
  const r = await fetch(API + path, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    }),
    d = await r.json();
  if (!r.ok) throw Error(d.error || "Please try again.");
  return d;
}
const categoryNames = [
  "Pratham Maas / Month-wise Guidance",
  "Story Time",
  "Garbh Samvad",
  "Drawing Activity",
  "Prarthana",
  "Yoga & Dhyan",
  "Jeevan Charitra",
  "Aahar Awareness",
  "Shlok Learning",
  "Educational Videos",
  "Brain Activities",
  "Garbh Satsang",
  "Reflection & Journaling",
];
const EMPTY_ACTIVITY = {
  day: "1", category: "", duration: "5", title: "", description: "",
  instructions: "", safetyNote: "", professionalReview: "",
  reviewStatus: "pending", status: "draft",
};
const ACTIVITY_TEMPLATES = [
  { name: "Aahar Awareness", icon: "◉", duration: "8", title: "Mindful Aahar Reflection", description: "Pause before your meal and notice its colours, aroma, and nourishment with gratitude.", instructions: "Sit comfortably before your meal.\nTake three slow breaths.\nNotice the colours and aroma.\nWrite one sentence of gratitude.", safetyNote: "Follow your doctor or dietitian’s personalised nutrition guidance." },
  { name: "Yoga & Dhyan", icon: "☼", duration: "10", title: "Gentle Breath & Stillness", description: "A calm breathing pause to settle the mind and connect gently with your baby.", instructions: "Choose a supported seated position.\nRelax your shoulders.\nBreathe naturally for five minutes.\nStop if you feel uncomfortable.", safetyNote: "Only practise movements approved by your healthcare professional." },
  { name: "Prarthana", icon: "ॐ", duration: "7", title: "Morning Prarthana", description: "Begin the day with a short prayer and a peaceful intention for you and your baby.", instructions: "Sit in a comfortable place.\nRead or listen to your chosen prayer.\nClose with one positive intention.", safetyNote: "Choose a comfortable position and avoid strain." },
  { name: "Story Time", icon: "▤", duration: "12", title: "A Gentle Story for Baby", description: "Read a warm, uplifting story aloud and enjoy a quiet bonding moment.", instructions: "Choose a short positive story.\nRead slowly and clearly.\nPause and share one loving thought with your baby.", safetyNote: "Select calm, age-appropriate and culturally comfortable content." },
];
const TABS = [["video", "Weekly video"], ["activities", "Daily activities"], ["announcements", "Announcements"], ["categories", "Categories"]];
export default function AdminContentManagement({ token, initialWeek = 1, tab = "video", onTab = () => {} }) {
  const [courses, setCourses] = useState([]),
    [course, setCourse] = useState(""),
    [week, setWeek] = useState(initialWeek),
    [lessons, setLessons] = useState([]),
    [categories, setCategories] = useState([]),
    [announcements, setAnnouncements] = useState([]),
    [suggestions, setSuggestions] = useState([]),
    [uploadedKey, setUploadedKey] = useState(""),
    [activityDraft, setActivityDraft] = useState(() => {
      try { return { ...EMPTY_ACTIVITY, ...JSON.parse(localStorage.getItem("adminActivityDraft") || "{}") }; }
      catch { return EMPTY_ACTIVITY; }
    }),
    [announcementDraft, setAnnouncementDraft] = useState(""),
    [showMemberPreview, setShowMemberPreview] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const lesson = lessons.find((x) => x.week === week);
  useEffect(() => { setWeek(initialWeek); }, [initialWeek]);
  useEffect(() => {
    const timer = window.setTimeout(() => localStorage.setItem("adminActivityDraft", JSON.stringify(activityDraft)), 350);
    return () => window.clearTimeout(timer);
  }, [activityDraft]);
  const workflowState = activityDraft.status === "published" && activityDraft.reviewStatus === "reviewed"
    ? "Published"
    : activityDraft.reviewStatus === "reviewed"
      ? "Ready to publish"
      : activityDraft.title || activityDraft.description
        ? "Review required"
        : "Draft";
  const validationItems = [
    ["Title", Boolean(activityDraft.title.trim())],
    ["Category", Boolean(activityDraft.category)],
    ["Instructions", Boolean(activityDraft.instructions.trim())],
    ["Safety note", Boolean(activityDraft.safetyNote.trim())],
  ];
  async function load() {
    try {
      const [c, g, a] = await Promise.all([
        api("/admin/courses", token),
        api("/admin/activity-categories", token),
        api("/admin/announcements", token),
      ]);
      setCourses(c.courses);
      setCategories(g.categories);
      setAnnouncements(a.announcements || []);
      if (!course && c.courses[0]) setCourse(c.courses[0]._id);
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, [token]);
  useEffect(() => {
    if (course)
      api(`/admin/courses/${course}/lessons`, token)
        .then((d) => setLessons(d.lessons))
        .catch((e) => setError(e.message));
  }, [course]);
  async function seedCategories() {
    try {
      for (const name of categoryNames.filter(
        (n) => !categories.some((c) => c.name === n),
      ))
        await api("/admin/activity-categories", token, {
          method: "POST",
          body: JSON.stringify({ name, enabled: true }),
        });
      await load();
      setMessage("Activity category library is ready.");
    } catch (e) {
      setError(e.message);
    }
  }
  async function uploadMedia(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const body = new FormData();
    body.append("file", file);
    setError("");
    try {
      const response = await fetch(API + "/admin/media", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body,
        }),
        data = await response.json();
      if (!response.ok) throw Error(data.error || "Upload failed.");
      setUploadedKey(data.file);
      setMessage(`Protected media uploaded: ${data.file}`);
    } catch (err) {
      setError(err.message);
    } finally {
      e.target.value = "";
    }
  }
  async function toggleCategory(c) {
    try {
      await api("/admin/activity-categories/" + c._id, token, {
        method: "PATCH",
        body: JSON.stringify({ ...c, enabled: !c.enabled }),
      });
      await load();
    } catch (e) {
      setError(e.message);
    }
  }
  async function getSuggestions() {
    try {
      const d = await api(
        `/admin/activity-suggestions?courseId=${course}&week=${week}`,
        token,
      );
      setSuggestions(d.suggestions);
    } catch (e) {
      setError(e.message);
    }
  }
  async function saveVideo(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await api(`/admin/courses/${course}/lessons/${week}/video`, token, {
        method: "PATCH",
        body: JSON.stringify({
          title: f.get("title"),
          description: f.get("description"),
          videoFile: f.get("videoFile"),
          durationMinutes: Number(f.get("duration")),
          language: f.get("language"),
          objectives: String(f.get("objectives")).split("\n").filter(Boolean),
          captionsFile: f.get("captionsFile"),
          thumbnailFile: f.get("thumbnailFile"),
          reviewStatus: f.get("reviewStatus"),
          releaseDate: f.get("releaseDate"),
          published: f.get("published") === "on",
        }),
      });
      setMessage("Weekly video saved.");
      const d = await api(`/admin/courses/${course}/lessons`, token);
      setLessons(d.lessons);
    } catch (e) {
      setError(e.message);
    }
  }
  async function addActivity(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await api(`/admin/courses/${course}/lessons/${week}/activities`, token, {
        method: "POST",
        body: JSON.stringify({
          day: Number(f.get("day")),
          category: f.get("category") || undefined,
          title: f.get("title"),
          description: f.get("description"),
          instructions: String(f.get("instructions"))
            .split("\n")
            .filter(Boolean),
          durationMinutes: Number(f.get("duration")),
          language: f.get("language"),
          safetyNote: f.get("safetyNote"),
          professionalReview: f.get("professionalReview"),
          reviewStatus: f.get("reviewStatus"),
          translations: {
            hi: { title: f.get("titleHi") },
            mr: { title: f.get("titleMr") },
          },
          resource: {
            kind: f.get("resourceKind"),
            file: f.get("resourceFile"),
          },
          releaseDate: f.get("releaseDate") || undefined,
          status: f.get("status"),
        }),
      });
      const status = f.get("status"), reviewStatus = f.get("reviewStatus");
      setMessage(
        status === "published" && reviewStatus === "reviewed"
          ? "Daily activity published and visible on eligible member dashboards."
          : "Daily activity saved as a draft. Mark it professionally reviewed and published when it is ready for members.",
      );
      e.currentTarget.reset();
      setActivityDraft(EMPTY_ACTIVITY);
      localStorage.removeItem("adminActivityDraft");
      const d = await api(`/admin/courses/${course}/lessons`, token);
      setLessons(d.lessons);
    } catch (e) {
      setError(e.message);
    }
  }
  async function addAnnouncement(e) {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form);
    try {
      await api("/admin/announcements", token, {
        method: "POST",
        body: JSON.stringify({
          course: course || undefined,
          audience: f.get("audience"),
          priority: f.get("priority"),
          message: f.get("message"),
          startsAt: f.get("startsAt") || undefined,
          endsAt: f.get("endsAt") || undefined,
          published: true,
        }),
      });
      form.reset();
      setAnnouncementDraft("");
      setMessage("Announcement published.");
      const d = await api("/admin/announcements", token);
      setAnnouncements(d.announcements || []);
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <div className="content-manager">
      <div className="admin-segments" role="tablist" aria-label="Content type">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "active" : ""} onClick={() => onTab(id)}>{label}</button>
        ))}
      </div>
      <div className="admin-box content-week-picker" hidden={tab !== "video" && tab !== "activities"}>
        <div className="admin-box-head">
          <div>
            <h2>Choose a week</h2>
          </div>
          <label className="content-course-select">
            Course
            <select value={course} onChange={(e) => setCourse(e.target.value)}>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
        </div>
        <WeekGrid lessons={lessons} selected={week} onSelect={setWeek} weeks={Math.min(52, courses.find((c) => c._id === course)?.durationWeeks || 36)} />
        <div className="content-week-status">
          <span className="builder-week-badge">Month {Math.ceil(week / 4)} · Week {week}</span>
          <span>{lesson ? (lesson.published ? "Published" : "Draft") : "Not created yet"} · {lesson?.activities?.length || 0} activities</span>
        </div>
      </div>
      {error && <p className="admin-alert" role="alert">{error}</p>}
      {message && <p className="admin-success" role="status">{message}</p>}
      <div className="admin-box content-upload" hidden={tab !== "video" && tab !== "activities"}>
        <label>
          Upload file <small>Image, audio, MP4, PDF or VTT · max 100 MB</small>
          <input type="file" accept="image/jpeg,image/png,image/webp,audio/mpeg,audio/mp4,video/mp4,application/pdf,text/vtt" onChange={uploadMedia} />
        </label>
        {uploadedKey && <p className="content-upload-key">Uploaded as <strong>{uploadedKey}</strong> · filled in below</p>}
      </div>
      <div className="admin-box" hidden={tab !== "categories"}>
        <div className="admin-box-head">
          <div>
            <h2>Activity categories</h2>
            <p>Tap a category to turn it on or off.</p>
          </div>
          <button className="admin-primary" onClick={seedCategories}>
            Add initial categories
          </button>
        </div>
        <div className="category-grid">
          {categories.map((c) => (
            <button
              key={c._id}
              className={c.enabled ? "category-on" : "category-off"}
              onClick={() => toggleCategory(c)}
            >
              {c.name}
              <small>{c.enabled ? "Enabled" : "Disabled"}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="admin-box" hidden={tab !== "video"}>
        <h2>Week {week} video</h2>
        {!lesson ? (
          <p>Create Week {week} in Courses first.</p>
        ) : (
          <form key={week + "-" + (lesson.updatedAt || "lesson") + uploadedKey} onSubmit={saveVideo}>
            <div className="form-row">
              <label>
                Video title
                <input name="title" defaultValue={lesson.video?.title} />
              </label>
              <label>
                Duration (minutes)
                <input
                  name="duration"
                  type="number"
                  min="0"
                  defaultValue={lesson.video?.durationMinutes || 0}
                />
              </label>
            </div>
            <label>
              Description
              <textarea name="description" defaultValue={lesson.description} />
            </label>
            <label>
              Learning objectives, one per line
              <textarea
                name="objectives"
                defaultValue={lesson.video?.objectives?.join("\n")}
              />
            </label>
            <div className="form-row">
              <label>
                Private video filename
                <input name="videoFile" defaultValue={uploadedKey || lesson.videoFile} />
              </label>
              <label>
                Thumbnail filename
                <input
                  name="thumbnailFile"
                  defaultValue={lesson.video?.thumbnailFile}
                />
              </label>
              <label>
                Captions filename
                <input
                  name="captionsFile"
                  defaultValue={lesson.video?.captionsFile}
                />
              </label>
            </div>
            <div className="form-row">
              <label>
                Language
                <select
                  name="language"
                  defaultValue={lesson.video?.language || "en"}
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi</option>
                  <option value="mr">Marathi</option>
                </select>
              </label>
              <label>
                Professional review
                <select
                  name="reviewStatus"
                  defaultValue={lesson.video?.reviewStatus || "pending"}
                >
                  <option value="pending">Pending</option>
                  <option value="reviewed">Reviewed</option>
                </select>
              </label>
              <label>
                Release date
                <input name="releaseDate" type="date" />
              </label>
            </div>
            <label className="check">
              <input
                name="published"
                type="checkbox"
                defaultChecked={lesson.published}
              />{" "}
              Publish weekly module
            </label>
            <button className="admin-primary">Save weekly video</button>
          </form>
        )}
      </div>
      <div className="admin-box" hidden={tab !== "activities"}>
        <div className="admin-box-head">
          <div>
            <h2>Ideas</h2>
            <p>Suggestions only. Review before adding.</p>
          </div>
          <button className="admin-outline" onClick={getSuggestions}>
            Suggest for Week {week}
          </button>
        </div>
        {suggestions.map((s) => (
          <p key={s.category._id}>
            <strong>{s.category.name}:</strong> {s.idea}{" "}
            {s.previouslyAssigned && "· Already used this week"}
          </p>
        ))}
      </div>
      <div className="admin-box" hidden={tab !== "activities"}>
        <div className="admin-box-head builder-heading">
          <div>
            <h2>Add daily activity</h2>
          </div>
          <div className="builder-head-actions">
            <span className="builder-week-badge">Week {week}</span>
            <button type="button" className="admin-outline" onClick={() => setShowMemberPreview(true)}>Preview as member</button>
          </div>
        </div>
        {!lesson ? (
          <p>Create Week {week} in Courses first.</p>
        ) : (
          <form key={"activity-" + uploadedKey} onSubmit={addActivity}>
            <div className="activity-templates">
              <div className="preview-label"><span>TEMPLATES</span><small>Start from one, then edit</small></div>
              <div>
                {ACTIVITY_TEMPLATES.map((template) => (
                  <button type="button" key={template.name} onClick={() => {
                    const category = categories.find((item) => item.name === template.name);
                    setActivityDraft({ ...activityDraft, ...template, category: category?._id || "", reviewStatus: "pending", status: "draft" });
                  }}><span>{template.icon}</span><strong>{template.name}</strong></button>
                ))}
              </div>
            </div>
            <div className="builder-section-title"><span>01</span><div><strong>Basics</strong></div></div>
            <div className="form-row">
              <label>
                Day
                <select name="day" value={activityDraft.day} onChange={(e) => setActivityDraft({ ...activityDraft, day: e.target.value })}>
                  {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                    <option key={d} value={d}>
                      Day {d}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Category
                <select name="category" required value={activityDraft.category} onChange={(e) => setActivityDraft({ ...activityDraft, category: e.target.value })}>
                  <option value="">Uncategorised</option>
                  {categories
                    .filter((c) => c.enabled)
                    .map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Estimated minutes
                <input name="duration" type="number" min="1" max="600" value={activityDraft.duration} onChange={(e) => setActivityDraft({ ...activityDraft, duration: e.target.value })} />
              </label>
            </div>
            <label>
              Activity title
              <input name="title" required maxLength="150" placeholder="Example: Mindful Aahar Reflection" value={activityDraft.title} onChange={(e) => setActivityDraft({ ...activityDraft, title: e.target.value })} />
            </label>
            <label>
              Short description
              <textarea name="description" maxLength="2000" placeholder="Explain the purpose in simple, reassuring language." value={activityDraft.description} onChange={(e) => setActivityDraft({ ...activityDraft, description: e.target.value })} />
            </label>
            <div className="builder-section-title"><span>02</span><div><strong>Instructions</strong></div></div>
            <label>
              Step-by-step instructions, one per line
              <textarea name="instructions" required placeholder={"Sit comfortably and take three slow breaths.\nRead today’s guidance.\nComplete the reflection and note how you feel."} value={activityDraft.instructions} onChange={(e) => setActivityDraft({ ...activityDraft, instructions: e.target.value })} />
            </label>
            <div className="form-row">
              <label>
                Hindi title
                <input name="titleHi" />
              </label>
              <label>
                Marathi title
                <input name="titleMr" />
              </label>
            </div>
            <label>
              Safety note
              <textarea
                name="safetyNote"
                required
                placeholder="Follow healthcare professional guidance where applicable."
                value={activityDraft.safetyNote}
                onChange={(e) => setActivityDraft({ ...activityDraft, safetyNote: e.target.value })}
              />
            </label>
            <label>
              Professional review information
              <input name="professionalReview" placeholder="Example: Reviewed by the centre wellness team" value={activityDraft.professionalReview} onChange={(e) => setActivityDraft({ ...activityDraft, professionalReview: e.target.value })} />
            </label>
            <div className="builder-section-title"><span>03</span><div><strong>Publish</strong></div></div>
            <div className="form-row">
              <label>
                Review status
                <select name="reviewStatus" value={activityDraft.reviewStatus} onChange={(e) => setActivityDraft({ ...activityDraft, reviewStatus: e.target.value })}>
                  <option value="pending">Pending</option>
                  <option value="reviewed">Reviewed</option>
                </select>
              </label>
              <label>
                Content status
                <select name="status" value={activityDraft.status} onChange={(e) => setActivityDraft({ ...activityDraft, status: e.target.value })}>
                  <option value="draft">Draft</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="published">Published</option>
                </select>
              </label>
              <label>
                Release date
                <input name="releaseDate" type="date" />
              </label>
            </div>
            <div className="form-row">
              <label>
                Resource type
                <select name="resourceKind">
                  <option value="none">None</option>
                  <option value="image">Image</option>
                  <option value="audio">Audio</option>
                  <option value="video">Video</option>
                  <option value="pdf">PDF</option>
                </select>
              </label>
              <label>
                Private resource filename
                <input name="resourceFile" placeholder="activity.pdf" defaultValue={uploadedKey} />
              </label>
              <label>
                Language
                <select name="language">
                  <option value="en">English</option>
                  <option value="hi">Hindi</option>
                  <option value="mr">Marathi</option>
                </select>
              </label>
            </div>
            <div className="publishing-workflow">
              <div className={`workflow-badge ${workflowState.toLowerCase().replaceAll(" ", "-")}`}>{workflowState}</div>
              <div className="workflow-track" aria-label="Publishing workflow">
                {['Draft', 'Review required', 'Ready to publish', 'Published'].map((step) => <span className={step === workflowState ? "active" : ""} key={step}>{step}</span>)}
              </div>
              <div className="validation-checklist">
                {validationItems.map(([label, valid]) => <span className={valid ? "valid" : "missing"} key={label}>{valid ? "✓" : "!"} {label}</span>)}
              </div>
              <div className="workflow-actions">
                {activityDraft.reviewStatus !== "reviewed" ? (
                  <button type="button" className="admin-outline" disabled={!validationItems.every(([, valid]) => valid)} onClick={() => setActivityDraft({ ...activityDraft, reviewStatus: "reviewed", professionalReview: activityDraft.professionalReview || "Reviewed by the centre care team" })}>Mark professionally reviewed</button>
                ) : activityDraft.status !== "published" ? (
                  <button type="button" className="admin-outline" onClick={() => setActivityDraft({ ...activityDraft, status: "published" })}>Ready — publish next</button>
                ) : <span className="workflow-ready">✓ Ready for member dashboard</span>}
              </div>
            </div>
            <div className="builder-submit-row">
              <p>Draft saves automatically. Review is needed before publishing.</p>
              <button className="admin-primary" disabled={!validationItems.every(([, valid]) => valid)}>Save activity</button>
            </div>
          </form>
        )}
        {lesson && (
          <div className="activity-live-preview" aria-label="Live activity preview">
            <div className="preview-label"><span>LIVE PREVIEW</span><small>Mother dashboard activity card</small></div>
            <article>
              <div className="preview-activity-icon">✦</div>
              <div>
                <small>DAY {activityDraft.day} · {categories.find((c) => c._id === activityDraft.category)?.name || "DAILY PRACTICE"} · {activityDraft.duration || 5} MIN</small>
                <h3>{activityDraft.title || "Your activity title will appear here"}</h3>
                <p>{activityDraft.description || "Add a short description to help mothers understand this gentle practice."}</p>
                <span>Begin activity →</span>
              </div>
            </article>
          </div>
        )}
        <div className="content-preview">
          <h3>Week {week} activities</h3>
          {lesson?.activities
            ?.sort((a, b) => a.day - b.day || a.order - b.order)
            .map((a) => (
              <article key={a._id}>
                <small>
                  Day {a.day} · {a.status}
                </small>
                <strong>{a.title}</strong>
                <p>{a.description}</p>
              </article>
            ))}
        </div>
      </div>
      <div className="admin-box" hidden={tab !== "announcements"}>
        <div className="admin-box-head builder-heading">
          <div>
            <h2>New announcement</h2>
            <p>Shown on the mother's dashboard.</p>
          </div>
        </div>
        <form onSubmit={addAnnouncement}>
          <label>
            Announcement message
            <textarea name="message" required maxLength="500" placeholder="Example: Your new Week 1 activities are ready. Begin whenever you feel comfortable." value={announcementDraft} onChange={(e) => setAnnouncementDraft(e.target.value)} />
          </label>
          <div className="form-row">
            <label>
              Priority
              <select name="priority" defaultValue="normal">
                <option value="normal">Normal update</option>
                <option value="important">Important</option>
                <option value="urgent">Urgent</option>
              </select>
            </label>
            <label>
              Audience
              <select name="audience" defaultValue="course">
                <option value="course">Selected course</option>
                <option value="all">All active members</option>
              </select>
            </label>
          </div>
          <div className="form-row">
            <label>
              Starts at
              <input name="startsAt" type="datetime-local" />
            </label>
            <label>
              Ends at
              <input name="endsAt" type="datetime-local" />
            </label>
          </div>
          <div className="announcement-preview-card">
            <span>✦</span>
            <div><small>MESSAGE FROM YOUR CARE TEAM</small><strong>{announcementDraft || "Your announcement preview will appear here."}</strong></div>
          </div>
          <div className="builder-submit-row">
            <p>Visible only between the start and end dates.</p>
            <button className="admin-primary">Publish announcement</button>
          </div>
        </form>
        <div className="published-announcements" aria-label="Published announcements">
          <div className="preview-label"><span>PUBLISHED</span><small>Member dashboard visibility</small></div>
          {announcements.length === 0 ? (
            <p>No announcements have been published yet.</p>
          ) : announcements.slice(0, 5).map((item) => {
            const now = Date.now(), starts = new Date(item.startsAt).getTime(), ends = item.endsAt ? new Date(item.endsAt).getTime() : null;
            const state = !item.published ? "Hidden" : starts > now ? "Scheduled" : ends && ends < now ? "Expired" : "Visible now";
            return <article key={item._id}>
              <div><strong>{item.message}</strong><small>{item.course?.title || (item.course ? "Selected course" : "All members")} · {item.priority || "normal"}</small></div>
              <span className={`announcement-state ${state.toLowerCase().replaceAll(" ", "-")}`}>{state}</span>
            </article>;
          })}
        </div>
      </div>
      {showMemberPreview && (
        <div className="admin-member-preview" role="dialog" aria-modal="true" aria-label="Member dashboard preview">
          <div className="admin-preview-toolbar"><strong>Member dashboard preview · Week {week}</strong><button type="button" onClick={() => setShowMemberPreview(false)}>Close preview ×</button></div>
          <MotherJourneyDashboard
            data={{
              enrollment: { startDate: new Date(Date.now() - (week - 1) * 7 * 86400000).toISOString() },
              currentWeek: week,
              lessons: lessons.map((item) => ({ ...item, released: true, activities: (item.activities || []).filter((activity) => activity.status === "published") })),
              progress: [], videoProgress: [], announcements: announcements.filter((item) => item.published).slice(0, 3),
            }}
            onToggle={() => {}}
            onMedia={() => {}}
            onVideoComplete={() => {}}
            onDismissAnnouncement={() => {}}
            onReadAnnouncement={() => {}}
            previewMode
          />
        </div>
      )}
    </div>
  );
}
